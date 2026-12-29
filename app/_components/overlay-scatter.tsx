import type { OverlayPoint } from "../_lib/detail/data";
import type { Metric } from "../_lib/detail/metrics";

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** 노광 정렬 오차를 X·Y 평면에 찍는다. 사각형은 관리한계(±3σ)다. */
export function OverlayScatter({ points, metric }: { points: OverlayPoint[]; metric: Metric }) {
  if (points.length === 0) {
    return <p className="text-sm text-muted">최근 24시간 측정값이 없습니다.</p>;
  }
  const limit = 3 * metric.sigma;
  const span =
    Math.max(limit, ...points.flatMap((p) => [Math.abs(p.x), Math.abs(p.y)])) * 1.15;
  const at = (value: number) => (value / span) * 50;
  const out = points.filter((p) => p.out).length;
  const text = (value: number) => `${value.toFixed(2)} nm`;

  return (
    <div>
      <div className="flex items-center gap-4">
        <svg
          viewBox="-51 -51 102 102"
          className="w-full max-w-40 [@media(max-height:760px)]:max-w-32"
          role="img"
          aria-label={`Overlay 산점도, ${points.length}회 측정, 관리한계 이탈 ${out}회. 값은 표로 볼 수 있습니다.`}
        >
          <rect x={-50} y={-50} width={100} height={100} fill="none" stroke="var(--grid)" />
          <path d="M-50 0H50M0-50V50" stroke="var(--axis)" strokeWidth={0.6} />
          <rect
            x={-at(limit)}
            y={-at(limit)}
            width={2 * at(limit)}
            height={2 * at(limit)}
            fill="none"
            stroke="var(--muted)"
            strokeDasharray="3 2"
          />
          {points.map((p) => {
            const cx = at(p.x).toFixed(2);
            const cy = (-at(p.y)).toFixed(2);
            return p.out ? (
              <rect
                key={p.run}
                x={-2.4}
                y={-2.4}
                width={4.8}
                height={4.8}
                transform={`translate(${cx} ${cy}) rotate(45)`}
                className="fill-critical stroke-surface"
              >
                <title>{`${p.tool} ${p.time} · X ${text(p.x)}, Y ${text(p.y)} · 관리한계 이탈`}</title>
              </rect>
            ) : (
              <circle key={p.run} cx={cx} cy={cy} r={2.2} className="fill-accent stroke-surface" strokeWidth={0.6}>
                <title>{`${p.tool} ${p.time} · X ${text(p.x)}, Y ${text(p.y)}`}</title>
              </circle>
            );
          })}
        </svg>
        <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-3 gap-y-1 text-xs tabular-nums">
          <dt className="text-muted">평균 X</dt>
          <dd className="text-right">{text(mean(points.map((p) => p.x)))}</dd>
          <dt className="text-muted">평균 Y</dt>
          <dd className="text-right">{text(mean(points.map((p) => p.y)))}</dd>
          <dt className="text-muted">한계</dt>
          <dd className="text-right">±{text(limit)}</dd>
          <dt className="text-muted">측정</dt>
          <dd className="text-right">{points.length}회</dd>
          <dt className="text-muted">◆ 이탈</dt>
          <dd className="text-right">{out}회</dd>
        </dl>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-xs text-muted">표로 보기</summary>
        <table className="mt-2 w-full text-right text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              <th className="py-1 text-left font-medium">처리</th>
              <th className="py-1 font-medium">X (nm)</th>
              <th className="py-1 font-medium">Y (nm)</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.run} className="border-t border-grid">
                <td className="py-1 text-left">
                  {p.out && "◆ "}
                  {p.tool} {p.time}
                </td>
                <td>{p.x.toFixed(2)}</td>
                <td>{p.y.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
