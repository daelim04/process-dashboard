// 산화 화면의 큰 애니메이션. 움직임(anim-*)은 globals.css에 있다.

import { OXIDATION_METRICS, RECIPES, type Method } from "../_lib/detail/metrics";
import { Label } from "./eds-scene";
import { css, toReading } from "./step-scene";
import { SceneFigure } from "./work-view";

const SILICON = "var(--seq-2)";
const METAL = "var(--axis)";
const HOT = "var(--series-2)";
const OXIDE = "var(--series-4)";

const ZONES = [
  { id: "temp_top", name: "상부", y: 40 },
  { id: "temp_center", name: "중앙", y: 90 },
  { id: "temp_bottom", name: "하부", y: 140 },
];

/** 세로형 퍼니스에 가스가 흐르고, 오른쪽 확대 그림에서 산화막이 자란다. */
export function OxidationScene({
  method,
  values,
  running,
}: {
  method: Method;
  values: Record<string, number | undefined>;
  running: boolean;
}) {
  const recipe = RECIPES[method];
  const read = (id: string) =>
    toReading(OXIDATION_METRICS[method].find((m) => m.id === id)!, values[id]);
  const gas = method === "dry" ? "var(--accent)" : "var(--series-3)";
  const thickness = read("oxide_thickness");
  // 습식 산화가 훨씬 두껍게 자란다.
  const height = (method === "dry" ? 16 : 40) * (1 + thickness.offset * 0.25);
  const molecule = (x: number, y: number) =>
    method === "dry" ? (
      <>
        <circle cx={x - 2.5} cy={y} r={3} fill={gas} />
        <circle cx={x + 2.5} cy={y} r={3} fill={gas} />
      </>
    ) : (
      <>
        <circle cx={x} cy={y} r={3.5} fill={gas} />
        <circle cx={x - 4} cy={y + 3} r={1.8} fill={gas} />
        <circle cx={x + 4} cy={y + 3} r={1.8} fill={gas} />
      </>
    );
  return (
    <SceneFigure
      running={running}
      label={`${recipe.name} 산화: ${recipe.gas}가 흐르는 퍼니스에서 산화막이 자라는 모습`}
    >
      {ZONES.map((zone) => {
        const temp = read(zone.id);
        return (
          <g key={zone.id}>
            <Label x={0} y={zone.y}>{zone.name}</Label>
            <Label x={0} y={zone.y + 14} strong>{temp.text}</Label>
            {[76, 180].flatMap((x) =>
              [zone.y - 8, zone.y + 8].map((y) => (
                <circle
                  key={`${x}-${y}`} cx={x} cy={y} r={6} fill={HOT}
                  opacity={0.7 + temp.offset * 0.3}
                  className="anim-blink" style={css({ "--delay": `${-zone.y / 100}s` })}
                />
              )),
            )}
          </g>
        );
      })}
      <path d="M88 180V34q0-22 40-22t40 22v146Z" fill="var(--surface)" stroke={METAL} strokeWidth={4} />
      <path d="M128 0V12" stroke={gas} strokeWidth={5} />
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x={98} y={48 + i * 11} width={60} height={3} rx={1.5} fill={SILICON} />
      ))}
      {[95, 114, 142, 161].map((x, i) => (
        <g key={x} className="anim-fall" style={css({ "--dy": "118px", "--delay": `${-i * 0.3}s` })}>
          {molecule(x, 34 + (i % 2) * 8)}
        </g>
      ))}

      <Label x={214} y={14}>{`${recipe.gas} 유량`}</Label>
      <Label x={356} y={14} anchor="end" strong>{read("gas_flow").text}</Label>
      <Label x={214} y={30}>압력</Label>
      <Label x={356} y={30} anchor="end" strong>{read("pressure").text}</Label>
      <Label x={214} y={46}>공정 시간</Label>
      <Label x={356} y={46} anchor="end" strong>{read("process_time").text}</Label>
      {[232, 262, 292, 322].map((x, i) => (
        <g key={x} className="anim-fall" style={css({ "--dy": `${80 - height}px`, "--delay": `${-i * 0.3}s` })}>
          {molecule(x, 58 + (i % 2) * 8)}
        </g>
      ))}
      <rect x={216} y={148} width={140} height={28} fill={SILICON} />
      <rect
        x={216} y={148 - height} width={140} height={height} fill={OXIDE}
        className="anim-cut" style={css({ "--origin": "0 148px" })}
      />
      <text x={286} y={167} fontSize={11} textAnchor="middle" fill="#191919">실리콘(Si)</text>
      <Label x={214} y={190}>산화막(SiO₂)</Label>
      <Label x={356} y={190} anchor="end" strong>{thickness.text}</Label>
    </SceneFigure>
  );
}
