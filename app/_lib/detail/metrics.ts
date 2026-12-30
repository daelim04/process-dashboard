// 웨이퍼 제조·산화·포토·식각·증착·이온주입·금속 배선 상세 화면의 기준 정보.
// 중심값과 σ는 실제 관리 기준이 정해지기 전까지 쓰는 임의 기본값이다. 여기서만 수정한다.

import { predictThickness, type Method } from "./deal-grove.ts";

export type { Method };
export type PatternId = "photo" | "etch";
/** 증착, 이온주입, 금속 배선 */
export type FilmId = "cvd" | "implant" | "metal" | "wet";
export type DetailProcessId = "wafer" | "oxidation" | PatternId | FilmId | "eds" | "packaging";

export type Metric = {
  id: string;
  name: string;
  unit: string;
  center: number;
  sigma: number;
  digits: number;
  /** 낮을수록 좋은 항목은 상한만 관리한다. */
  upperOnly?: boolean;
  /** 높을수록 좋은 항목은 하한만 관리한다. */
  lowerOnly?: boolean;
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

export const DETAIL_YIELD_TARGETS = { wafer: 0.94, step: 0.99, oxidation: 0.99, pattern: 0.99, film: 0.99, eds: { test: 0.88, repair: 0.93 }, packaging: { step: 0.99, assembly: 0.97, final: 0.97 } };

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
  /** 전체 화면에서 크게 보여줄 핵심 항목. 세부 단계에서는 그 단계의 모든 항목을 보여준다. */
  key: string[];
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
    key: ["cd", "overlay_x", "overlay_y", "dose", "focus", "pr_thickness"],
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
    key: ["etch_rate", "uniformity", "selectivity", "chamber_pressure", "rf_source", "rf_bias"],
    map: { metric: "etch_rate", name: "식각률", unit: "nm/min" },
    defectKinds: ["잔류물", "언더컷", "파티클"],
  },
};

export type FilmStep = {
  /** 다른 공정의 단계 id와 겹치면 안 된다. */
  id: string;
  name: string;
  /** 무엇을 하는 단계인지 한 줄 설명 */
  summary: string;
  /** 품질 데이터(결과)와 설비·공정 데이터(입력). uniformity와 defect_count는 반드시 넣는다. */
  quality: Metric[];
  inputs: Metric[];
  /** 애니메이션 옆에 크게 보여줄 항목 */
  key: string[];
  /** 49점 분포로 측정하는 품질 항목 */
  map: string;
  /** 위치를 검사하는 결함 종류. 두 번째 종류는 한 줄로 이어져 나타난다. */
  defectKinds: [string, string, string];
  /** 쓴 만큼 닳아서 주기적으로 교체하거나 정비하는 것. hours는 시뮬레이션의 주기다. */
  consumable: { name: string; action: string; hours: number };
};
export type FilmSpec = {
  name: string;
  path: "/deposition" | "/implant" | "/metal" | "/etch";
  steps: FilmStep[];
};

/** 소모품 사용률(%)을 저장하는 측정 항목. 관리한계가 없다. */
export const CONSUMABLE_METRIC = "consumable";
/** 이 사용률부터 교체 임박으로 표시한다. */
export const CONSUMABLE_WARNING = 90;

/** 붕소 이온이 들어가는 평균 깊이와 퍼짐(nm). 에너지(keV)에 비례한다고 본 근사값이다. */
export const implantDepth = (keV: number) => ({ depth: 3.3 * keV, spread: 1.25 * keV });

