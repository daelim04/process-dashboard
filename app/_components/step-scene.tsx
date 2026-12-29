// 웨이퍼 세부 단계 화면의 큰 애니메이션. 측정값과 Lot 진행률에 따라 모습이 달라진다.
// 관리 범위 안의 차이는 매우 작아서 눈에 보이도록 과장한다. 움직임(anim-*)은 globals.css에 있다.

import { useId } from "react";
import { WAFER_STEPS, type Metric, type WaferStepId } from "../_lib/detail/metrics";

const SILICON = "var(--seq-2)";
const SILICON_DARK = "var(--seq-3)";
const METAL = "var(--axis)";
const HOT = "var(--series-2)";
const WATER = "var(--accent)";

/** 오른쪽 설명 칸의 왼쪽·오른쪽 끝 */
const LEFT = 216;
const RIGHT = 345;

export const css = (values: Record<string, string>) => values as React.CSSProperties;
const seconds = (value: number) => `${value.toFixed(3)}s`;

export type Reading = {
  metric: Metric;
  /** 측정값이 없으면 기준값으로 그리고 글자는 "–"로 쓴다. */
  value: number;
  text: string;
  /** 기준값이면 0, 관리한계면 ±1 */
  offset: number;
  /** 상한 대비 비율(0~1.3) */
  share: number;
};
type SceneProps = {
  id: string;
  read: (metric: string) => Reading;
  /** 현재 Lot 진행률(0~1). 실시간 값이 없으면 null이고 작업을 반복해서 보여준다. */
  progress: number | null;
};

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function toReading(metric: Metric, value: number | undefined): Reading {
  const shown = value ?? metric.center;
  return {
    metric,
    value: shown,
    text: value === undefined ? "–" : `${value.toFixed(metric.digits)} ${metric.unit}`,
    offset: clamp((shown - metric.center) / (3 * metric.sigma), -1.3, 1.3),
    share: clamp(shown / (metric.center + 3 * metric.sigma), 0, 1.3),
  };
}

/** 항목 이름과 값 한 줄 */
function Row({ y, reading, mark }: { y: number; reading: Reading; mark?: React.ReactNode }) {
  return (
    <>
      {mark}
      <text x={mark ? LEFT + 13 : LEFT} y={y} fontSize={11} fill="var(--muted)">
        {reading.metric.name}
      </text>
      <text x={RIGHT} y={y} fontSize={12} fontWeight={600} textAnchor="end" fill="var(--ink)">
        {reading.text}
      </text>
    </>
  );
}

const Caption = ({ y, children }: { y: number; children: string }) => (
  <text x={LEFT} y={y} fontSize={10} fill="var(--muted)">
    {children}
  </text>
);

/** 그림의 한 지점과 오른쪽 설명을 잇는 선 */
const Leader = ({ d }: { d: string }) => (
  <path d={d} fill="none" stroke="var(--muted)" strokeWidth={0.8} strokeDasharray="2 2" />
);

export function Drops({ xs, y, distance, color = WATER }: { xs: number[]; y: number; distance: number; color?: string }) {
  return xs.map((x, i) => (
    <path
      key={x}
      d={`M${x} ${y}v6`}
      stroke={color}
      strokeWidth={2.5}
      strokeLinecap="round"
      className="anim-fall"
      style={css({ "--dy": `${distance}px`, "--delay": `${-((i * 0.35) % 1.2)}s` })}
    />
  ));
}

