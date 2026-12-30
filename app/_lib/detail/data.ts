import { cacheLife, cacheTag } from "next/cache";
import {
  chooseSource,
  DASHBOARD_CACHE_LIFE,
  DASHBOARD_CACHE_TAG,
  downAlarm,
  finishAlarms,
  formatTime,
  groupTools,
  timeline,
  uptime,
  type AlarmDraft,
  type PeriodId,
  type SeriesPoint,
  type Tool,
} from "../common.ts";
import type { ToolState } from "../processes.ts";
import { predictThickness } from "./deal-grove.ts";
import {
  BINS,
  CONSUMABLE_METRIC,
  cpkOf,
  EDS_STEPS,
  isGoodBin,
  DETAIL_YIELD_TARGETS,
  FILM_STEPS,
  FILMS,
  levelOf,
  METHODS,
  OXIDATION_METRICS,
  OXIDATION_STEP,
  PACKAGING_STEPS,
  PATTERNS,
  PHOTO_STAGES,
  RECIPES,
  WAFER_STEPS,
  ZONE_METRICS,
  type DetailProcessId,
  type EdsStep,
  type FilmId,
  type FilmStep,
  type Level,
  type Method,
  type Metric,
  type PackagingStep,
  type PatternId,
  type PhotoStageId,
  type WaferStepId,
} from "./metrics.ts";
import { detailPostgresSource } from "./postgres.ts";
import { detailSimulationSource } from "./simulation.ts";
import type { DetailRaw, DetailSource, RunMap } from "./source.ts";

const MAP_CHOICES = 6;

export type DetailFilters = {
  period: PeriodId;
  tool: string | null;
  run: string | null;
};
export type MetricSeries = {
  key: string;
  metric: Metric;
  group: string;
  points: SeriesPoint[];
  references: { label: string; value: number }[];
  /** 최근 24시간 공정능력지수. 품질 항목에만 있다. */
  cpk?: number | null;
};
export type DetailTool = Tool & {
  step: string;
  level: Level;
  /** 지금 상태가 이어진 시간. 화면을 연 뒤 상태가 바뀌었으면 null */
  stateHours: number | null;
  /** 집계 기간의 상태 이력(오래된 순). 기록이 없는 구간은 state가 null */
  history: { state: ToolState | null; hours: number }[];
  historyFrom: string;
  historyTo: string;
};
export type BarRow = {
  id: string;
  name: string;
  wafers: number;
  scrap: number;
  output: number;
  defectRate: number;
};
export type LotRecord = {
  id: string;
  tool: string;
  step: string;
  time: string;
  level: Level;
};
/** 처리 한 번의 노광 정렬 오차 */
export type OverlayPoint = {
  run: string;
  tool: string;
  time: string;
  x: number;
  y: number;
  out: boolean;
};
const RECENT_LOTS = 60;

export type MapChoice = Omit<RunMap, "at"> & { time: string };

const getSource = (): DetailSource =>
  chooseSource(detailPostgresSource, detailSimulationSource);

export function parseStep(value: unknown): WaferStepId | null {
  return WAFER_STEPS.find((step) => step.id === value)?.id ?? null;
}

export function parseMethod(value: unknown): Method | null {
  return METHODS.find((method) => method === value) ?? null;
}

export function parseStage(value: unknown): PhotoStageId | null {
  return PHOTO_STAGES.find((stage) => stage.id === value)?.id ?? null;
}

export const parseText = (value: unknown): string | null =>
  typeof value === "string" && value !== "" ? value : null;

/** 주소에 단계가 없거나 잘못되었으면 첫 단계 */
export function parseEdsStep(value: unknown): EdsStep {
  return EDS_STEPS.find((step) => step.id === value) ?? EDS_STEPS[0];
}

/** 주소에 단계가 없거나 잘못되었으면 첫 단계 */
export function parsePackagingStep(value: unknown): PackagingStep {
  return PACKAGING_STEPS.find((step) => step.id === value) ?? PACKAGING_STEPS[0];
}