// CVD 막 두께, 면저항, 연마율은 app/_lib/processes.ts의 SPC 기준과 같은 값이어야 한다.
export const FILMS: Record<FilmId, FilmSpec> = {
  cvd: {
    name: "증착",
    path: "/deposition",
    steps: [
      {
        id: "pvd",
        name: "PVD",
        summary: "타깃을 때려 나온 금속 입자를 쌓음 · 빠르지만 홈 벽면이 얇음",
        quality: [
          { id: "thickness", name: "막 두께", unit: "Å", center: 5000, sigma: 30, digits: 0 },
          { id: "uniformity", name: "두께 균일도", unit: "%", center: 1.5, sigma: 0.25, digits: 2, upperOnly: true },
          { id: "step_coverage", name: "스텝 커버리지", unit: "%", center: 45, sigma: 2, digits: 1 },
          { id: "dep_rate", name: "증착률", unit: "Å/min", center: 6000, sigma: 60, digits: 0 },
          { id: "stress", name: "막 응력", unit: "MPa", center: 150, sigma: 8, digits: 0 },
          { id: "defect_count", name: "파티클·결함 수", unit: "개", center: 8, sigma: 2.5, digits: 0, upperOnly: true },
        ],
        inputs: [
          { id: "chamber_temp", name: "챔버 온도", unit: "°C", center: 200, sigma: 1.5, digits: 1 },
          { id: "chamber_pressure", name: "챔버 압력", unit: "mTorr", center: 3, sigma: 0.05, digits: 2 },
          { id: "gas_flow", name: "Ar 유량", unit: "sccm", center: 40, sigma: 0.5, digits: 1 },
          { id: "rf_power", name: "RF 전력", unit: "W", center: 3000, sigma: 25, digits: 0 },
          { id: "dep_time", name: "증착 시간", unit: "s", center: 50, sigma: 0.4, digits: 1 },
        ],
        key: ["thickness", "uniformity", "step_coverage"],
        map: "thickness",
        defectKinds: ["파티클", "스크래치", "박막 박리"],
        consumable: { name: "타깃", action: "교체", hours: 720 },
      },
      {
        id: "cvd",
        name: "CVD",
        summary: "가스를 화학 반응시켜 막을 만듦 · 막질과 단차 피복이 좋음",
        quality: [
          { id: "thickness", name: "막 두께", unit: "Å", center: 1500, sigma: 9, digits: 0 },
          { id: "uniformity", name: "두께 균일도", unit: "%", center: 1.2, sigma: 0.2, digits: 2, upperOnly: true },
          { id: "step_coverage", name: "스텝 커버리지", unit: "%", center: 80, sigma: 1.8, digits: 1 },
          { id: "dep_rate", name: "증착률", unit: "Å/min", center: 3000, sigma: 27, digits: 0 },
          { id: "stress", name: "막 응력", unit: "MPa", center: -120, sigma: 7, digits: 0 },
          { id: "defect_count", name: "파티클·결함 수", unit: "개", center: 6, sigma: 2, digits: 0, upperOnly: true },
        ],
        inputs: [
          { id: "chamber_temp", name: "챔버 온도", unit: "°C", center: 400, sigma: 1.5, digits: 1 },
          { id: "chamber_pressure", name: "챔버 압력", unit: "Torr", center: 3, sigma: 0.04, digits: 2 },
          { id: "gas_flow", name: "전구체(SiH₄) 유량", unit: "sccm", center: 300, sigma: 3, digits: 0 },
          { id: "rf_power", name: "RF 전력", unit: "W", center: 500, sigma: 6, digits: 0 },
          { id: "dep_time", name: "증착 시간", unit: "s", center: 30, sigma: 0.2, digits: 1 },
        ],
        key: ["thickness", "uniformity", "step_coverage"],
        map: "thickness",
        defectKinds: ["파티클", "스크래치", "핀홀"],
        consumable: { name: "챔버 세정", action: "세정", hours: 60 },
      },
      {
        id: "ald",
        name: "ALD",
        summary: "두 가스를 번갈아 넣어 한 층씩 쌓음 · 느리지만 가장 고름",
        quality: [
          { id: "thickness", name: "막 두께", unit: "Å", center: 200, sigma: 1.2, digits: 1 },
          { id: "uniformity", name: "두께 균일도", unit: "%", center: 0.5, sigma: 0.08, digits: 2, upperOnly: true },
          { id: "step_coverage", name: "스텝 커버리지", unit: "%", center: 98, sigma: 0.5, digits: 1 },
          { id: "dep_rate", name: "사이클당 증착률", unit: "Å/cycle", center: 1, sigma: 0.008, digits: 3 },
          { id: "stress", name: "막 응력", unit: "MPa", center: 300, sigma: 12, digits: 0 },
          { id: "defect_count", name: "파티클·결함 수", unit: "개", center: 4, sigma: 1.5, digits: 0, upperOnly: true },
        ],
        inputs: [
          { id: "cycles", name: "ALD 사이클 수", unit: "회", center: 200, sigma: 1, digits: 0 },
          { id: "chamber_temp", name: "챔버 온도", unit: "°C", center: 300, sigma: 1.2, digits: 1 },
          { id: "chamber_pressure", name: "챔버 압력", unit: "Torr", center: 1, sigma: 0.015, digits: 3 },
          { id: "gas_flow", name: "전구체 유량", unit: "sccm", center: 100, sigma: 1, digits: 1 },
          { id: "rf_power", name: "RF 전력", unit: "W", center: 200, sigma: 3, digits: 0 },
          { id: "dep_time", name: "증착 시간", unit: "s", center: 600, sigma: 3, digits: 0 },
        ],
        key: ["thickness", "uniformity", "step_coverage", "cycles"],
        map: "thickness",
        defectKinds: ["파티클", "스크래치", "핀홀"],
        consumable: { name: "챔버 세정", action: "세정", hours: 96 },
      },
    ],
  },
  implant: {
    name: "이온주입",
    path: "/implant",
    steps: [
      {
        id: "implant",
        name: "이온주입",
        summary: "붕소(B⁺, p형) 이온을 가속해 실리콘에 넣고 열처리로 활성화",
        quality: [
          { id: "rs", name: "면저항(Rs)", unit: "Ω/sq", center: 85, sigma: 0.8, digits: 1 },
          { id: "uniformity", name: "면저항 균일도", unit: "%", center: 0.8, sigma: 0.12, digits: 2, upperOnly: true },
          { id: "depth", name: "주입 깊이(Rp)", unit: "nm", center: 99, sigma: 0.6, digits: 1 },
          { id: "defect_count", name: "결함 수", unit: "개", center: 5, sigma: 1.6, digits: 0, upperOnly: true },
        ],
        inputs: [
          { id: "dose", name: "도즈", unit: "×10¹⁵/cm²", center: 1, sigma: 0.008, digits: 3 },
          { id: "energy", name: "에너지", unit: "keV", center: 30, sigma: 0.15, digits: 2 },
          { id: "beam_current", name: "빔 전류", unit: "mA", center: 10, sigma: 0.1, digits: 2 },
          { id: "tilt", name: "주입 각도(Tilt)", unit: "°", center: 7, sigma: 0.05, digits: 2 },
          { id: "twist", name: "회전 각도(Twist)", unit: "°", center: 22, sigma: 0.1, digits: 1 },
          { id: "vacuum", name: "진공도", unit: "×10⁻⁶ Torr", center: 1, sigma: 0.03, digits: 2 },
          { id: "anneal_temp", name: "열처리 온도", unit: "°C", center: 1000, sigma: 1.5, digits: 1 },
          { id: "anneal_time", name: "열처리 시간", unit: "s", center: 10, sigma: 0.1, digits: 1 },
        ],
        key: ["dose", "energy", "rs", "depth"],
        map: "rs",
        defectKinds: ["파티클", "스크래치", "결정 손상"],
        consumable: { name: "이온 소스", action: "교체", hours: 336 },
      },
    ],
  },
  metal: {
    name: "금속 배선",
    path: "/metal",
    steps: [
      {
        id: "barrier",
        name: "배리어·씨앗층",
        summary: "구리가 번지지 않게 막는 층과 도금의 바탕이 되는 씨앗층을 얇게 입힘",
        quality: [
          { id: "barrier_thickness", name: "배리어막 두께", unit: "Å", center: 100, sigma: 1, digits: 1 },
          { id: "seed_thickness", name: "씨앗층 두께", unit: "Å", center: 800, sigma: 6, digits: 0 },
          { id: "uniformity", name: "씨앗층 균일도", unit: "%", center: 1.5, sigma: 0.25, digits: 2, upperOnly: true },
          { id: "step_coverage", name: "스텝 커버리지", unit: "%", center: 60, sigma: 1.8, digits: 1 },
          { id: "defect_count", name: "파티클·결함 수", unit: "개", center: 6, sigma: 2, digits: 0, upperOnly: true },
        ],
        inputs: [
          { id: "chamber_temp", name: "챔버 온도", unit: "°C", center: 100, sigma: 0.8, digits: 1 },
          { id: "chamber_pressure", name: "챔버 압력", unit: "mTorr", center: 2, sigma: 0.04, digits: 2 },
          { id: "rf_power", name: "RF 전력", unit: "W", center: 2000, sigma: 18, digits: 0 },
          { id: "dep_time", name: "증착 시간", unit: "s", center: 40, sigma: 0.3, digits: 1 },
        ],
        key: ["barrier_thickness", "seed_thickness", "step_coverage"],
        map: "seed_thickness",
        defectKinds: ["파티클", "스크래치", "핀홀"],
        consumable: { name: "타깃", action: "교체", hours: 600 },
      },
      {
        id: "ecd",
        name: "구리 도금",
        summary: "도금액에 전류를 흘려 배선 홈을 바닥부터 구리로 채움 (ECD)",
        quality: [
          { id: "cu_thickness", name: "금속 두께", unit: "Å", center: 10000, sigma: 60, digits: 0 },
          { id: "uniformity", name: "두께 균일도", unit: "%", center: 1.8, sigma: 0.3, digits: 2, upperOnly: true },
          { id: "via_resistance", name: "비아 저항", unit: "Ω", center: 2, sigma: 0.04, digits: 2 },
          { id: "defect_count", name: "Void·결함 수", unit: "개", center: 5, sigma: 1.6, digits: 0, upperOnly: true },
        ],
        inputs: [
          { id: "plating_current", name: "도금 전류", unit: "A", center: 6, sigma: 0.06, digits: 2 },
          { id: "plating_voltage", name: "도금 전압", unit: "V", center: 1.5, sigma: 0.02, digits: 2 },
          { id: "bath_conc", name: "도금액 농도(Cu)", unit: "g/L", center: 40, sigma: 0.4, digits: 1 },
          { id: "bath_temp", name: "도금액 온도", unit: "°C", center: 25, sigma: 0.2, digits: 1 },
        ],
        key: ["cu_thickness", "plating_current", "via_resistance"],
        map: "cu_thickness",
        defectKinds: ["Void", "스크래치", "표면 돌기"],
        consumable: { name: "도금액", action: "교체", hours: 240 },
      },
      {
        id: "cmp",
        name: "CMP·검사",
        summary: "홈 위에 남은 구리를 갈아 내고 배선만 남기고 저항과 불량을 검사",
        quality: [
          { id: "removal_rate", name: "연마율", unit: "Å/min", center: 2400, sigma: 30, digits: 0 },
          { id: "line_thickness", name: "배선 두께", unit: "Å", center: 5000, sigma: 35, digits: 0 },
          { id: "uniformity", name: "두께 균일도", unit: "%", center: 2, sigma: 0.3, digits: 2, upperOnly: true },
          { id: "line_resistance", name: "배선 저항", unit: "mΩ/sq", center: 40, sigma: 0.5, digits: 1 },
          { id: "dishing", name: "디싱 깊이", unit: "Å", center: 200, sigma: 20, digits: 0, upperOnly: true },
          { id: "erosion", name: "에로전 깊이", unit: "Å", center: 120, sigma: 15, digits: 0, upperOnly: true },
          { id: "defect_count", name: "Open·Short·Void 수", unit: "개", center: 5, sigma: 1.6, digits: 0, upperOnly: true },
        ],
        inputs: [
          { id: "cmp_pressure", name: "CMP 압력", unit: "kPa", center: 14, sigma: 0.15, digits: 1 },
          { id: "rotation", name: "회전 속도", unit: "rpm", center: 90, sigma: 0.8, digits: 1 },
          { id: "slurry_flow", name: "슬러리 유량", unit: "mL/min", center: 200, sigma: 2, digits: 0 },
          { id: "polish_time", name: "연마 시간", unit: "s", center: 125, sigma: 1, digits: 1 },
        ],
        key: ["line_thickness", "line_resistance", "dishing", "erosion"],
        map: "line_thickness",
        defectKinds: ["Void", "Short", "Open"],
        consumable: { name: "연마 패드", action: "교체", hours: 60 },
      },
    ],
  },
  // 습식 식각의 설비 항목과 기준값은 산화막을 BOE(불산 계열)로 식각한다고 가정한 값이다.
  wet: {
    name: "습식 식각",
    path: "/etch",
    steps: [
      {
        id: "wet",
        name: "습식 식각",
        summary: "산화막을 BOE 용액에 담가 녹임 · 옆으로도 깎여(등방성) 언더컷이 생김",
        quality: [
          { id: "etch_rate", name: "식각률", unit: "nm/min", center: 100, sigma: 1.5, digits: 1 },
          { id: "uniformity", name: "식각 균일도", unit: "%", center: 2.5, sigma: 0.4, digits: 2, upperOnly: true },
          { id: "selectivity", name: "선택비", unit: ":1", center: 40, sigma: 1.5, digits: 1 },
          { id: "undercut", name: "언더컷 폭", unit: "nm", center: 120, sigma: 2.2, digits: 1, upperOnly: true },
          { id: "defect_count", name: "잔류물·결함 수", unit: "개", center: 6, sigma: 2, digits: 0, upperOnly: true },
        ],
        inputs: [
          { id: "chemical_temp", name: "약액 온도", unit: "°C", center: 25, sigma: 0.2, digits: 1 },
          { id: "chemical_conc", name: "불산(HF) 농도", unit: "%", center: 7, sigma: 0.1, digits: 2 },
          { id: "dip_time", name: "담금 시간", unit: "s", center: 72, sigma: 0.6, digits: 1 },
          { id: "flow_rate", name: "순환 유량", unit: "L/min", center: 20, sigma: 0.3, digits: 1 },
          { id: "rinse_time", name: "린스 시간", unit: "s", center: 300, sigma: 3, digits: 0 },
        ],
        key: ["etch_rate", "undercut", "chemical_temp"],
        map: "etch_rate",
        defectKinds: ["잔류물", "스크래치", "파티클"],
        consumable: { name: "약액", action: "교체", hours: 72 },
      },
    ],
  },
};
export const FILM_STEPS = Object.values(FILMS).flatMap((spec) => spec.steps);