/** 결정이 측정된 회전 속도로 돌며 올라오고, Lot이 진행될수록 길어진다. */
function Ingot({ id, read, progress }: SceneProps) {
  const temp = read("melt_temp");
  const pull = read("pull_speed");
  const rotation = read("rotation");
  const turn = 60 / Math.max(1, rotation.value);
  const body = "M103 0h10l19 17v150H84V17Z";
  const grow =
    progress === null
      ? { className: "anim-shift", style: css({ "--dy": "-14px", "--time": "7s" }) }
      : { className: "scene-follow", style: { transform: `translateY(${-progress * 66}px)` } };
  // 뜨거울수록 붉게, 식을수록 노랗게
  const tint = temp.offset >= 0 ? "var(--bad-ink)" : "var(--series-4)";
  return (
    <>
      <clipPath id={`${id}-air`}>
        <rect width={200} height={122} />
      </clipPath>
      <clipPath id={`${id}-body`}>
        <path d={body} />
      </clipPath>
      <clipPath id={`${id}-pull`}>
        <rect x={152} y={24} width={16} height={56} />
      </clipPath>
      <g clipPath={`url(#${id}-air)`}>
        <g {...grow}>
          <g transform="translate(0 104)">
            <path d="M108-140V2" stroke={METAL} strokeWidth={4} />
            <path d={body} fill={SILICON} />
            <g clipPath={`url(#${id}-body)`}>
              {/* 겉면의 줄무늬 8개가 한 바퀴다. */}
              <g className="anim-loop" style={css({ "--dx": "12px", "--time": seconds(turn / 8) })}>
                {[70, 82, 94, 106, 118].map((x) => (
                  <rect key={x} x={x} width={4} height={170} fill={SILICON_DARK} opacity={0.7} />
                ))}
              </g>
            </g>
          </g>
        </g>
      </g>
      <ellipse
        cx={108} cy={18} rx={22} ry={6} fill="none" stroke="var(--ink)" strokeWidth={1.8}
        pathLength={72} strokeDasharray="54 18" className="anim-wire"
        style={css({ "--dash": "-72", "--time": seconds(turn) })}
      />
      <path d="M48 122h120v14q0 32-32 32H80q-32 0-32-32Z" fill={`color-mix(in oklab, ${tint} ${Math.round(Math.abs(temp.offset) * 60)}%, ${HOT})`} className="scene-follow" />
      <path d="M42 102v36q0 36 36 36h60q36 0 36-36v-36" fill="none" stroke={METAL} strokeWidth={6} />
      {[112, 130, 148].flatMap((y, i) =>
        [27, 189].map((x) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={5} fill={HOT} className="anim-blink" style={css({ "--delay": `${-i * 0.4}s` })} />
        )),
      )}
      <g clipPath={`url(#${id}-pull)`}>
        <g className="anim-loop" style={css({ "--dy": "-14px", "--time": seconds(1.2 / Math.max(0.1, pull.value)) })}>
          {[34, 48, 62, 76, 90].map((y) => (
            <path key={y} d={`M154 ${y}l6-6 6 6`} fill="none" stroke={WATER} strokeWidth={2.5} strokeLinecap="round" />
          ))}
        </g>
      </g>
      <Leader d={`M132 18H${LEFT - 6}`} />
      <Leader d={`M171 56H${LEFT - 6}`} />
      <Leader d={`M140 144H${LEFT - 6}`} />
      <Row y={22} reading={rotation} />
      <Caption y={36}>실제 회전 속도로 움직임</Caption>
      <Row y={60} reading={pull} />
      <Row y={148} reading={temp} />
    </>
  );
}

