// 포토·건식 식각 화면의 큰 애니메이션. 움직임(anim-*)은 globals.css에 있다.

import { PATTERNS, type PatternId, type PhotoStageId } from "../_lib/detail/metrics";
import { Label } from "./eds-scene";
import { css, toReading, type Reading } from "./step-scene";
import { SceneFigure } from "./work-view";

const SILICON = "var(--seq-2)";
const SILICON_DARK = "var(--seq-3)";
const METAL = "var(--axis)";
const FILM = "var(--series-4)";
const RESIST = "var(--series-5)";
const LIGHT = "var(--series-2)";

type Read = (metric: string) => Reading;
const fall = (distance: number, i: number) =>
  css({ "--dy": `${distance}px`, "--delay": `${-((i * 0.37) % 1.2)}s` });

/** 도포 → 노광 → 현상 세 칸. 세부 단계를 고르면 나머지 칸은 흐리게 한다. */
function Photo({ read, stage }: { read: Read; stage: PhotoStageId | null }) {
  const column = (id: PhotoStageId, title: string, x: number, rows: string[], body: React.ReactNode) => {
    const active = stage === null || stage === id;
    return (
      <g transform={`translate(${x} 0)`} opacity={active ? 1 : 0.3}>
        <Label x={56} y={12} anchor="middle" strong>{title}</Label>
        {body}
        {rows.map((metric, i) => (
          <g key={metric}>
            <Label x={0} y={166 + i * 20}>{read(metric).metric.name.replace("소프트 ", "")}</Label>
            {active && <Label x={112} y={166 + i * 20} anchor="end" strong>{read(metric).text}</Label>}
          </g>
        ))}
      </g>
    );
  };
  const spin = 60 / Math.max(1, read("spin_rpm").value / 60);
  const dose = read("dose");
  return (
    <>
      {column("coat", "감광액 도포", 0, ["spin_rpm", "pr_thickness"], (
        <>
          <path d="M50 24h12v26l-6 8-6-8Z" fill={METAL} />
          {[0, 1].map((i) => (
            <circle key={i} cx={56} cy={62} r={3} fill={RESIST} className="anim-fall" style={fall(32, i * 2)} />
          ))}
          <ellipse cx={56} cy={104} rx={48} ry={11} fill={SILICON} />
          <ellipse cx={56} cy={101} rx={38} ry={8} fill={RESIST} className="anim-blink" style={css({ "--time": "2.4s" })} />
          <ellipse
            cx={56} cy={104} rx={53} ry={15} fill="none" stroke="var(--ink)" strokeWidth={1.5}
            strokeDasharray="14 10" className="anim-wire"
            style={css({ "--dash": "-24", "--time": `${spin.toFixed(2)}s` })}
          />
          <rect x={50} y={118} width={12} height={28} fill={METAL} />
        </>
      ))}
      <path d="M118 6v184M238 6v184" stroke="var(--grid)" />
      {column("expose", "노광", 124, ["dose", "focus"], (
        <>
          <rect x={30} y={22} width={52} height={14} rx={4} fill={LIGHT} />
          <g opacity={Math.min(1, 0.75 + dose.offset * 0.25)}>
            {[28, 56, 84].map((x) => (
              <path
                key={x} d={`M${x} 38V108`} stroke={LIGHT} strokeWidth={8} opacity={0.6}
                className="anim-blink" style={css({ "--time": "1.6s" })}
              />
            ))}
          </g>
          <path d="M6 66h16m12 0h16m12 0h16m12 0h16" stroke="var(--ink)" strokeWidth={7} />
          <Label x={112} y={56} anchor="end">마스크</Label>
          <g className="anim-shift" style={css({ "--dx": "8px", "--time": "2.5s" })}>
            <rect x={4} y={108} width={98} height={12} fill={RESIST} />
            <rect x={4} y={120} width={98} height={16} fill={SILICON} />
          </g>
        </>
      ))}
      {column("develop", "현상", 248, ["develop_time", "cd"], (
        <>
          {[12, 34, 56, 78, 100].map((x, i) => (
            <circle key={x} cx={x} cy={34 + (i % 3) * 6} r={3} fill="var(--accent)" className="anim-fall" style={fall(60, i)} />
          ))}
          <rect x={4} y={120} width={104} height={16} fill={SILICON} />
          {[4, 48, 92].map((x) => (
            <rect key={x} x={x} y={100} width={16} height={20} fill={RESIST} />
          ))}
          {/* 빛을 받은 부분(양성 PR)은 현상액에 녹아 없어진다. */}
          {[20, 64].map((x) => (
            <rect
              key={x} x={x} y={100} width={28} height={20} fill={RESIST} opacity={0.6}
              className="anim-wear" style={css({ "--origin": "0 120px" })}
            />
          ))}
          <Label x={56} y={94} anchor="middle">빛 받은 PR이 녹음</Label>
        </>
      ))}
    </>
  );
}