export type Level = "normal" | "caution" | "abnormal";

/** ±2σ 초과는 주의, ±3σ 초과는 이상 */
export function levelOf(metric: Metric, value: number): Level {
  const z = (value - metric.center) / metric.sigma;
  const distance = metric.upperOnly ? z : metric.lowerOnly ? -z : Math.abs(z);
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
  const margin = metric.upperOnly ? upper : metric.lowerOnly ? lower : Math.min(upper, lower);
  return margin / (3 * deviation);
}

/** 균일도(%) = (최대 − 최소) / (2 × 평균) × 100. 낮을수록 고르다. */
export function uniformityOf(sites: number[]): number {
  const mean = sites.reduce((total, v) => total + v, 0) / sites.length;
  return ((Math.max(...sites) - Math.min(...sites)) / (2 * mean)) * 100;
}

export type EdsStepId = "test" | "repair";
export type EdsStep = {
  id: EdsStepId;
  name: string;
  summary: string;
  /** 첫 항목은 수율(yield)이다. 수율은 Bin 맵에서 계산한다. */
  quality: Metric[];
  inputs: Metric[];
  key: string[];
  consumable: { name: string; action: string; hours: number };
};

/** EDS 검사의 두 단계. 수율은 양품 칩 수 ÷ 전체 칩 수다. */
export const EDS_STEPS: EdsStep[] = [
  {
    id: "test",
    name: "전기 특성 검사",
    summary: "ET Test·WBI, Hot/Cold 검사 · 탐침을 칩 패드에 대고 신호를 비교해 판정",
    quality: [
      { id: "yield", name: "1차 검사 수율", unit: "%", center: 90, sigma: 2, digits: 1, lowerOnly: true },
      { id: "vth", name: "문턱 전압(Vth)", unit: "V", center: 0.45, sigma: 0.008, digits: 3 },
      { id: "idsat", name: "포화 전류(Idsat)", unit: "µA", center: 600, sigma: 6, digits: 0 },
      { id: "leakage", name: "누설 전류", unit: "nA", center: 2, sigma: 0.25, digits: 2, upperOnly: true },
      { id: "retest_rate", name: "재검사율", unit: "%", center: 2, sigma: 0.4, digits: 2, upperOnly: true },
    ],
    inputs: [
      { id: "hot_temp", name: "고온 테스트 온도", unit: "°C", center: 85, sigma: 0.5, digits: 1 },
      { id: "cold_temp", name: "저온 테스트 온도", unit: "°C", center: -25, sigma: 0.5, digits: 1 },
      { id: "test_voltage", name: "인가 전압", unit: "V", center: 1.2, sigma: 0.006, digits: 3 },
      { id: "test_time", name: "테스트 시간", unit: "s", center: 420, sigma: 4, digits: 0 },
      { id: "burnin_temp", name: "번인 온도", unit: "°C", center: 125, sigma: 0.8, digits: 1 },
      { id: "burnin_voltage", name: "번인 전압", unit: "V", center: 1.45, sigma: 0.008, digits: 3 },
      { id: "burnin_time", name: "번인 시간", unit: "h", center: 8, sigma: 0.05, digits: 2 },
    ],
    key: ["yield", "leakage", "burnin_temp"],
    consumable: { name: "프로브 카드", action: "교체", hours: 400 },
  },
  {
    id: "repair",
    name: "불량 선별·수선",
    summary: "레이저 수선·재검사, 뒷면 연마, 잉킹 · 불량 셀은 여분 셀로 대체",
    quality: [
      { id: "yield", name: "최종 EDS 수율", unit: "%", center: 94, sigma: 1.5, digits: 1, lowerOnly: true },
      { id: "repair_rate", name: "수선 성공률", unit: "%", center: 60, sigma: 11, digits: 1, lowerOnly: true },
      { id: "retest_rate", name: "재검사율", unit: "%", center: 3, sigma: 0.5, digits: 2, upperOnly: true },
      { id: "die_thickness", name: "연마 후 두께", unit: "µm", center: 100, sigma: 1.5, digits: 1 },
      { id: "map_accuracy", name: "양·불량 맵 정확도", unit: "%", center: 99.9, sigma: 0.02, digits: 2, lowerOnly: true },
    ],
    inputs: [
      { id: "laser_energy", name: "레이저 에너지", unit: "µJ", center: 0.5, sigma: 0.006, digits: 3 },
      { id: "repair_time", name: "수선 시간", unit: "s", center: 90, sigma: 2, digits: 0 },
      { id: "grind_speed", name: "연마 이송 속도", unit: "µm/s", center: 3, sigma: 0.05, digits: 2 },
      { id: "wheel_speed", name: "휠 회전 속도", unit: "rpm", center: 3000, sigma: 20, digits: 0 },
      { id: "tape_thickness", name: "보호 테이프 두께", unit: "µm", center: 150, sigma: 1, digits: 0 },
    ],
    key: ["yield", "repair_rate", "die_thickness"],
    consumable: { name: "연삭 휠", action: "교체", hours: 300 },
  },
];