/** Lot 진행률만큼 와이어가 파고들고, 오른쪽 단면의 두께와 휨은 측정값을 따른다. */
function Slice({ id, read, progress }: SceneProps) {
  const thickness = read("slice_thickness");
  const warp = read("warp");
  const wires = [38, 56, 74, 92, 110, 128, 146, 164];
  const cut =
    progress === null
      ? { className: "anim-cut", style: css({ "--origin": "0 44px" }) }
      : {
          className: "scene-follow",
          style: { transform: `scaleY(${progress})`, transformOrigin: "0 44px" },
        };
  const bend = warp.share * 34;
  const height = 14 + thickness.offset * 6;
  const top = 74 - height / 2;
  const bottom = 74 + height / 2;
  return (
    <>
      <clipPath id={`${id}-block`}>
        <rect x={18} y={44} width={166} height={96} rx={8} />
      </clipPath>
      <rect x={18} y={26} width={166} height={16} rx={2} fill={METAL} />
      <rect x={18} y={44} width={166} height={96} rx={8} fill={SILICON} />
      <g clipPath={`url(#${id}-block)`}>
        {wires.map((x) => (
          <rect key={x} x={x - 2} y={44} width={4} height={96} fill="var(--surface)" {...cut} />
        ))}
      </g>
      {wires.map((x) => (
        <path key={x} d={`M${x} 12v156`} stroke="var(--ink)" strokeWidth={1.4} strokeDasharray="8 4" className="anim-wire" />
      ))}
      <Drops xs={[28, 65, 101, 137, 176]} y={144} distance={24} />
      <Caption y={22}>잘린 웨이퍼 옆모습</Caption>
      <path d={`M${LEFT} ${bottom}H${RIGHT - 16}`} stroke="var(--muted)" strokeDasharray="3 3" />
      <path
        d={`M${LEFT} ${top}Q${(LEFT + RIGHT - 16) / 2} ${top - bend} ${RIGHT - 16} ${top}V${bottom}Q${(LEFT + RIGHT - 16) / 2} ${bottom - bend} ${LEFT} ${bottom}Z`}
        fill={SILICON} stroke={SILICON_DARK} strokeWidth={1.5}
      />
      <path d={`M${RIGHT - 10} ${top}h8M${RIGHT - 10} ${bottom}h8M${RIGHT - 6} ${top}V${bottom}`} stroke="var(--ink)" />
      <Row y={122} reading={thickness} />
      <Row y={146} reading={warp} />
    </>
  );
}

/** 연마된 둘레를 진행률로, 확대한 가장자리의 위치를 직경으로 보여준다. */
function Edge({ id, read, progress }: SceneProps) {
  const diameter = read("diameter");
  const center = 284;
  const shift = diameter.offset * 34;
  return (
    <>
      <g className="anim-spin" style={css({ "--origin": "84px 95px", "--time": "8s" })}>
        <circle cx={84} cy={95} r={62} fill={SILICON} stroke={SILICON_DARK} strokeWidth={3} />
        <path d="M78 157l6-10 6 10Z" fill="var(--surface)" />
        <path d="M48 72l30-24M56 92 96 58" stroke="var(--surface)" strokeWidth={3} opacity={0.7} />
      </g>
      {progress !== null && (
        <circle
          cx={84} cy={95} r={70} fill="none" stroke={WATER} strokeWidth={4} strokeLinecap="round"
          pathLength={100} strokeDasharray={`${(progress * 100).toFixed(1)} 100`} transform="rotate(-90 84 95)"
          className="scene-follow"
        />
      )}
      <g className="anim-spin" style={css({ "--origin": "174px 95px", "--time": "1.2s" })}>
        <circle cx={174} cy={95} r={22} fill={METAL} stroke="var(--muted)" strokeWidth={4} strokeDasharray="6 4" />
        <path d="M174 80v30M159 95h30" stroke="var(--muted)" strokeWidth={2.5} />
      </g>
      {["M150 84l7-20", "M151 90l-1-30", "M151 104l7 22"].map((d, i) => (
        <path key={d} d={d} stroke={HOT} strokeWidth={3} strokeLinecap="round" className="anim-blink" style={css({ "--time": "0.6s", "--delay": `${-i * 0.2}s` })} />
      ))}
      <Caption y={22}>가장자리 확대</Caption>
      <clipPath id={`${id}-zoom`}>
        <rect x={LEFT} y={40} width={RIGHT - LEFT} height={60} />
      </clipPath>
      <g clipPath={`url(#${id}-zoom)`}>
        <path
          d={`M${LEFT - 60} 50H${center - 14}q14 4 14 20t-14 20H${LEFT - 60}Z`}
          fill={SILICON} stroke={SILICON_DARK} strokeWidth={1.5}
          className="scene-follow" style={{ transform: `translateX(${shift.toFixed(2)}px)` }}
        />
      </g>
      {[["LCL", -34], ["기준", 0], ["UCL", 34]].map(([label, dx]) => (
        <g key={label}>
          <path d={`M${center + Number(dx)} 38V104`} stroke="var(--ink)" strokeWidth={dx === 0 ? 1.2 : 1} strokeDasharray={dx === 0 ? undefined : "4 3"} />
          <text x={center + Number(dx)} y={117} fontSize={10} textAnchor="middle" fill="var(--muted)">{label}</text>
        </g>
      ))}
      <Row y={146} reading={diameter} />
    </>
  );
}

