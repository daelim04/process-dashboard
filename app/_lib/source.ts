import type { ProcessId, ToolState } from "./processes.ts";

// 시각은 모두 "epoch 시간(hour)" 단위의 숫자다. 예: Date.now() / 3_600_000

export type LoadOptions = {
  processes: ProcessId[];
  /** 0번 구간의 시작. 음수 구간은 직전 기간이다. */
  from: number;
  /** 집계가 끝난 마지막 시간 */
  to: number;
  bucketHours: number;
  bucketCount: number;
};

export type RawData = {
  production: { process: ProcessId; bucket: number; moves: number }[];
  scrap: { process: ProcessId; bucket: number; defect: string; count: number }[];
  /** 구간별 마지막 측정값 */
  spcByBucket: { process: ProcessId; bucket: number; value: number }[];
  /** 최근 24시간의 모든 측정값 */
  spcRecent: { process: ProcessId; at: number; value: number }[];
  /** 장비별 상태 변경 이력(시간순). 기간 시작 시점의 상태를 포함한다. */
  toolEvents: {
    tool: string;
    process: ProcessId;
    state: ToolState;
    startedAt: number;
  }[];
  wip: { process: ProcessId; wafers: number }[];
};

/** 공정 라인의 현재 값. 수율은 %, 온도는 ℃ */
export type Line = { id: number; name: string; yield: number; temp: number };

export interface DataSource {
  isSimulated(): Promise<boolean>;
  /** 실적이 있는 마지막 시간. 데이터가 없으면 null */
  latestHour(): Promise<number | null>;
  load(options: LoadOptions): Promise<RawData>;
  lines(): Promise<Line[]>;
  acknowledgedAlarms(ids: string[]): Promise<Set<string>>;
  acknowledge(id: string): Promise<void>;
}
