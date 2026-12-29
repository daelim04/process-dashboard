import Link from "next/link";
import { acknowledgeAlarm } from "../actions";
import type { Alarm, Tool } from "../_lib/common";
import type { Level } from "../_lib/detail/metrics";
import type { ToolState } from "../_lib/processes";
import { Panel } from "./panel";
import { SubmitButton } from "./submit-button";

export const percent = (ratio: number, digits = 1) =>
  `${(ratio * 100).toFixed(digits)}%`;
export const count = (value: number) => value.toLocaleString("ko-KR");

const TOOL_STATES: Record<
  ToolState,
  { label: string; icon: string; className: string }
> = {
  down: { label: "고장", icon: "✕", className: "bg-critical text-white" },
  pm: { label: "정비", icon: "!", className: "bg-warning text-black" },
  idle: { label: "대기", icon: "–", className: "bg-grid text-ink" },
  run: { label: "가동", icon: "✓", className: "bg-good text-white" },
};

export const stateLabel = (state: ToolState) => TOOL_STATES[state].label;

export function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="mr-1 text-sm text-muted">{label}</span>
      {children}
    </nav>
  );
}

export type Query = Record<string, string | null | undefined>;

/** 값이 없는 항목은 주소에서 뺀다. */
export function FilterLink({
  active,
  pathname = "/",
  query,
  children,
}: {
  active: boolean;
  pathname?: string;
  query: Query;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={{
        pathname,
        query: Object.fromEntries(Object.entries(query).filter(([, v]) => v)),
      }}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`rounded-md px-2.5 py-1.5 text-sm max-[1439px]:xl:px-1.5 ${
        active ? "bg-ink font-medium text-page" : "hover:bg-grid"
      }`}
    >
      {children}
    </Link>
  );
}

export function NoData() {
  return (
    <p className="rounded-lg border border-line bg-surface p-5 text-sm">
      데이터베이스에 연결했지만 아직 실적 데이터가 없습니다. 샘플 데이터를
      넣으려면 <code>npm run db:seed</code>를 실행하세요.
    </p>
  );
}

/** 공정 상세 화면이 함께 쓰는 배치. 첫 행은 KpiRow이고, 좌우 카드가 같은 행을 써서 위아래 선이 맞는다. */
export const DETAIL_GRID =
  "grid flex-1 gap-3 xl:min-h-[34rem] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:grid-rows-[minmax(9.5rem,auto)_minmax(0,11fr)_minmax(0,9fr)] [@media(max-height:760px)]:xl:grid-rows-[minmax(7.5rem,auto)_minmax(0,11fr)_minmax(0,9fr)]";

type Totals = { yield: number; uptime: number };

/** 모든 화면의 첫 행: 핵심 지표 카드 3개와 그 옆의 실시간 알람. 그리드의 두 칸을 채운다. */
export function KpiRow({
  yieldLabel = "공정 수율",
  yieldTarget,
  yieldAside,
  uptimeAside,
  current,
  previous,
  tools,
  alarms,
  onAcknowledge,
}: {
  yieldLabel?: string;
  yieldTarget: number;
  /** 카드 오른쪽 위에 적는 생산 실적 */
  yieldAside?: string;
  uptimeAside?: string;
  /** 처리한 웨이퍼가 없으면 수율은 null */
  current: { yield: number | null; uptime: number };
  previous: Totals | null;
  tools: Pick<Tool, "state">[];
  alarms: Alarm[];
  onAcknowledge?: (id: string) => boolean;
}) {
  const open = alarms.filter((alarm) => !alarm.acknowledged).length;
  return (
    <>
      <section aria-label="핵심 지표" className="grid gap-3 sm:grid-cols-3">
        <Stat
          label={yieldLabel}
          aside={yieldAside}
          value={current.yield === null ? "–" : percent(current.yield, 2)}
          delta={previous && current.yield !== null ? (current.yield - previous.yield) * 100 : null}
          digits={2}
          note={`목표 ${percent(yieldTarget, 0)}`}
        >
          {current.yield !== null && <Gauge value={current.yield} target={yieldTarget} />}
        </Stat>
        <Stat
          label="장비 가동률"
          aside={uptimeAside}
          value={percent(current.uptime, 1)}
          delta={previous && (current.uptime - previous.uptime) * 100}
        >
          <StateBand tools={tools} />
        </Stat>
        <Stat label="미확인 알람" value={count(open)} note="최근 24시간 기준">
          <AlarmSplit alarms={alarms} />
        </Stat>
      </section>
      <Panel title="실시간 알람" note="미확인 먼저" scroll>
        <AlarmList
          alarms={alarms}
          onAcknowledge={onAcknowledge}
          className="max-h-80 xl:max-h-none xl:overflow-visible"
        />
      </Panel>
    </>
  );
}

