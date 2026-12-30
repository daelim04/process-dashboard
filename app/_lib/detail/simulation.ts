// 웨이퍼 제조·산화·포토·식각·증착·이온주입·금속 배선 상세 화면의 시뮬레이션 데이터. (장비, 시각)에 대해 결정적이다.
// scripts/db.mts가 Node로 직접 실행하므로 import 경로에 .ts 확장자가 필요하다.

import { PROCESSES } from "../processes.ts";
import {
  rand,
  simulateHour,
  simulationSource,
  toolMoves,
  toolName,
  TOOLS_PER_PROCESS,
  toolState,
  toolStateEvents,
} from "../simulation.ts";
import { predictThickness } from "./deal-grove.ts";
import {
  CONSUMABLE_METRIC,
  DIES,
  EDS_STEPS,
  isGoodBin,
  DEFECT_KINDS,
  FILM_STEPS,
  implantDepth,
  INSPECTION_STEP,
  OXIDATION_METRICS,
  OXIDATION_STEP,
  PACKAGE_SAMPLE,
  PACKAGING_STEPS,
  PATTERNS,
  THICKNESS_SITES,
  uniformityOf,
  WAFER_STEPS,
  ZONE_METRICS,
  type DetailProcessId,
  type Method,
  type Metric,
  type PatternId,
  type WaferStepId,
} from "./metrics.ts";
import type { DetailRaw, DetailSource, RunMap } from "./source.ts";

const EXCURSION_RATE = 0.02;
/** 종합 화면의 공정은 장비가 매시간 처리하므로 이탈 비율을 낮춘다. */
const PATTERN_EXCURSION_RATE = 0.008;
const MAP_LOOKBACK_HOURS = 14 * 24;

type SimTool = {
  id: string;
  process: DetailProcessId;
  step: string;
  /** 난수와 상태 이력에 쓰는 번호. 종합 화면의 공정 번호(0~4)와 겹치지 않는다. */
  key: number;
  index: number;
  everyHours: number;
  batch: number;
  scrapRate: number;
  /** 장비와 가동 이력이 종합 화면과 같다. */
  shared?: boolean;
};

const isPattern = (process: DetailProcessId): process is PatternId =>
  process === "photo" || process === "etch";

/** 종합 화면의 장비를 그대로 쓴다. 처리 매수와 불량 매수도 그 실적을 나눈 값이다. */
const PATTERN_TOOLS: SimTool[] = (["photo", "etch"] as const).flatMap((id) => {
  const key = PROCESSES.findIndex((process) => process.id === id);
  return Array.from({ length: TOOLS_PER_PROCESS }, (_, index) => ({
    id: toolName(key, index),
    process: id,
    step: id,
    key,
    index,
    everyHours: 1,
    batch: 0,
    scrapRate: 0,
    shared: true,
  }));
});

const sharedTool = (key: number, index: number, process: DetailProcessId, step: string): SimTool => ({
  id: toolName(key, index),
  process,
  step,
  key,
  index,
  everyHours: 1,
  batch: 0,
  scrapRate: 0,
  shared: true,
});
const overviewKey = (id: string) => PROCESSES.findIndex((process) => process.id === id);

/** 증착·이온주입·CMP는 종합 화면의 장비를 그대로 쓰고, 배리어·도금 장비만 새로 둔다. */
const FILM_TOOLS: SimTool[] = [
  ...["pvd", "cvd", "cvd", "ald"].map((step, i) => sharedTool(overviewKey("cvd"), i, "cvd", step)),
  ...[0, 1, 2, 3].map((i) => sharedTool(overviewKey("implant"), i, "implant", "implant")),
  ...[
    { step: "barrier", prefix: "BAR", key: 30 },
    { step: "ecd", prefix: "ECD", key: 31 },
  ].flatMap(({ step, prefix, key }) =>
    [0, 1].map((index) => ({
      id: `${prefix}-0${index + 1}`,
      process: "metal" as const,
      step,
      key,
      index,
      everyHours: 1,
      batch: 0,
      scrapRate: 0.006,
    })),
  ),
  ...[0, 1, 2, 3].map((i) => sharedTool(overviewKey("cmp"), i, "metal", "cmp")),
  // 습식 식각 장비는 종합 화면에 넣지 않는다.
  ...[0, 1].map((index) => ({
    id: `WET-0${index + 1}`,
    process: "wet" as const,
    step: "wet",
    key: 60,
    index,
    everyHours: 1,
    batch: 0,
    scrapRate: 0.006,
  })),
];
/** 종합 화면의 SPC 항목과 같은 측정값 */
const OVERVIEW_METRICS: Record<string, string> = { cvd: "thickness", implant: "rs", cmp: "removal_rate" };

