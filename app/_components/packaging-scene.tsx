// 패키징 화면의 큰 애니메이션. 움직임(anim-*)은 globals.css에 있다.

import type { Metric, PackagingStep, PackagingStepId } from "../_lib/detail/metrics";
import { Label } from "./eds-scene";
import { css, toReading, type Reading } from "./step-scene";

const SILICON = "var(--seq-2)";
const SILICON_DARK = "var(--seq-3)";
const METAL = "var(--axis)";
const BOARD = "var(--series-3)";
const WIRE = "var(--series-4)";

type Read = (metric: string) => Reading;

/** 아래쪽에 "이름 값"을 적는다. */
function Value({ x, y, name, read }: { x: number; y: number; name: string; read: Reading }) {
  return (
    <text x={x} y={y} fontSize={11} fill="var(--muted)">
      {name} <tspan fontWeight={600} fill="var(--ink)">{read.text}</tspan>
    </text>
  );
}

/** 블레이드가 회전하며 절단선을 따라 지나간다. */
function Dice({ read }: { read: Read }) {
  return (
    <>
      <Label x={24} y={16}>블레이드</Label>
      <g className="anim-loop" style={css({ "--dx": "230px", "--time": "5s" })}>
        <rect x={52} y={14} width={8} height={40} rx={2} fill={METAL} />
        <g className="anim-spin" style={css({ "--origin": "56px 76px", "--time": "0.6s" })}>
          <circle cx={56} cy={76} r={32} fill="var(--surface)" stroke="var(--ink)" strokeWidth={3} strokeDasharray="10 4" />
          <path d="M56 50V102M30 76H82" stroke={METAL} strokeWidth={2} />
        </g>
      </g>
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x={40 + i * 48} y={108} width={44} height={20} fill={SILICON} stroke={SILICON_DARK} />
      ))}
      <rect x={30} y={128} width={300} height={7} fill={WIRE} />
      <Label x={336} y={120}>칩</Label>
      <Label x={336} y={136}>테이프</Label>
      <Value x={24} y={162} name="절단 속도" read={read("cut_speed")} />
      <Value x={200} y={162} name="스핀들" read={read("spindle_speed")} />
      <Value x={24} y={184} name="치핑 크기" read={read("chipping")} />
      <Value x={200} y={184} name="칩 휨" read={read("warpage")} />
    </>
  );
}

/** 왼쪽은 칩 접착, 오른쪽은 본더가 금속선을 잇는다. */
function Bond({ read }: { read: Read }) {
  return (
    <>
      <Label x={80} y={14} anchor="middle">다이 어태치</Label>
      <g className="anim-shift" style={css({ "--dy": "34px", "--time": "1.6s" })}>
        <rect x={72} y={20} width={16} height={28} fill={METAL} />
        <rect x={45} y={48} width={70} height={16} fill={SILICON} stroke={SILICON_DARK} />
      </g>
      <rect x={45} y={100} width={70} height={6} fill="var(--series-2)" />
      <Label x={120} y={105}>접착제</Label>
      <rect x={24} y={108} width={120} height={14} fill={BOARD} />

      <Label x={268} y={14} anchor="middle">와이어 본딩</Label>
      <rect x={190} y={108} width={160} height={14} fill={BOARD} />
      <rect x={235} y={88} width={70} height={20} fill={SILICON} stroke={SILICON_DARK} />
      <path d="M245 88C230 58 208 70 204 108" fill="none" stroke={WIRE} strokeWidth={2} />
      <path d="M295 88C310 58 332 70 336 108" fill="none" stroke={WIRE} strokeWidth={2} strokeDasharray="6 4" className="anim-wire" />
      <g className="anim-shift" style={css({ "--dx": "38px", "--dy": "16px", "--time": "0.9s" })}>
        <path d="M290 26h16l-6 40h-4z" fill={METAL} stroke="var(--muted)" />
        <path d="M298 66v6" stroke={WIRE} strokeWidth={2} />
      </g>
      <Label x={312} y={34}>캐필러리</Label>
      <Value x={24} y={150} name="본딩 온도" read={read("bond_temp")} />
      <Value x={200} y={150} name="압력" read={read("bond_force")} />
      <Value x={24} y={170} name="초음파" read={read("ultrasonic")} />
      <Value x={200} y={170} name="Pull 강도" read={read("pull_strength")} />
      <Value x={24} y={190} name="위치 오차" read={read("position_error")} />
      <Value x={200} y={190} name="Shear 강도" read={read("shear_strength")} />
    </>
  );
}

