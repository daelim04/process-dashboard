// 공정 상세 화면이 함께 쓰는 부품

import type { BarRow, MapChoice, MetricSeries } from "../_lib/detail/data";
import { LineChart } from "./line-chart";
import { count, FilterLink, percent, type Query } from "./ui";

export const FLAG_LEGEND = (
  <span className="flex items-center gap-2 text-xs text-muted">
    <span className="size-2 rotate-45 bg-critical" />
    관리한계 이탈
  </span>
);

export function MetricGrid({
  series,
  columnsClass = "md:grid-cols-2 xl:grid-cols-3",
  heightClass = "h-36",
}: {
  series: MetricSeries[];
  columnsClass?: string;
  heightClass?: string;
}) {
  return (
    <div className={`grid gap-x-8 gap-y-6 ${columnsClass}`}>
      {series.map(({ key, metric, group, points, references, cpk }) => (
        <div key={key} className="min-w-0">
          <h3 className="mb-3 text-sm font-medium">
            {group} · {metric.name}{" "}
            <span className="font-normal text-muted">({metric.unit})</span>
            {typeof cpk === "number" && (
              <span className="ml-2 text-xs font-normal whitespace-nowrap">
                {cpk < 1 ? "! " : ""}Cpk {cpk.toFixed(2)}
              </span>
            )}
          </h3>
          <LineChart
            name={metric.name}
            unit={metric.unit}
            digits={metric.digits}
            points={points}
            references={references}
            flagLabel="관리한계 이탈"
            heightClass={heightClass}
          />
        </div>
      ))}
    </div>
  );
}

/** 생산량과 불량률은 단위가 달라 축을 나눠 나란히 그린다. */
export function BarCompare({
  rows,
  compact = false,
}: {
  rows: BarRow[];
  compact?: boolean;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted">조건에 맞는 실적이 없습니다.</p>;
  }
  return (
    <div className="grid h-full gap-x-8 gap-y-6 sm:grid-cols-2">
      <Bars
        title="생산량 (양품 매수)"
        rows={rows}
        compact={compact}
        value={(row) => row.output}
        format={count}
      />
      <Bars
        title="불량률 (처리 매수 대비)"
        rows={rows}
        compact={compact}
        value={(row) => row.defectRate}
        format={(value) => percent(value, 2)}
      />
    </div>
  );
}

function Bars({
  title,
  rows,
  compact,
  value,
  format,
}: {
  title: string;
  rows: BarRow[];
  compact: boolean;
  value: (row: BarRow) => number;
  format: (value: number) => string;
}) {
  const max = Math.max(...rows.map(value)) || 1;
  return (
    <div className="flex min-w-0 flex-col">
      <h3 className="mb-2 text-sm font-medium">{title}</h3>
      <ul className="flex flex-1 flex-col justify-around gap-px">
        {rows.map((row) => (
          <li
            key={row.id}
            tabIndex={0}
            aria-label={`${row.name}, 생산량 ${count(row.output)}매, 불량률 ${percent(row.defectRate, 2)}`}
            className={`group relative grid grid-cols-[5.5rem_1fr] items-center gap-3 text-sm ${compact ? "leading-tight" : "py-1.5"}`}
          >
            <span>{row.name}</span>
            <span className="flex items-center gap-2 pr-14">
              <span
                className="h-4 shrink-0 rounded-r bg-accent group-hover:brightness-110"
                style={{ width: `${(value(row) / max) * 100}%` }}
              />
              <span className="tabular-nums">{format(value(row))}</span>
            </span>
            <span className="pointer-events-none absolute right-0 bottom-full z-10 hidden rounded-md border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-md group-hover:block group-focus:block">
              <strong>{row.name}</strong>{" "}
              <span className="text-muted">
                생산량 {count(row.output)}매 · 불량률 {percent(row.defectRate, 2)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 맵으로 볼 처리를 고른다. */
export function RunPicker({
  maps,
  selected,
  pathname,
  query,
  className = "mb-2",
}: {
  maps: MapChoice[];
  selected: string;
  pathname: string;
  query: Query;
  className?: string;
}) {
  return (
    <nav aria-label="최근 처리" className={`flex flex-wrap gap-1 ${className}`}>
      {maps.map((map) => (
        <FilterLink
          key={map.run}
          active={map.run === selected}
          pathname={pathname}
          query={{ ...query, run: map.run }}
        >
          <span className="text-xs whitespace-nowrap" title={`${map.tool} · ${map.time}`}>
            {map.tool} {map.time.slice(-5)}
          </span>
        </FilterLink>
      ))}
    </nav>
  );
}
