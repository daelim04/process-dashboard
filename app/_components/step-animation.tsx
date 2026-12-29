// 웨이퍼 제조 단계별 작업 모습. 움직임(anim-*)은 globals.css에 있다.

import { useId } from "react";
import type { WaferStepId } from "../_lib/detail/metrics";

const SILICON = "var(--seq-2)";
const SILICON_DARK = "var(--seq-3)";
const METAL = "var(--axis)";
const HOT = "var(--series-2)";
const WATER = "var(--accent)";

/** 움직임의 거리·시간·회전축을 CSS 변수로 넘긴다. */
const move = (values: Record<string, string>) => values as React.CSSProperties;

function Drops({ xs, y, distance, color = WATER }: { xs: number[]; y: number; distance: number; color?: string }) {
  return xs.map((x, i) => (
    <path
      key={x}
      d={`M${x} ${y}v3.5`}
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      className="anim-fall"
      style={move({ "--dy": `${distance}px`, "--delay": `${-i * 0.35}s` })}
    />
  ));
}

/** 도가니의 용융 실리콘에서 결정이 돌면서 올라온다. */
function Ingot({ id }: { id: string }) {
  return (
    <>
      <clipPath id={`${id}-melt`}>
        <rect x={0} y={0} width={80} height={43} />
      </clipPath>
      <clipPath id={`${id}-body`}>
        <path d="M38 12h4l8 9v40H30V21Z" />
      </clipPath>
      <g clipPath={`url(#${id}-melt)`}>
        <g className="anim-shift" style={move({ "--dy": "-11px", "--time": "7s" })}>
          <path d="M40-12v26" stroke={METAL} strokeWidth={2} />
          <path d="M38 12h4l8 9v40H30V21Z" fill={SILICON} />
          <g clipPath={`url(#${id}-body)`}>
            <g className="anim-loop" style={move({ "--dx": "10px", "--time": "1.6s" })}>
              {[16, 26, 36, 46].map((x) => (
                <rect key={x} x={x} y={10} width={3.5} height={52} fill={SILICON_DARK} opacity={0.7} />
              ))}
            </g>
          </g>
        </g>
      </g>
      <path d="M17 43h46v5q0 11-11 11H28q-11 0-11-11Z" fill={HOT} />
      <path d="M14 34v14q0 14 14 14h24q14 0 14-14V34" fill="none" stroke={METAL} strokeWidth={3} />
      {[38, 46, 54].flatMap((y, i) =>
        [7, 73].map((x) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={2.5} fill={HOT} className="anim-blink" style={move({ "--delay": `${-i * 0.4}s` })} />
        )),
      )}
    </>
  );
}

/** 달리는 와이어가 잉곳을 얇게 자른다. */
function Slice({ id }: { id: string }) {
  const wires = [22, 30, 38, 46, 54];
  return (
    <>
      <clipPath id={`${id}-block`}>
        <rect x={12} y={16} width={52} height={32} rx={4} />
      </clipPath>
      <rect x={12} y={8} width={52} height={6} rx={1} fill={METAL} />
      <rect x={12} y={16} width={52} height={32} rx={4} fill={SILICON} />
      <g clipPath={`url(#${id}-block)`}>
        {wires.map((x) => (
          <rect key={x} x={x - 1} y={16} width={2} height={32} fill="var(--surface)" className="anim-cut" />
        ))}
      </g>
      {wires.map((x) => (
        <path key={x} d={`M${x} 4v56`} stroke="var(--ink)" strokeWidth={0.9} strokeDasharray="4 2" className="anim-wire" />
      ))}
      <Drops xs={[18, 34, 50, 60]} y={49} distance={10} />
    </>
  );
}

/** 도는 웨이퍼의 가장자리에 숫돌을 대고 간다. */
function Edge() {
  return (
    <>
      <g className="anim-spin" style={move({ "--origin": "31px 33px", "--time": "6s" })}>
        <circle cx={31} cy={33} r={24} fill={SILICON} stroke={SILICON_DARK} strokeWidth={2} />
        <path d="M28 57l3-5 3 5Z" fill="var(--surface)" />
        <path d="M17 24l12-9M20 32 35 20" stroke="var(--surface)" strokeWidth={1.5} opacity={0.7} />
      </g>
      <g className="anim-spin" style={move({ "--origin": "66px 33px", "--time": "1.2s" })}>
        <circle cx={66} cy={33} r={10} fill={METAL} stroke="var(--muted)" strokeWidth={2} strokeDasharray="3 2" />
        <path d="M66 26v14M59 33h14" stroke="var(--muted)" strokeWidth={1.5} />
      </g>
      {["M56 27l5-10", "M57 30l-2-13", "M57 38l4 11"].map((d, i) => (
        <path key={d} d={d} stroke={HOT} strokeWidth={1.8} strokeLinecap="round" className="anim-blink" style={move({ "--time": "0.6s", "--delay": `${-i * 0.2}s` })} />
      ))}
    </>
  );
}