/** 주소에 단계가 없거나 잘못되었으면 첫 단계 */
export function parseFilmStep(id: FilmId, value: unknown): FilmStep {
  const { steps } = FILMS[id];
  return steps.find((step) => step.id === value) ?? steps[0];
}

function patternMetrics(id: string): Metric[] | undefined {
  const film = [...FILM_STEPS, ...EDS_STEPS, ...PACKAGING_STEPS].find((step) => step.id === id);
  if (film) return [...film.quality, ...film.inputs];
  if (id !== "photo" && id !== "etch") return undefined;
  return [...PATTERNS[id].quality, ...PATTERNS[id].inputs];
}

function findMetric(step: string, method: Method | null, id: string) {
  const metrics: readonly Metric[] | undefined =
    method === null
      ? (WAFER_STEPS.find((s) => s.id === step)?.metrics ?? patternMetrics(step))
      : OXIDATION_METRICS[method];
  return metrics?.find((metric) => metric.id === id);
}

const formatValue = ({ digits, unit }: Metric, value: number) =>
  `${value.toFixed(digits)} ${unit}`;

function worst(levels: Level[]): Level {
  return levels.includes("abnormal")
    ? "abnormal"
    : levels.includes("caution")
      ? "caution"
      : "normal";
}

/** 단계별 수율의 곱, 마지막 단계의 양품 매수, 처리 매수 대비 불량률 */
function summarize(rows: DetailRaw["production"], steps: string[]) {
  const parts = steps.map((step) => {
    const own = rows.filter((row) => row.step === step);
    const wafers = own.reduce((total, row) => total + row.wafers, 0);
    const scrap = own.reduce((total, row) => total + row.scrap, 0);
    return { wafers, scrap };
  });
  const wafers = parts.reduce((total, p) => total + p.wafers, 0);
  const scrap = parts.reduce((total, p) => total + p.scrap, 0);
  const last = parts.at(-1);
  return {
    wafers,
    output: last ? last.wafers - last.scrap : 0,
    defectRate: wafers === 0 ? 0 : scrap / wafers,
    yield: parts.reduce(
      (product, p) => (p.wafers === 0 ? product : product * (1 - p.scrap / p.wafers)),
      1,
    ),
  };
}

function barRow(id: string, name: string, rows: DetailRaw["production"]): BarRow {
  const wafers = rows.reduce((total, row) => total + row.wafers, 0);
  const scrap = rows.reduce((total, row) => total + row.scrap, 0);
  return {
    id,
    name,
    wafers,
    scrap,
    output: wafers - scrap,
    defectRate: wafers === 0 ? 0 : scrap / wafers,
  };
}

function toSeries(
  metric: Metric,
  key: string,
  group: string,
  rows: DetailRaw["byBucket"],
  labels: string[],
): MetricSeries {
  const { center, sigma, upperOnly, digits } = metric;
  const limit = (value: number) => Number(value.toFixed(digits + 1));
  return {
    key,
    metric,
    group,
    points: rows
      .filter((row) => row.metric === metric.id)
      .sort((a, b) => a.bucket - b.bucket)
      .map(({ bucket, value }) => ({
        label: labels[bucket],
        value,
        flagged: levelOf(metric, value) === "abnormal",
      })),
    references: [
      { label: "UCL", value: limit(center + 3 * sigma) },
      { label: "CL", value: center },
      ...(upperOnly ? [] : [{ label: "LCL", value: limit(center - 3 * sigma) }]),
    ].filter((ref) => !(metric.lowerOnly && ref.label === "UCL")),
  };
}