/** Bin 번호는 1부터다. 1은 양품, 6은 수선해서 양품이 된 칩 */
export const BINS = [
  "양품",
  "Open·Short",
  "기능 불량",
  "속도 불량",
  "누설 전류",
  "수선 양품",
] as const;
export const isGoodBin = (bin: number) => bin === 1 || bin === 6;

const DIE_GRID = 20;
/** 웨이퍼 안에 온전히 들어가는 칩의 중심(반지름 1 기준). Bin 배열은 이 순서다. */
export const DIE_SIZE = 2 / DIE_GRID;
export const DIES = Array.from({ length: DIE_GRID * DIE_GRID }, (_, i) => ({
  x: ((i % DIE_GRID) + 0.5) * DIE_SIZE - 1,
  y: 1 - (Math.floor(i / DIE_GRID) + 0.5) * DIE_SIZE,
})).filter(({ x, y }) => Math.hypot(x, y) <= 0.97);

/** 불량 칩이 모인 모양을 간단한 규칙으로 판정한다. */
export function binPattern(bins: number[]): string {
  const failed = DIES.map((die, i) => ({ ...die, bad: !isGoodBin(bins[i]) }));
  const rate = (dies: typeof failed) => dies.filter((d) => d.bad).length / (dies.length || 1);
  const total = rate(failed);
  const zone = (inside: (radius: number) => boolean) => {
    const own = rate(failed.filter((d) => inside(Math.hypot(d.x, d.y))));
    return own > 0.3 && own > total * 2;
  };
  if (zone((r) => r > 0.8)) return "가장자리 링";
  if (zone((r) => r < 0.38)) return "중앙 집중";

  // 맞닿은 불량 칩의 가장 큰 덩어리를 찾는다.
  const rest = new Set(failed.filter((d) => d.bad));
  let largest: typeof failed = [];
  for (const start of rest) {
    rest.delete(start);
    const group = [start];
    for (const die of group) {
      for (const other of rest) {
        if (Math.hypot(other.x - die.x, other.y - die.y) < DIE_SIZE * 1.5) {
          rest.delete(other);
          group.push(other);
        }
      }
    }
    if (group.length > largest.length) largest = group;
  }
  if (largest.length < 9) return "특이 패턴 없음";
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const cx = mean(largest.map((d) => d.x));
  const cy = mean(largest.map((d) => d.y));
  const xx = mean(largest.map((d) => (d.x - cx) ** 2));
  const yy = mean(largest.map((d) => (d.y - cy) ** 2));
  const xy = mean(largest.map((d) => (d.x - cx) * (d.y - cy)));
  const spread = Math.hypot(xx - yy, 2 * xy);
  // 긴 축과 짧은 축의 분산 비가 크면 선 모양이다.
  return (xx + yy + spread) / (xx + yy - spread) > 6 ? "스크래치" : "국부 집중";
}

