import { postgresSource } from "./postgres.ts";
import {
  LINE_YIELD_TARGET,
  PROCESS_YIELD_TARGET,
  PROCESSES,
  type ProcessId,
  type ToolState,
} from "./processes.ts";
import { simulationSource } from "./simulation.ts";
import type { DataSource, RawData } from "./source.ts";

export type { ProcessId, ToolState };

const HOUR = 3_600_000;

const PERIODS = {
  "24h": { label: "최근 24시간", buckets: 24, hours: 1 },
  "7d": { label: "최근 7일", buckets: 28, hours: 6 },
  "30d": { label: "최근 30일", buckets: 30, hours: 24 },
} as const;

export type PeriodId = keyof typeof PERIODS;

export const periodOptions = (Object.keys(PERIODS) as PeriodId[]).map((id) => ({
  id,
  label: PERIODS[id].label,
}));
export const processOptions = PROCESSES.map(({ id, name }) => ({ id, name }));

export type SeriesPoint = { label: string; value: number; flagged?: boolean };
export type Tool = {
  id: string;
  processName: string;
  state: ToolState;
  since: string;
  uptime: number;
};
export type Alarm = {
  id: string;
  severity: "critical" | "warning";
  title: string;
  detail: string;
  time: string;
  at: number;
  acknowledged: boolean;
};

export function parsePeriod(value: unknown): PeriodId {
  return typeof value === "string" && Object.hasOwn(PERIODS, value)
    ? (value as PeriodId)
    : "24h";
}

export function parseProcess(value: unknown): ProcessId | null {
  return PROCESSES.find((p) => p.id === value)?.id ?? null;
}

function getSource(): DataSource {
  if (process.env.DATABASE_URL) return postgresSource;
  // 운영 환경에서 설정이 빠졌을 때 가짜 데이터를 보여주지 않는다.
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL 환경 변수가 설정되지 않았습니다.");
  }
  return simulationSource;
}

const dateTimeFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatTime(hour: number, dateOnly = false): string {
  const parts = Object.fromEntries(
    dateTimeFormat.formatToParts(hour * HOUR).map((p) => [p.type, p.value]),
  );
  const date = `${parts.month}/${parts.day}`;
  return dateOnly ? date : `${date} ${parts.hour}:${parts.minute}`;
}

type ToolHistory = {
  id: string;
  process: ProcessId;
  events: { state: ToolState; startedAt: number }[];
};

function groupTools(events: RawData["toolEvents"]): ToolHistory[] {
  const tools = new Map<string, ToolHistory>();
  for (const { tool, process, state, startedAt } of events) {
    const history = tools.get(tool) ?? { id: tool, process, events: [] };
    // 같은 상태가 연속으로 기록되면 처음 시작 시각을 유지한다.
    if (history.events.at(-1)?.state !== state) {
      history.events.push({ state, startedAt });
    }
    tools.set(tool, history);
  }
  const order = PROCESSES.map((p) => p.id);
  return [...tools.values()].sort(
    (a, b) =>
      order.indexOf(a.process) - order.indexOf(b.process) ||
      a.id.localeCompare(b.id),
  );
}

/** [start, end) 중 가동 상태였던 비율 */
function uptime(tools: ToolHistory[], start: number, end: number): number {
  let running = 0;
  for (const { events } of tools) {
    events.forEach(({ state, startedAt }, i) => {
      if (state !== "run") return;
      const until = events[i + 1]?.startedAt ?? end;
      running += Math.max(0, Math.min(until, end) - Math.max(startedAt, start));
    });
  }
  return tools.length === 0 ? 0 : running / (tools.length * (end - start));
}

/** 조건에 맞는 구간의 실적 합계 */
function summarize(
  raw: RawData,
  processes: ProcessId[],
  inRange: (bucket: number) => boolean,
) {
  const parts = processes.map((id) => {
    const moves = raw.production
      .filter((row) => row.process === id && inRange(row.bucket))
      .reduce((total, row) => total + row.moves, 0);
    const scrap = raw.scrap
      .filter((row) => row.process === id && inRange(row.bucket))
      .reduce((total, row) => total + row.count, 0);
    return { id, moves, scrap, stepYield: moves === 0 ? 1 : 1 - scrap / moves };
  });
  return {
    parts,
    moves: parts.reduce((total, p) => total + p.moves, 0),
    scrap: parts.reduce((total, p) => total + p.scrap, 0),
    // 누적 수율(RTY): 공정별 수율의 곱
    yield: parts.reduce((product, p) => product * p.stepYield, 1),
  };
}

function rankDefects(scrap: RawData["scrap"]) {
  const totals = new Map<string, number>();
  for (const { bucket, defect, count } of scrap) {
    if (bucket < 0 || count === 0) continue;
    totals.set(defect, (totals.get(defect) ?? 0) + count);
  }
  const ranked = [...totals]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
  if (ranked.length <= 7) return ranked;
  const rest = ranked.slice(6).reduce((total, d) => total + d.count, 0);
  return [...ranked.slice(0, 6), { name: "기타", count: rest }];
}

function isOutOfControl(id: ProcessId, value: number): boolean {
  const { center, sigma } = PROCESSES.find((p) => p.id === id)!.spc;
  return Math.abs(value - center) > 3 * sigma;
}