const WAFER_TOOLS: Record<WaferStepId, { prefix: string; scrapRate: number }> = {
  ingot: { prefix: "CZ", scrapRate: 0.012 },
  slice: { prefix: "SAW", scrapRate: 0.01 },
  edge: { prefix: "EDG", scrapRate: 0.005 },
  lap: { prefix: "LAP", scrapRate: 0.007 },
  polish: { prefix: "POL", scrapRate: 0.009 },
  clean: { prefix: "CLN", scrapRate: 0.006 },
};

export const DETAIL_TOOLS: SimTool[] = [
  ...WAFER_STEPS.flatMap(({ id }, step) =>
    [0, 1].map((index) => ({
      id: `${WAFER_TOOLS[id].prefix}-0${index + 1}`,
      process: "wafer" as const,
      step: id,
      key: 10 + step,
      index,
      everyHours: 2,
      batch: 25,
      scrapRate: WAFER_TOOLS[id].scrapRate,
    })),
  ),
  ...[0, 1, 2, 3].map((index) => ({
    id: `OXD-0${index + 1}`,
    process: "oxidation" as const,
    step: OXIDATION_STEP,
    key: 20,
    index,
    everyHours: 3,
    batch: 100,
    scrapRate: 0.006,
  })),
  ...PATTERN_TOOLS,
  ...FILM_TOOLS,
  ...[
    { step: "test", prefix: "TST", key: 40, count: 4 },
    { step: "repair", prefix: "RPR", key: 41, count: 2 },
  ].flatMap(({ step, prefix, key, count }) =>
    Array.from({ length: count }, (_, index) => ({
      id: `${prefix}-0${index + 1}`,
      process: "eds" as const,
      step,
      key,
      index,
      everyHours: 1,
      batch: 25,
      scrapRate: 0,
    })),
  ),
  ...[
    { step: "dice", prefix: "DCS", key: 50, count: 2 },
    { step: "bond", prefix: "BND", key: 51, count: 4 },
    { step: "mold", prefix: "MLD", key: 52, count: 2 },
    { step: "final", prefix: "FTS", key: 53, count: 4 },
  ].flatMap(({ step, prefix, key, count }) =>
    Array.from({ length: count }, (_, index) => ({
      id: `${prefix}-0${index + 1}`,
      process: "packaging" as const,
      step,
      key,
      index,
      everyHours: 1,
      batch: 25,
      scrapRate: 0,
    })),
  ),
];

export type SimRun = RunMap & {
  process: DetailProcessId;
  step: string;
  wafers: number;
  scrap: number;
  values: Record<string, number>;
};

function gaussian(...keys: number[]): number {
  return (
    Math.sqrt(-2 * Math.log(1 - rand(101, ...keys))) *
    Math.cos(2 * Math.PI * rand(102, ...keys))
  );
}

function defectMap(
  count: number,
  keys: number[],
  kinds: readonly string[] = DEFECT_KINDS,
): RunMap["defects"] {
  const angle = 2 * Math.PI * rand(110, ...keys);
  const offset = 0.6 * (rand(111, ...keys) - 0.5);
  return Array.from({ length: count }, (_, i) => {
    const kind = rand(112, ...keys, i);
    if (kind < 0.25) {
      // 스크래치는 한 직선을 따라 나타난다.
      const along = 0.9 * (rand(113, ...keys, i) - 0.5);
      return {
        x: along * Math.cos(angle) - offset * Math.sin(angle),
        y: along * Math.sin(angle) + offset * Math.cos(angle),
        kind: kinds[1],
      };
    }
    const radius = 0.95 * Math.sqrt(rand(114, ...keys, i));
    const theta = 2 * Math.PI * rand(115, ...keys, i);
    return {
      x: radius * Math.cos(theta),
      y: radius * Math.sin(theta),
      kind: kind < 0.75 ? kinds[0] : kinds[2],
    };
  });
}