/** 정반이 엇갈려 움직이며 손상층이 진행률만큼 얇아진다. */
function Lap({ read, progress }: SceneProps) {
  const removal = read("removal");
  const layer = (origin: string) =>
    progress === null
      ? { className: "anim-wear", style: css({ "--origin": origin }) }
      : {
          className: "scene-follow",
          style: { transform: `scaleY(${1 - progress})`, transformOrigin: origin },
        };
  const press = (sign: number) =>
    progress === null
      ? {}
      : { className: "scene-follow", style: { transform: `translateY(${sign * progress * 12}px)` } };
  const removed = 11 + removal.offset * 6;
  return (
    <>
      <g {...press(1)}>
        <g className="anim-shift" style={css({ "--dx": "18px", "--time": "1.4s" })}>
          <rect x={14} y={28} width={156} height={30} rx={4} fill={METAL} />
          <path d="M34 58V44M60 58V44M86 58V44M112 58V44M138 58V44" stroke="var(--muted)" strokeWidth={2} />
        </g>
      </g>
      <rect x={30} y={72} width={140} height={34} fill={SILICON} />
      <rect x={30} y={60} width={140} height={12} fill={HOT} {...layer("100px 72px")} />
      <rect x={30} y={106} width={140} height={12} fill={HOT} {...layer("100px 106px")} />
      <g {...press(-1)}>
        <g className="anim-shift" style={css({ "--dx": "-18px", "--time": "1.4s" })}>
          <rect x={30} y={120} width={156} height={30} rx={4} fill={METAL} />
          <path d="M50 120v14M76 120v14M102 120v14M128 120v14M154 120v14" stroke="var(--muted)" strokeWidth={2} />
        </g>
      </g>
      <Drops xs={[8, 194]} y={56} distance={56} />
      <Caption y={22}>제거 전(점선)과 제거 후</Caption>
      <rect x={LEFT} y={36} width={100} height={64} fill="none" stroke={HOT} strokeWidth={1.5} strokeDasharray="4 3" />
      <rect
        x={LEFT} y={36} width={100} height={64} fill={SILICON} stroke={SILICON_DARK}
        className="scene-follow"
        style={{ transform: `scaleY(${(1 - (2 * removed) / 64).toFixed(3)})`, transformOrigin: `${LEFT}px 68px` }}
      />
      <path d={`M${LEFT + 106} 36h10M${LEFT + 106} ${36 + removed}h10M${LEFT + 111} 36v${removed}`} stroke="var(--ink)" />
      <Row y={126} reading={removal} />
      <rect x={LEFT} y={140} width={10} height={10} fill={HOT} />
      <text x={LEFT + 15} y={149} fontSize={11} fill="var(--muted)">손상층</text>
    </>
  );
}

