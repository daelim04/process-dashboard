// 웨이퍼 제조·산화·포토·식각 상세 화면의 기준 정보.
// 중심값과 σ는 실제 관리 기준이 정해지기 전까지 쓰는 임의 기본값이다. 여기서만 수정한다.

import { predictThickness, type Method } from "./deal-grove.ts";

export type { Method };
export type PatternId = "photo" | "etch";
export type DetailProcessId = "wafer" | "oxidation" | PatternId;

export type Metric = {
  id: string;
  name: string;
  unit: string;
  center: number;
  sigma: number;
  digits: number;
  /** 낮을수록 좋은 항목은 상한만 관리한다. */
  upperOnly?: boolean;
  /** 포토 공정의 세부 단계 */
  stage?: string;
};

export type Step = {
  id: string;
  name: string;
  metrics: Metric[];
};

export const WAFER_STEPS = [
  {
    id: "ingot",
    name: "잉곳 성장",
    metrics: [
      { id: "melt_temp", name: "용융 온도", unit: "°C", center: 1420, sigma: 1.5, digits: 1 },
      { id: "pull_speed", name: "인상 속도", unit: "mm/min", center: 1, sigma: 0.03, digits: 2 },
      { id: "rotation", name: "회전 속도", unit: "rpm", center: 15, sigma: 0.3, digits: 1 },
    ],
  },
  {
    id: "slice",
    name: "절단",
    metrics: [
      { id: "slice_thickness", name: "절단 두께", unit: "μm", center: 880, sigma: 3, digits: 0 },
      { id: "warp", name: "Warp", unit: "μm", center: 20, sigma: 3, digits: 1, upperOnly: true },
    ],
  },
  {
    id: "edge",
    name: "모서리 연마",
    metrics: [
      { id: "diameter", name: "직경", unit: "mm", center: 300, sigma: 0.05, digits: 2 },
    ],
  },
  {
    id: "lap",
    name: "래핑·식각",
    metrics: [
      { id: "removal", name: "손상층 제거량", unit: "μm", center: 90, sigma: 1.5, digits: 1 },
    ],
  },
  {
    id: "polish",
    name: "폴리싱",
    metrics: [
      { id: "polish_pressure", name: "연마 압력", unit: "kPa", center: 20, sigma: 0.4, digits: 1 },
      { id: "polish_time", name: "연마 시간", unit: "min", center: 12, sigma: 0.2, digits: 1 },
      { id: "ttv", name: "두께 편차(TTV)", unit: "μm", center: 0.6, sigma: 0.08, digits: 2, upperOnly: true },
      { id: "roughness", name: "표면 거칠기", unit: "nm", center: 0.12, sigma: 0.012, digits: 3, upperOnly: true },
    ],
  },
  {
    id: "clean",
    name: "세정·검사",
    metrics: [
      { id: "thickness", name: "최종 두께", unit: "μm", center: 775, sigma: 1.5, digits: 1 },
      { id: "particles", name: "파티클 수", unit: "개", center: 12, sigma: 4, digits: 0, upperOnly: true },
      { id: "defects", name: "표면 결함 수", unit: "개", center: 8, sigma: 3, digits: 0, upperOnly: true },
    ],
  },
] as const satisfies Step[];

export type WaferStepId = (typeof WAFER_STEPS)[number]["id"];

/** 결함 위치를 검사하는 단계 */
export const INSPECTION_STEP: WaferStepId = "clean";
export const DEFECT_KINDS = ["파티클", "스크래치", "피트"] as const;

export const OXIDATION_STEP = "oxidation";
export const OXIDATION_FLOW = ["세정", "투입", "가열", "산화 반응", "냉각", "검사"];

export const RECIPES: Record<
  Method,
  { name: string; gas: string; celsius: number; minutes: number; kPa: number }
> = {
  dry: { name: "건식", gas: "O₂", celsius: 1000, minutes: 30, kPa: 101.3 },
  wet: { name: "습식", gas: "H₂O", celsius: 1000, minutes: 60, kPa: 101.3 },
};
export const METHODS = Object.keys(RECIPES) as Method[];
export const ZONE_METRICS = ["temp_top", "temp_center", "temp_bottom"];

