// 시뮬레이션 데이터. DATABASE_URL이 없는 로컬 개발과 DB 샘플 데이터(npm run db:seed)에 쓴다.
// 모든 값은 (공정, 장비, 시각)에 대해 결정적이므로 새로고침해도 과거 값이 바뀌지 않는다.
// scripts/db.mts가 Node로 직접 실행하므로 import 경로에 .ts 확장자가 필요하다.

import { PROCESSES, type ProcessId, type ToolState } from "./processes.ts";
import type { DataSource, Line, LoadOptions, RawData } from "./source.ts";

const HOUR = 3_600_000;
export const TOOLS_PER_PROCESS = 4;
const STATE_BLOCK_HOURS = 6;
const WAFERS_PER_TOOL_HOUR = 22;
const DEFECT_WEIGHTS = [0.42, 0.27, 0.19, 0.12];

/** 라인 초기값. npm run db:seed가 DB의 lines 테이블에 넣는다. */
export const SAMPLE_LINES: Line[] = [
  { id: 1, name: "라인 1", yield: 97.4, temp: 74.0 },
  { id: 2, name: "라인 2", yield: 96.8, temp: 76.5 },
  { id: 3, name: "라인 3", yield: 95.9, temp: 79.0 },
  { id: 4, name: "라인 4", yield: 98.1, temp: 72.5 },
];

const PROFILES: Record<
  ProcessId,
  { toolPrefix: string; tools?: string[]; scrapRate: number; defects: string[] }
> = {
  photo: {
    toolPrefix: "PHO",
    scrapRate: 0.009,
    defects: ["CD 이탈", "오버레이 불량", "브리지", "단선"],
  },
  etch: {
    toolPrefix: "ETC",
    scrapRate: 0.008,
    defects: ["식각 잔류물", "언더컷", "과식각", "파티클"],
  },
  cvd: {
    toolPrefix: "CVD",
    // 증착 방식마다 장비가 다르다. detail/simulation.ts의 증착 단계와 순서가 같다.
    tools: ["PVD-01", "CVD-01", "CVD-02", "ALD-01"],
    scrapRate: 0.007,
    defects: ["두께 불균일", "파티클", "박막 박리", "핀홀"],
  },
  cmp: {
    toolPrefix: "CMP",
    scrapRate: 0.01,
    defects: ["스크래치", "디싱", "슬러리 잔류물", "두께 불균일"],
  },
  implant: {
    toolPrefix: "IMP",
    scrapRate: 0.005,
    defects: ["도즈 이탈", "면저항 이탈", "파티클", "웨이퍼 파손"],
  },
};

