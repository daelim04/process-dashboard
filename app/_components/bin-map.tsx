import { BINS, binPattern, DIE_SIZE, DIES, isGoodBin } from "../_lib/detail/metrics";

/** Bin 번호 순서의 색. 양품은 옅게 두어 불량이 눈에 띄게 한다. */
const COLORS = ["var(--grid)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)", "var(--accent)"];

/** 웨이퍼 한 장의 칩별 검사 결과. 칩에 마우스를 올리면 Bin이 보인다. */
export function BinMap({ bins, name }: { bins: number[]; name: string }) {
  const counts = BINS.map((_, i) => bins.filter((bin) => bin === i + 1).length);
  const good = bins.filter(isGoodBin).length;
  const ratio = `${((good / bins.length) * 100).toFixed(1)}%`;
  const size = DIE_SIZE * 0.88;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <svg
        viewBox="-1.05 -1.05 2.1 2.1"
        role="img"
        aria-label={`${name} Bin 맵. 칩 ${bins.length}개 중 양품 ${good}개`}
        className="w-full max-w-36 justify-self-center [@media(max-height:760px)]:max-w-28 [@media(min-width:1800px)_and_(min-height:960px)]:max-w-60"
      >
        <path d="M0.04,0.9992 A1,1 0 1 0 -0.04,0.9992 L0,0.94 Z" className="fill-page stroke-axis" strokeWidth={0.01} />
        {DIES.map(({ x, y }, i) => (
          <rect
            key={i}
            x={x - size / 2}
            y={-y - size / 2}
            width={size}
            height={size}
            fill={COLORS[bins[i] - 1]}
          >
            <title>{`${BINS[bins[i] - 1]} · 위치 ${x.toFixed(2)}, ${y.toFixed(2)}`}</title>
          </rect>
        ))}
      </svg>
      <div className="flex min-w-0 flex-col gap-1.5 text-xs">
        <p className="whitespace-nowrap">
          <strong className="text-lg font-semibold tabular-nums">{ratio}</strong>{" "}
          <span className="text-muted">
            양품 {good}/{bins.length}
          </span>
        </p>
        <p className="font-medium whitespace-nowrap" title="칩 위치를 규칙으로 판정한 결과">
          분포: {binPattern(bins)}
        </p>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-0.5">
          {BINS.map((label, i) =>
            counts[i] === 0 ? null : (
              <li key={label} className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="size-2.5 rounded-sm" style={{ background: COLORS[i] }} />
                {label}
                <span className="text-muted tabular-nums">{counts[i]}</span>
              </li>
            ),
          )}
        </ul>
      </div>
    </div>
  );
}