const MASKS = [40, 124, 208];
const GAPS = [92, 176];

/** 플라즈마의 이온이 수직으로 떨어져 PR 사이의 막을 곧게 파 내려간다. */
function Etch({ read }: { read: Read }) {
  const source = read("rf_source");
  const bias = read("rf_bias");
  return (
    <>
      <rect x={16} y={6} width={260} height={182} rx={8} fill="none" stroke={METAL} strokeWidth={4} />
      <path
        d="M56 18q10-12 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0" fill="none" stroke={LIGHT} strokeWidth={3}
        strokeDasharray="10 5" className="anim-wire"
      />
      <ellipse
        cx={146} cy={50} rx={112} ry={22} fill="var(--series-5)" opacity={0.3 + source.offset * 0.1}
        className="anim-blink" style={css({ "--time": "1.8s" })}
      />
      {[60, 100, 134, 166, 200, 232].map((x, i) => (
        <circle key={x} cx={x} cy={38 + (i % 3) * 9} r={3} fill="var(--series-6)" className="anim-blink" style={css({ "--delay": `${-i * 0.2}s` })} />
      ))}
      {GAPS.flatMap((x) => [x + 8, x + 24]).map((x, i) => (
        <g key={x} className="anim-fall" style={css({ "--dy": "62px", "--delay": `${-i * 0.3}s` })}>
          <circle cx={x} cy={70} r={4} fill="var(--accent)" />
          <path d={`M${x - 2} 70h4m-2-2v4`} stroke="#fff" strokeWidth={1} />
        </g>
      ))}
      <rect x={40} y={116} width={220} height={38} fill={FILM} />
      {GAPS.map((x) => (
        <rect
          key={x} x={x} y={116} width={32} height={38} fill="var(--surface)"
          className="anim-cut" style={css({ "--origin": "0 116px" })}
        />
      ))}
      {MASKS.map((x) => (
        <rect key={x} x={x} y={102} width={52} height={14} fill={RESIST} />
      ))}
      <rect x={40} y={154} width={220} height={18} fill={SILICON} stroke={SILICON_DARK} />
      <Label x={66} y={98} anchor="middle">PR</Label>
      <text x={150} y={140} fontSize={11} textAnchor="middle" fill="#191919">막</text>
      <Label x={150} y={184} anchor="middle">실리콘 · 수직(이방성) 식각</Label>
      {[
        { name: "RF(Source)", value: source.text },
        { name: "RF(Bias)", value: bias.text },
        { name: "챔버 압력", value: read("chamber_pressure").text },
        { name: "EPD 검출", value: read("epd_time").text },
      ].map(({ name, value }, i) => (
        <g key={name}>
          <Label x={284} y={24 + i * 44}>{name}</Label>
          <Label x={284} y={40 + i * 44} strong>{value}</Label>
        </g>
      ))}
    </>
  );
}

/** values는 항목별 마지막 측정값이다. */
export function PatternScene({
  process,
  stage,
  values,
  running,
}: {
  process: PatternId;
  stage: PhotoStageId | null;
  values: Record<string, number | undefined>;
  running: boolean;
}) {
  const { quality, inputs } = PATTERNS[process];
  const read = (metric: string) =>
    toReading([...quality, ...inputs].find((m) => m.id === metric)!, values[metric]);
  return (
    <SceneFigure
      running={running}
      label={
        process === "photo"
          ? "감광액을 바르고, 마스크를 통해 빛을 쪼이고, 현상하는 모습"
          : "플라즈마 이온이 PR 사이의 막을 수직으로 깎는 모습"
      }
    >
      {process === "photo" ? <Photo read={read} stage={stage} /> : <Etch read={read} />}
    </SceneFigure>
  );
}
