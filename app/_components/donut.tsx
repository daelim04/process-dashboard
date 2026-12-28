/** 고정 순서로 쓰는 범주 색. 순위가 아니라 항목을 따라간다. */
export const SERIES_COLORS = [1, 2, 3, 4, 5, 6].map((i) => `var(--series-${i})`);
export const NEUTRAL_COLOR = "var(--axis)";

export type Segment = { label: string; value: number; color: string; note?: string };

const RADIUS = 40;
/** pathLength=100 기준의 조각 사이 틈과 최소 길이 */
const GAP = 0.8;
const MIN_ARC = 1;

/** 구성비를 보는 원형 그래프. 값은 색에만 기대지 않도록 범례에 함께 적는다. */
export function Donut({
  title,
  center,
  caption,
  segments,
  format,
  sizeClass = "size-28 2xl:size-40",
}: {
  title: string;
  center: string;
  caption: string;
  segments: Segment[];
  format: (value: number) => string;
  sizeClass?: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const share = (value: number) => (total === 0 ? 0 : (value / total) * 100);
  const visible = segments.filter((s) => s.value > 0);
  const arcs = visible.map((segment, i) => ({
    ...segment,
    start: visible.slice(0, i).reduce((sum, s) => sum + share(s.value), 0),
    length: Math.max(MIN_ARC, share(segment.value) - (visible.length > 1 ? GAP : 0)),
  }));

  return (
    <figure className="flex min-w-0 flex-col items-center justify-center gap-2">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <div className={`relative shrink-0 ${sizeClass}`}>
          <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
            <circle cx={50} cy={50} r={RADIUS} fill="none" stroke="var(--grid)" strokeWidth={14} />
            {arcs.map((arc) => (
              <circle
                key={arc.label}
                cx={50}
                cy={50}
                r={RADIUS}
                fill="none"
                stroke={arc.color}
                strokeWidth={14}
                pathLength={100}
                strokeDasharray={`${arc.length} ${100 - arc.length}`}
                strokeDashoffset={-arc.start}
              >
                <title>{`${arc.label} ${format(arc.value)} (${share(arc.value).toFixed(1)}%)`}</title>
              </circle>
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <strong className="text-lg leading-tight 2xl:text-2xl">{center}</strong>
            <span className="text-[11px] text-muted">{caption}</span>
          </div>
        </div>
        <ul className="flex flex-col gap-1 text-xs">
          {segments.map((segment) => (
            <li key={segment.label} className="flex items-center gap-2 whitespace-nowrap">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: segment.color }} />
              <span>{segment.label}</span>
              <span className="ml-auto pl-2 tabular-nums text-muted">
                {format(segment.value)}
                {segment.note && ` · ${segment.note}`}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}