export type PackagingStepId = "dice" | "bond" | "mold" | "final";
export type PackagingStep = {
  id: PackagingStepId;
  name: string;
  summary: string;
  /** 첫 항목은 수율(yield)이다. 수율은 패키지별 판정(Bin)에서 계산한다. */
  quality: Metric[];
  inputs: Metric[];
  key: string[];
  consumable: { name: string; action: string; hours: number };
  /** Bin 번호 순서의 판정 이름. 1번만 양품이다. */
  bins: readonly string[];
  /** 정상일 때 Bin별 불량 비율(2번부터) */
  failRates: number[];
};

const stepYield = (name: string, center: number, sigma: number): Metric => ({
  id: "yield", name, unit: "%", center, sigma, digits: 1, lowerOnly: true,
});

/** 패키징 4단계. 앞 세 단계의 수율을 곱한 값이 조립 수율이다. */
export const PACKAGING_STEPS: PackagingStep[] = [
  {
    id: "dice",
    name: "칩 절단",
    summary: "블레이드로 절단선을 따라 잘라 웨이퍼를 낱개 칩으로 분리",
    quality: [
      stepYield("절단 수율", 99.6, 0.7),
      { id: "chipping", name: "치핑 크기", unit: "µm", center: 8, sigma: 0.8, digits: 1, upperOnly: true },
      { id: "warpage", name: "칩 휨", unit: "µm", center: 30, sigma: 2.5, digits: 1, upperOnly: true },
    ],
    inputs: [
      { id: "cut_speed", name: "절단 속도", unit: "mm/s", center: 40, sigma: 0.8, digits: 1 },
      { id: "spindle_speed", name: "스핀들 회전수", unit: "rpm", center: 30000, sigma: 150, digits: 0 },
    ],
    key: ["yield", "chipping", "cut_speed"],
    consumable: { name: "블레이드", action: "교체", hours: 200 },
    bins: ["양품", "치핑", "균열", "오염"],
    failRates: [0.0022, 0.0012, 0.0006],
  },
  {
    id: "bond",
    name: "접착·배선",
    summary: "다이 어태치로 칩을 기판에 붙이고 열·압력·초음파로 금속선을 연결",
    quality: [
      stepYield("접착·배선 수율", 99.2, 0.9),
      { id: "pull_strength", name: "Pull 강도", unit: "gf", center: 10, sigma: 0.4, digits: 2, lowerOnly: true },
      { id: "shear_strength", name: "Shear 강도", unit: "gf", center: 45, sigma: 1.5, digits: 1, lowerOnly: true },
      { id: "position_error", name: "위치 오차", unit: "µm", center: 5, sigma: 0.7, digits: 1, upperOnly: true },
    ],
    inputs: [
      { id: "bond_temp", name: "본딩 온도", unit: "°C", center: 220, sigma: 1.2, digits: 1 },
      { id: "bond_force", name: "본딩 압력", unit: "gf", center: 35, sigma: 0.6, digits: 1 },
      { id: "ultrasonic", name: "초음파 출력", unit: "mW", center: 120, sigma: 1.5, digits: 1 },
    ],
    key: ["yield", "pull_strength", "bond_temp"],
    consumable: { name: "캐필러리", action: "교체", hours: 150 },
    bins: ["양품", "접착 빈틈", "위치 어긋남", "본딩 Open", "본딩 Short"],
    failRates: [0.0025, 0.0015, 0.0028, 0.0012],
  },
  {
    id: "mold",
    name: "성형·마무리",
    summary: "에폭시 수지(EMC)로 감싸 밀봉한 뒤 솔더볼 부착·개별 절단·마킹",
    quality: [
      stepYield("성형 수율", 99.4, 0.8),
      { id: "void_rate", name: "몰드 Void율", unit: "%", center: 0.8, sigma: 0.12, digits: 2, upperOnly: true },
      { id: "package_warp", name: "패키지 휨", unit: "µm", center: 50, sigma: 4, digits: 1, upperOnly: true },
    ],
    inputs: [
      { id: "mold_temp", name: "몰딩 온도", unit: "°C", center: 175, sigma: 0.8, digits: 1 },
      { id: "mold_pressure", name: "몰딩 압력", unit: "MPa", center: 7, sigma: 0.12, digits: 2 },
      { id: "cure_time", name: "몰딩 시간", unit: "s", center: 120, sigma: 1.5, digits: 0 },
    ],
    key: ["yield", "void_rate", "mold_temp"],
    consumable: { name: "금형", action: "세정", hours: 120 },
    bins: ["양품", "몰드 Void", "휨 초과", "볼 누락", "외관 불량"],
    failRates: [0.0024, 0.0016, 0.0011, 0.0009],
  },
  {
    id: "final",
    name: "파이널 테스트",
    summary: "핸들러가 패키지를 소켓에 넣고 전기 특성·기능·신뢰성을 확인",
    quality: [
      stepYield("최종 수율", 98, 1.4),
      { id: "retest_rate", name: "재검사율", unit: "%", center: 2.5, sigma: 0.4, digits: 2, upperOnly: true },
    ],
    inputs: [
      { id: "test_temp", name: "테스트 온도", unit: "°C", center: 85, sigma: 0.5, digits: 1 },
      { id: "test_time", name: "테스트 시간", unit: "s", center: 180, sigma: 2, digits: 0 },
    ],
    key: ["yield", "retest_rate", "test_temp"],
    consumable: { name: "테스트 소켓", action: "교체", hours: 300 },
    bins: ["양품", "Open·Short", "기능 불량", "속도 불량", "누설 전류"],
    failRates: [0.004, 0.008, 0.005, 0.003],
  },
];

/** 처리 한 번에 판정을 저장하는 패키지 수 */
export const PACKAGE_SAMPLE = 200;