/** 평균과 균일도가 주어진 값과 일치하는 두께 분포 */
function thicknessMap(mean: number, uniformity: number, keys: number[]): number[] {
  const tilt = 2 * Math.PI * rand(120, ...keys);
  const bowl = rand(121, ...keys) < 0.5 ? -1 : 1;
  const shape = THICKNESS_SITES.map(
    ({ x, y }, i) =>
      bowl * (x * x + y * y) +
      0.4 * (x * Math.cos(tilt) + y * Math.sin(tilt)) +
      0.15 * gaussian(122, ...keys, i),
  );
  const average = shape.reduce((total, v) => total + v, 0) / shape.length;
  const range = Math.max(...shape) - Math.min(...shape);
  const scale = (2 * uniformity) / 100 / range;
  return shape.map((v) => mean * (1 + (v - average) * scale));
}

/** 그 시각의 불량 매수를 가동 중인 장비에 나눈다. 합계는 종합 화면과 같다. */
function shareOfScrap(tool: SimTool, hour: number, total: number): number {
  const running = Array.from({ length: TOOLS_PER_PROCESS }, (_, i) => i).filter(
    (i) => toolState(tool.key, i, hour) === "run",
  );
  const position = (running.indexOf(tool.index) + hour) % running.length;
  return (
    Math.floor(total / running.length) + (position < total % running.length ? 1 : 0)
  );
}

function simulatePatternRun(tool: SimTool, process: PatternId, hour: number): SimRun {
  const { key, index } = tool;
  const keys = [key, index, hour];
  const spec = PATTERNS[process];
  const metrics = [...spec.quality, ...spec.inputs];
  const excursion =
    rand(104, ...keys) < PATTERN_EXCURSION_RATE
      ? Math.floor(rand(105, ...keys) * metrics.length)
      : -1;
  const hourly = simulateHour(key, hour);

  const values: Record<string, number> = {};
  metrics.forEach((metric, i) => {
    const sign = metric.upperOnly || rand(106, ...keys) < 0.5 ? 1 : -1;
    const z = i === excursion ? sign * 3.6 : 0.75 * gaussian(...keys, i);
    let value = metric.center + z * metric.sigma;
    // Overlay와 초점 오차처럼 중심이 0인 항목은 음수도 정상이다.
    if (metric.upperOnly) value = Math.max(metric.center * 0.2, value);
    values[metric.id] = metric.unit === "개" ? Math.round(value) : value;
  });

  // 종합 화면의 SPC 측정값은 그 시각에 가동한 첫 장비의 것으로 본다.
  const first = Array.from({ length: TOOLS_PER_PROCESS }, (_, i) => i).find(
    (i) => toolState(key, i, hour) === "run",
  );
  if (index === first) {
    values[process === "photo" ? "cd" : "depth"] = hourly.spcValue;
  }
  if (process === "etch") {
    // CD Bias = 식각 후 CD − 현상 후 CD
    values.cd_bias = values.after_cd - PATTERNS.photo.quality[0].center;
  }

  const sites = thicknessMap(
    values[spec.map.metric],
    values.uniformity ?? 0.8 + 0.25 * gaussian(...keys, 90),
    keys,
  );
  if (process === "etch") values.uniformity = uniformityOf(sites);

  const wafers = toolMoves(key, index, hour);
  const total = hourly.scrap.reduce((sum, row) => sum + row.count, 0);
  return {
    run: `${tool.id}-${hour}`,
    process,
    tool: tool.id,
    step: tool.step,
    method: null,
    at: hour,
    wafers,
    scrap: Math.min(wafers, shareOfScrap(tool, hour, total)),
    values,
    defects: defectMap(values.defect_count, keys, spec.defectKinds),
    sites,
    bins: null,
  };
}

