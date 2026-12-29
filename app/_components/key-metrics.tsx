// 공정마다 가장 중요한 항목을 크게 보여주는 부품

import type { MetricSeries } from "../_lib/detail/data";
import { levelOf, type Metric } from "../_lib/detail/metrics";
import { LineChart } from "./line-chart";
import { LevelBadge } from "./ui";

type Item = { series: MetricSeries; value: number };

const COLUMNS: Record<number, string> = {
  1: "",
  2: "md:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-2",
};

function toItems(series: MetricSeries[], live?: Record<string, number>): Item[] {
  return series.flatMap((s) => {
    const value = live?.[s.metric.id] ?? s.points.at(-1)?.value;
    return value === undefined ? [] : [{ series: s, value }];
  });
}

const Empty = () => (
  <p className="text-sm text-muted">조건에 맞는 측정값이 없습니다.</p>
);

/** 마지막 측정값, 관리 범위 안의 위치, 추이. live는 항목별 실시간 목업 값이다. */
export function KeyMetrics({
  series,
  live,
  column = false,
}: {
  series: MetricSeries[];
  live?: Record<string, number>;
  /** 좁은 칸에 세로로 쌓는다. */
  column?: boolean;
}) {
  const items = toItems(series, live);
  if (items.length === 0) return <Empty />;
  if (column && items.length > 2) return <MetricRows series={series} live={live} trend />;
  const wide = items.length <= (column ? 1 : 2);
  const stacked = items.length <= (column ? 1 : 3);
  return (
    <ul
      className={`grid min-h-full auto-rows-[minmax(min-content,1fr)] gap-2 ${column ? "" : COLUMNS[items.length] ?? "sm:grid-cols-2 lg:grid-cols-3"}`}
    >
      {items.map(({ series: s, value }) => (
        <li
          key={s.key}
          className="flex min-w-0 flex-col justify-between gap-1 rounded-md border border-line px-3 py-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate text-sm font-medium">{s.metric.name}</h3>
            <LevelBadge level={levelOf(s.metric, value)} />
          </div>
          <div className={`flex min-w-0 flex-1 gap-x-3 gap-y-2 ${stacked ? "flex-col" : "items-center"}`}>
            <p className="shrink-0 leading-none whitespace-nowrap tabular-nums">
              <strong className={`font-semibold tracking-tight ${stacked ? "text-4xl" : "text-2xl 2xl:text-4xl"}`}>
                {value.toFixed(s.metric.digits)}
              </strong>{" "}
              <span className="text-xs text-muted">{s.metric.unit}</span>
            </p>
            {wide ? (
              <LineChart
                name={s.metric.name}
                unit={s.metric.unit}
                digits={s.metric.digits}
                points={s.points}
                references={s.references}
                flagLabel="관리한계 이탈"
                heightClass="h-32 xl:h-[max(4rem,calc((100dvh-42rem)*0.55))] [@media(max-height:760px)]:xl:h-10"
              />
            ) : (
              <Sparkline series={s} />
            )}
          </div>
          <RangeBar metric={s.metric} value={value} labels />
        </li>
      ))}
    </ul>
  );
}

/** 항목이 많을 때 쓰는 한 줄 목록 */
export function MetricRows({
  series,
  live,
  trend = false,
}: {
  series: MetricSeries[];
  live?: Record<string, number>;
  /** 항목마다 추이선을 함께 보여준다. */
  trend?: boolean;
}) {
  const items = toItems(series, live);
  if (items.length === 0) return <Empty />;
  return (
    <ul className={`flex flex-1 flex-col justify-around ${trend ? "gap-2 pb-1 [@media(max-height:760px)]:gap-1" : "gap-0.5"}`}>
      {items.map(({ series: s, value }) => (
        <li key={s.key} className={trend ? "flex min-h-0 flex-1 flex-col" : ""}>
          <div className="mb-0.5 flex items-center justify-between gap-2 text-sm whitespace-nowrap">
            <span className="truncate text-muted">{s.metric.name}</span>
            <span className="flex items-center gap-2 tabular-nums">
              <span>
                <strong>{value.toFixed(s.metric.digits)}</strong>{" "}
                <span className="text-xs text-muted">{s.metric.unit}</span>
              </span>
              <LevelBadge level={levelOf(s.metric, value)} />
            </span>
          </div>
          {trend && (
            <div className="mb-1.5 flex min-h-3 flex-1">
              <Sparkline series={s} heightClass="min-h-3" />
            </div>
          )}
          <RangeBar metric={s.metric} value={value} />
        </li>
      ))}
    </ul>
  );
}

/** 하한(없으면 0)과 상한 사이의 어디에 있는지 보여준다. */
export function RangeBar({
  metric,
  value,
  labels = false,
}: {
  metric: Metric;
  value: number;
  labels?: boolean;
}) {
  const { center, sigma, digits, upperOnly } = metric;
  const upper = center + 3 * sigma;
  const lower = upperOnly ? 0 : center - 3 * sigma;
  const ratio = (value - lower) / (upper - lower);
  const text = (limit: number) => limit.toFixed(digits);
  return (
    <div>
      <div className="relative h-1.5 rounded-full bg-grid">
        {!upperOnly && <span className="absolute inset-y-0 left-1/2 w-px bg-muted" />}
        <span
          className="absolute -top-0.5 size-2.5 -translate-x-1/2 rounded-full bg-accent ring-2 ring-surface"
          style={{ left: `${Math.min(98.5, Math.max(1.5, ratio * 100)).toFixed(2)}%` }}
        />
      </div>
      {labels && (
        <div className="mt-1 flex justify-between [@media(max-height:760px)]:xl:hidden text-[11px] leading-tight text-muted tabular-nums">
          <span>{upperOnly ? "0" : `LCL ${text(lower)}`}</span>
          {!upperOnly && <span>기준 {text(center)}</span>}
          <span>UCL {text(upper)}</span>
        </div>
      )}
    </div>
  );
}

/** 축 없는 작은 추이선. 정확한 값은 관리도 탭에서 본다. */
function Sparkline({
  series: { metric, points, references },
  heightClass = "min-h-9",
}: {
  series: MetricSeries;
  heightClass?: string;
}) {
  if (points.length < 2) return null;
  const values = [...points.map((p) => p.value), ...references.map((r) => r.value)];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (i: number) => (i / (points.length - 1)) * 100;
  const y = (value: number) => ((max - value) / (max - min || 1)) * 100;
  return (
    <div
      className={`relative ${heightClass} w-full min-w-0 flex-1 self-stretch`}
      role="img"
      aria-label={`${metric.name} 추이. 점선은 관리 기준입니다.`}
    >
      <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {references.map((ref) => (
          <line
            key={ref.label}
            x1={0}
            x2={100}
            y1={y(ref.value)}
            y2={y(ref.value)}
            stroke="var(--axis)"
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path
          d={points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(2)},${y(p.value).toFixed(2)}`).join("")}
          fill="none"
          className="stroke-accent"
          strokeWidth={2}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {points.map((p, i) =>
        p.flagged ? (
          <span
            key={p.label}
            title={`${p.label} 관리한계 이탈`}
            className="absolute size-2 -translate-1/2 rotate-45 bg-critical"
            style={{ left: `${x(i).toFixed(2)}%`, top: `${y(p.value).toFixed(2)}%` }}
          />
        ) : null,
      )}
    </div>
  );
}
