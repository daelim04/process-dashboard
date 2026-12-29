"use client";

import { useState } from "react";
import { DEFECT_KINDS } from "../_lib/detail/metrics";

type Defect = { x: number; y: number; kind: string };

const FILLS = ["fill-accent", "fill-series-2", "fill-series-3"];
const SWATCHES = ["bg-accent", "bg-series-2", "bg-series-3"];
export function WaferMap({
  defects,
  name,
  kinds = DEFECT_KINDS,
  compact = false,
}: {
  defects: Defect[];
  name: string;
  /** 범례 순서. 색은 이 순서를 따른다. */
  kinds?: readonly string[];
  /** 낮은 카드용 작은 지도 */
  compact?: boolean;
}) {
  const [active, setActive] = useState<number | null>(null);
  const point = active === null ? null : defects[active];

  /** 점이 작으므로 가장 가까운 점을 고른다. */
  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width - 0.5) * 2.1;
    const y = (0.5 - (event.clientY - box.top) / box.height) * 2.1;
    let nearest: number | null = null;
    let best = 0.15;
    defects.forEach((defect, i) => {
      const distance = Math.hypot(defect.x - x, defect.y - y);
      if (distance < best) [nearest, best] = [i, distance];
    });
    setActive(nearest);
  }

  const position = ({ x, y }: Defect) =>
    `${x.toFixed(2)}, ${y.toFixed(2)}`;

  return (
    <div>
      <div className={`flex flex-wrap items-center ${compact ? "gap-4" : "gap-6"}`}>
        <div className={`relative w-full ${compact ? "max-w-28 [@media(max-height:760px)]:max-w-24 [@media(min-width:1800px)_and_(min-height:960px)]:max-w-60" : "max-w-72"}`}>
          <svg
            viewBox="-1.05 -1.05 2.1 2.1"
            className="w-full"
            role="img"
            aria-label={`${name} 웨이퍼 맵, 결함 ${defects.length}개. 위치는 표로 볼 수 있습니다.`}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setActive(null)}
          >
            {/* 아래쪽 노치가 있는 웨이퍼 윤곽 */}
            <path
              d="M0.04,0.9992 A1,1 0 1 0 -0.04,0.9992 L0,0.94 Z"
              className="fill-page stroke-axis"
              strokeWidth={0.01}
            />
            {defects.map((defect, i) => (
              <circle
                key={i}
                cx={defect.x}
                cy={-defect.y}
                r={i === active ? 0.05 : 0.035}
                className={`stroke-surface ${FILLS[kinds.indexOf(defect.kind)] ?? "fill-muted"}`}
                strokeWidth={0.014}
              />
            ))}
          </svg>
          {point && (
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-md"
              style={{
                left: `${(point.x / 2.1 + 0.5) * 100}%`,
                top: `calc(${(0.5 - point.y / 2.1) * 100}% + 14px)`,
              }}
            >
              <strong>{point.kind}</strong>{" "}
              <span className="text-muted">위치 {position(point)}</span>
            </div>
          )}
        </div>
        <ul className="flex flex-col gap-2 text-sm">
          {kinds.map((kind, i) => (
            <li key={kind} className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${SWATCHES[i]}`} />
              {kind}
              <span className="text-muted tabular-nums">
                {defects.filter((defect) => defect.kind === kind).length}개
              </span>
            </li>
          ))}
        </ul>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-muted">표로 보기</summary>
        <div className="mt-2 max-h-56 overflow-y-auto">
          <table className="w-full text-left tabular-nums">
            <caption className="pb-2 text-left text-xs text-muted">
              웨이퍼 중심이 (0, 0), 가장자리가 1인 좌표
            </caption>
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-1 font-medium">종류</th>
                <th className="py-1 text-right font-medium">위치 (x, y)</th>
              </tr>
            </thead>
            <tbody>
              {defects.map((defect, i) => (
                <tr key={i} className="border-t border-grid">
                  <td className="py-1">{defect.kind}</td>
                  <td className="py-1 text-right">{position(defect)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