/** 정수 키들로부터 [0, 1) 난수를 결정적으로 만든다. */
export function rand(...keys: number[]): number {
  let h = 0x9e3779b9;
  for (const key of keys) {
    h = Math.imul(h ^ key, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}

export function toolState(process: number, tool: number, hour: number): ToolState {
  const r = rand(1, process, tool, Math.floor(hour / STATE_BLOCK_HOURS));
  if (r < 0.04) return "down";
  if (r < 0.1) return "pm";
  if (r < 0.18) return "idle";
  return "run";
}

function spcSample(process: number, hour: number) {
  const { center, sigma } = PROCESSES[process].spc;
  const excursion = rand(2, process, hour) < 0.012;
  const z = excursion
    ? (rand(3, process, hour) < 0.5 ? -1 : 1) * 3.6
    : 0.8 *
      Math.sqrt(-2 * Math.log(1 - rand(4, process, hour))) *
      Math.cos(2 * Math.PI * rand(5, process, hour));
  return { value: center + z * sigma, excursion };
}

export function toolName(process: number, tool: number): string {
  const { toolPrefix, tools } = PROFILES[PROCESSES[process].id];
  return tools?.[tool] ?? `${toolPrefix}-0${tool + 1}`;
}

/** 가동 중인 장비 한 대의 시간당 처리 매수 */
export function toolMoves(process: number, tool: number, hour: number): number {
  return Math.round(
    WAFERS_PER_TOOL_HOUR * (0.85 + 0.3 * rand(6, process, tool, hour)),
  );
}

/** 한 공정의 한 시간 실적 */
export function simulateHour(process: number, hour: number) {
  const { scrapRate, defects } = PROFILES[PROCESSES[process].id];
  let moves = 0;
  for (let tool = 0; tool < TOOLS_PER_PROCESS; tool++) {
    if (toolState(process, tool, hour) !== "run") continue;
    moves += toolMoves(process, tool, hour);
  }
  const spc = spcSample(process, hour);
  const drift = 1 + 0.4 * Math.sin(hour / 37 + process);
  const expected = moves * scrapRate * drift * (spc.excursion ? 4 : 1);
  const scrap = defects.map((defect, i) => ({
    defect,
    count:
      moves === 0
        ? 0
        : Math.floor(expected * DEFECT_WEIGHTS[i] + rand(7, process, i, hour)),
  }));
  return { moves, scrap, spcValue: spc.value };
}

/** 장비 한 대의 [from, to] 구간 상태 변경 이력. 첫 상태는 실제로 시작된 시각까지 거슬러 올라간다. */
export function toolStateEvents(
  process: number,
  tool: number,
  from: number,
  to: number,
): { state: ToolState; startedAt: number }[] {
  let start = Math.floor(from / STATE_BLOCK_HOURS) * STATE_BLOCK_HOURS;
  let state = toolState(process, tool, start);
  while (toolState(process, tool, start - 1) === state) {
    start -= STATE_BLOCK_HOURS;
  }
  const events = [{ state, startedAt: start }];
  for (let hour = start; hour <= to; hour += STATE_BLOCK_HOURS) {
    const next = toolState(process, tool, hour);
    if (next === state) continue;
    state = next;
    events.push({ state, startedAt: hour });
  }
  return events;
}

export function simulateToolEvents(process: number, from: number, to: number) {
  const { id } = PROCESSES[process];
  const events: RawData["toolEvents"] = [];
  for (let tool = 0; tool < TOOLS_PER_PROCESS; tool++) {
    const name = toolName(process, tool);
    for (const event of toolStateEvents(process, tool, from, to)) {
      events.push({ tool: name, process: id, ...event });
    }
  }
  return events;
}

export function simulateWip(process: number, hour: number): number {
  return Math.round(180 + 240 * rand(8, process, hour));
}

const memory = globalThis as typeof globalThis & {
  acknowledgedAlarms?: Set<string>;
};
const acknowledged = (memory.acknowledgedAlarms ??= new Set());

export const simulationSource: DataSource = {
  async isSimulated() {
    return true;
  },

  async latestHour() {
    return Math.floor(Date.now() / HOUR) - 1;
  },

  async load(options: LoadOptions) {
    const { from, to, bucketHours, bucketCount } = options;
    const start = from - bucketHours * bucketCount;
    const data: RawData = {
      production: [],
      scrap: [],
      spcByBucket: [],
      spcRecent: [],
      toolEvents: [],
      wip: [],
    };
    for (const process of options.processes) {
      const index = PROCESSES.findIndex((p) => p.id === process);
      for (let hour = start; hour <= to; hour++) {
        const bucket = Math.floor((hour - from) / bucketHours);
        const { moves, scrap, spcValue } = simulateHour(index, hour);
        data.production.push({ process, bucket, moves });
        for (const s of scrap) data.scrap.push({ process, bucket, ...s });
        if (bucket >= 0 && (hour - from + 1) % bucketHours === 0) {
          data.spcByBucket.push({ process, bucket, value: spcValue });
        }
        if (hour > to - 24) {
          data.spcRecent.push({ process, at: hour, value: spcValue });
        }
      }
      data.toolEvents.push(...simulateToolEvents(index, start, to));
      data.wip.push({ process, wafers: simulateWip(index, to) });
    }
    return data;
  },

  async lines() {
    return SAMPLE_LINES;
  },

  async acknowledgedAlarms(ids) {
    return new Set(ids.filter((id) => acknowledged.has(id)));
  },

  async acknowledge(id) {
    acknowledged.add(id);
  },
};