function simulateFilmRun(tool: SimTool, hour: number): SimRun {
  const { key, index } = tool;
  const keys = [key, index, hour];
  const spec = FILM_STEPS.find((step) => step.id === tool.step)!;
  const metrics = [...spec.quality, ...spec.inputs];
  const excursion =
    rand(104, ...keys) < PATTERN_EXCURSION_RATE
      ? Math.floor(rand(105, ...keys) * metrics.length)
      : -1;

  const values: Record<string, number> = {};
  metrics.forEach((metric, i) => {
    const sign = metric.upperOnly || rand(106, ...keys) < 0.5 ? 1 : -1;
    const z = i === excursion ? sign * 3.6 : 0.75 * gaussian(...keys, i);
    let value = metric.center + z * metric.sigma;
    if (metric.upperOnly) value = Math.max(metric.center * 0.2, value);
    values[metric.id] = ["개", "회"].includes(metric.unit) ? Math.round(value) : value;
  });

  let scrap: number;
  // 종합 화면과 함께 쓰지 않는 장비는 2대가 4대와 같은 양을 처리한다.
  const wafers = toolMoves(key, index, hour) * (tool.shared ? 1 : 2);
  if (tool.shared) {
    const hourly = simulateHour(key, hour);
    // 종합 화면의 SPC 측정값은 그 시각에 가동한 같은 단계의 첫 장비의 것으로 본다.
    const first = FILM_TOOLS.find(
      (t) => t.key === key && t.step === tool.step && toolState(key, t.index, hour) === "run",
    );
    const metric = OVERVIEW_METRICS[tool.step];
    if (metric && first === tool) values[metric] = hourly.spcValue;
    scrap = shareOfScrap(tool, hour, hourly.scrap.reduce((sum, row) => sum + row.count, 0));
  } else {
    scrap = Math.floor(
      wafers * tool.scrapRate * (excursion >= 0 ? 4 : 1) + rand(107, ...keys),
    );
  }
  // 서로 계산되는 항목은 값이 어긋나지 않게 맞춘다.
  if (values.cycles) values.dep_rate = values.thickness / values.cycles;
  else if (values.dep_rate) values.dep_rate = (values.thickness / values.dep_time) * 60;
  // 등방성 식각이라 옆으로도 깊이만큼 깎인다.
  if (values.undercut) values.undercut = (values.etch_rate * values.dip_time) / 60;
  if (values.energy) values.depth = implantDepth(values.energy).depth;

  const sites = thicknessMap(values[spec.map], values.uniformity, keys);
  values.uniformity = uniformityOf(sites);
  const { hours } = spec.consumable;
  values[CONSUMABLE_METRIC] =
    (((hour + Math.floor(hours * rand(108, key, index))) % hours) / hours) * 100;

  return {
    run: `${tool.id}-${hour}`,
    process: tool.process,
    tool: tool.id,
    step: tool.step,
    method: null,
    at: hour,
    wafers,
    scrap: Math.min(wafers, scrap),
    values,
    defects: defectMap(values.defect_count, keys, spec.defectKinds),
    sites,
    bins: null,
  };
}

/** 대표 웨이퍼 한 장의 칩별 Bin. 가끔 특정 모양으로 불량이 몰린다. */
function binMap(keys: number[]): number[] {
  const chance = rand(130, ...keys);
  const angle = 2 * Math.PI * rand(131, ...keys);
  const offset = 0.8 * (rand(132, ...keys) - 0.5);
  const extra = (x: number, y: number) => {
    const radius = Math.hypot(x, y);
    if (chance < 0.012) return radius < 0.38 ? 0.6 : 0;
    if (chance < 0.024) return radius > 0.8 ? 0.55 : 0;
    if (chance < 0.032) {
      const across = y * Math.cos(angle) - x * Math.sin(angle) - offset;
      const along = x * Math.cos(angle) + y * Math.sin(angle);
      return Math.abs(across) < 0.07 && Math.abs(along) < 0.7 ? 0.9 : 0;
    }
    if (chance < 0.04) {
      return Math.hypot(x - 0.5 * Math.cos(angle), y - 0.5 * Math.sin(angle)) < 0.25 ? 0.85 : 0;
    }
    return 0;
  };
  return DIES.map(({ x, y }, i) => {
    const edge = Math.hypot(x, y) > 0.82 ? 0.05 : 0;
    if (rand(133, ...keys, i) >= 0.075 + edge + extra(x, y)) return 1;
    const kind = rand(134, ...keys, i);
    return kind < 0.2 ? 2 : kind < 0.6 ? 3 : kind < 0.85 ? 4 : 5;
  });
}

