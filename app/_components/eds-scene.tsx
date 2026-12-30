// EDS 화면의 큰 애니메이션. 움직임(anim-*)은 globals.css에 있다.

import type { EdsStep, Metric } from "../_lib/detail/metrics";
import { css, toReading, type Reading } from "./step-scene";

const SILICON = "var(--seq-2)";
const SILICON_DARK = "var(--seq-3)";
const METAL = "var(--axis)";

type Read = (metric: string) => Reading;

export function Label({
  x,
  y,
  children,
  anchor = "start",
  strong = false,
}: {
  x: number;
  y: number;
  children: React.ReactNode;
  anchor?: "start" | "middle" | "end";
  strong?: boolean;
}) {
  return (
    <text
      x={x} y={y} fontSize={11} textAnchor={anchor}
      fontWeight={strong ? 600 : undefined} fill={strong ? "var(--ink)" : "var(--muted)"}
    >
      {children}
    </text>
  );
}

const CHIPS = [30, 86, 142, 198];
const FAILED = 2;

/** 프로브 카드가 칩을 하나씩 찍고, 결과가 테스터로 가서 양품·불량이 표시된다. */
function Test({ read }: { read: Read }) {
  return (
    <>
      <Label x={140} y={12} anchor="middle">프로브 카드</Label>
      <g className="anim-loop" style={css({ "--dx": "168px", "--time": "8s" })}>
        <g className="anim-shift" style={css({ "--dy": "10px", "--time": "0.5s" })}>
          <rect x={26} y={22} width={60} height={20} rx={3} fill={METAL} />
          {[38, 50, 62, 74].map((x) => (
            <path key={x} d={`M${x} 42L${x < 56 ? x + 4 : x - 4} 88`} stroke="var(--ink)" strokeWidth={1.6} />
          ))}
        </g>
      </g>
      {CHIPS.map((x, i) => (
        <g key={x}>
          <rect x={x} y={100} width={52} height={28} fill={SILICON} stroke={SILICON_DARK} />
          {[x + 8, x + 20, x + 32, x + 44].map((pad) => (
            <rect key={pad} x={pad - 3} y={97} width={6} height={4} fill="var(--series-4)" />
          ))}
          {/* 불량은 색과 ✕ 표시를 함께 쓴다. */}
          <text
            x={x + 26} y={119} fontSize={13} fontWeight={700} textAnchor="middle"
            fill={i === FAILED ? "var(--bad-ink)" : "var(--good-ink)"}
          >
            {i === FAILED ? "✕" : "✓"}
          </text>
        </g>
      ))}
      <rect x={24} y={128} width={232} height={8} rx={2} fill={METAL} />
      <path d="M256 32H300V66" fill="none" stroke="var(--accent)" strokeWidth={2} strokeDasharray="6 4" className="anim-wire" />
      <rect x={268} y={66} width={84} height={46} rx={5} fill="var(--surface)" stroke="var(--muted)" />
      <Label x={310} y={84} anchor="middle">테스터(ATE)</Label>
      <Label x={310} y={102} anchor="middle" strong>{read("test_voltage").text}</Label>
      <Label x={24} y={158}>고온</Label>
      <Label x={52} y={158} strong>{read("hot_temp").text}</Label>
      <Label x={140} y={158}>저온</Label>
      <Label x={168} y={158} strong>{read("cold_temp").text}</Label>
      <Label x={24} y={180}>번인</Label>
      <Label x={52} y={180} strong>{`${read("burnin_temp").text} · ${read("burnin_voltage").text}`}</Label>
    </>
  );
}

const CELL = 16;
const BAD = { col: 2, row: 1 };

