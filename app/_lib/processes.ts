// 공정 기준 정보. 공정 추가, 수율 목표, SPC 관리 기준은 여기서 수정한다.

export const LINE_YIELD_TARGET = 0.96;
export const PROCESS_YIELD_TARGET = 0.99;
/** 라인 기준 온도(℃). 넘으면 온도 높음으로 표시한다. */
export const LINE_TEMP_LIMIT = 80;

export const PROCESSES = [
  {
    id: "photo",
    name: "포토",
    spc: { name: "CD 선폭", unit: "nm", center: 28, sigma: 0.25, digits: 2 },
  },
  {
    id: "etch",
    name: "식각",
    spc: { name: "식각 깊이", unit: "nm", center: 320, sigma: 2.5, digits: 1 },
  },
  {
    id: "cvd",
    name: "증착",
    spc: { name: "박막 두께", unit: "Å", center: 1500, sigma: 9, digits: 0 },
  },
  {
    id: "cmp",
    name: "CMP",
    spc: { name: "연마율", unit: "Å/min", center: 2400, sigma: 30, digits: 0 },
  },
  {
    id: "implant",
    name: "이온주입",
    spc: { name: "면저항", unit: "Ω/sq", center: 85, sigma: 0.8, digits: 1 },
  },
] as const;

export type ProcessId = (typeof PROCESSES)[number]["id"];
export type ToolState = "run" | "idle" | "pm" | "down";
