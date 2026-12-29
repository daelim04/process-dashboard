// 종합 화면과 공정 상세 화면이 함께 쓰는 기간, 시각, 장비 이력 계산

import type { ToolState } from "./processes.ts";

export const HOUR = 3_600_000;

/**
 * 화면 데이터 캐시. 값은 1분쯤 늦을 수 있다.
 * Next 기본 메모리 캐시는 revalidate가 지나면 버린다. expire는 revalidate보다 커야 한다.
 */
export const DASHBOARD_CACHE_LIFE = { stale: 30, revalidate: 60, expire: 61 };
/** 알람 확인이나 새로고침 때 이 태그로 캐시를 비운다. */
export const DASHBOARD_CACHE_TAG = "dashboard";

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
export type AlarmDraft = Omit<Alarm, "acknowledged" | "time">;

export function parsePeriod(value: unknown): PeriodId {
  return typeof value === "string" && Object.hasOwn(PERIODS, value)
    ? (value as PeriodId)
    : "24h";
}

const dateTimeFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatTime(hour: number, dateOnly = false): string {
  const parts = Object.fromEntries(
    dateTimeFormat.formatToParts(hour * HOUR).map((p) => [p.type, p.value]),
  );
  const date = `${parts.month}/${parts.day}`;
  return dateOnly ? date : `${date} ${parts.hour}:${parts.minute}`;
}

/** 집계가 끝난 마지막 시간(to)을 기준으로 기간의 범위와 구간 라벨을 만든다. */
export function timeline(periodId: PeriodId, to: number) {
  const { label, buckets, hours } = PERIODS[periodId];
  const totalHours = buckets * hours;
  const from = to - totalHours + 1;
  return {
    periodLabel: label,
    bucketCount: buckets,
    bucketHours: hours,
    totalHours,
    from,
    end: to + 1,
    // 구간의 끝 시각을 라벨로 쓴다.
    labels: Array.from({ length: buckets }, (_, i) =>
      formatTime(from + (i + 1) * hours, hours === 24),
    ),
  };
}

export type ToolHistory<P extends string> = {
  id: string;
  process: P;
  events: { state: ToolState; startedAt: number }[];
};

export function groupTools<P extends string>(
  events: { tool: string; process: P; state: ToolState; startedAt: number }[],
  order: readonly P[],
): ToolHistory<P>[] {
  const tools = new Map<string, ToolHistory<P>>();
  for (const { tool, process, state, startedAt } of events) {
    const history = tools.get(tool) ?? { id: tool, process, events: [] };
    // 같은 상태가 연속으로 기록되면 처음 시작 시각을 유지한다.
    if (history.events.at(-1)?.state !== state) {
      history.events.push({ state, startedAt });
    }
    tools.set(tool, history);
  }
  return [...tools.values()].sort(
    (a, b) =>
      order.indexOf(a.process) - order.indexOf(b.process) ||
      a.id.localeCompare(b.id),
  );
}

/** [start, end) 중 가동 상태였던 비율 */
export function uptime(
  tools: Pick<ToolHistory<string>, "events">[],
  start: number,
  end: number,
): number {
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

export function downAlarm(
  tool: ToolHistory<string>,
  processName: string,
): AlarmDraft | null {
  const last = tool.events.at(-1)!;
  if (last.state !== "down") return null;
  return {
    id: `down-${tool.id}-${Math.round(last.startedAt * HOUR)}`,
    severity: "critical",
    title: `${tool.id} 장비 고장`,
    detail: `${processName} 공정 · 설비 정지 중`,
    at: last.startedAt,
  };
}

/** 확인 여부를 붙이고 미확인, 심각도, 최신 순으로 정렬한다. */
export async function finishAlarms(
  source: { acknowledgedAlarms(ids: string[]): Promise<Set<string>> },
  drafts: AlarmDraft[],
): Promise<Alarm[]> {
  if (drafts.length === 0) return [];
  const acknowledged = await source.acknowledgedAlarms(drafts.map((a) => a.id));
  return drafts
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

export function chooseSource<T>(postgres: T, simulation: T): T {
  if (process.env.DATABASE_URL) return postgres;
  // 운영 환경에서 설정이 빠졌을 때 가짜 데이터를 보여주지 않는다.
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL 환경 변수가 설정되지 않았습니다.");
  }
  return simulation;
}
