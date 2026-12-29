"use client";

import Link from "next/link";
import { useEffect, useReducer, useState } from "react";
import type { Alarm } from "../_lib/common";
import type {
  BarRow,
  DetailTool,
  LotRecord,
  MetricSeries,
} from "../_lib/detail/data";
import {
  createLive,
  formatClock,
  liveReducer,
  mainMetric,
  TICK_MS,
  type LiveTool,
} from "../_lib/detail/live";
import { WAFER_STEPS, type Level, type WaferStepId } from "../_lib/detail/metrics";
import { BarCompare, FLAG_LEGEND, MetricGrid } from "./detail-ui";
import { Donut, NEUTRAL_COLOR, SERIES_COLORS } from "./donut";
import { KeyMetrics } from "./key-metrics";
import { Panel, TabButtons } from "./panel";
import { StepAnimation } from "./step-animation";
import { StepScene } from "./step-scene";
import { ToolStatus } from "./tool-status";
import {
  AlarmList,
  AlarmSplit,
  count,
  Gauge,
  LevelBadge,
  percent,
  Stat,
  StateBadge,
  StateBand,
  ToolSummary,
  ToolTiles,
} from "./ui";

type Totals = { yield: number; uptime: number };

export type WaferLiveProps = {
  /** 시뮬레이션 데이터일 때만 목업을 돌린다. 실제 데이터에는 가짜 실적을 섞지 않는다. */
  live: boolean;
  period: string;
  periodLabel: string;
  periodHours: number;
  step: string | null;
  allTools: DetailTool[];
  /** 필터에 맞는 장비 */
  toolIds: string[];
  previous: Totals | null;
  yieldTarget: number;
  bars: BarRow[];
  series: MetricSeries[];
  alarms: Alarm[];
  toolBars: BarRow[];
  recentLots: LotRecord[];
};

const PRODUCTION = "생산·불량";

