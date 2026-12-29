// 한 공정의 장비마다 가동률, 현재 상태, 상태 이력을 보여주는 카드

import type { BarRow, DetailTool } from "../_lib/detail/data";
import { count, LevelBadge, percent, STATE_COLORS, StateBadge, stateLabel } from "./ui";

export type StatusTool = DetailTool & {
  /** 실시간으로 처리 중인 Lot */
  job?: { lot: number; progress: number };
};

function duration(hours: number): string {
  if (hours < 1) return "1시간 미만";
  return hours < 48 ? `${Math.floor(hours)}시간` : `${Math.floor(hours / 24)}일`;
}

export function ToolStatus({
  tools,
  production = [],
  selected = null,
}: {
  tools: StatusTool[];
  /** 장비별 실적. id가 장비 이름이다. */
  production?: BarRow[];
  selected?: string | null;
}) {
  if (tools.length === 0) {
    return <p className="text-sm text-muted">조건에 맞는 장비가 없습니다.</p>;
  }
  const wide = tools.length <= 2;
  return (
    <ul
      className={`grid min-h-full gap-1.5 ${
        // 장비가 한 대면 카드를 늘리지 않고 가운데에 둔다.
        tools.length === 1 ? "content-center" : "auto-rows-[minmax(min-content,1fr)]"
      } ${wide ? "" : "grid-cols-2"}`}
    >
      {tools.map((tool) => (
        <li
          key={tool.id}
          aria-current={tool.id === selected ? "true" : undefined}
          className={`relative flex min-w-0 flex-col justify-center gap-1.5 overflow-hidden rounded-md border py-1 pr-2 pl-3 ${
            tool.id === selected ? "border-accent ring-1 ring-accent" : "border-line"
          } ${wide ? "" : "[@media(max-height:760px)]:gap-0.5"}`}
        >
          <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${STATE_COLORS[tool.state]}`} />
          {wide ? (
            <WideCard tool={tool} output={production.find((row) => row.id === tool.id)} />
          ) : (
            <SmallCard tool={tool} />
          )}
        </li>
      ))}
    </ul>
  );
}

function WideCard({ tool, output }: { tool: StatusTool; output?: BarRow }) {
  return (
    <div className="flex items-center gap-3">
      <UptimeRing
        value={tool.uptime}
        className="size-20 2xl:size-28 [@media(max-height:760px)]:size-16"
        caption
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 [@media(max-height:760px)]:gap-1">
        <div className="flex items-center justify-between gap-2 whitespace-nowrap">
          <strong className="text-sm font-semibold">{tool.id}</strong>
          <span className="flex items-center gap-2">
            <StateBadge state={tool.state} />
            <LevelBadge level={tool.level} />
          </span>
        </div>
        <div className="flex justify-between gap-2 text-xs whitespace-nowrap text-muted tabular-nums">
          <Since tool={tool} />
          {output && (
            <span>
              처리 <b className="font-medium text-ink">{count(output.wafers)}매</b> · 불량{" "}
              <b className="font-medium text-ink">{count(output.scrap)}</b>
            </span>
          )}
        </div>
        {tool.job && (
          <div className="flex items-center gap-2 text-xs whitespace-nowrap tabular-nums">
            <span className="text-muted">Lot {tool.job.lot}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-grid">
              <span
                // Lot이 바뀌면 막대가 뒤로 움직이지 않고 처음부터 시작한다.
                key={tool.job.lot}
                className="block h-full rounded-full bg-accent motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-linear"
                style={{ width: `${tool.job.progress}%` }}
              />
            </span>
            <span className="w-8 text-right">{Math.floor(tool.job.progress)}%</span>
          </div>
        )}
        <History tool={tool} labels />
      </div>
    </div>
  );
}

function SmallCard({ tool }: { tool: StatusTool }) {
  return (
    <>
      <div className="flex items-center gap-2">
        <UptimeRing
          value={tool.uptime}
          className="size-12 2xl:size-14 [@media(max-height:760px)]:size-10"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <strong className="truncate text-sm font-semibold">{tool.id}</strong>
          <span className="flex items-center justify-between gap-1 text-[11px] whitespace-nowrap text-muted">
            <StateBadge state={tool.state} />
            {tool.level === "normal" ? (
              <Since tool={tool} short />
            ) : (
              <LevelBadge level={tool.level} small />
            )}
          </span>
        </div>
      </div>
      <History tool={tool} />
    </>
  );
}

function Since({ tool, short = false }: { tool: StatusTool; short?: boolean }) {
  if (tool.stateHours === null) return <span>방금 상태가 바뀜</span>;
  return (
    <span title={`${tool.since}부터 ${stateLabel(tool.state)}`}>
      {short
        ? duration(tool.stateHours)
        : `${stateLabel(tool.state)} ${duration(tool.stateHours)}째`}
    </span>
  );
}

function UptimeRing({
  value,
  className,
  caption = false,
}: {
  value: number;
  className: string;
  caption?: boolean;
}) {
  return (
    <div
      role="img"
      aria-label={`가동률 ${percent(value, 0)}`}
      title="가동률"
      className={`relative shrink-0 ${className}`}
    >
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx={50} cy={50} r={43} fill="none" stroke="var(--grid)" strokeWidth={11} />
        <circle
          cx={50}
          cy={50}
          r={43}
          fill="none"
          className="stroke-good"
          strokeWidth={11}
          pathLength={100}
          strokeDasharray={`${(value * 100).toFixed(1)} 100`}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center leading-tight tabular-nums">
        <strong className={caption ? "text-base 2xl:text-2xl [@media(max-height:760px)]:text-sm" : "text-[11px] 2xl:text-xs"}>
          {percent(value, 0)}
        </strong>
        {caption && <span className="text-[10px] text-muted">가동률</span>}
      </span>
    </div>
  );
}

/** 집계 기간의 상태 이력. 길이가 시간에 비례한다. */
function History({ tool, labels = false }: { tool: StatusTool; labels?: boolean }) {
  const total = tool.history.reduce((sum, part) => sum + part.hours, 0);
  const totals = new Map<string, number>();
  for (const { state, hours } of tool.history) {
    const label = state ? stateLabel(state) : "기록 없음";
    totals.set(label, (totals.get(label) ?? 0) + hours);
  }
  const summary = [...totals]
    .map(([label, hours]) => `${label} ${Math.round(hours * 10) / 10}시간`)
    .join(", ");
  return (
    <div role="img" aria-label={`상태 이력: ${summary}`} title={summary}>
      <div className="flex h-2 overflow-hidden rounded-sm 2xl:h-3">
        {tool.history.map(({ state, hours }, i) => (
          <span
            key={i}
            className={state ? STATE_COLORS[state] : "bg-grid"}
            style={{ width: `${(hours / total) * 100}%` }}
          />
        ))}
      </div>
      {labels && (
        <div className="mt-0.5 flex justify-between text-[10px] leading-tight text-muted tabular-nums [@media(max-height:760px)]:hidden">
          <span>{tool.historyFrom}</span>
          <span>상태 이력</span>
          <span>{tool.historyTo}</span>
        </div>
      )}
    </div>
  );
}