async function listAlarms(
  source: DataSource,
  raw: RawData,
  tools: ToolHistory[],
): Promise<Alarm[]> {
  const alarms: Omit<Alarm, "acknowledged" | "time">[] = [];
  for (const { id, name, spc } of PROCESSES) {
    for (const tool of tools) {
      const last = tool.events.at(-1)!;
      if (tool.process !== id || last.state !== "down") continue;
      alarms.push({
        id: `down-${tool.id}-${Math.round(last.startedAt * HOUR)}`,
        severity: "critical",
        title: `${tool.id} 장비 고장`,
        detail: `${name} 공정 · 설비 정지 중`,
        at: last.startedAt,
      });
    }
    for (const { process, at, value } of raw.spcRecent) {
      if (process !== id || !isOutOfControl(id, value)) continue;
      alarms.push({
        id: `spc-${id}-${Math.round(at * HOUR)}`,
        severity: "warning",
        title: `${spc.name} 관리한계 이탈`,
        detail: `${name} 공정 · ${value.toFixed(spc.digits)} ${spc.unit}`,
        at,
      });
    }
  }
  if (alarms.length === 0) return [];

  const acknowledged = await source.acknowledgedAlarms(alarms.map((a) => a.id));
  return alarms
    .map((alarm) => ({
      ...alarm,
      time: formatTime(alarm.at),
      acknowledged: acknowledged.has(alarm.id),
    }))
    .sort(
      (a, b) =>
        Number(a.acknowledged) - Number(b.acknowledged) ||
        a.severity.localeCompare(b.severity) ||
        b.at - a.at,
    );
}

/** 현재 발생 중인 알람일 때만 확인 처리한다. */
export async function acknowledgeActiveAlarm(id: string): Promise<void> {
  const dashboard = await getDashboard("24h", null);
  if (dashboard?.alarms.some((alarm) => alarm.id === id)) {
    await getSource().acknowledge(id);
  }
}

/** 아직 실적 데이터가 없으면 null을 반환한다. */
export async function getDashboard(
  periodId: PeriodId,
  processId: ProcessId | null,
) {
  const source = getSource();
  const [to, simulated] = await Promise.all([
    source.latestHour(),
    source.isSimulated(),
  ]);
  if (to === null) return null;

  const period = PERIODS[periodId];
  const totalHours = period.buckets * period.hours;
  const from = to - totalHours + 1;
  const end = to + 1;
  const selected = PROCESSES.filter(
    (p) => processId === null || p.id === processId,
  );
  const ids = selected.map((p) => p.id);

  const raw = await source.load({
    processes: ids,
    from,
    to,
    bucketHours: period.hours,
    bucketCount: period.buckets,
  });
  const tools = groupTools(raw.toolEvents);

  const current = {
    ...summarize(raw, ids, (bucket) => bucket >= 0),
    uptime: uptime(tools, from, end),
  };
  const previousTotals = summarize(raw, ids, (bucket) => bucket < 0);
  const previous =
    previousTotals.moves === 0
      ? null
      : { ...previousTotals, uptime: uptime(tools, from - totalHours, from) };

  // 구간의 끝 시각을 라벨로 쓴다.
  const labels = Array.from({ length: period.buckets }, (_, i) =>
    formatTime(from + (i + 1) * period.hours, period.hours === 24),
  );

  return {
    simulated,
    dataTime: formatTime(end),
    periodLabel: period.label,
    yieldTarget: processId === null ? LINE_YIELD_TARGET : PROCESS_YIELD_TARGET,
    current,
    previous,
    yieldTrend: labels.flatMap((label, i): SeriesPoint[] => {
      const bucket = summarize(raw, ids, (b) => b === i);
      // 처리 실적이 없는 구간은 수율을 계산할 수 없으므로 뺀다.
      return bucket.moves === 0 ? [] : [{ label, value: bucket.yield * 100 }];
    }),
    processRows: selected.map(({ id, name }, i) => ({
      ...current.parts[i],
      name,
      uptime: uptime(
        tools.filter((tool) => tool.process === id),
        from,
        end,
      ),
      wip: raw.wip.find((row) => row.process === id)?.wafers ?? null,
    })),
    defects: rankDefects(raw.scrap),
    spc: selected.map(({ id, name, spc }) => ({
      processName: name,
      name: spc.name,
      unit: spc.unit,
      digits: spc.digits,
      center: spc.center,
      ucl: spc.center + 3 * spc.sigma,
      lcl: spc.center - 3 * spc.sigma,
      points: raw.spcByBucket
        .filter((row) => row.process === id)
        .sort((a, b) => a.bucket - b.bucket)
        .map(
          ({ bucket, value }): SeriesPoint => ({
            label: labels[bucket],
            value,
            flagged: isOutOfControl(id, value),
          }),
        ),
    })),
    tools: tools.map((tool): Tool => {
      const last = tool.events.at(-1)!;
      return {
        id: tool.id,
        processName: PROCESSES.find((p) => p.id === tool.process)!.name,
        state: last.state,
        since: formatTime(last.startedAt),
        uptime: uptime([tool], from, end),
      };
    }),
    alarms: await listAlarms(source, raw, tools),
  };
}
