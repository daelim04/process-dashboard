"use client";

import { useState } from "react";
import { SITE_RINGS, THICKNESS_SITES } from "../_lib/detail/metrics";

const COLORS = [1, 2, 3, 4, 5].map((i) => `var(--seq-${i})`);
const RING_NAMES = ["중심", "안쪽", "중간", "가장자리"];

/** 서버와 브라우저의 삼각함수 끝자리가 달라도 같은 문자열이 되게 한다. */
const round = (value: number) => value.toFixed(4);

/** 측정점이 가운데에 오는 고리 조각 */
function cellPath(ring: number, index: number): string {
  const inner = (ring * 2 - 1) / 7;
  const outer = (ring * 2 + 1) / 7;
  const step = (2 * Math.PI) / SITE_RINGS[ring];
  const at = (radius: number, edge: number) => {
    const angle = (index + edge) * step;
    return `${round(radius * Math.cos(angle))},${round(-radius * Math.sin(angle))}`;
  };
  return `M${at(inner, -0.5)} L${at(outer, -0.5)} A${outer},${outer} 0 0 0 ${at(outer, 0.5)} L${at(inner, 0.5)} A${inner},${inner} 0 0 1 ${at(inner, -0.5)} Z`;
}

export function ThicknessHeatmap({
  sites,
  uniformity,
  name,
  compact = false,
  narrow = false,
  label = "산화막 두께",
  unit = "nm",
  digits = 1,
}: {
  sites: number[];
  uniformity: number;
  name: string;
  /** 낮은 카드용: 작은 지도와 가로로 놓은 범례 */
  compact?: boolean;
  /** 좁은 카드용: 지도를 더 줄이고 단위는 범례 제목에만 적는다. */
  narrow?: boolean;
  /** 측정 항목 이름과 단위 */
  label?: string;
  unit?: string;
  /** 평균·최소·최대의 소수 자릿수. 범례와 점별 값은 한 자리 더 쓴다. */
  digits?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const min = Math.min(...sites);
  const max = Math.max(...sites);
  const mean = sites.reduce((total, v) => total + v, 0) / sites.length;
  const step = (max - min) / COLORS.length || 1;
  // 구간 폭이 좁을 때만 소수 자리를 늘린다.
  const legendDigits = step < 2 * 10 ** -digits ? digits + 1 : digits;
  const color = (value: number) =>
    COLORS[Math.min(COLORS.length - 1, Math.floor((value - min) / step))];
  const siteName = (i: number) => {
    const { ring, index } = THICKNESS_SITES[i];
    return ring === 0
      ? RING_NAMES[0]
      : `${RING_NAMES[ring]} ${Math.round((index / SITE_RINGS[ring]) * 360)}°`;
  };

  const suffix = narrow ? "" : ` ${unit}`;

  return (
    <div>
      <div className={`flex flex-wrap items-center ${narrow ? "gap-2 min-[1440px]:gap-3" : compact ? "gap-4" : "gap-6"}`}>
        <div className={`relative w-full ${narrow ? "max-w-28 max-[1439px]:max-w-20 [@media(max-height:760px)]:max-w-20 [@media(min-width:1800px)_and_(min-height:960px)]:max-w-60" : compact ? "max-w-36" : "max-w-72"}`}>
          <svg
            viewBox="-1.05 -1.05 2.1 2.1"
            className="w-full"
            role="img"
            aria-label={`${name} ${label} 분포, 평균 ${mean.toFixed(digits)}${unit}, 균일도 ${uniformity.toFixed(2)}%. 측정값은 표로 볼 수 있습니다.`}
            onPointerLeave={() => setActive(null)}
          >
            {sites.map((value, i) => {
              const { ring, index } = THICKNESS_SITES[i];
              const shared = {
                style: { fill: color(value) },
                className: i === active ? "stroke-ink" : "stroke-surface",
                strokeWidth: 0.014,
                onPointerEnter: () => setActive(i),
              };
              return ring === 0 ? (
                <circle key={i} r={1 / 7} {...shared} />
              ) : (
                <path key={i} d={cellPath(ring, index)} {...shared} />
              );
            })}
          </svg>
          {active !== null && (
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-md"
              style={{
                left: `${round((THICKNESS_SITES[active].x / 2.1 + 0.5) * 100)}%`,
                top: `calc(${round((0.5 - THICKNESS_SITES[active].y / 2.1) * 100)}% + 14px)`,
              }}
            >
              <strong>{sites[active].toFixed(digits + 1)} {unit}</strong>{" "}
              <span className="text-muted">
                {siteName(active)} · 평균 대비{" "}
                {(((sites[active] - mean) / mean) * 100).toFixed(2)}%
              </span>
            </div>
          )}
        </div>
        <div className={`flex text-sm ${compact ? `items-center ${narrow ? "gap-2 max-[1439px]:text-xs min-[1440px]:gap-3" : "gap-4"}` : "flex-col gap-4"}`}>
          <dl className={`grid grid-cols-[auto_auto] gap-y-1 tabular-nums ${narrow ? "gap-x-2 min-[1440px]:gap-x-4" : "gap-x-4"}`}>
            <dt className="text-muted">평균</dt>
            <dd className="text-right">{mean.toFixed(digits)}{suffix}</dd>
            <dt className="text-muted">최소</dt>
            <dd className="text-right">{min.toFixed(digits)}{suffix}</dd>
            <dt className="text-muted">최대</dt>
            <dd className="text-right">{max.toFixed(digits)}{suffix}</dd>
            <dt className="text-muted">균일도</dt>
            <dd className="text-right">{uniformity.toFixed(2)}%</dd>
          </dl>
          <div>
            <div className="mb-1 text-xs text-muted">
              {label} ({unit})
            </div>
            <ul className="flex flex-col gap-0.5 text-xs text-muted tabular-nums">
              {COLORS.map((fill, i) => (
                <li key={fill} className="flex items-center gap-2">
                  <span className="h-3 w-5 rounded-sm" style={{ background: fill }} />
                  {(min + i * step).toFixed(legendDigits)}–{(min + (i + 1) * step).toFixed(legendDigits)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-muted">표로 보기</summary>
        <div className="mt-2 max-h-56 overflow-y-auto">
          <table className="w-full text-left tabular-nums">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-1 font-medium">측정점</th>
                <th className="py-1 text-right font-medium">{label}</th>
              </tr>
            </thead>
            <tbody>
              {sites.map((value, i) => (
                <tr key={i} className="border-t border-grid">
                  <td className="py-1">{siteName(i)}</td>
                  <td className="py-1 text-right">{value.toFixed(digits + 1)} {unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
