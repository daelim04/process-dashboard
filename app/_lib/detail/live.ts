// 웨이퍼 제조 화면의 실시간 처리 목업. 브라우저 안에서만 돌고 저장하지 않는다.

import type { Alarm } from "../common.ts";
import type { ToolState } from "../processes.ts";
import type { DetailTool } from "./data.ts";
import { levelOf, WAFER_STEPS, type Level, type Metric } from "./metrics.ts";

export const TICK_MS = 1000;
/** 화면의 1초를 공정 시간 몇 분으로 볼지. Lot 하나(약 2시간)가 40초쯤 걸린다. */
const MINUTES_PER_TICK = 3;
const BATCH = 25;
const SCRAP_RATE = 0.008;
const EXCURSION_RATE = 0.04;
const DOWN_RATE = 0.0006;
const MAX_ALARMS = 200;
const MAX_DONE = 30;
/** 멈춘 장비가 다시 가동될 때까지의 초 */
const RECOVERY_TICKS = { idle: 6, pm: 30, down: 45, run: 0 };

export type LiveTool = {
  id: string;
  step: string;
  state: ToolState;
  level: Level;
  lot: number;
  /** 현재 Lot 진행률(%) */
  progress: number;
  speed: number;
  /** 가동 재개까지 남은 초 */
  wait: number;
  /** 단계 대표 항목의 현재 측정값 */
  value: number;
  /** 화면을 연 뒤 쌓인 실적 */
  wafers: number;
  scrap: number;
  runHours: number;
  hours: number;
};
export type DoneLot = {
  id: string;
  tool: string;
  step: string;
  lot: number;
  now: number;
  level: Level;
};
export type LiveState = {
  done: DoneLot[];
  now: number | null;
  tools: LiveTool[];
  alarms: Alarm[];
};
export type LiveAction =
  | { type: "tick"; now: number }
  | { type: "acknowledge"; id: string };

const metricsOf = (step: string): readonly Metric[] =>
  WAFER_STEPS.find((s) => s.id === step)?.metrics ?? [];

export const mainMetric = (step: string): Metric | undefined => metricsOf(step)[0];

/** 서버와 브라우저의 첫 화면이 같도록 난수를 쓰지 않는다. */
export function createLive(tools: DetailTool[]): LiveState {
  return {
    now: null,
    alarms: [],
    done: [],
    tools: tools.map((tool, i) => ({
      id: tool.id,
      step: tool.step,
      state: tool.state,
      level: tool.level,
      lot: 101 + i,
      progress: tool.state === "run" ? (i * 37 + 12) % 90 : 0,
      speed: 2.2 + ((i * 7) % 5) * 0.2,
      wait: RECOVERY_TICKS[tool.state],
      value: mainMetric(tool.step)?.center ?? 0,
      wafers: 0,
      scrap: 0,
      runHours: 0,
      hours: 0,
    })),
  };
}

function gaussian(): number {
  return (
    Math.sqrt(-2 * Math.log(1 - Math.random())) *
    Math.cos(2 * Math.PI * Math.random())
  );
}

function measure(metric: Metric, z: number): number {
  const floor = metric.upperOnly ? metric.center * 0.2 : 0;
  const value = Math.max(floor, metric.center + z * metric.sigma);
  return metric.unit === "개" ? Math.round(value) : value;
}

const clock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
export const formatClock = (now: number) => clock.format(now);

function advance(state: LiveState, now: number): LiveState {
  const alarms: Alarm[] = [];
  const done: DoneLot[] = [];
  let lastLot = Math.max(0, ...state.tools.map((tool) => tool.lot));
  const running = new Map<string, number>();
  for (const { step, state: s } of state.tools) {
    running.set(step, (running.get(step) ?? 0) + (s === "run" ? 1 : 0));
  }
  const stepName = (id: string) => WAFER_STEPS.find((s) => s.id === id)?.name ?? "";
  const raise = (alarm: Pick<Alarm, "id" | "severity" | "title" | "detail">) =>
    alarms.push({
      ...alarm,
      time: formatClock(now),
      at: now / 3_600_000,
      acknowledged: false,
    });

  const tools = state.tools.map((previous): LiveTool => {
    const tool = { ...previous };
    const { id, step } = tool;
    const metrics = metricsOf(step);
    tool.hours += MINUTES_PER_TICK / 60;

    if (tool.state !== "run") {
      tool.wait -= 1;
      // 모든 공정이 계속 돌도록 단계마다 적어도 한 대는 바로 가동한다.
      if (tool.wait > 0 && running.get(step)! > 0) return tool;
      running.set(step, running.get(step)! + 1);
      return {
        ...tool,
        state: "run",
        level: "normal",
        wait: 0,
        progress: 0,
        lot: ++lastLot,
      };
    }

    if (running.get(step)! > 1 && Math.random() < DOWN_RATE) {
      running.set(step, running.get(step)! - 1);
      raise({
        id: `live-down-${id}-${now}`,
        severity: "critical",
        title: `${id} 장비 고장`,
        detail: `${stepName(step)} 공정 · 설비 정지`,
      });
      return { ...tool, state: "down", level: "abnormal", wait: RECOVERY_TICKS.down };
    }

    tool.runHours += MINUTES_PER_TICK / 60;
    tool.progress += tool.speed * (0.7 + 0.6 * Math.random());
    if (metrics[0]) tool.value = measure(metrics[0], 0.6 * gaussian());
    if (tool.progress < 100) return tool;

    // Lot 완료: 측정값으로 상태를 판정하고 다음 Lot을 투입한다.
    const excursion =
      Math.random() < EXCURSION_RATE ? Math.floor(Math.random() * metrics.length) : -1;
    const levels = metrics.map((metric, i): Level => {
      const sign = metric.upperOnly || Math.random() < 0.5 ? 1 : -1;
      const value = measure(metric, i === excursion ? sign * 4 : 0.75 * gaussian());
      const level = levelOf(metric, value);
      if (level === "abnormal") {
        raise({
          id: `live-${id}-${tool.lot}-${metric.id}`,
          severity: "warning",
          title: `${metric.name} 관리한계 이탈`,
          detail: `${stepName(step)} · ${id} · ${value.toFixed(metric.digits)} ${metric.unit}`,
        });
      }
      return level;
    });
    const scrapRate = SCRAP_RATE * (excursion >= 0 ? 4 : 1);
    const level: Level = levels.includes("abnormal")
      ? "abnormal"
      : levels.includes("caution")
        ? "caution"
        : "normal";
    done.push({
      id: `live-${id}-${tool.lot}`,
      tool: id,
      step: stepName(step),
      lot: tool.lot,
      now,
      level,
    });
    return {
      ...tool,
      level,
      wafers: tool.wafers + BATCH,
      scrap: tool.scrap + Math.floor(BATCH * scrapRate + Math.random()),
      progress: 0,
      lot: ++lastLot,
    };
  });

  return {
    now,
    tools,
    done: done.length === 0 ? state.done : [...done, ...state.done].slice(0, MAX_DONE),
    alarms:
      alarms.length === 0
        ? state.alarms
        : [...alarms, ...state.alarms].slice(0, MAX_ALARMS),
  };
}

export function liveReducer(state: LiveState, action: LiveAction): LiveState {
  if (action.type === "tick") return advance(state, action.now);
  return {
    ...state,
    alarms: state.alarms.map((alarm) =>
      alarm.id === action.id ? { ...alarm, acknowledged: true } : alarm,
    ),
  };
}