function oxidationMetrics(method: Method): Metric[] {
  const recipe = RECIPES[method];
  const dry = method === "dry";
  const zone = { unit: "°C", center: recipe.celsius, sigma: 0.8, digits: 1 };
  return [
    { id: "temp_top", name: "온도(상부)", ...zone },
    { id: "temp_center", name: "온도(중앙)", ...zone },
    { id: "temp_bottom", name: "온도(하부)", ...zone },
    { id: "pressure", name: "공정 압력", unit: "kPa", center: recipe.kPa, sigma: 0.3, digits: 1 },
    { id: "gas_flow", name: `${recipe.gas} 유량`, unit: "sccm", center: dry ? 10000 : 8000, sigma: 70, digits: 0 },
    { id: "process_time", name: "공정 시간", unit: "min", center: recipe.minutes, sigma: 0.12, digits: 1 },
    {
      id: "oxide_thickness",
      name: "산화막 두께",
      unit: "nm",
      center: Number(predictThickness({ method, ...recipe }).toFixed(1)),
      sigma: dry ? 0.6 : 4,
      digits: 1,
    },
    { id: "uniformity", name: "두께 균일도", unit: "%", center: 1, sigma: 0.25, digits: 2, upperOnly: true },
  ];
}

export const OXIDATION_METRICS: Record<Method, Metric[]> = {
  dry: oxidationMetrics("dry"),
  wet: oxidationMetrics("wet"),
};

export const DETAIL_YIELD_TARGETS = { wafer: 0.94, step: 0.99, oxidation: 0.99, pattern: 0.99 };

export const PHOTO_STAGES = [
  { id: "coat", name: "감광액 도포" },
  { id: "expose", name: "노광" },
  { id: "develop", name: "현상" },
] as const;
export type PhotoStageId = (typeof PHOTO_STAGES)[number]["id"];

export type PatternSpec = {
  name: string;
  /** 처리 순서 설명 */
  flow: string[];
  /** 품질 데이터(결과)와 설비·공정 데이터(입력) */
  quality: Metric[];
  inputs: Metric[];
  /** 49점 분포로 측정하는 품질 항목 */
  map: { metric: string; name: string; unit: string };
  /** 웨이퍼에서 위치를 검사하는 결함 종류 */
  defectKinds: string[];
};

