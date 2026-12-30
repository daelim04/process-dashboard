import type { ToolState } from "../processes.ts";
import type { DetailProcessId, Method } from "./metrics.ts";

// 시각은 모두 "epoch 시간(hour)" 단위의 숫자다.

export type DetailLoadOptions = {
  process: DetailProcessId;
  /** 지정하면 측정값을 이 장비로 제한한다. 실적과 장비 이력은 항상 전체를 준다. */
  tool: string | null;
  from: number;
  to: number;
  bucketHours: number;
  bucketCount: number;
};

export type Measurement = {
  run: string;
  tool: string;
  step: string;
  method: Method | null;
  metric: string;
  value: number;
};

export type DetailRaw = {
  /** 구간별 실적. 음수 구간은 직전 기간이다. */
  production: {
    step: string;
    tool: string;
    method: Method | null;
    bucket: number;
    wafers: number;
    scrap: number;
  }[];
  /** 단계·산화 방식·구간·항목별 마지막 측정값 */
  byBucket: (Measurement & { bucket: number })[];
  /** 최근 24시간의 모든 측정값. 장비 필터를 적용하지 않는다. */
  recent: (Measurement & { at: number })[];
  /** 균일도의 현재·직전 기간 합계와 개수. 장비 필터를 적용한다. */
  uniformity: { method: Method; previous: boolean; total: number; count: number }[];
  /** step은 처리 이력이 없으면 null */
  toolEvents: {
    tool: string;
    step: string | null;
    state: ToolState;
    startedAt: number;
  }[];
};

export type RunMap = {
  run: string;
  tool: string;
  method: Method | null;
  at: number;
  defects: { x: number; y: number; kind: string }[];
  /** THICKNESS_SITES 순서의 측정값(산화 두께, CD, 식각률, 막 두께, 면저항) */
  sites: number[] | null;
  /** EDS는 DIES 순서의 칩 Bin, 패키징은 패키지별 Bin 번호. 다른 공정은 null */
  bins: number[] | null;
};

export type MapOptions = {
  process: DetailProcessId;
  step: string;
  tool: string | null;
  method: Method | null;
  to: number;
  limit: number;
};

export interface DetailSource {
  isSimulated(): Promise<boolean>;
  latestHour(process: DetailProcessId): Promise<number | null>;
  load(options: DetailLoadOptions): Promise<DetailRaw>;
  /** [from, to] 시간의 불량 유형별 매수. 시간당 실적이 있는 공정(포토·식각)만 준다. */
  defects(
    process: DetailProcessId,
    from: number,
    to: number,
  ): Promise<{ name: string; count: number }[]>;
  /** [from, to] 시간에 검사한 결함의 종류별 개수 */
  defectKinds(options: {
    process: DetailProcessId;
    step: string;
    tool: string | null;
    from: number;
    to: number;
  }): Promise<{ name: string; count: number }[]>;
  /** 최근 처리의 결함 위치 또는 49점 분포(최신순) */
  recentMaps(options: MapOptions): Promise<RunMap[]>;
  /** [from - bucketHours*bucketCount, to]의 Bin별 개수(EDS 칩, 패키징 패키지). 음수 구간은 직전 기간이다. */
  binCounts(options: {
    process: "eds" | "packaging";
    step: string;
    tool: string | null;
    from: number;
    to: number;
    bucketHours: number;
    bucketCount: number;
  }): Promise<{ bucket: number; bin: number; count: number }[]>;
  acknowledgedAlarms(ids: string[]): Promise<Set<string>>;
  acknowledge(id: string): Promise<void>;
}