function simulateEdsRun(tool: SimTool, hour: number): SimRun {
  const { key, index } = tool;
  const keys = [key, index, hour];
  const spec = EDS_STEPS.find((step) => step.id === tool.step)!;
  const metrics = [...spec.quality, ...spec.inputs];
  const excursion =
    rand(104, ...keys) < PATTERN_EXCURSION_RATE
      ? Math.floor(rand(105, ...keys) * metrics.length)
      : -1;
  const values: Record<string, number> = {};
  metrics.forEach((metric, i) => {
    const bad = metric.upperOnly ? 1 : metric.lowerOnly ? -1 : rand(106, ...keys) < 0.5 ? 1 : -1;
    const value = metric.center + (i === excursion ? bad * 3.6 : 0.75 * gaussian(...keys, i)) * metric.sigma;
    values[metric.id] = Math.min(metric.unit === "%" ? 100 : Infinity, value);
  });

  let bins = binMap(keys);
  if (tool.step === "repair") {
    // 셀 불량(기능·속도)만 여분 셀로 고칠 수 있다.
    const success = 0.6 + (values.repair_rate - 60) / 250;
    const cells = bins.filter((bin) => bin === 3 || bin === 4).length;
    bins = bins.map((bin, i) =>
      (bin === 3 || bin === 4) && rand(135, ...keys, i) < success ? 6 : bin,
    );
    const repaired = bins.filter((bin) => bin === 6).length;
    values.repair_rate = cells === 0 ? 100 : (repaired / cells) * 100;
  }
  values.yield = (bins.filter(isGoodBin).length / bins.length) * 100;
  const { hours } = spec.consumable;
  values[CONSUMABLE_METRIC] =
    (((hour + Math.floor(hours * rand(108, key, index))) % hours) / hours) * 100;

  return {
    run: `${tool.id}-${hour}`,
    process: "eds",
    tool: tool.id,
    step: tool.step,
    method: null,
    at: hour,
    wafers: tool.batch,
    // 칩 단위로 판정하므로 웨이퍼 폐기는 없다.
    scrap: 0,
    values,
    defects: [],
    sites: null,
    bins,
  };
}

function simulatePackagingRun(tool: SimTool, hour: number): SimRun {
  const { key, index } = tool;
  const keys = [key, index, hour];
  const spec = PACKAGING_STEPS.find((step) => step.id === tool.step)!;
  const metrics = [...spec.quality, ...spec.inputs];
  const excursion =
    rand(104, ...keys) < PATTERN_EXCURSION_RATE
      ? Math.floor(rand(105, ...keys) * metrics.length)
      : -1;
  const values: Record<string, number> = {};
  metrics.forEach((metric, i) => {
    const bad = metric.upperOnly ? 1 : metric.lowerOnly ? -1 : rand(106, ...keys) < 0.5 ? 1 : -1;
    const value = metric.center + (i === excursion ? bad * 3.6 : 0.75 * gaussian(...keys, i)) * metric.sigma;
    values[metric.id] = Math.max(metric.upperOnly ? metric.center * 0.2 : -Infinity, value);
  });

  // 이상이 생긴 처리에서는 불량이 함께 늘어난다.
  const scale = excursion >= 0 ? 6 : 1;
  const bins = Array.from({ length: PACKAGE_SAMPLE }, (_, unit) => {
    let chance = rand(136, ...keys, unit);
    const kind = spec.failRates.findIndex((rate) => (chance -= rate * scale) < 0);
    return kind < 0 ? 1 : kind + 2;
  });
  values.yield = (bins.filter(isGoodBin).length / bins.length) * 100;
  const { hours } = spec.consumable;
  values[CONSUMABLE_METRIC] =
    (((hour + Math.floor(hours * rand(108, key, index))) % hours) / hours) * 100;

  return {
    run: `${tool.id}-${hour}`,
    process: "packaging",
    tool: tool.id,
    step: tool.step,
    method: null,
    at: hour,
    wafers: tool.batch,
    // 패키지 단위로 판정하므로 웨이퍼 폐기는 없다.
    scrap: 0,
    values,
    defects: [],
    sites: null,
    bins,
  };
}