// 포토의 CD 선폭과 식각의 식각 깊이는 app/_lib/processes.ts의 SPC 기준과 같은 값이어야 한다.
export const PATTERNS: Record<PatternId, PatternSpec> = {
  photo: {
    name: "포토",
    flow: ["HMDS", "PR 도포", "소프트 베이크", "노광", "PEB", "현상", "하드 베이크·검사"],
    quality: [
      { id: "cd", name: "CD 선폭", unit: "nm", center: 28, sigma: 0.25, digits: 2, stage: "develop" },
      { id: "overlay_x", name: "Overlay X", unit: "nm", center: 0, sigma: 0.8, digits: 2, stage: "expose" },
      { id: "overlay_y", name: "Overlay Y", unit: "nm", center: 0, sigma: 0.8, digits: 2, stage: "expose" },
      { id: "pr_thickness", name: "PR 두께", unit: "nm", center: 100, sigma: 0.8, digits: 1, stage: "coat" },
      { id: "defect_count", name: "결함 수", unit: "개", center: 6, sigma: 2, digits: 0, upperOnly: true, stage: "develop" },
      { id: "rework_rate", name: "재작업률", unit: "%", center: 2, sigma: 0.5, digits: 2, upperOnly: true, stage: "develop" },
    ],
    inputs: [
      { id: "spin_rpm", name: "스핀 속도", unit: "rpm", center: 1500, sigma: 10, digits: 0, stage: "coat" },
      { id: "bake_temp", name: "소프트 베이크 온도", unit: "°C", center: 110, sigma: 0.5, digits: 1, stage: "coat" },
      { id: "bake_time", name: "소프트 베이크 시간", unit: "s", center: 60, sigma: 0.4, digits: 1, stage: "coat" },
      { id: "chamber_temp", name: "챔버 온도", unit: "°C", center: 23, sigma: 0.1, digits: 2, stage: "coat" },
      { id: "chamber_humidity", name: "챔버 습도", unit: "%", center: 45, sigma: 0.6, digits: 1, stage: "coat" },
      { id: "dose", name: "노광량", unit: "mJ/cm²", center: 30, sigma: 0.25, digits: 2, stage: "expose" },
      { id: "focus", name: "초점 오차", unit: "nm", center: 0, sigma: 8, digits: 1, stage: "expose" },
      { id: "peb_temp", name: "PEB 온도", unit: "°C", center: 110, sigma: 0.4, digits: 1, stage: "develop" },
      { id: "develop_time", name: "현상 시간", unit: "s", center: 60, sigma: 0.4, digits: 1, stage: "develop" },
    ],
    map: { metric: "cd", name: "CD 선폭", unit: "nm" },
    defectKinds: ["브리지", "단선", "파티클"],
  },
  etch: {
    name: "식각",
    flow: ["투입", "진공 배기", "가스 주입", "플라즈마 식각", "EPD 종료", "애싱·세정", "검사"],
    quality: [
      { id: "etch_rate", name: "식각률", unit: "nm/min", center: 300, sigma: 4, digits: 1 },
      { id: "uniformity", name: "식각 균일도", unit: "%", center: 2, sigma: 0.35, digits: 2, upperOnly: true },
      { id: "selectivity", name: "선택비", unit: ":1", center: 15, sigma: 0.5, digits: 2 },
      { id: "depth", name: "식각 깊이", unit: "nm", center: 320, sigma: 2.5, digits: 1 },
      { id: "after_cd", name: "식각 후 CD", unit: "nm", center: 30, sigma: 0.3, digits: 2 },
      { id: "cd_bias", name: "CD Bias", unit: "nm", center: 2, sigma: 0.3, digits: 2 },
      { id: "defect_count", name: "잔류물·결함 수", unit: "개", center: 5, sigma: 2, digits: 0, upperOnly: true },
    ],
    inputs: [
      { id: "chamber_pressure", name: "챔버 압력", unit: "mTorr", center: 20, sigma: 0.3, digits: 1 },
      { id: "rf_source", name: "RF 전력(Source)", unit: "W", center: 1200, sigma: 10, digits: 0 },
      { id: "rf_bias", name: "RF 전력(Bias)", unit: "W", center: 300, sigma: 4, digits: 0 },
      { id: "gas_flow", name: "가스 유량", unit: "sccm", center: 150, sigma: 1.5, digits: 1 },
      { id: "chuck_temp", name: "척 온도", unit: "°C", center: 60, sigma: 0.4, digits: 1 },
      { id: "etch_time", name: "식각 시간", unit: "s", center: 64, sigma: 0.5, digits: 1 },
      { id: "epd_time", name: "EPD 검출 시간", unit: "s", center: 58, sigma: 0.8, digits: 1 },
    ],
    map: { metric: "etch_rate", name: "식각률", unit: "nm/min" },
    defectKinds: ["잔류물", "언더컷", "파티클"],
  },
};

export type Level = "normal" | "caution" | "abnormal";

/** ±2σ 초과는 주의, ±3σ 초과는 이상 */
export function levelOf(metric: Metric, value: number): Level {
  const z = (value - metric.center) / metric.sigma;
  const distance = metric.upperOnly ? z : Math.abs(z);
  return distance > 3 ? "abnormal" : distance > 2 ? "caution" : "normal";
}

/** 두께 측정점 49개(반지름 1 기준). 중심 1개와 동심원 3개(8, 16, 24개) */
export const SITE_RINGS = [1, 8, 16, 24];
export const THICKNESS_SITES = SITE_RINGS.flatMap((count, ring) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI;
    const radius = (ring * 2) / 7;
    return { ring, index: i, x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  }),
);

/** 규격 한계는 실제 값이 정해지기 전까지 중심 ±4σ로 둔다. 값이 2개 미만이면 null */
export function cpkOf(metric: Metric, values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((total, v) => total + v, 0) / values.length;
  const deviation = Math.sqrt(
    values.reduce((total, v) => total + (v - mean) ** 2, 0) / (values.length - 1),
  );
  if (deviation === 0) return null;
  const upper = metric.center + 4 * metric.sigma - mean;
  const lower = mean - (metric.center - 4 * metric.sigma);
  return (metric.upperOnly ? upper : Math.min(upper, lower)) / (3 * deviation);
}

/** 균일도(%) = (최대 − 최소) / (2 × 평균) × 100. 낮을수록 고르다. */
export function uniformityOf(sites: number[]): number {
  const mean = sites.reduce((total, v) => total + v, 0) / sites.length;
  return ((Math.max(...sites) - Math.min(...sites)) / (2 * mean)) * 100;
}