async function loadDetail(
  process: DetailProcessId,
  filters: DetailFilters,
  steps: readonly { id: string; name: string }[],
  selectedStep: string | null,
  method: Method | null,
) {
  const source = getSource();
  const [to, simulated] = await Promise.all([
    source.latestHour(process),
    source.isSimulated(),
  ]);
  if (to === null) return null;

  const range = timeline(filters.period, to);
  const { from, end, totalHours, bucketHours, bucketCount, labels } = range;
  const raw = await source.load({
    process,
    tool: filters.tool,
    from,
    to,
    bucketHours,
    bucketCount,
  });

  const stepName = (id: string) => steps.find((s) => s.id === id)?.name ?? "미지정";
  const allTools = groupTools(
    raw.toolEvents.map((event) => ({ ...event, process: event.step ?? "" })),
    steps.map((s) => s.id),
  );
  // 선택한 단계에 없는 장비는 무시하지 않고 빈 결과로 보여준다.
  const inStep = (step: string) => selectedStep === null || step === selectedStep;
  const tools = allTools.filter(
    (tool) =>
      inStep(tool.process) && (filters.tool === null || tool.id === filters.tool),
  );
  const matches = (row: { step: string; tool: string; method: Method | null }) =>
    inStep(row.step) &&
    (filters.tool === null || row.tool === filters.tool) &&
    (method === null || row.method === method);

  // 장비별 최근 24시간 내 마지막 처리로 상태를 판정한다.
  const latestRuns = new Map<string, { run: string; at: number }>();
  for (const { tool, run, at } of raw.recent) {
    const latest = latestRuns.get(tool);
    if (!latest || at > latest.at) latestRuns.set(tool, { run, at });
  }
  const levels = new Map(
    allTools.map((tool) => {
      const run = latestRuns.get(tool.id)?.run;
      const measured = raw.recent
        .filter((row) => row.run === run)
        .map((row): Level => {
          const metric = findMetric(row.step, row.method, row.metric);
          return metric ? levelOf(metric, row.value) : "normal";
        });
      const down = tool.events.at(-1)!.state === "down";
      return [tool.id, down ? "abnormal" : worst(measured)] as const;
    }),
  );

  const drafts: AlarmDraft[] = tools
    .map((tool) => downAlarm(tool, stepName(tool.process)))
    .filter((alarm) => alarm !== null);
  for (const row of raw.recent) {
    if (!matches(row)) continue;
    const metric = findMetric(row.step, row.method, row.metric);
    if (!metric || levelOf(metric, row.value) !== "abnormal") continue;
    drafts.push({
      id: `run-${row.run}-${metric.id}`,
      severity: "warning",
      title: `${metric.name} 관리한계 이탈`,
      detail: `${stepName(row.step)} · ${row.tool} · ${formatValue(metric, row.value)}`,
      at: row.at,
    });
  }

  const production = raw.production.filter(matches);
  const currentRows = production.filter((row) => row.bucket >= 0);
  const previousRows = production.filter((row) => row.bucket < 0);
  const usedSteps = steps
    .map((s) => s.id)
    .filter((id) => inStep(id) && (filters.tool === null || tools.some((t) => t.process === id)));
  const previousTotals = summarize(previousRows, usedSteps);

  const [maps, alarms] = await Promise.all([
    process !== "wafer"
      ? source.recentMaps({
          process,
          step: selectedStep ?? process,
          tool: filters.tool,
          method,
          to,
          limit: MAP_CHOICES,
        })
      : [],
    finishAlarms(source, drafts),
  ]);
  const choices = maps.map(({ at, ...map }): MapChoice => ({
    ...map,
    time: formatTime(at),
  }));

  const toDetailTool = (tool: (typeof allTools)[number]): DetailTool => {
    const last = tool.events.at(-1)!;
    const history = tool.events
      .map(({ state, startedAt }, i) => ({
        state: state as ToolState | null,
        hours: (tool.events[i + 1]?.startedAt ?? end) - Math.max(startedAt, from),
      }))
      .filter(({ hours }) => hours > 0);
    const unknown = tool.events[0].startedAt - from;
    if (unknown > 0) history.unshift({ state: null, hours: unknown });
    return {
      stateHours: end - last.startedAt,
      history,
      historyFrom: formatTime(from),
      historyTo: formatTime(end),
      id: tool.id,
      step: tool.process,
      processName: stepName(tool.process),
      state: last.state,
      since: formatTime(last.startedAt),
      uptime: uptime([tool], from, end),
      level: levels.get(tool.id)!,
    };
  };

  // 최근 24시간의 처리를 새 것부터. 판정은 측정값 중 가장 나쁜 것을 따른다.
  const runs = new Map<string, DetailRaw["recent"]>();
  for (const row of raw.recent) {
    if (!matches(row)) continue;
    runs.set(row.run, [...(runs.get(row.run) ?? []), row]);
  }
  const recentLots = [...runs]
    .sort(([, a], [, b]) => b[0].at - a[0].at)
    .slice(0, RECENT_LOTS)
    .map(([run, rows]): LotRecord => ({
      id: run,
      tool: rows[0].tool,
      step: stepName(rows[0].step),
      time: formatTime(rows[0].at),
      level: worst(
        rows.map((row) => {
          const metric = findMetric(row.step, row.method, row.metric);
          return metric ? levelOf(metric, row.value) : "normal";
        }),
      ),
    }));

  return {
    raw,
    recentLots,
    currentRows,
    allTools: allTools.map(toDetailTool),
    periodHours: totalHours,
    bucketHours,
    bucketCount,
    usedSteps,
    labels,
    from,
    to,
    source,
    view: {
      simulated,
      dataTime: formatTime(end),
      periodLabel: range.periodLabel,
      toolOptions: allTools
        .filter((tool) => inStep(tool.process))
        .map((tool) => tool.id),
      current: {
        ...summarize(currentRows, usedSteps),
        uptime: uptime(tools, from, end),
      },
      previous:
        previousTotals.wafers === 0
          ? null
          : { ...previousTotals, uptime: uptime(tools, from - totalHours, from) },
      tools: tools.map(toDetailTool),
      alarms,
      maps: choices,
      selectedMap: choices.find((map) => map.run === filters.run) ?? choices[0] ?? null,
    },
  };
}

