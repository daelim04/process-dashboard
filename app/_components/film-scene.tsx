// 증착·이온주입·금속 배선 화면의 큰 애니메이션. 측정값에 따라 모습이 달라진다.
// 관리 범위 안의 차이는 매우 작아서 눈에 보이도록 과장한다. 움직임(anim-*)은 globals.css에 있다.

import { useId } from "react";
import { implantDepth, type FilmStep, type Metric } from "../_lib/detail/metrics";
import { css, Drops, toReading, type Reading } from "./step-scene";

const SILICON = "var(--seq-2)";
const SILICON_DARK = "var(--seq-3)";
const METAL = "var(--axis)";
const COPPER = "var(--series-2)";
const GAS_A = "var(--accent)";
const GAS_B = "var(--series-3)";
const FILM = "var(--series-4)";
const PLASMA = "var(--series-5)";

type SceneProps = { id: string; read: (metric: string) => Reading };

function Label({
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

/** 퍼져 있는 입자 한 줄. 아래로 떨어지며 사라진다. */
function Particles({ xs, y, distance, color, r = 3 }: { xs: number[]; y: number; distance: number; color: string; r?: number }) {
  return xs.map((x, i) => (
    <circle
      key={x} cx={x} cy={y + (i % 3) * 5} r={r} fill={color} className="anim-fall"
      style={css({ "--dy": `${distance}px`, "--delay": `${-((i * 0.37) % 1.2)}s` })}
    />
  ));
}

const spread = (from: number, to: number, count: number) =>
  Array.from({ length: count }, (_, i) => Math.round(from + ((to - from) * (i + 0.5)) / count));

/** 홈이 두 개 있는 웨이퍼 단면. 윗면 막 두께에 스텝 커버리지를 곱한 것이 벽면과 바닥 두께다. */
function CoatedTrenches({
  thickness,
  coverage,
  time = "6s",
  ease = "linear",
}: {
  thickness: number;
  coverage: number;
  time?: string;
  ease?: string;
}) {
  const side = thickness * coverage;
  const grow = (d: string, width: number) => (
    <path
      d={d} fill="none" stroke={FILM} strokeWidth={width * 2} className="anim-grow"
      style={css({ "--w": `${(width * 2).toFixed(2)}px`, "--time": time, "--ease": ease })}
    />
  );
  const trenches = [[96, 136], [184, 224]];
  return (
    <>
      {grow(trenches.map(([a, b]) => `M${a} 130V170H${b}V130`).join(""), side)}
      {grow(`M40 130H${96 + side}M${136 - side} 130H${184 + side}M${224 - side} 130H280`, thickness)}
      <path d="M40 130H96V170H136V130H184V170H224V130H280V186H40Z" fill={SILICON} stroke={SILICON_DARK} strokeWidth={0.8} />
    </>
  );
}

const filmHeight = (reading: Reading) => 11 * (1 + reading.offset * 0.3);

/** 오른쪽에 윗면과 벽면의 두께 차이를 적는다. */
function CoverageNote({ read }: Pick<SceneProps, "read">) {
  const coverage = read("step_coverage");
  return (
    <>
      <Label x={290} y={126}>윗면 100%</Label>
      <Label x={290} y={150} strong>벽면 {coverage.text === "–" ? "–" : `${coverage.value.toFixed(0)}%`}</Label>
    </>
  );
}

/** 아르곤 이온이 타깃을 때리고, 떨어져 나온 금속 입자가 웨이퍼에 쌓인다. */
function Pvd({ read }: SceneProps) {
  return (
    <>
      <rect x={60} y={8} width={200} height={14} rx={2} fill={FILM} />
      <rect x={50} y={2} width={220} height={6} rx={2} fill={METAL} />
      <Label x={274} y={19}>금속 타깃</Label>
      <ellipse cx={160} cy={46} rx={104} ry={15} fill={PLASMA} opacity={0.25} className="anim-blink" />
      <Label x={274} y={50}>플라즈마</Label>
      {spread(72, 248, 6).map((x, i) => (
        <g key={x} className="anim-shift" style={css({ "--dy": "-19px", "--time": `${0.7 + (i % 3) * 0.2}s` })}>
          <circle cx={x} cy={49} r={6} fill={GAS_A} />
          <path d={`M${x - 3} 49h6M${x} 46v6`} stroke="#fff" strokeWidth={1.4} />
        </g>
      ))}
      <Particles xs={spread(56, 264, 13)} y={64} distance={48} color={FILM} />
      <Label x={4} y={50}>Ar⁺ 이온</Label>
      <Label x={274} y={88}>금속 입자</Label>
      <CoatedTrenches thickness={filmHeight(read("thickness"))} coverage={read("step_coverage").value / 100} />
      <CoverageNote read={read} />
    </>
  );
}

/** 가스가 샤워헤드에서 내려와 뜨거운 웨이퍼 위에서 반응한다. */
function Cvd({ read }: SceneProps) {
  return (
    <>
      <path d="M150 0h20v10h100v16H50V10h100Z" fill={METAL} />
      {spread(60, 260, 10).map((x) => (
        <rect key={x} x={x - 2} y={22} width={4} height={5} fill="var(--surface)" />
      ))}
      <Label x={276} y={22}>샤워헤드</Label>
      <ellipse cx={160} cy={62} rx={110} ry={20} fill={PLASMA} opacity={0.22} className="anim-blink" style={css({ "--time": "2s" })} />
      <Particles xs={spread(60, 260, 8)} y={34} distance={82} color={GAS_A} r={3.6} />
      <Particles xs={spread(72, 272, 7)} y={34} distance={82} color={GAS_B} r={2.6} />
      <circle cx={280} cy={48} r={3.6} fill={GAS_A} />
      <Label x={288} y={52}>전구체</Label>
      <circle cx={280} cy={66} r={2.6} fill={GAS_B} />
      <Label x={288} y={70}>반응 가스</Label>
      <CoatedTrenches thickness={filmHeight(read("thickness"))} coverage={read("step_coverage").value / 100} />
      <CoverageNote read={read} />
      {spread(44, 276, 9).map((x, i) => (
        <circle key={x} cx={x} cy={190} r={3} fill="var(--bad-ink)" className="anim-blink" style={css({ "--delay": `${-i * 0.2}s` })} />
      ))}
      <Label x={290} y={186}>히터</Label>
    </>
  );
}

const ALD_PHASES = ["① 전구체 주입", "② 배기", "③ 반응 가스", "④ 배기"];

/** 전구체와 반응 가스를 번갈아 넣고, 한 사이클에 한 층씩 계단처럼 자란다. */
function Ald({ read }: SceneProps) {
  const phase = (i: number) => ({
    className: "anim-phase",
    style: css({ "--delay": `${i - 4}s` }),
  });
  return (
    <>
      {ALD_PHASES.map((name, i) => (
        <g key={name}>
          <rect x={4 + i * 89} y={2} width={84} height={20} rx={5} fill="var(--grid)" />
          <rect x={4 + i * 89} y={2} width={84} height={20} rx={5} fill="none" stroke={i === 0 ? GAS_A : i === 2 ? GAS_B : "var(--muted)"} strokeWidth={2} {...phase(i)} />
          <text x={46 + i * 89} y={16} fontSize={10.5} textAnchor="middle" fill="var(--ink)">{name}</text>
        </g>
      ))}
      <g {...phase(0)}>
        <Particles xs={spread(46, 160, 7)} y={34} distance={82} color={GAS_A} r={3.6} />
        <Particles xs={spread(162, 276, 7)} y={34} distance={82} color={GAS_A} r={3.6} />
      </g>
      <g {...phase(2)}>
        <Particles xs={spread(54, 268, 13)} y={34} distance={82} color={GAS_B} r={2.8} />
      </g>
      {[1, 3].map((i) => (
        <g key={i} {...phase(i)}>
          {[52, 76, 100].map((y) => (
            <path key={y} d={`M60 ${y}h190m-8-5 8 5-8 5`} fill="none" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="8 5" />
          ))}
        </g>
      ))}
      <CoatedTrenches
        thickness={filmHeight(read("thickness"))} coverage={read("step_coverage").value / 100}
        time="20s" ease="steps(5, end)"
      />
      <CoverageNote read={read} />
      <Label x={290} y={64}>반복</Label>
      <Label x={290} y={80} strong>{read("cycles").text}</Label>
    </>
  );
}

const ION_STEPS: { x: number; y: number; name: string }[] = [
  { x: 4, y: 186, name: "① 이온 생성" },
  { x: 4, y: 14, name: "② 질량 분석" },
  { x: 118, y: 14, name: "③ 가속" },
  { x: 226, y: 14, name: "④ 주사" },
  { x: 92, y: 98, name: "⑤ 열처리" },
];

/** 이온이 지나가는 길과, 에너지·도즈로 계산한 깊이 분포 */
function Implant({ read }: SceneProps) {
  const energy = read("energy");
  const current = read("beam_current");
  const { depth, spread: deviation } = implantDepth(energy.value);
  // 깊이 축은 0~250 nm. 관리 범위 안의 도즈 차이는 높이를 과장한다.
  const left = 214;
  const x = (nm: number) => left + (nm / 250) * 136;
  const peak = 44 * (1 + read("dose").offset * 0.2);
  const curve = Array.from({ length: 51 }, (_, i) => {
    const nm = i * 5;
    const y = 172 - peak * Math.exp(-((nm - depth) ** 2) / (2 * deviation ** 2));
    return `${i ? "L" : "M"}${x(nm).toFixed(1)} ${y.toFixed(1)}`;
  }).join("");
  const beam = "M34 146V84Q34 50 68 50H258";
  return (
    <>
      <rect x={14} y={132} width={40} height={40} rx={6} fill={METAL} />
      <circle cx={34} cy={152} r={11} fill={PLASMA} className="anim-blink" />
      {/* 자석이 이온을 휘게 해, 무게가 맞는 이온만 틈을 지난다. */}
      <path d="M14 96V78Q14 28 64 28H78V72H66Q56 72 56 84V96Z" fill="var(--grid)" stroke="var(--muted)" />
      <path d="M34 128V84Q32 56 14 48M34 128V84Q38 66 62 72" fill="none" stroke="var(--muted)" strokeWidth={1.6} strokeDasharray="3 4" className="anim-wire" style={css({ "--dash": "-14", "--time": "0.9s" })} />
      <path d="M94 26V44M94 56V74" stroke="var(--ink)" strokeWidth={4} />
      {[118, 138, 158, 178].map((at, i) => (
        <g key={at}>
          <path d={`M${at} 26V42M${at} 58V74`} stroke={SILICON_DARK} strokeWidth={6} />
          <path d={`M${at} 26V42M${at} 58V74`} stroke="var(--accent)" strokeWidth={6} className="anim-blink" style={css({ "--time": "0.8s", "--delay": `${i * 0.2 - 0.8}s` })} />
        </g>
      ))}
      <path d={beam} fill="none" stroke={GAS_A} strokeWidth={2.5 + current.offset} strokeDasharray="7 5" className="anim-wire" style={css({ "--time": "0.35s" })} />
      <g className="anim-shift" style={css({ "--dy": "22px", "--time": "2.4s" })}>
        <rect x={258} y={14} width={9} height={52} rx={2} fill={SILICON} stroke={SILICON_DARK} transform={`rotate(${read("tilt").value.toFixed(2)} 262 40)`} />
      </g>
      <Label x={278} y={40}>에너지</Label>
      <Label x={278} y={55} strong>{energy.text}</Label>
      {ION_STEPS.map(({ name, ...at }) => (
        <Label key={name} {...at}>{name}</Label>
      ))}
      <rect x={92} y={148} width={96} height={9} rx={2} fill={SILICON} stroke={SILICON_DARK} />
      <path d="M96 108H184" stroke={METAL} strokeWidth={6} strokeLinecap="round" />
      {[104, 122, 140, 158, 176].map((at, i) => (
        <path key={at} d={`M${at} 118v24`} stroke="var(--bad-ink)" strokeWidth={2.5} strokeDasharray="5 4" className="anim-wire" style={css({ "--dash": "-9", "--time": "0.8s", "--delay": `${-i * 0.1}s` })} />
      ))}
      <Label x={140} y={174} anchor="middle" strong>{read("anneal_temp").text}</Label>
      <Label x={left} y={108}>깊이별 불순물 농도 (계산값)</Label>
      <path d={`${curve}V172H${left}Z`} fill={GAS_A} opacity={0.25} />
      <path d={curve} fill="none" stroke={GAS_A} strokeWidth={2} />
      <path d={`M${left} 172H350`} stroke="var(--muted)" />
      <path d={`M${x(depth).toFixed(1)} ${(172 - peak).toFixed(1)}V172`} stroke="var(--ink)" strokeDasharray="3 3" />
      <Label x={350} y={126} anchor="end" strong>평균 {energy.text === "–" ? "–" : `${depth.toFixed(0)} nm`}</Label>
      <Label x={left} y={186}>표면</Label>
      <Label x={350} y={186} anchor="end">250 nm</Label>
    </>
  );
}

/** 금속 배선은 세 단계 모두 같은 단면을 쓴다. 넓은 홈 하나와 좁은 홈 셋 */
const LINES = [[52, 116], [164, 184], [200, 220], [236, 256]];
const TOP = 96;
const FLOOR = 158;
const lineWalls = LINES.map(([a, b]) => `M${a} ${TOP}V${FLOOR}H${b}V${TOP}`).join("");
const lineTops = `M24 ${TOP}H52M116 ${TOP}H164M184 ${TOP}H200M220 ${TOP}H236M256 ${TOP}H284`;
const DIELECTRIC = `M24 ${TOP}H52V${FLOOR}H116V${TOP}H164V${FLOOR}H184V${TOP}H200V${FLOOR}H220V${TOP}H236V${FLOOR}H256V${TOP}H284V182H24Z`;

const Dielectric = ({ d = DIELECTRIC }: { d?: string }) => (
  <>
    <path d={d} fill={SILICON} stroke={SILICON_DARK} strokeWidth={0.8} />
    <Label x={292} y={178}>절연막</Label>
  </>
);

/** 홈의 벽을 따라 배리어막을 입히고 그 위에 씨앗층을 입힌다. */
function Barrier({ read }: SceneProps) {
  const coverage = read("step_coverage").value / 100;
  const barrier = 3.4 * (1 + read("barrier_thickness").offset * 0.3);
  const seed = 3.4 * (1 + read("seed_thickness").offset * 0.3);
  const coat = (color: string, width: number) =>
    [[lineTops, width], [lineWalls, width * coverage]].map(([d, w]) => (
      <path
        key={String(d)} d={String(d)} fill="none" stroke={color} strokeWidth={Number(w) * 2} className="anim-grow"
        style={css({ "--w": `${(Number(w) * 2).toFixed(2)}px` })}
      />
    ));
  return (
    <>
      <rect x={34} y={4} width={120} height={12} rx={2} fill="var(--series-6)" />
      <rect x={160} y={4} width={120} height={12} rx={2} fill={COPPER} />
      <Label x={94} y={30} anchor="middle">Ta/TaN 타깃</Label>
      <Label x={220} y={30} anchor="middle">구리 타깃</Label>
      <Particles xs={spread(34, 280, 12)} y={38} distance={44} color="var(--series-6)" r={2.6} />
      <Particles xs={spread(46, 288, 11)} y={42} distance={42} color={COPPER} r={2.6} />
      {coat(COPPER, barrier + seed)}
      {coat("var(--series-6)", barrier)}
      <Dielectric />
      <rect x={292} y={90} width={9} height={9} fill={COPPER} />
      <Label x={305} y={99}>씨앗층</Label>
      <rect x={292} y={108} width={9} height={9} fill="var(--series-6)" />
      <Label x={305} y={117}>배리어막</Label>
    </>
  );
}

/** 전류가 흐르면 도금액의 구리 이온이 홈 바닥부터 채운다. */
function Plating({ id, read }: SceneProps) {
  const over = 14 * (1 + read("cu_thickness").offset * 0.4);
  const current = read("plating_current");
  // 전류가 클수록 전자가 빨리 움직인다.
  const flow = css({ "--dash": "-10", "--time": `${(0.6 * (1 - current.offset * 0.5)).toFixed(2)}s` });
  return (
    <>
      <rect x={24} y={24} width={260} height={134} fill={GAS_A} opacity={0.12} />
      <rect x={60} y={16} width={188} height={12} rx={2} fill={COPPER} />
      <Label x={154} y={10} anchor="middle">구리 양극 (+)</Label>
      <path d="M248 22H340V60M340 92V146H284" fill="none" stroke="var(--ink)" strokeWidth={2} strokeDasharray="6 4" className="anim-wire" style={flow} />
      <rect x={296} y={60} width={62} height={32} rx={5} fill="var(--surface)" stroke="var(--muted)" />
      <text x={327} y={80} fontSize={12} fontWeight={600} textAnchor="middle" fill="var(--ink)">{current.text}</text>
      <Label x={292} y={114}>도금 전류</Label>
      <clipPath id={`${id}-cu`}>
        <rect x={24} y={TOP - over} width={260} height={FLOOR - TOP + over} />
      </clipPath>
      <g clipPath={`url(#${id}-cu)`}>
        <rect
          x={24} y={TOP - over} width={260} height={FLOOR - TOP + over} fill={COPPER}
          className="anim-cut" style={css({ "--origin": `0 ${FLOOR}px` })}
        />
      </g>
      {spread(44, 268, 9).map((x, i) => (
        <g key={x} className="anim-fall" style={css({ "--dy": "36px", "--delay": `${-((i * 0.37) % 1.2)}s` })}>
          <circle cx={x} cy={40 + (i % 3) * 5} r={5.5} fill={COPPER} />
          <path d={`M${x - 2.6} ${40 + (i % 3) * 5}h5.2m-2.6-2.6v5.2`} stroke="#fff" strokeWidth={1.2} />
        </g>
      ))}
      <path d={lineTops + lineWalls} fill="none" stroke="var(--series-6)" strokeWidth={3} />
      <Dielectric />
      <Label x={28} y={38}>Cu²⁺</Label>
    </>
  );
}

/** 용액에 담그면 PR 사이로 드러난 산화막이 모든 방향으로 녹아 마스크 밑까지 파인다. */
function WetEtch({ id, read }: SceneProps) {
  const undercut = read("undercut");
  const radius = 26 * (1 + undercut.offset * 0.25);
  return (
    <>
      <rect x={24} y={24} width={260} height={158} fill={GAS_A} opacity={0.14} />
      <path d="M24 16V182H284V16" fill="none" stroke={METAL} strokeWidth={4} />
      <path d="M24 24h260" stroke={GAS_A} strokeWidth={2} />
      {[44, 96, 150, 204, 258].map((x, i) => (
        <circle
          key={x} cx={x} cy={88} r={2 + (i % 2)} fill="none" stroke={GAS_A} strokeWidth={1.2}
          className="anim-fall" style={css({ "--dy": "-52px", "--delay": `${-((i * 0.37) % 1.2)}s` })}
        />
      ))}
      <rect x={40} y={112} width={228} height={40} fill={FILM} />
      <clipPath id={`${id}-oxide`}>
        <rect x={40} y={112} width={228} height={40} />
      </clipPath>
      <g clipPath={`url(#${id}-oxide)`}>
        {[88, 196].map((x) => (
          <path
            key={x} d={`M${x} 112h24`} stroke="var(--seq-1)" strokeLinecap="round"
            strokeWidth={radius * 2} className="anim-grow" style={css({ "--w": `${(radius * 2).toFixed(1)}px` })}
          />
        ))}
      </g>
      {[[40, 40], [120, 68], [228, 40]].map(([x, width]) => (
        <rect key={x} x={x} y={98} width={width} height={14} fill={PLASMA} />
      ))}
      <rect x={40} y={152} width={228} height={22} fill={SILICON} stroke={SILICON_DARK} />
      <Label x={154} y={94} anchor="middle">PR 마스크</Label>
      <text x={154} y={135} fontSize={11} textAnchor="middle" fill="#191919">산화막</text>
      <Label x={32} y={42}>BOE 용액</Label>
      <path d="M186 122L172 64" stroke="var(--muted)" strokeWidth={0.8} strokeDasharray="2 2" />
      <Label x={150} y={58} strong>{`언더컷 ${undercut.text}`}</Label>
      {[
        { name: "약액 온도", value: read("chemical_temp").text },
        { name: "HF 농도", value: read("chemical_conc").text },
        { name: "담금 시간", value: read("dip_time").text },
        { name: "순환 유량", value: read("flow_rate").text },
      ].map(({ name, value }, i) => (
        <g key={name}>
          <Label x={292} y={34 + i * 42}>{name}</Label>
          <Label x={292} y={49 + i * 42} strong>{value}</Label>
        </g>
      ))}
    </>
  );
}

/** 패드가 남은 구리를 갈아 낸다. 넓은 배선은 가운데가(디싱), 촘촘한 곳은 절연막까지(에로전) 파인다. */
function Cmp({ read }: SceneProps) {
  const dish = read("dishing").share * 11;
  const erode = read("erosion").share * 7;
  const excess = 16;
  const lowered = TOP + erode;
  // 촘촘한 배선 구역(x 164~256)만 표면이 낮다.
  const dielectric = `M24 ${TOP}H52V${FLOOR}H116V${TOP}H150L164 ${lowered}V${FLOOR}H184V${lowered}H200V${FLOOR}H220V${lowered}H236V${FLOOR}H256V${lowered}L270 ${TOP}H284V182H24Z`;
  return (
    <>
      <g className="anim-sink" style={css({ "--dy": `${excess * 0.9}px` })}>
        <g className="anim-shift" style={css({ "--dx": "14px", "--time": "0.7s" })}>
          <path d="M147 0V34" stroke="var(--muted)" strokeWidth={10} />
          <rect x={26} y={32} width={242} height={26} rx={4} fill={METAL} />
          <rect x={26} y={58} width={242} height={TOP - excess - 58} fill="var(--muted)" />
          <path d="M40 74h214" stroke="var(--surface)" strokeWidth={5} strokeDasharray="10 8" />
        </g>
      </g>
      <Label x={292} y={48}>회전 헤드</Label>
      <Label x={292} y={74}>연마 패드</Label>
      <Drops xs={[8, 16, 288]} y={50} distance={40} color={GAS_B} />
      <rect x={24} y={TOP - excess} width={260} height={excess} fill={COPPER} className="anim-wear" style={css({ "--origin": `0 ${TOP}px` })} />
      {LINES.map(([a, b], i) =>
        i === 0 ? (
          <path key={a} d={`M${a} ${TOP}Q${(a + b) / 2} ${(TOP + dish * 2).toFixed(1)} ${b} ${TOP}V${FLOOR}H${a}Z`} fill={COPPER} />
        ) : (
          <rect key={a} x={a} y={lowered} width={b - a} height={FLOOR - lowered} fill={COPPER} />
        ),
      )}
      <Dielectric d={dielectric} />
      {/* 연마하면서 파이는 부분은 구리층과 함께 사라진다. */}
      <path
        d={`M52 ${TOP}Q84 ${(TOP + dish * 2).toFixed(1)} 116 ${TOP}Z`} fill={COPPER}
        className="anim-wear" style={css({ "--origin": `0 ${(TOP + dish).toFixed(1)}px` })}
      />
      <g className="anim-wear" style={css({ "--origin": `0 ${lowered}px` })}>
        <path d={`M150 ${TOP}H270L256 ${lowered}H164Z`} fill={SILICON} />
        {LINES.slice(1).map(([a, b]) => (
          <rect key={a} x={a} y={TOP} width={b - a} height={erode} fill={COPPER} />
        ))}
      </g>
      <path d={`M24 ${TOP}H284`} stroke="var(--ink)" strokeWidth={0.8} strokeDasharray="4 3" />
      <text x={84} y={134} fontSize={11} fontWeight={600} textAnchor="middle" fill="#191919">디싱</text>
      <Label x={210} y={174} anchor="middle" strong>에로전</Label>
      <Label x={292} y={100}>목표 높이</Label>
    </>
  );
}

const SCENES: Record<string, { label: string; Scene: (props: SceneProps) => React.ReactNode }> = {
  pvd: { label: "이온이 금속 타깃을 때려 나온 입자가 웨이퍼에 쌓이는 모습", Scene: Pvd },
  cvd: { label: "가스가 뜨거운 웨이퍼 위에서 반응해 막이 되는 모습", Scene: Cvd },
  ald: { label: "두 가스를 번갈아 넣어 막을 한 층씩 쌓는 모습", Scene: Ald },
  implant: { label: "이온을 만들고 골라 가속해 웨이퍼에 넣은 뒤 열처리하는 모습", Scene: Implant },
  barrier: { label: "배선 홈에 배리어막과 씨앗층을 입히는 모습", Scene: Barrier },
  ecd: { label: "전기 도금으로 배선 홈을 구리로 채우는 모습", Scene: Plating },
  wet: { label: "용액에 담근 산화막이 옆으로도 녹아 언더컷이 생기는 모습", Scene: WetEtch },
  cmp: { label: "홈 위에 남은 구리를 연마해 배선만 남기는 모습", Scene: Cmp },
};

/** values는 항목별 마지막 측정값이다. running이 아니면 멈춘 그림으로 보인다. */
export function FilmScene({
  step,
  values,
  running,
}: {
  step: FilmStep;
  values: Record<string, number | undefined>;
  running: boolean;
}) {
  const id = useId();
  const { label, Scene } = SCENES[step.id];
  const metrics: Metric[] = [...step.quality, ...step.inputs];
  const read = (metric: string) =>
    toReading(metrics.find((m) => m.id === metric)!, values[metric]);
  const summary = step.key
    .map((key) => `${read(key).metric.name} ${read(key).text}`)
    .join(", ");
  return (
    <figure className="flex min-h-0 min-w-0 flex-1 flex-col gap-1">
      <svg
        viewBox="0 0 360 194"
        role="img"
        aria-label={`${label}${running ? "" : " (멈춤)"}. ${summary}`}
        data-running={running}
        className="step-animation min-h-0 w-full flex-1"
      >
        <Scene id={id} read={read} />
      </svg>
      <figcaption className="flex flex-wrap justify-between gap-x-3 text-[11px] text-muted">
        <span>{running ? "가동 중 · 마지막 측정값 기준" : "가동 중인 장비가 없어 멈춤"}</span>
        <span>크기와 차이는 과장해서 표시</span>
      </figcaption>
    </figure>
  );
}