/** 금형 안으로 수지가 들어가 칩을 감싸고, 솔더볼이 붙는다. */
function Mold({ read }: { read: Read }) {
  return (
    <>
      <Label x={180} y={14} anchor="middle">몰딩 금형</Label>
      <rect x={60} y={22} width={240} height={14} rx={3} fill={METAL} />
      <path d="M60 36v60h16V52h208v44h16V36z" fill={METAL} />
      {/* 수지가 왼쪽에서 오른쪽으로 차오른다. */}
      <path d="M76 74H284" fill="none" stroke="var(--muted)" opacity={0.45} className="anim-grow" style={css({ "--w": "44px", "--time": "4s" })} />
      <rect x={150} y={76} width={60} height={20} fill={SILICON} stroke={SILICON_DARK} />
      <path d="M156 76C140 58 120 74 118 96M204 76C220 58 240 74 242 96" fill="none" stroke={WIRE} strokeWidth={2} />
      <rect x={76} y={96} width={208} height={10} fill={BOARD} />
      {Array.from({ length: 9 }, (_, i) => (
        <circle key={i} cx={96 + i * 21} cy={113} r={6} fill={WIRE} className="anim-phase" style={css({ "--delay": `${(i % 4) - 4}s` })} />
      ))}
      <Label x={24} y={66}>EMC</Label>
      <path d="M24 74H54" fill="none" stroke="var(--accent)" strokeWidth={3} strokeDasharray="6 4" className="anim-wire" />
      <Label x={312} y={116}>솔더볼</Label>
      <Value x={24} y={142} name="몰딩 온도" read={read("mold_temp")} />
      <Value x={200} y={142} name="압력" read={read("mold_pressure")} />
      <Value x={24} y={164} name="몰딩 시간" read={read("cure_time")} />
      <Value x={200} y={164} name="Void율" read={read("void_rate")} />
      <Value x={24} y={186} name="패키지 휨" read={read("package_warp")} />
    </>
  );
}

/** 핸들러가 패키지를 소켓에 넣고 테스터가 양품·불량을 가린다. */
function Final({ read }: { read: Read }) {
  return (
    <>
      <Label x={86} y={14} anchor="middle">핸들러</Label>
      <g className="anim-shift" style={css({ "--dy": "30px", "--time": "1.4s" })}>
        <rect x={78} y={20} width={16} height={22} fill={METAL} />
        <rect x={60} y={42} width={52} height={20} rx={2} fill="var(--ink)" />
      </g>
      <path d="M52 92v24h68V92h-8v14H60V92z" fill={METAL} />
      {[68, 82, 96].map((x) => (
        <path key={x} d={`M${x} 106v18`} stroke={WIRE} strokeWidth={3} />
      ))}
      <Label x={124} y={112}>소켓</Label>
      <path d="M86 124V134H190V72H214" fill="none" stroke="var(--accent)" strokeWidth={2} strokeDasharray="6 4" className="anim-wire" />
      <rect x={214} y={50} width={94} height={44} rx={5} fill="var(--surface)" stroke="var(--muted)" />
      <Label x={261} y={68} anchor="middle">테스터(ATE)</Label>
      <Label x={261} y={85} anchor="middle" strong>{read("test_time").text}</Label>
      {/* 불량은 색과 ✕ 표시를 함께 쓴다. */}
      {["✓", "✓", "✓", "✕"].map((mark, i) => (
        <g key={i}>
          <rect x={206 + i * 32} y={110} width={26} height={22} rx={2} fill="var(--surface)" stroke="var(--muted)" />
          <text x={219 + i * 32} y={126} fontSize={13} fontWeight={700} textAnchor="middle" fill={mark === "✕" ? "var(--bad-ink)" : "var(--good-ink)"}>
            {mark}
          </text>
        </g>
      ))}
      <Value x={24} y={162} name="테스트 온도" read={read("test_temp")} />
      <Value x={200} y={162} name="시간" read={read("test_time")} />
      <Value x={24} y={184} name="재검사율" read={read("retest_rate")} />
    </>
  );
}

const SCENES: Record<PackagingStepId, { label: string; Scene: (props: { read: Read }) => React.ReactNode }> = {
  dice: { label: "블레이드가 웨이퍼를 낱개 칩으로 자르는 모습", Scene: Dice },
  bond: { label: "칩을 기판에 붙이고 금속선으로 연결하는 모습", Scene: Bond },
  mold: { label: "금형에서 칩을 수지로 감싸고 솔더볼을 붙이는 모습", Scene: Mold },
  final: { label: "패키지를 소켓에 넣고 최종 검사하는 모습", Scene: Final },
};

/** values는 항목별 마지막 측정값이다. running이 아니면 멈춘 그림으로 보인다. */
export function PackagingScene({
  step,
  values,
  running,
}: {
  step: PackagingStep;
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
