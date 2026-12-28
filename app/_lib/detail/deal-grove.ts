// Deal-Grove 열산화 모델: x² + A·x = B·(t + τ)
// (100) 실리콘 기준. 가스 유량은 모델에 없고, 약 30nm 이하의 건식 산화막에서는 오차가 크다.

export type Method = "dry" | "wet";

const BOLTZMANN = 8.617e-5; // eV/K
const ATMOSPHERE = 101.325; // kPa
/** (111) 기준 선형 속도 상수를 (100)으로 바꾸는 비율 */
const ORIENTATION_100 = 1.68;

/** 아레니우스 상수. b: 포물선 속도(μm²/h), ba: 선형 속도(μm/h), initial: 초기 급속 성장 보정(μm) */
const RATES = {
  dry: { b: [772, 1.23], ba: [6.23e6, 2.0], initial: 0.025 },
  wet: { b: [386, 0.78], ba: [1.63e8, 2.05], initial: 0 },
} as const;

/** 산화 조건으로 막 두께(nm)를 예측한다. */
export function predictThickness({
  method,
  celsius,
  minutes,
  kPa,
}: {
  method: Method;
  celsius: number;
  minutes: number;
  kPa: number;
}): number {
  const rate = RATES[method];
  const kT = BOLTZMANN * (celsius + 273.15);
  const pressure = kPa / ATMOSPHERE;
  const b = rate.b[0] * Math.exp(-rate.b[1] / kT) * pressure;
  const linear =
    (rate.ba[0] / ORIENTATION_100) * Math.exp(-rate.ba[1] / kT) * pressure;
  const a = b / linear;
  const tau = (rate.initial ** 2 + a * rate.initial) / b;
  const hours = minutes / 60 + tau;
  return ((-a + Math.sqrt(a * a + 4 * b * hours)) / 2) * 1000;
}