function Stat({
  label,
  aside,
  value,
  delta,
  digits = 1,
  note,
  children,
}: {
  label: string;
  aside?: string;
  value: string;
  /** 직전 기간과의 차이(%p) */
  delta?: number | null;
  digits?: number;
  note?: string;
  /** 카드 아래의 보조 그림 */
  children?: React.ReactNode;
}) {
  const rounded = Number((delta ?? 0).toFixed(digits));
  const tone = rounded === 0 ? "text-muted" : rounded > 0 ? "text-good-ink" : "text-bad-ink";
  return (
    <div className="flex min-h-[8.5rem] min-w-0 flex-col justify-between gap-1 rounded-lg border border-line bg-surface px-4 py-3 [@media(max-height:760px)]:min-h-0 [@media(max-height:760px)]:py-2">
      <div className="flex items-baseline justify-between gap-2 whitespace-nowrap">
        <span className="text-base font-medium text-muted">{label}</span>
        {aside && <span className="truncate text-xs text-muted tabular-nums">{aside}</span>}
      </div>
      <div className="text-[2.75rem] leading-none font-semibold tracking-tight 2xl:text-6xl [@media(max-height:760px)]:text-4xl">
        {value}
      </div>
      {/* 보조 그림의 높이가 달라도 숫자 줄이 카드끼리 맞게 한다. */}
      <div className="flex min-h-[1.875rem] flex-col justify-center">{children}</div>
      <div className="text-xs text-muted">
        {typeof delta === "number" && (
          <>
            <span className={`text-sm font-medium ${tone}`}>
              {rounded > 0 ? "▲ +" : rounded < 0 ? "▼ −" : ""}
              {Math.abs(rounded).toFixed(digits)}%p
            </span>{" "}
            직전 대비
          </>
        )}
        {typeof delta === "number" && note && " · "}
        {note}
      </div>
    </div>
  );
}

/** 목표 눈금이 있는 수율 막대. 차이가 보이도록 목표 아래 구간만 확대한다. */
function Gauge({ value, target }: { value: number; target: number }) {
  const floor = target - (1 - target) * 2;
  const position = (ratio: number) =>
    `${Math.min(100, Math.max(0, ((ratio - floor) / (1 - floor)) * 100))}%`;
  return (
    <div
      className="relative h-2.5 rounded-full bg-grid"
      role="img"
      aria-label={`${percent(value, 2)}, 목표 ${percent(target, 0)}`}
      title={`눈금 범위 ${percent(floor, 0)}–100% · 목표 ${percent(target, 0)}`}
    >
      <span className="block h-full rounded-full bg-accent" style={{ width: position(value) }} />
      <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: position(target) }} />
    </div>
  );
}

/** 막대와 띠에 쓰는 장비 상태 색 */
export const STATE_COLORS: Record<ToolState, string> = {
  run: "bg-good",
  idle: "bg-axis",
  pm: "bg-warning",
  down: "bg-critical",
};