/** 레이저가 불량 셀 연결을 끊고 여분 셀로 바꾼다. 오른쪽은 뒷면 연마와 양·불량 표시 */
function Repair({ read }: { read: Read }) {
  const cell = (col: number, row: number) => ({ x: 24 + col * (CELL + 3), y: 62 + row * (CELL + 3) });
  const bad = cell(BAD.col, BAD.row);
  const spare = 24 + 6 * (CELL + 3) + 10;
  return (
    <>
      <Label x={24} y={52}>메모리 셀</Label>
      <Label x={spare + 8} y={52} anchor="middle">여분</Label>
      {Array.from({ length: 4 }, (_, row) =>
        Array.from({ length: 6 }, (_, col) => (
          <rect key={`${col}-${row}`} {...cell(col, row)} width={CELL} height={CELL} rx={2} fill={SILICON} stroke={SILICON_DARK} />
        )),
      )}
      {Array.from({ length: 4 }, (_, row) => (
        <rect
          key={row} x={spare} y={cell(0, row).y} width={CELL} height={CELL} rx={2}
          fill={row === BAD.row ? "var(--accent)" : "var(--surface)"} stroke="var(--accent)" strokeDasharray="3 2"
          className={row === BAD.row ? "anim-blink" : undefined}
        />
      ))}
      <text x={bad.x + CELL / 2} y={bad.y + 12} fontSize={13} fontWeight={700} textAnchor="middle" fill="#191919">✕</text>
      <rect x={bad.x - 8} y={6} width={32} height={16} rx={3} fill={METAL} />
      <Label x={bad.x + 30} y={18}>레이저</Label>
      <path d={`M${bad.x + CELL / 2} 22V${bad.y}`} stroke="var(--series-2)" strokeWidth={3} className="anim-blink" style={css({ "--time": "0.6s" })} />
      <path d={`M${bad.x + CELL} ${bad.y + CELL / 2}H${spare}`} fill="none" stroke="var(--accent)" strokeWidth={2} strokeDasharray="6 4" className="anim-wire" />
      <Label x={24} y={158}>레이저 에너지</Label>
      <Label x={104} y={158} strong>{read("laser_energy").text}</Label>

      {/* 뒷면 연마: 휠이 돌며 웨이퍼를 얇게 만든다. */}
      <Label x={272} y={18} anchor="middle">뒷면 연마</Label>
      <g className="anim-shift" style={css({ "--dx": "20px", "--time": "1.2s" })}>
        <rect x={232} y={28} width={60} height={22} rx={4} fill={METAL} />
        <path d="M236 50h52" stroke="var(--ink)" strokeWidth={4} strokeDasharray="5 4" className="anim-wire" />
      </g>
      <rect x={222} y={54} width={100} height={18} fill={SILICON} stroke={SILICON_DARK} />
      <rect x={222} y={72} width={100} height={6} fill="var(--series-4)" />
      <Label x={328} y={67}>웨이퍼</Label>
      <Label x={328} y={80}>테이프</Label>
      <Label x={272} y={94} anchor="middle" strong>{read("die_thickness").text}</Label>

      <Label x={272} y={118} anchor="middle">잉킹(양·불량 맵)</Label>
      {Array.from({ length: 12 }, (_, i) => {
        const x = 230 + (i % 6) * 15;
        const y = 126 + Math.floor(i / 6) * 15;
        return (
          <g key={i}>
            <rect x={x} y={y} width={12} height={12} fill={SILICON} />
            {(i === 3 || i === 8) && <circle cx={x + 6} cy={y + 6} r={4} fill="var(--ink)" />}
          </g>
        );
      })}
      <Label x={24} y={180}>연마 이송 속도</Label>
      <Label x={104} y={180} strong>{read("grind_speed").text}</Label>
    </>
  );
}

const SCENES = {
  test: { label: "프로브 카드가 칩 패드에 닿아 검사하는 모습", Scene: Test },
  repair: { label: "레이저로 불량 셀을 여분 셀로 바꾸고 뒷면을 연마해 표시하는 모습", Scene: Repair },
};

/** values는 항목별 마지막 측정값이다. running이 아니면 멈춘 그림으로 보인다. */
export function EdsScene({
  step,
  values,
  running,
}: {
  step: EdsStep;
  values: Record<string, number | undefined>;
  running: boolean;
}) {
  const { label, Scene } = SCENES[step.id];
  const metrics: Metric[] = [...step.quality, ...step.inputs];
  const read = (metric: string) => toReading(metrics.find((m) => m.id === metric)!, values[metric]);
  const summary = step.key.map((key) => `${read(key).metric.name} ${read(key).text}`).join(", ");
  return (
    <figure className="flex min-h-0 min-w-0 flex-1 flex-col gap-1">
      <svg
        viewBox="0 0 360 194"
        role="img"
        aria-label={`${label}${running ? "" : " (멈춤)"}. ${summary}`}
        data-running={running}
        className="step-animation min-h-0 w-full flex-1"
      >
        <Scene read={read} />
      </svg>
      <figcaption className="flex justify-between gap-2 text-[11px] text-muted">
        <span>{running ? "가동 중" : "대기 중"} · 마지막 측정값 기준</span>
        <span>이해를 돕는 예시 그림</span>
      </figcaption>
    </figure>
  );
}