/** 그 시각에 끝난 처리. 장비가 멈춰 있거나 처리 주기가 아니면 null */
export function simulateRun(tool: SimTool, hour: number): SimRun | null {
  const { key, index, everyHours, batch } = tool;
  if ((hour + index) % everyHours !== 0) return null;
  if (toolState(key, index, hour) !== "run") return null;
  if (tool.process === "eds") return simulateEdsRun(tool, hour);
  if (tool.process === "packaging") return simulatePackagingRun(tool, hour);
  if (isPattern(tool.process)) return simulatePatternRun(tool, tool.process, hour);
  if (tool.process !== "wafer" && tool.process !== "oxidation") return simulateFilmRun(tool, hour);

  const keys = [key, index, hour];
  const method: Method | null =
    tool.process === "wafer"
      ? null
      : rand(103, key, index, Math.floor(hour / 12)) < 0.5
        ? "dry"
        : "wet";
  const metrics: readonly Metric[] =
    method === null
      ? WAFER_STEPS.find((step) => step.id === tool.step)!.metrics
      : OXIDATION_METRICS[method];
  const excursion =
    rand(104, ...keys) < EXCURSION_RATE
      ? Math.floor(rand(105, ...keys) * metrics.length)
      : -1;

  const values: Record<string, number> = {};
  metrics.forEach((metric, i) => {
    const sign = metric.upperOnly || rand(106, ...keys) < 0.5 ? 1 : -1;
    const z = i === excursion ? sign * 3.6 : 0.75 * gaussian(...keys, i);
    let center = metric.center;
    if (metric.id === "oxide_thickness") {
      center = predictThickness({
        method: method!,
        celsius:
          ZONE_METRICS.reduce((total, id) => total + values[id], 0) /
          ZONE_METRICS.length,
        minutes: values.process_time,
        kPa: values.pressure,
      });
    }
    const value = Math.max(
      metric.upperOnly ? metric.center * 0.2 : 0,
      center + z * metric.sigma,
    );
    values[metric.id] = metric.unit === "개" ? Math.round(value) : value;
  });

  let sites: number[] | null = null;
  if (method !== null) {
    sites = thicknessMap(values.oxide_thickness, values.uniformity, keys);
    values.uniformity = uniformityOf(sites);
  }
  const expected = batch * tool.scrapRate * (excursion >= 0 ? 4 : 1);
  return {
    run: `${tool.id}-${hour}`,
    process: tool.process,
    tool: tool.id,
    step: tool.step,
    method,
    at: hour,
    wafers: batch,
    scrap: Math.floor(expected + rand(107, ...keys)),
    values,
    defects:
      tool.step === INSPECTION_STEP ? defectMap(values.defects, keys) : [],
    sites,
    bins: null,
  };
}

export function simulateDetailToolEvents(tool: SimTool, from: number, to: number) {
  return toolStateEvents(tool.key, tool.index, from, to).map((event) => ({
    tool: tool.id,
    step: tool.step,
    ...event,
  }));
}

const toolsOf = (process: DetailProcessId) =>
  DETAIL_TOOLS.filter((tool) => tool.process === process);