/** 지금 장비가 어떤 상태인지 대수 비율로 보여준다. */
function StateBand({ tools }: { tools: Pick<Tool, "state">[] }) {
  const counts = (Object.keys(STATE_COLORS) as ToolState[])
    .map((state) => ({ state, n: tools.filter((t) => t.state === state).length }))
    .filter(({ n }) => n > 0);
  return (
    <div>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {counts.map(({ state, n }) => (
          <span key={state} className={STATE_COLORS[state]} style={{ flexGrow: n }} />
        ))}
      </div>
      <div className="mt-1 text-xs text-muted">
        {counts.map(({ state, n }) => `${TOOL_STATES[state].label} ${n}`).join(" · ")}
      </div>
    </div>
  );
}

/** 미확인 알람의 심각도별 건수 */
function AlarmSplit({ alarms }: { alarms: Alarm[] }) {
  const open = alarms.filter((alarm) => !alarm.acknowledged);
  const critical = open.filter((alarm) => alarm.severity === "critical").length;
  return (
    <div className="flex gap-2 text-xs font-medium">
      <span className="rounded bg-critical px-1.5 py-0.5 text-white">✕ 심각 {critical}</span>
      <span className="rounded bg-warning px-1.5 py-0.5 text-black">
        ! 경고 {open.length - critical}
      </span>
    </div>
  );
}