/** 아직 실적 데이터가 없으면 null을 반환한다. */
export async function getWaferDetail(
  filters: DetailFilters,
  stepId: WaferStepId | null,
) {
  "use cache";
  cacheLife(DASHBOARD_CACHE_LIFE);
  cacheTag(DASHBOARD_CACHE_TAG);
  const detail = await loadDetail("wafer", filters, WAFER_STEPS, stepId, null);
  if (!detail) return null;
  const { raw, recentLots, currentRows, allTools, periodHours, usedSteps, labels, view } =
    detail;
  const used = WAFER_STEPS.filter((step) => usedSteps.includes(step.id));
  return {
    ...view,
    yieldTarget:
      used.length === 1 ? DETAIL_YIELD_TARGETS.step : DETAIL_YIELD_TARGETS.wafer,
    periodHours,
    // 공정 흐름, 장비 상태, 장비별 실적은 필터와 관계없이 모든 장비를 보여준다.
    allTools,
    recentLots,
    toolBars: allTools.map(({ id }) =>
      barRow(id, id, raw.production.filter((row) => row.tool === id && row.bucket >= 0)),
    ),
    bars: used.map(({ id, name }) =>
      barRow(id, name, currentRows.filter((row) => row.step === id)),
    ),
    series: used.flatMap((step) =>
      step.metrics.map((metric) =>
        toSeries(metric, metric.id, step.name, raw.byBucket, labels),
      ),
    ),
  };
}

type PredictionPoint = { label: string; actual: number; predicted: number };

function predictions(
  method: Method,
  rows: DetailRaw["byBucket"],
  labels: string[],
): PredictionPoint[] {
  // 구간의 마지막 처리에서 조건과 두께가 모두 측정된 경우만 비교한다.
  const runs = new Map<string, { bucket: number; values: Map<string, number> }>();
  for (const { run, bucket, metric, value } of rows) {
    const entry = runs.get(run) ?? { bucket, values: new Map() };
    entry.values.set(metric, value);
    runs.set(run, entry);
  }
  return [...runs.values()]
    .sort((a, b) => a.bucket - b.bucket)
    .flatMap(({ bucket, values }) => {
      const zones = ZONE_METRICS.map((id) => values.get(id));
      const minutes = values.get("process_time");
      const kPa = values.get("pressure");
      const actual = values.get("oxide_thickness");
      if (
        zones.includes(undefined) ||
        minutes === undefined ||
        kPa === undefined ||
        actual === undefined
      ) {
        return [];
      }
      const celsius =
        zones.reduce<number>((total, zone) => total + zone!, 0) / zones.length;
      const predicted = predictThickness({ method, celsius, minutes, kPa });
      return [{ label: labels[bucket], actual, predicted }];
    });
}