/** 위아래 정반이 엇갈려 움직이며 손상층을 없앤다. */
function Lap() {
  return (
    <>
      <g className="anim-shift" style={move({ "--dx": "8px", "--time": "1.4s" })}>
        <rect x={8} y={12} width={56} height={11} rx={2} fill={METAL} />
        <path d="M16 23v-5M26 23v-5M36 23v-5M46 23v-5M56 23v-5" stroke="var(--muted)" />
      </g>
      <rect x={14} y={29} width={52} height={8} fill={SILICON} />
      <rect x={14} y={25} width={52} height={4} fill={HOT} className="anim-wear" style={move({ "--origin": "40px 29px" })} />
      <rect x={14} y={37} width={52} height={4} fill={HOT} className="anim-wear" style={move({ "--origin": "40px 37px" })} />
      <g className="anim-shift" style={move({ "--dx": "-8px", "--time": "1.4s" })}>
        <rect x={16} y={43} width={56} height={11} rx={2} fill={METAL} />
        <path d="M24 43v5M34 43v5M44 43v5M54 43v5M64 43v5" stroke="var(--muted)" />
      </g>
      <Drops xs={[4, 76]} y={24} distance={28} />
    </>
  );
}

/** 도는 패드에 헤드로 웨이퍼를 누르고 슬러리를 흘린다. */
function Polish() {
  return (
    <>
      <path d="M8 47v6c0 5 14 9 32 9s32-4 32-9v-6" fill={METAL} />
      <ellipse cx={40} cy={47} rx={32} ry={10} fill="var(--grid)" stroke={METAL} strokeWidth={1.5} />
      <ellipse cx={40} cy={47} rx={25} ry={7} fill="none" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="8 6" className="anim-wire" style={move({ "--dash": "-14" })} />
      <g className="anim-shift" style={move({ "--dy": "-2px", "--time": "1.6s" })}>
        <path d="M48 4v20" stroke="var(--muted)" strokeWidth={4} />
        <rect x={32} y={24} width={32} height={12} rx={3} fill={METAL} />
        <path d="M36 27v6M44 27v6M52 27v6M60 27v6" stroke="var(--muted)" />
        <rect x={34} y={37} width={28} height={4} rx={1} fill={SILICON_DARK} />
      </g>
      <path d="M4 12h16v8" fill="none" stroke="var(--muted)" strokeWidth={3} />
      <Drops xs={[20]} y={24} distance={18} color="var(--series-3)" />
    </>
  );
}

/** 물을 뿌려 씻고 빛으로 표면을 훑어 검사한다. */
function Clean() {
  return (
    <>
      <rect x={18} y={4} width={44} height={6} rx={2} fill={METAL} />
      <Drops xs={[24, 32, 40, 48, 56]} y={12} distance={20} />
      <ellipse cx={40} cy={46} rx={32} ry={13} fill={SILICON} stroke={SILICON_DARK} strokeWidth={1.5} />
      {[[24, 44], [38, 52], [50, 42], [57, 49]].map(([cx, cy], i) => (
        <circle key={cx} cx={cx} cy={cy} r={1.8} fill="var(--ink)" className="anim-blink" style={move({ "--time": "3s", "--delay": `${-i * 0.7}s` })} />
      ))}
      <path d="M12 32v28" stroke="var(--series-6)" strokeWidth={2.5} className="anim-shift" style={move({ "--dx": "56px", "--time": "2.4s" })} />
    </>
  );
}

const SCENES: Record<WaferStepId, { label: string; Scene: (props: { id: string }) => React.ReactNode }> = {
  ingot: { label: "용융 실리콘에서 결정을 돌리며 끌어올리는 모습", Scene: Ingot },
  slice: { label: "와이어로 잉곳을 얇게 자르는 모습", Scene: Slice },
  edge: { label: "숫돌로 웨이퍼 가장자리를 가는 모습", Scene: Edge },
  lap: { label: "정반으로 표면의 손상층을 없애는 모습", Scene: Lap },
  polish: { label: "패드와 슬러리로 표면을 연마하는 모습", Scene: Polish },
  clean: { label: "웨이퍼를 씻고 표면을 검사하는 모습", Scene: Clean },
};

/** running이 아니면 멈춘 그림으로 보인다. */
export function StepAnimation({
  step,
  running,
  className = "",
}: {
  step: WaferStepId;
  running: boolean;
  className?: string;
}) {
  const { label, Scene } = SCENES[step];
  return (
    <svg
      viewBox="0 0 80 64"
      role="img"
      aria-label={`${label}${running ? "" : " (멈춤)"}`}
      data-running={running}
      className={`step-animation ${running ? "" : "opacity-50"} ${className}`}
    >
      <Scene id={useId()} />
    </svg>
  );
}