/** onAcknowledge가 true를 반환하면 서버에 보내지 않고 화면에서만 확인 처리한다. */
function AlarmList({
  alarms,
  onAcknowledge,
  className = "max-h-80",
}: {
  alarms: Alarm[];
  onAcknowledge?: (id: string) => boolean;
  className?: string;
}) {
  if (alarms.length === 0) {
    return <p className="text-sm text-muted">발생한 알람이 없습니다.</p>;
  }
  return (
    <ul className={`-my-3 divide-y divide-grid overflow-y-auto ${className}`}>
      {alarms.map((alarm) => (
        <li key={alarm.id} className="flex items-center gap-3 py-3">
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ${
              alarm.severity === "critical"
                ? "bg-critical text-white"
                : "bg-warning text-black"
            }`}
          >
            {alarm.severity === "critical" ? "✕ 심각" : "! 경고"}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">{alarm.title}</div>
            <div className="mt-0.5 text-xs text-muted">
              {alarm.detail} · {alarm.time}
            </div>
          </div>
          {alarm.acknowledged ? (
            <span className="shrink-0 text-xs text-muted">✓ 확인됨</span>
          ) : (
            <form
              action={acknowledgeAlarm}
              onSubmit={
                onAcknowledge &&
                ((event) => {
                  if (onAcknowledge(alarm.id)) event.preventDefault();
                })
              }
            >
              <input type="hidden" name="id" value={alarm.id} />
              <SubmitButton label={`${alarm.title} 알람 확인`}>확인</SubmitButton>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}

export function StateBadge({
  state,
  compact,
}: {
  state: ToolState;
  /** 아이콘만 보일 때: 좁은 화면에서만 또는 항상 */
  compact?: "narrow" | "always";
}) {
  const { label, icon, className } = TOOL_STATES[state];
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium">
      <span
        aria-hidden
        className={`flex size-4 items-center justify-center rounded-full text-[10px] font-bold ${className}`}
      >
        {icon}
      </span>
      <span className={compact === "always" ? "sr-only" : compact ? "max-[1439px]:sr-only" : ""}>{label}</span>
    </span>
  );
}

export function ToolSummary({ tools }: { tools: Pick<Tool, "state">[] }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {(Object.keys(TOOL_STATES) as ToolState[]).map((state) => (
        <span key={state} className="flex items-center gap-1.5 text-xs">
          <StateBadge state={state} />
          <span className="text-muted">
            {tools.filter((tool) => tool.state === state).length}대
          </span>
        </span>
      ))}
    </div>
  );
}

const LEVELS: Record<Level, { label: string; icon: string; className: string }> = {
  normal: { label: "정상", icon: "✓", className: "bg-good text-white" },
  caution: { label: "주의", icon: "!", className: "bg-warning text-black" },
  abnormal: { label: "이상", icon: "✕", className: "bg-critical text-white" },
};

export function LevelBadge({ level, small = false }: { level: Level; small?: boolean }) {
  const { label, icon, className } = LEVELS[level];
  return (
    <span
      className={`shrink-0 rounded font-medium ${small ? "px-1 text-[10px]" : "px-1.5 py-0.5 text-xs"} ${className}`}
    >
      {icon} {label}
    </span>
  );
}

/** 라인별 수율과 온도. 기준을 벗어난 값에는 아이콘과 이유를 함께 적는다. */
export function LineTiles({
  lines,
}: {
  lines: {
    id: number;
    name: string;
    yield: number;
    temp: number;
    lowYield: boolean;
    hot: boolean;
  }[];
}) {
  if (lines.length === 0) {
    return <p className="text-sm text-muted">등록된 라인이 없습니다.</p>;
  }
  return (
    <ul className="grid h-full auto-rows-fr grid-cols-2 gap-1.5 sm:grid-cols-4">
      {lines.map((line) => {
        const issue = [line.lowYield && "수율 미달", line.hot && "온도 높음"]
          .filter(Boolean)
          .join(" · ");
        return (
          <li
            key={line.id}
            className="flex min-w-0 flex-col justify-center rounded-md border border-line px-2 py-1"
          >
            <div className="flex items-center justify-between gap-1 text-xs whitespace-nowrap">
              <span className="font-medium">{line.name}</span>
              {issue ? (
                <span className="truncate rounded bg-warning px-1 font-medium text-black" title={issue}>
                  ! {issue}
                </span>
              ) : (
                <span className="text-muted">✓ 정상</span>
              )}
            </div>
            <div className="flex items-baseline justify-between gap-1 whitespace-nowrap tabular-nums">
              <span className="text-lg leading-tight font-semibold">
                <span className="sr-only">수율 </span>
                {line.yield.toFixed(1)}%
              </span>
              <span className="text-xs text-muted">
                <span className="sr-only">온도 </span>
                {line.temp.toFixed(1)}℃
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** 좁은 칸에 넣는 장비 목록. %는 가동률이다. */
export function ToolTiles({
  tools,
  dense = false,
}: {
  /** 장비가 많을 때 네 칸으로 놓고 상태는 아이콘으로만 표시한다. */
  dense?: boolean;
  tools: (Pick<Tool, "id" | "processName" | "state" | "uptime"> & { level?: Level })[];
}) {
  return (
    <ul
      className={`grid min-h-full auto-rows-[minmax(min-content,1fr)] grid-cols-2 ${
        dense ? "gap-1 sm:grid-cols-3 xl:grid-cols-4" : tools.length <= 4 ? "gap-1.5" : "gap-1.5 sm:grid-cols-3"
      }`}
    >
      {tools.map((tool) => (
        <li
          key={tool.id}
          className={`flex min-w-0 flex-col justify-center rounded-md border border-line px-1.5 ${dense ? "py-0.5 leading-tight" : "py-1"}`}
        >
          <div className="flex items-center justify-between gap-1 whitespace-nowrap">
            <span className="text-sm font-medium">{tool.id}</span>
            <StateBadge state={tool.state} compact={dense ? "always" : "narrow"} />
          </div>
          <div className="flex justify-between gap-1 text-[11px] whitespace-nowrap text-muted">
            <span className="truncate" title={tool.processName}>
              {tool.level && tool.level !== "normal" ? LEVELS[tool.level].label : tool.processName}
            </span>
            <span className="tabular-nums">
              <span className="sr-only">가동률 </span>
              {percent(tool.uptime, 0)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
