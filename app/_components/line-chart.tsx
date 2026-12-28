"use client";

import { useState } from "react";
import type { SeriesPoint } from "../_lib/common";

type Reference = { label: string; value: number };

/** 1·2·5 단위의 깔끔한 눈금 */
function makeTicks(min: number, max: number): number[] {
  const raw = (max - min) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let i = Math.ceil(min / step); i * step <= max; i++) {
    ticks.push(i * step || 0); // -0을 0으로 바꾼다
  }
  return ticks;
}

export function LineChart({
  name,
  unit,
  digits,
  points,
  references,
  compare,
  flagLabel,
  heightClass = "h-56",
}: {
  name: string;
  unit: string;
  digits: number;
  points: SeriesPoint[];
  references: Reference[];
  /** points와 같은 순서의 비교 값 */
  compare?: { name: string; values: number[] };
  flagLabel?: string;
  heightClass?: string;
}) {
  const [active, setActive] = useState<number | null>(null);

  if (points.length < 2) {
    return (
      <p className="text-sm text-muted">
        이 기간에는 차트를 그릴 데이터가 부족합니다.
      </p>
    );
  }

  const values = [
    ...[...points, ...references].map((p) => p.value),
    ...(compare?.values ?? []),
  ];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = (high - low) * 0.1 || 1;
  const min = low - pad;
  const max = high + pad;

  const x = (i: number) => (i / (points.length - 1)) * 100;
  const y = (value: number) => ((max - value) / (max - min)) * 100;
  const format = (value: number) =>
    `${value.toLocaleString("ko-KR", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })}${unit === "%" ? "" : " "}${unit}`;

  const ticks = makeTicks(min, max);
  const tickDigits = Math.max(
    0,
    -Math.floor(Math.log10(ticks[1] - ticks[0] || 1) + 1e-9),
  );
  const toPath = (series: number[]) =>
    series.map((value, i) => `${i ? "L" : "M"}${x(i)},${y(value)}`).join("");
  const activePoint = active === null ? null : points[active];
  const xLabels = [0, Math.floor((points.length - 1) / 2), points.length - 1];

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left) / box.width;
    const index = Math.round(ratio * (points.length - 1));
    setActive(Math.max(0, Math.min(points.length - 1, index)));
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const last = points.length - 1;
    const current = active ?? last;
    const next = {
      ArrowLeft: Math.max(0, current - 1),
      ArrowRight: Math.min(last, current + 1),
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  }

  return (
    <div>
      {compare && (
        <div className="mb-3 flex gap-4 text-xs text-muted">
          <span className="flex items-center gap-2">
            <span className="h-0.5 w-3 bg-accent" />
            {name}
          </span>
          <span className="flex items-center gap-2">
            <span className="h-0.5 w-3 bg-series-2" />
            {compare.name}
          </span>
        </div>
      )}
      <div className="pr-24 pl-12">
        <div
          className={`relative ${heightClass} touch-pan-y outline-offset-4`}
          tabIndex={0}
          role="group"
          aria-label={`${name} 추이 차트. 좌우 화살표로 값을 확인할 수 있습니다.`}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((i) => i ?? points.length - 1)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {ticks.map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 border-t border-grid"
              style={{ top: `${y(tick)}%` }}
            >
              <span className="absolute right-full -translate-y-1/2 pr-2 text-xs text-muted tabular-nums">
                {tick.toLocaleString("ko-KR", {
                  minimumFractionDigits: tickDigits,
                  maximumFractionDigits: tickDigits,
                })}
              </span>
            </div>
          ))}

          <svg
            className="absolute inset-0 size-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden
          >
            {references.map((ref) => (
              <line
                key={ref.label}
                x1={0}
                x2={100}
                y1={y(ref.value)}
                y2={y(ref.value)}
                className="stroke-muted"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {compare && (
              <path
                d={toPath(compare.values)}
                fill="none"
                className="stroke-series-2"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path
              d={toPath(points.map((p) => p.value))}
              fill="none"
              className="stroke-accent"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {references.map((ref) => (
            <span
              key={ref.label}
              className="absolute left-full -translate-y-1/2 pl-2 text-xs whitespace-nowrap text-muted"
              style={{ top: `${y(ref.value)}%` }}
            >
              {ref.label} {ref.value.toLocaleString("ko-KR")}
            </span>
          ))}

          {active !== null && (
            <div
              className="absolute inset-y-0 border-l border-axis"
              style={{ left: `${x(active)}%` }}
            />
          )}

          {points.map((point, i) => {
            const isLast = i === points.length - 1;
            if (!point.flagged && !isLast && i !== active) return null;
            return (
              <span
                key={point.label}
                className={`absolute size-2.5 -translate-1/2 ring-2 ring-surface ${
                  point.flagged ? "rotate-45 bg-critical" : "rounded-full bg-accent"
                }`}
                style={{ left: `${x(i)}%`, top: `${y(point.value)}%` }}
              />
            );
          })}

          {active !== null && activePoint && (
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 rounded-md border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-md"
              style={
                x(active) > 50
                  ? { right: `calc(${100 - x(active)}% + 12px)` }
                  : { left: `calc(${x(active)}% + 12px)` }
              }
            >
              <div className="text-muted">{activePoint.label}</div>
              <div className="mt-1 flex items-center gap-2">
                <span className="h-0.5 w-3 bg-accent" />
                <strong className="text-sm">{format(activePoint.value)}</strong>
                <span className="text-muted">{name}</span>
              </div>
              {compare && (
                <div className="mt-1 flex items-center gap-2">
                  <span className="h-0.5 w-3 bg-series-2" />
                  <strong className="text-sm">
                    {format(compare.values[active])}
                  </strong>
                  <span className="text-muted">{compare.name}</span>
                </div>
              )}
              {activePoint.flagged && (
                <div className="mt-1 flex items-center gap-2">
                  <span className="mx-0.5 size-2 rotate-45 bg-critical" />
                  {flagLabel}
                </div>
              )}
              {references.map((ref) => (
                <div key={ref.label} className="mt-1 text-muted">
                  {ref.label} {format(ref.value)}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="@container relative mt-2 h-4 text-xs text-muted tabular-nums">
          {xLabels.map((i, position) => (
            <span
              key={i}
              className={`absolute whitespace-nowrap ${
                ["", "hidden -translate-x-1/2 @min-[17rem]:inline", "-translate-x-full"][position]
              }`}
              style={{ left: `${x(i)}%` }}
            >
              {points[i].label}
            </span>
          ))}
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-muted">표로 보기</summary>
        <div className="mt-2 max-h-56 overflow-y-auto">
          <table className="w-full text-left tabular-nums">
            <caption className="pb-2 text-left text-xs text-muted">
              {references
                .map((ref) => `${ref.label} ${format(ref.value)}`)
                .join(" · ")}
            </caption>
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-1 font-medium">시각</th>
                <th className="py-1 text-right font-medium">{name}</th>
                {compare && (
                  <th className="py-1 text-right font-medium">{compare.name}</th>
                )}
              </tr>
            </thead>
            <tbody>
              {points.map((point, i) => (
                <tr key={point.label} className="border-t border-grid">
                  <td className="py-1">{point.label}</td>
                  <td className="py-1 text-right">
                    {point.flagged && `◆ ${flagLabel} `}
                    {format(point.value)}
                  </td>
                  {compare && (
                    <td className="py-1 text-right">{format(compare.values[i])}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