export const detailSimulationSource: DetailSource = {
  isSimulated: simulationSource.isSimulated,
  latestHour: () => simulationSource.latestHour(),
  acknowledgedAlarms: simulationSource.acknowledgedAlarms,
  acknowledge: simulationSource.acknowledge,

  async defects(process, from, to) {
    const key = PROCESSES.findIndex((p) => p.id === process);
    if (key < 0) return [];
    const totals = new Map<string, number>();
    for (let hour = from; hour <= to; hour++) {
      for (const { defect, count } of simulateHour(key, hour).scrap) {
        totals.set(defect, (totals.get(defect) ?? 0) + count);
      }
    }
    return [...totals].map(([name, count]) => ({ name, count }));
  },

  async defectKinds({ process, step, tool: toolId, from, to }) {
    const totals = new Map<string, number>();
    for (const tool of toolsOf(process)) {
      if (tool.step !== step || (toolId !== null && tool.id !== toolId)) continue;
      for (let hour = from; hour <= to; hour++) {
        for (const { kind } of simulateRun(tool, hour)?.defects ?? []) {
          totals.set(kind, (totals.get(kind) ?? 0) + 1);
        }
      }
    }
    return [...totals].map(([name, count]) => ({ name, count }));
  },

  async binCounts({ process, step, tool: toolId, from, to, bucketHours, bucketCount }) {
    const tools = toolsOf(process).filter(
      (tool) => tool.step === step && (toolId === null || tool.id === toolId),
    );
    const totals = new Map<string, { bucket: number; bin: number; count: number }>();
    for (let hour = from - bucketHours * bucketCount; hour <= to; hour++) {
      const bucket = Math.floor((hour - from) / bucketHours);
      for (const tool of tools) {
        for (const bin of simulateRun(tool, hour)?.bins ?? []) {
          const key = `${bucket}/${bin}`;
          const row = totals.get(key) ?? { bucket, bin, count: 0 };
          row.count++;
          totals.set(key, row);
        }
      }
    }
    return [...totals.values()];
  },

  async load({ process, tool: toolId, from, to, bucketHours, bucketCount }) {
    const start = from - bucketHours * bucketCount;
    const data: DetailRaw = {
      production: [],
      byBucket: [],
      recent: [],
      uniformity: [],
      toolEvents: [],
    };
    const last = new Map<string, DetailRaw["byBucket"][number]>();
    const tools = toolsOf(process);
    for (let hour = start; hour <= to; hour++) {
      const bucket = Math.floor((hour - from) / bucketHours);
      for (const tool of tools) {
        const result = simulateRun(tool, hour);
        if (!result) continue;
        const { run, step, method, wafers, scrap, values } = result;
        data.production.push({ step, tool: tool.id, method, bucket, wafers, scrap });
        const matches = toolId === null || toolId === tool.id;
        if (matches && method !== null) {
          data.uniformity.push({
            method,
            previous: bucket < 0,
            total: values.uniformity,
            count: 1,
          });
        }
        for (const [metric, value] of Object.entries(values)) {
          const row = { run, tool: tool.id, step, method, metric, value };
          if (matches && bucket >= 0) {
            last.set(`${step}/${method}/${metric}/${bucket}`, { ...row, bucket });
          }
          if (hour > to - 24) data.recent.push({ ...row, at: hour });
        }
      }
    }
    data.byBucket = [...last.values()];
    data.toolEvents = tools.flatMap((tool) =>
      simulateDetailToolEvents(tool, start, to),
    );
    return data;
  },

  async recentMaps({ process, step, tool: toolId, method, to, limit }) {
    const tools = toolsOf(process).filter(
      (tool) => tool.step === step && (toolId === null || tool.id === toolId),
    );
    const maps: RunMap[] = [];
    for (let hour = to; hour > to - MAP_LOOKBACK_HOURS; hour--) {
      for (const tool of tools) {
        const run = simulateRun(tool, hour);
        if (!run || (method !== null && run.method !== method)) continue;
        const { run: id, defects, sites, bins, at } = run;
        maps.push({ run: id, tool: tool.id, method: run.method, at, defects, sites, bins });
        if (maps.length === limit) return maps;
      }
    }
    return maps;
  },
};
