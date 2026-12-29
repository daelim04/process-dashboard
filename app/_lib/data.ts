import { cacheLife, cacheTag } from "next/cache";
import {
  chooseSource,
  DASHBOARD_CACHE_LIFE,
  DASHBOARD_CACHE_TAG,
  downAlarm,
  finishAlarms,
  formatTime,
  groupTools,
  HOUR,
  timeline,
  uptime,
  type Alarm,
  type AlarmDraft,
  type PeriodId,
  type SeriesPoint,
  type Tool,
  type ToolHistory,
} from "./common.ts";
import { postgresSource } from "./postgres.ts";
import {
  LINE_TEMP_LIMIT,
  LINE_YIELD_TARGET,
  PROCESS_YIELD_TARGET,
  PROCESSES,
  type ProcessId,
} from "./processes.ts";
import { simulationSource } from "./simulation.ts";
import type { DataSource, RawData } from "./source.ts";

export type { ProcessId };

export const processOptions = PROCESSES.map(({ id, name }) => ({ id, name }));

export function parseProcess(value: unknown): ProcessId | null {
  return PROCESSES.find((p) => p.id === value)?.id ?? null;
}

const getSource = (): DataSource =>
  chooseSource(postgresSource, simulationSource);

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
  tools: ToolHistory<ProcessId>[],
): Promise<Alarm[]> {
  const alarms: AlarmDraft[] = [];
  for (const { id, name, spc } of PROCESSES) {
    for (const tool of tools) {
      const alarm = tool.process === id ? downAlarm(tool, name) : null;
      if (alarm) alarms.push(alarm);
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
  return finishAlarms(source, alarms);
}

/** 현재 발생 중인 알람일 때만 확인 처리하고, 처리했는지 반환한다. */
export async function acknowledgeActiveAlarm(id: string): Promise<boolean> {
  const dashboard = await getDashboard("24h", null);
  if (!dashboard?.alarms.some((alarm) => alarm.id === id)) return false;
  await getSource().acknowledge(id);
  return true;
}

/** 아직 실적 데이터가 없으면 null을 반환한다. */
export async function getDashboard(
  periodId: PeriodId,
  processId: ProcessId | null,
) {
  "use cache";
  cacheLife(DASHBOARD_CACHE_LIFE);
  cacheTag(DASHBOARD_CACHE_TAG);
  const source = getSource();
  const [to, simulated, lines] = await Promise.all([
    source.latestHour(),
    source.isSimulated(),
    source.lines(),
  ]);
  if (to === null) return null;

  const { periodLabel, bucketCount, bucketHours, totalHours, from, end, labels } =
    timeline(periodId, to);
  const selected = PROCESSES.filter(
    (p) => processId === null || p.id === processId,
  );
  const ids = selected.map((p) => p.id);

  const raw = await source.load({
    processes: ids,
    from,
    to,
    bucketHours,
    bucketCount,
  });
  const tools = groupTools(
    raw.toolEvents,
    PROCESSES.map((p) => p.id),
  );

  const current = {
    ...summarize(raw, ids, (bucket) => bucket >= 0),
    uptime: uptime(tools, from, end),
  };
  const previousTotals = summarize(raw, ids, (bucket) => bucket < 0);
  const previous =
    previousTotals.moves === 0
      ? null
      : { ...previousTotals, uptime: uptime(tools, from - totalHours, from) };

  return {
    simulated,
    dataTime: formatTime(end),
    periodLabel,
    yieldTarget: processId === null ? LINE_YIELD_TARGET : PROCESS_YIELD_TARGET,
    current,
    previous,
    lines: lines.map((line) => ({
      ...line,
      lowYield: line.yield < LINE_YIELD_TARGET * 100,
      hot: line.temp > LINE_TEMP_LIMIT,
    })),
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