/** 아직 실적 데이터가 없으면 null을 반환한다. */
export async function getOxidationDetail(
  filters: DetailFilters,
  methodId: Method | null,
) {
  "use cache";
  cacheLife(DASHBOARD_CACHE_LIFE);
  cacheTag(DASHBOARD_CACHE_TAG);
  const detail = await loadDetail(
    "oxidation",
    filters,
    [{ id: OXIDATION_STEP, name: "산화" }],
    null,
    methodId,
  );
  if (!detail) return null;
  const { raw, currentRows, labels, view } = detail;
  const methods = METHODS.filter((id) => methodId === null || id === methodId);

  const uniformity = (previous: boolean) => {
    const rows = raw.uniformity.filter(
      (row) => row.previous === previous && methods.includes(row.method),
    );
    const count = rows.reduce((total, row) => total + row.count, 0);
    return count === 0
      ? null
      : rows.reduce((total, row) => total + row.total, 0) / count;
  };

  return {
    ...view,
    yieldTarget: DETAIL_YIELD_TARGETS.oxidation,
    uniformity: { current: uniformity(false), previous: uniformity(true) },
    bars: view.tools.map(({ id }) =>
      barRow(id, id, currentRows.filter((row) => row.tool === id)),
    ),
    methods: methods.map((id) => {
      const rows = raw.byBucket.filter((row) => row.method === id);
      const series = OXIDATION_METRICS[id].map((metric) =>
        toSeries(metric, `${id}-${metric.id}`, RECIPES[id].name, rows, labels),
      );
      const compared = predictions(id, rows, labels);
      const thickness = series.find((s) => s.metric.id === "oxide_thickness")!;
      const flagged = new Set(
        thickness.points.filter((p) => p.flagged).map((p) => p.label),
      );
      return {
        id,
        recipe: RECIPES[id],
        series: series.filter((s) => s !== thickness),
        thickness: {
          ...thickness,
          points: compared.map(({ label, actual }): SeriesPoint => ({
            label,
            value: actual,
            flagged: flagged.has(label),
          })),
          predicted: compared.map((p) => p.predicted),
          meanError:
            compared.length === 0
              ? null
              : compared.reduce(
                  (total, p) => total + Math.abs(p.actual - p.predicted) / p.actual,
                  0,
                ) / compared.length,
        },
      };
    }),
  };
}

/** 최근 24시간 처리의 Overlay X·Y를 처리별로 묶는다. */
function overlayPoints(rows: DetailRaw["recent"], tool: string | null): OverlayPoint[] {
  const metric = (id: string) => PATTERNS.photo.quality.find((m) => m.id === id)!;
  const ys = new Map(
    rows.filter((row) => row.metric === "overlay_y").map((row) => [row.run, row.value]),
  );
  return rows
    .filter(
      (row) =>
        row.metric === "overlay_x" && ys.has(row.run) && (tool === null || row.tool === tool),
    )
    .sort((a, b) => b.at - a.at)
    .map((row) => {
      const y = ys.get(row.run)!;
      return {
        run: row.run,
        tool: row.tool,
        time: formatTime(row.at),
        x: row.value,
        y,
        out:
          levelOf(metric("overlay_x"), row.value) === "abnormal" ||
          levelOf(metric("overlay_y"), y) === "abnormal",
      };
    });
}