/** 압력은 화살표 길이, 시간은 시계, 두께 편차와 거칠기는 표면 단면으로 보여준다. */
function Polish({ read, progress }: SceneProps) {
  const pressure = read("polish_pressure");
  const time = read("polish_time");
  const ttv = read("ttv");
  const roughness = read("roughness");
  const arrow = 18 + pressure.offset * 10;
  const width = RIGHT - LEFT;
  const wave = Array.from({ length: 44 }, (_, i) => {
    const x = LEFT + (i / 43) * width;
    const y = 104 - (i / 43) * ttv.share * 14 + Math.sin(i * 2.4) * roughness.share * 3.5;
    return `L${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("");
  return (
    <>
      <path d="M12 134v14c0 14 38 25 86 25s86-11 86-25v-14" fill={METAL} />
      <ellipse cx={98} cy={134} rx={86} ry={27} fill="var(--grid)" stroke={METAL} strokeWidth={2} />
      <ellipse cx={98} cy={134} rx={68} ry={19} fill="none" stroke="var(--muted)" strokeWidth={3} pathLength={140} strokeDasharray="8 6" className="anim-wire" style={css({ "--dash": "-14" })} />
      <g className="anim-shift" style={css({ "--dy": "-3px", "--time": "1.6s" })}>
        <path d="M122 10v66" stroke="var(--muted)" strokeWidth={10} />
        <rect x={78} y={76} width={88} height={32} rx={6} fill={METAL} />
        <path d="M90 84v16M106 84v16M138 84v16M154 84v16" stroke="var(--muted)" strokeWidth={2} />
        <rect x={82} y={110} width={80} height={9} rx={2} fill={SILICON_DARK} />
      </g>
      {[90, 154].map((x) => (
        <path
          key={x}
          d={`M${x} ${(70 - arrow).toFixed(1)}V69m-5-6 5 6 5-6`}
          fill="none" stroke={WATER} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
        />
      ))}
      <path d="M10 40h34v18" fill="none" stroke="var(--muted)" strokeWidth={6} />
      <Drops xs={[44]} y={64} distance={58} color="var(--series-3)" />
      <Leader d={`M162 56L176 18H${LEFT - 6}`} />
      <Row y={22} reading={pressure} />
      <Row y={46} reading={time} />
      <circle cx={LEFT - 14} cy={42} r={8} fill="none" stroke="var(--grid)" strokeWidth={4} />
      <circle
        cx={LEFT - 14} cy={42} r={8} fill="none" stroke={WATER} strokeWidth={4} pathLength={100}
        strokeDasharray={`${((progress ?? 0) * 100).toFixed(1)} 100`} transform={`rotate(-90 ${LEFT - 14} 42)`}
        className="scene-follow"
      />
      <Caption y={76}>표면 단면 확대</Caption>
      <path d={`M${LEFT} 122V104${wave}V122Z`} fill={SILICON} />
      <path d={`M${LEFT} 104${wave}`} fill="none" stroke={SILICON_DARK} strokeWidth={1.8} />
      <Row y={144} reading={ttv} />
      <Row y={166} reading={roughness} />
    </>
  );
}

/** 난수 없이 웨이퍼 위에 고르게 흩어 놓는다. 실제 검출 위치는 아니다. */
function scatter(count: number, offset: number) {
  return Array.from({ length: Math.min(60, Math.max(0, Math.round(count))) }, (_, i) => {
    const angle = 2 * Math.PI * (((i + offset) * 0.75488) % 1);
    const radius = 58 * Math.sqrt(((i + offset) * 0.56984) % 1);
    return [98 + radius * Math.cos(angle), 104 + radius * Math.sin(angle)].map((n) => Number(n.toFixed(1)));
  });
}

const particlePath = (x: number, y: number) => `M${x - 3} ${y - 3}l6 6m0-6l-6 6`;

/** 측정된 개수만큼 파티클과 결함을 표시하고 빛으로 훑는다. */
function Clean({ read }: SceneProps) {
  const thickness = read("thickness");
  const particles = read("particles");
  const defects = read("defects");
  const counted = (reading: Reading) => (reading.text === "–" ? 0 : reading.value);
  const height = 14 + thickness.offset * 6;
  return (
    <>
      <rect x={42} y={4} width={112} height={10} rx={3} fill={METAL} />
      <circle cx={98} cy={104} r={68} fill={SILICON} stroke={SILICON_DARK} strokeWidth={2} />
      <path d="M92 172l6-9 6 9Z" fill="var(--surface)" />
      {scatter(counted(particles), 1).map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={2.8} fill="var(--ink)" />
      ))}
      {scatter(counted(defects), 40).map(([x, y]) => (
        <path key={`${x}-${y}`} d={particlePath(x, y)} stroke="var(--bad-ink)" strokeWidth={2.2} strokeLinecap="round" />
      ))}
      <Drops xs={[52, 70, 88, 106, 124, 142]} y={18} distance={36} />
      <path d="M26 34v140" stroke="var(--series-6)" strokeWidth={4} opacity={0.8} className="anim-shift" style={css({ "--dx": "144px", "--time": "2.8s" })} />
      <Caption y={22}>웨이퍼 옆모습</Caption>
      <rect x={LEFT} y={46 - height / 2} width={104} height={height} rx={2} fill={SILICON} stroke={SILICON_DARK} />
      <path d={`M${LEFT + 109} ${46 - height / 2}h10M${LEFT + 109} ${46 + height / 2}h10M${LEFT + 114} ${46 - height / 2}v${height}`} stroke="var(--ink)" />
      <Row y={78} reading={thickness} />
      <Row y={116} reading={particles} mark={<circle cx={LEFT + 4} cy={112} r={3.2} fill="var(--ink)" />} />
      <Row y={140} reading={defects} mark={<path d={particlePath(LEFT + 4, 136)} stroke="var(--bad-ink)" strokeWidth={2.2} strokeLinecap="round" />} />
      <Caption y={160}>점 개수는 측정값, 위치는 예시</Caption>
    </>
  );
}

const SCENES: Record<WaferStepId, { label: string; Scene: (props: SceneProps) => React.ReactNode }> = {
  ingot: { label: "용융 실리콘에서 결정을 돌리며 끌어올리는 모습", Scene: Ingot },
  slice: { label: "와이어로 잉곳을 얇게 자르는 모습", Scene: Slice },
  edge: { label: "숫돌로 웨이퍼 가장자리를 가는 모습", Scene: Edge },
  lap: { label: "정반으로 표면의 손상층을 없애는 모습", Scene: Lap },
  polish: { label: "패드와 슬러리로 표면을 연마하는 모습", Scene: Polish },
  clean: { label: "웨이퍼를 씻고 표면을 검사하는 모습", Scene: Clean },
};

/** values는 항목별 측정값이다. running이 아니면 멈춘 그림으로 보인다. */
export function StepScene({
  step,
  values,
  running,
  job,
}: {
  step: WaferStepId;
  values: Record<string, number | undefined>;
  running: boolean;
  /** 실시간으로 처리 중인 Lot */
  job?: { tool: string; lot: number; progress: number };
}) {
  const id = useId();
  const { label, Scene } = SCENES[step];
  const metrics: readonly Metric[] = WAFER_STEPS.find((s) => s.id === step)!.metrics;
  const read = (metric: string) =>
    toReading(metrics.find((m) => m.id === metric)!, values[metric]);
  const summary = metrics.map((m) => `${m.name} ${toReading(m, values[m.id]).text}`).join(", ");
  return (
    <figure className="flex min-h-0 min-w-0 flex-col gap-1">
      <svg
        viewBox="0 0 350 180"
        role="img"
        aria-label={`${label}${running ? "" : " (멈춤)"}. ${summary}`}
        data-running={running}
        className="step-animation min-h-0 w-full flex-1"
      >
        {/* 새 Lot이 들어오면 되감지 않고 처음부터 그린다. */}
        <Scene key={job?.lot} id={id} read={read} progress={job ? clamp(job.progress / 100, 0, 1) : null} />
      </svg>
      <figcaption className="flex flex-wrap justify-between gap-x-3 text-[11px] text-muted tabular-nums">
        <span>
          {!running
            ? "가동 중인 장비가 없어 멈춤"
            : job
              ? `${job.tool} · Lot ${job.lot} · ${Math.floor(job.progress)}% 진행`
              : "가동 중"}
        </span>
        <span>크기와 차이는 과장해서 표시</span>
      </figcaption>
    </figure>
  );
}