export function WaferLive(props: WaferLiveProps) {
  const { live, periodHours, step, allTools, previous, series } = props;
  const [state, dispatch] = useReducer(liveReducer, allTools, createLive);
  const [selectedTab, setSelectedTab] = useState(PRODUCTION);

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(
      () => dispatch({ type: "tick", now: Date.now() }),
      TICK_MS,
    );
    return () => clearInterval(timer);
  }, [live]);

  const liveById = new Map(live ? state.tools.map((tool) => [tool.id, tool]) : []);
  // 집계 기간의 실적에 화면을 연 뒤 쌓인 목업 실적을 더한다.
  const tools = allTools.map((tool) => {
    const now = liveById.get(tool.id);
    if (!now) return { ...tool, now };
    // 화면을 연 뒤 상태가 바뀌었으면 DB에 있던 지속 시간은 맞지 않는다.
    const unchanged =
      now.state === tool.state &&
      Math.abs(now.runHours - (tool.state === "run" ? now.hours : 0)) < 1e-6;
    return {
      ...tool,
      now,
      stateHours: unchanged ? tool.stateHours : null,
      state: now.state,
      level: now.level,
      uptime:
        (tool.uptime * periodHours + now.runHours) / (periodHours + now.hours),
    };
  });
  const filtered = tools.filter((tool) => props.toolIds.includes(tool.id));

  const bars = props.bars.map((bar) => {
    const own = filtered.filter((tool) => tool.step === bar.id);
    const wafers = own.reduce((sum, t) => sum + (t.now?.wafers ?? 0), bar.wafers);
    const scrap = own.reduce((sum, t) => sum + (t.now?.scrap ?? 0), bar.scrap);
    return {
      ...bar,
      wafers,
      scrap,
      output: wafers - scrap,
      defectRate: wafers === 0 ? 0 : scrap / wafers,
    };
  });
  const hasWafers = bars.some((bar) => bar.wafers > 0);
  const totalYield = bars.reduce((product, bar) => product * (1 - bar.defectRate), 1);
  const uptime =
    filtered.length === 0
      ? 0
      : filtered.reduce((sum, tool) => sum + tool.uptime, 0) / filtered.length;

  const liveAlarms = live
    ? state.alarms.filter((alarm) =>
        props.toolIds.some((id) => alarm.id.includes(`-${id}-`)),
      )
    : [];
  const alarms = [...liveAlarms, ...props.alarms].sort(
    (a, b) => Number(a.acknowledged) - Number(b.acknowledged) || b.at - a.at,
  );
  const openAlarms = alarms.filter((alarm) => !alarm.acknowledged).length;

  function acknowledgeLive(id: string): boolean {
    if (!state.alarms.some((alarm) => alarm.id === id)) return false;
    dispatch({ type: "acknowledge", id });
    return true;
  }

  const groups = [...new Set(series.map((s) => s.group))];
  const tab = groups.includes(selectedTab) ? selectedTab : PRODUCTION;
  const single = bars.length === 1;

  const lots = [
    ...(live ? state.done : []).map(({ now, lot, ...done }) => ({
      ...done,
      time: formatClock(now),
      lot: `Lot ${lot}`,
    })),
    ...props.recentLots.map((record) => ({ ...record, lot: "" })),
  ].filter((lot) => props.toolIds.includes(lot.tool));

  // 단계 대표 항목은 가동 중인 장비의 목업 값으로 보여준다.
  const running = filtered.find((tool) => tool.now?.state === "run")?.now;
  const runningMetric = running && mainMetric(running.step);
  const liveValue =
    running && runningMetric ? { [runningMetric.id]: running.value } : undefined;
  const sceneStep = WAFER_STEPS.find(({ id }) => id === bars[0]?.id)?.id;
  // 세부 단계에서는 장비를 골라도 그 단계의 장비를 모두 보여주고 고른 장비를 강조한다.
  const stepTools = tools.filter((tool) => tool.step === sceneStep);
  // 좌우 카드가 같은 행을 쓰게 해 위아래 선을 맞춘다.
  return (
    <div className="grid flex-1 gap-3 xl:min-h-[34rem] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:grid-rows-[minmax(9.5rem,auto)_minmax(0,11fr)_minmax(0,9fr)] [@media(max-height:760px)]:xl:grid-rows-[minmax(7.5rem,auto)_minmax(0,11fr)_minmax(0,9fr)]">
      <section aria-label="핵심 지표" className="grid gap-3 sm:grid-cols-3">
        <Stat
          label={single ? "단계 수율" : "누적 수율"}
          value={hasWafers ? percent(totalYield, 2) : "–"}
          delta={previous && hasWafers ? (totalYield - previous.yield) * 100 : null}
          deltaUnit="%p"
          note={`목표 ${percent(props.yieldTarget, 0)}`}
        >
          {hasWafers && <Gauge value={totalYield} target={props.yieldTarget} />}
        </Stat>
        <Stat
          label="장비 가동률"
          value={percent(uptime, 1)}
          delta={previous && (uptime - previous.uptime) * 100}
          deltaUnit="%p"
        >
          <StateBand tools={filtered} />
        </Stat>
        <Stat label="미확인 알람" value={count(openAlarms)} note="최근 24시간 기준">
          <AlarmSplit alarms={alarms} />
        </Stat>
      </section>

      <Panel title="실시간 알람" aside={<Muted>미확인 항목 먼저</Muted>} scroll>
        <AlarmList
          alarms={alarms}
          onAcknowledge={acknowledgeLive}
          className="max-h-80 xl:max-h-none xl:overflow-visible"
        />
      </Panel>

      {step === null && !single ? (
        <Panel title="공정 흐름" aside={live && <LiveClock now={state.now} />} scroll>
          <ol className="grid min-h-full auto-rows-[minmax(min-content,1fr)] gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {WAFER_STEPS.map(({ id, name }, i) => (
              <li key={id}>
                <StepCard
                  step={id}
                  href={{ pathname: "/wafer", query: { period: props.period, step: id } }}
                  title={`${i + 1}. ${name}`}
                  tools={tools.filter((tool) => tool.step === id)}
                />
              </li>
            ))}
          </ol>
        </Panel>
      ) : (
        <Panel
          title={`${bars[0]?.name ?? "단계"} 작업 모습과 핵심 항목`}
          note="마지막 측정값"
          aside={live && <LiveClock now={state.now} />}
          scroll
        >
          <div className="grid min-h-full gap-4 md:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] xl:h-full">
            {sceneStep && (
              <StepScene
                step={sceneStep}
                values={{
                  ...Object.fromEntries(series.map((s) => [s.metric.id, s.points.at(-1)?.value])),
                  ...liveValue,
                }}
                running={filtered.some((tool) => tool.state === "run")}
                job={running && { tool: running.id, lot: running.lot, progress: running.progress }}
              />
            )}
            <div className="flex min-w-0 flex-col *:flex-1">
              <KeyMetrics series={series} live={liveValue} column />
            </div>
          </div>
        </Panel>
      )}

      <Panel
        title={single ? `${bars[0].name} 장비 상태` : "전체 장비 상태"}
        note={single ? undefined : "%는 가동률"}
        scroll
        toolbar={
          <div className="mb-2">
            <ToolSummary tools={single ? stepTools : tools} />
          </div>
        }
      >
        {single ? (
          <ToolStatus
            selected={props.toolIds.length < stepTools.length ? props.toolIds[0] : null}
            tools={stepTools.map(({ now, ...tool }) => ({
              ...tool,
              job: now?.state === "run" ? now : undefined,
            }))}
            production={props.toolBars.map((bar) => {
              const now = liveById.get(bar.id);
              return {
                ...bar,
                wafers: bar.wafers + (now?.wafers ?? 0),
                scrap: bar.scrap + (now?.scrap ?? 0),
              };
            })}
          />
        ) : (
          <ToolTiles tools={tools} />
        )}
      </Panel>

      <Panel
        title={single ? `${bars[0].name} 생산·품질` : "생산·품질 데이터"}
        aside={tab === PRODUCTION ? <Muted>{props.periodLabel}</Muted> : FLAG_LEGEND}
        scroll
        toolbar={
          <TabButtons tabs={[PRODUCTION, ...groups]} selected={tab} onSelect={setSelectedTab} />
        }
      >
        {tab !== PRODUCTION ? (
          <MetricGrid
            series={series.filter((s) => s.group === tab)}
            columnsClass="md:grid-cols-2"
            heightClass="h-28"
          />
        ) : single ? (
          <SingleStep
            bar={bars[0]}
            tools={filtered}
            toolBars={props.toolBars}
            periodHours={periodHours}
          />
        ) : (
          <BarCompare rows={bars} compact />
        )}
      </Panel>

      <Panel title="최근 완료 Lot" scroll>
        {lots.length === 0 ? (
          <p className="text-sm text-muted">완료된 Lot이 없습니다.</p>
        ) : (
          <ul className="max-h-72 divide-y divide-grid overflow-y-auto xl:max-h-none xl:overflow-visible">
            {lots.map((lot) => (
              <li key={lot.id} className="flex items-center gap-2 py-1.5 text-xs">
                <span className="w-20 shrink-0 text-muted tabular-nums">{lot.time}</span>
                <span className="shrink-0 font-medium">{lot.tool}</span>
                <span className="min-w-0 flex-1 truncate text-muted">
                  {lot.step}
                  {lot.lot && ` · ${lot.lot}`}
                </span>
                <LevelBadge level={lot.level} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/** 한 단계나 장비만 볼 때는 막대 하나 대신 구성비를 원형으로 보여준다. */
function SingleStep({
  bar,
  tools,
  toolBars,
  periodHours,
}: {
  bar: BarRow;
  tools: (DetailTool & { now?: LiveTool })[];
  toolBars: BarRow[];
  periodHours: number;
}) {
  const uptime =
    tools.length === 0 ? 0 : tools.reduce((sum, t) => sum + t.uptime, 0) / tools.length;
  const hours = periodHours * tools.length;
  const sheets = (value: number) => `${count(value)}매`;
  // 카드 높이에 맞춰 커지게 해서 큰 화면에 빈 곳이 남지 않게 한다.
  const size = "size-[clamp(6.5rem,calc((100dvh-41rem)*0.5),17rem)]";

  return (
    <div className={`grid h-full items-center gap-4 ${tools.length > 1 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
      <Donut
        sizeClass={size}
        title="양품률"
        center={bar.wafers === 0 ? "–" : percent(1 - bar.defectRate, 1)}
        caption="양품"
        format={sheets}
        segments={[
          { label: "양품", value: bar.output, color: SERIES_COLORS[0] },
          { label: "불량", value: bar.scrap, color: SERIES_COLORS[1] },
        ]}
      />
      {tools.length > 1 && (
        <Donut
          sizeClass={size}
          title="장비별 생산 비중"
          center={sheets(bar.output)}
          caption="양품 합계"
          format={sheets}
          segments={tools.map((tool, i) => {
            const base = toolBars.find((row) => row.id === tool.id);
            return {
              label: tool.id,
              value: (base?.output ?? 0) + (tool.now ? tool.now.wafers - tool.now.scrap : 0),
              color: SERIES_COLORS[i % SERIES_COLORS.length],
            };
          })}
        />
      )}
      <Donut
        sizeClass={size}
        title="장비 가동 시간"
        center={percent(uptime, 1)}
        caption="가동률"
        format={(value) => `${Math.round(value)}시간`}
        segments={[
          { label: "가동", value: uptime * hours, color: SERIES_COLORS[2] },
          { label: "비가동", value: (1 - uptime) * hours, color: NEUTRAL_COLOR },
        ]}
      />
    </div>
  );
}

const Muted = ({ children }: { children: React.ReactNode }) => (
  <span className="text-xs text-muted">{children}</span>
);

function LiveClock({ now }: { now: number | null }) {
  return (
    <span className="flex items-center gap-2 text-xs text-muted tabular-nums">
      <span className="size-2 rounded-full bg-good motion-safe:animate-pulse" />
      실시간 목업{now !== null && ` · ${formatClock(now)}`}
    </span>
  );
}

function worst(levels: Level[]): Level {
  return (
    (["abnormal", "caution"] as const).find((level) => levels.includes(level)) ??
    "normal"
  );
}

function StepCard({
  step,
  href,
  title,
  tools,
}: {
  step: WaferStepId;
  href: React.ComponentProps<typeof Link>["href"];
  title: string;
  tools: (DetailTool & { now?: LiveTool })[];
}) {
  const source = tools.find((tool) => tool.now?.state === "run")?.now;
  const metric = source && mainMetric(source.step);
  return (
    <Link
      href={href}
      scroll={false}
      className="flex h-full flex-col gap-1 rounded-md border border-line px-2.5 py-1.5 hover:bg-page"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium whitespace-nowrap">{title}</span>
        <LevelBadge level={worst(tools.map((tool) => tool.level))} />
      </span>
      <span className="flex min-h-0 flex-1 items-center gap-2.5">
        <StepAnimation
          step={step}
          running={tools.some((tool) => tool.state === "run")}
          className="w-[33%] max-w-40 shrink-0"
        />
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
          {tools.map(({ id, state, now }) => (
            <span key={id} className="block">
              <span className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
                <span className="truncate">{id}</span>
                {now?.state === "run" ? (
                  <span className="tabular-nums">{Math.floor(now.progress)}%</span>
                ) : (
                  <StateBadge state={state} />
                )}
              </span>
              {now && (
                <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-grid">
                  <span
                    // Lot이 바뀌면 막대가 뒤로 움직이지 않고 처음부터 시작한다.
                    key={now.lot}
                    className="block h-full rounded-full bg-accent motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-linear"
                    style={{ width: `${now.progress}%` }}
                  />
                </span>
              )}
            </span>
          ))}
        </span>
      </span>
      {source && metric && (
        <span className="flex justify-between gap-2 text-xs whitespace-nowrap">
          <span className="truncate text-muted">{metric.name}</span>
          <span className="tabular-nums">
            {source.value.toFixed(metric.digits)} {metric.unit}
          </span>
        </span>
      )}
    </Link>
  );
}