/** 포토·식각 상세. 아직 실적 데이터가 없으면 null을 반환한다. */
export async function getPatternDetail(
  id: PatternId,
  filters: DetailFilters,
  stage: PhotoStageId | null,
) {
  "use cache";
  cacheLife(DASHBOARD_CACHE_LIFE);
  cacheTag(DASHBOARD_CACHE_TAG);
  const spec = PATTERNS[id];
  const detail = await loadDetail(
    id,
    filters,
    [{ id, name: spec.name }],
    null,
    null,
  );
  if (!detail) return null;
  const { raw, labels, view, periodHours, from, to, source } = detail;
  const inStage = (metric: Metric) => stage === null || metric.stage === stage;
  const stageName = (metric: Metric) =>
    PHOTO_STAGES.find((s) => s.id === metric.stage)?.name ?? spec.name;
  const series = (metric: Metric) =>
    toSeries(metric, metric.id, stageName(metric), raw.byBucket, labels);
  const recent = (metric: Metric) =>
    raw.recent
      .filter(
        (row) =>
          row.metric === metric.id &&
          (filters.tool === null || row.tool === filters.tool),
      )
      .map((row) => row.value);
  // 불량 매수는 장비별로 저장하지 않으므로 장비 필터를 적용하지 않는다.
  const defects = await source.defects(id, from, to);

  const quality = spec.quality.filter(inStage).map((metric): MetricSeries => ({
    ...series(metric),
    cpk: cpkOf(metric, recent(metric)),
  }));
  const inputs = spec.inputs.filter(inStage).map(series);
  const all = [...quality, ...inputs];

  return {
    ...view,
    yieldTarget: DETAIL_YIELD_TARGETS.pattern,
    hourly: {
      current: view.current.output / periodHours,
      previous: view.previous && view.previous.output / periodHours,
    },
    quality,
    inputs,
    keySeries:
      stage === null
        ? spec.key.flatMap((key) => all.filter((s) => s.metric.id === key))
        : all,
    overlay: overlayPoints(raw.recent, filters.tool),
    pareto: defects
      .filter((defect) => defect.count > 0)
      .sort((a, b) => b.count - a.count),
  };
}

export type Consumable = {
  tool: string;
  /** 사용률(%). 최근 24시간에 처리한 기록이 없으면 null */
  used: number | null;
  /** 최근 속도로 계속 쓸 때 100%가 되기까지 남은 시간. 계산할 수 없으면 null */
  hoursLeft: number | null;
};

/** 최근 24시간의 사용률 증가 속도로 교체 시점을 추정한다. */
function consumableOf(tool: string, rows: DetailRaw["recent"]): Consumable {
  const own = rows
    .filter((row) => row.tool === tool && row.metric === CONSUMABLE_METRIC)
    .sort((a, b) => a.at - b.at);
  const last = own.at(-1);
  if (!last) return { tool, used: null, hoursLeft: null };
  // 중간에 교체했으면 교체한 뒤의 기록만 쓴다.
  const replaced = own.findLastIndex((row, i) => i > 0 && row.value < own[i - 1].value);
  const first = own[Math.max(0, replaced)];
  const rate = (last.value - first.value) / (last.at - first.at);
  return { tool, used: last.value, hoursLeft: rate > 0 ? (100 - last.value) / rate : null };
}

const loadFilm = (id: FilmId, filters: DetailFilters, step: string | null) =>
  loadDetail(id, filters, FILMS[id].steps, step, null);

/** 증착·이온주입·금속 배선의 한 단계. 아직 실적 데이터가 없으면 null을 반환한다. */
export async function getFilmDetail(id: FilmId, filters: DetailFilters, stepId: string) {
  "use cache";
  cacheLife(DASHBOARD_CACHE_LIFE);
  cacheTag(DASHBOARD_CACHE_TAG);
  const step = parseFilmStep(id, stepId);
  const detail = await loadFilm(id, filters, step.id);
  if (!detail) return null;
  const { raw, labels, view, allTools, from, to, source } = detail;
  const measured = raw.byBucket.filter((row) => row.step === step.id);
  const recent = raw.recent.filter(
    (row) => row.step === step.id && (filters.tool === null || row.tool === filters.tool),
  );
  const series = (metric: Metric): MetricSeries =>
    toSeries(metric, metric.id, step.name, measured, labels);
  const tools = allTools.filter((tool) => tool.step === step.id);
  const defects = await source.defectKinds({
    process: id,
    step: step.id,
    tool: filters.tool,
    from,
    to,
  });
  return {
    ...view,
    yieldTarget: DETAIL_YIELD_TARGETS.film,
    // 장비를 골라도 같은 단계의 다른 장비를 함께 보여준다.
    stepTools: tools,
    toolBars: tools.map((tool) =>
      barRow(tool.id, tool.id, raw.production.filter((row) => row.tool === tool.id && row.bucket >= 0)),
    ),
    consumables: tools.map((tool) => consumableOf(tool.id, raw.recent)),
    quality: step.quality.map((metric): MetricSeries => ({
      ...series(metric),
      cpk: cpkOf(
        metric,
        recent.filter((row) => row.metric === metric.id).map((row) => row.value),
      ),
    })),
    inputs: step.inputs.map(series),
    defects: defects.sort((a, b) => b.count - a.count),
  };
}

type BinCount = { bucket: number; bin: number; count: number };

/** 수율 = 양품 ÷ 전체. 판정한 것이 없으면 null */
function binYield(rows: BinCount[]): number | null {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const good = rows.filter((row) => isGoodBin(row.bin)).reduce((sum, row) => sum + row.count, 0);
  return total === 0 ? null : good / total;
}

/** 수율을 Bin에서 계산하는 단계(EDS·패키징)의 관리도, 장비, 불량 파레토 */
function binStep(
  detail: NonNullable<Awaited<ReturnType<typeof loadDetail>>>,
  step: EdsStep | PackagingStep,
  binNames: readonly string[],
  counts: BinCount[],
  target: number,
  tool: string | null,
) {
  const { raw, labels, allTools } = detail;
  const current = counts.filter((row) => row.bucket >= 0);
  const measured = raw.byBucket.filter((row) => row.step === step.id);
  const recent = raw.recent.filter(
    (row) => row.step === step.id && (tool === null || row.tool === tool),
  );
  const quality = step.quality.map((metric): MetricSeries => {
    const series = {
      ...toSeries(metric, metric.id, step.name, measured, labels),
      cpk: cpkOf(
        metric,
        recent.filter((row) => row.metric === metric.id).map((row) => row.value),
      ),
    };
    if (metric.id !== "yield") return series;
    // 수율은 마지막 값이 아니라 구간의 모든 판정으로 계산하고 목표선을 함께 긋는다.
    return {
      ...series,
      points: labels.flatMap((label, bucket) => {
        const ratio = binYield(current.filter((row) => row.bucket === bucket));
        if (ratio === null) return [];
        const value = ratio * 100;
        return [{ label, value, flagged: levelOf(metric, value) === "abnormal" }];
      }),
      references: [{ label: "목표", value: target * 100 }, ...series.references.filter((r) => r.label === "LCL")],
    };
  });
  const stepTools = allTools.filter((t) => t.step === step.id);
  return {
    stepTools,
    consumables: stepTools.map((t) => consumableOf(t.id, raw.recent)),
    quality,
    inputs: step.inputs.map((metric) => toSeries(metric, metric.id, step.name, measured, labels)),
    binPareto: binNames
      .map((name, i) => ({
        name,
        count: isGoodBin(i + 1)
          ? 0
          : current.filter((row) => row.bin === i + 1).reduce((sum, row) => sum + row.count, 0),
      }))
      .filter((row) => row.count > 0)
      .sort((a, b) => b.count - a.count),
  };
}

const loadEds = (filters: DetailFilters, step: string | null) =>
  loadDetail("eds", filters, EDS_STEPS, step, null);

/** EDS 검사의 한 단계. 아직 실적 데이터가 없으면 null을 반환한다. */
export async function getEdsDetail(filters: DetailFilters, stepId: string) {
  "use cache";
  cacheLife(DASHBOARD_CACHE_LIFE);
  cacheTag(DASHBOARD_CACHE_TAG);
  const step = parseEdsStep(stepId);
  const detail = await loadEds(filters, step.id);
  if (!detail) return null;
  const { view, from, to, source, bucketHours, bucketCount } = detail;
  const counts = await source.binCounts({
    process: "eds",
    step: step.id,
    tool: filters.tool,
    from,
    to,
    bucketHours,
    bucketCount,
  });
  const currentYield = binYield(counts.filter((row) => row.bucket >= 0));
  const previousYield = binYield(counts.filter((row) => row.bucket < 0));
  const yieldTarget = DETAIL_YIELD_TARGETS.eds[step.id];
  return {
    ...view,
    current: { ...view.current, yield: currentYield },
    previous:
      view.previous && previousYield !== null
        ? { ...view.previous, yield: previousYield }
        : null,
    yieldTarget,
    ...binStep(detail, step, BINS, counts, yieldTarget, filters.tool),
  };
}

const loadPackaging = (filters: DetailFilters, step: string | null) =>
  loadDetail("packaging", filters, PACKAGING_STEPS, step, null);

const product = (values: (number | null)[]) =>
  values.reduce<number | null>((total, v) => (total === null || v === null ? null : total * v), 1);

/** 패키징의 한 단계. 아직 실적 데이터가 없으면 null을 반환한다. */
export async function getPackagingDetail(filters: DetailFilters, stepId: string) {
  "use cache";
  cacheLife(DASHBOARD_CACHE_LIFE);
  cacheTag(DASHBOARD_CACHE_TAG);
  const step = parsePackagingStep(stepId);
  const detail = await loadPackaging(filters, step.id);
  if (!detail) return null;
  const { view, from, to, source, bucketHours, bucketCount } = detail;
  const range = { from, to, bucketHours, bucketCount };
  const [counts, all, eds] = await Promise.all([
    source.binCounts({ process: "packaging", step: step.id, tool: filters.tool, ...range }),
    Promise.all(
      PACKAGING_STEPS.map(({ id }) =>
        source.binCounts({ process: "packaging", step: id, tool: null, ...range }),
      ),
    ),
    // EDS의 마지막 단계(수선 후) 수율을 누적 수율의 시작으로 쓴다.
    source.binCounts({ process: "eds", step: "repair", tool: null, ...range }),
  ]);
  const now = (rows: BinCount[]) => binYield(rows.filter((row) => row.bucket >= 0));
  const before = (rows: BinCount[]) => binYield(rows.filter((row) => row.bucket < 0));
  const assemblySteps = PACKAGING_STEPS.map((s, i) => ({ ...s, i })).filter((s) => s.id !== "final");
  // 조립 수율에서 장비를 고르면 지금 단계만 그 장비의 값을 쓴다.
  const assembly = (of: typeof now) =>
    product(assemblySteps.map((s) => of(s.id === step.id ? counts : all[s.i])));
  const isFinal = step.id === "final";
  const currentYield = isFinal ? now(counts) : assembly(now);
  const previousYield = isFinal ? before(counts) : assembly(before);
  const finalRows = all[PACKAGING_STEPS.findIndex((s) => s.id === "final")];
  const stages = [
    { name: "EDS", value: now(eds) },
    { name: "조립", value: product(assemblySteps.map((s) => now(all[s.i]))) },
    { name: "파이널 테스트", value: now(finalRows) },
  ];
  const targets = DETAIL_YIELD_TARGETS.packaging;
  return {
    ...view,
    current: { ...view.current, yield: currentYield },
    previous:
      view.previous && previousYield !== null
        ? { ...view.previous, yield: previousYield }
        : null,
    yieldTarget: isFinal ? targets.final : targets.assembly,
    cumulative: { stages, total: product(stages.map((s) => s.value)) },
    ...binStep(
      detail,
      step,
      step.bins,
      counts,
      isFinal ? targets.final : targets.step,
      filters.tool,
    ),
  };
}

/** 상세 화면에서 현재 발생 중인 알람일 때만 확인 처리한다. */
export async function acknowledgeActiveDetailAlarm(id: string): Promise<void> {
  const filters: DetailFilters = { period: "24h", tool: null, run: null };
  const details = await Promise.all([
    getWaferDetail(filters, null),
    getOxidationDetail(filters, null),
    getPatternDetail("photo", filters, null),
    getPatternDetail("etch", filters, null),
    loadEds(filters, null).then((detail) => detail?.view),
    loadPackaging(filters, null).then((detail) => detail?.view),
    ...(Object.keys(FILMS) as FilmId[]).map((film) =>
      loadFilm(film, filters, null).then((detail) => detail?.view),
    ),
  ]);
  if (details.some((d) => d?.alarms.some((alarm) => alarm.id === id))) {
    await getSource().acknowledge(id);
  }
}
