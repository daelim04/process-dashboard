import type { Consumable } from "../_lib/detail/data";
import { CONSUMABLE_WARNING, type FilmStep } from "../_lib/detail/metrics";

const remaining = (hours: number | null) =>
  hours === null
    ? "시점 미정"
    : hours < 1
      ? "1시간 안"
      : hours < 48
        ? `약 ${Math.round(hours)}시간 뒤`
        : `약 ${Math.round(hours / 24)}일 뒤`;

/** 장비별 소모품 사용률과 예상 교체·정비 시점 */
export function ConsumableGauge({
  items,
  spec,
}: {
  items: Consumable[];
  spec: FilmStep["consumable"];
}) {
  return (
    <ul className={`grid gap-x-4 gap-y-1 ${items.length > 1 ? "grid-cols-2" : ""}`}>
      {items.map(({ tool, used, hoursLeft }) => {
        const soon = used !== null && used >= CONSUMABLE_WARNING;
        const text =
          used === null ? "기록 없음" : `${Math.round(used)}% · ${remaining(hoursLeft)}`;
        return (
          <li
            key={tool}
            title={`${tool} ${spec.name} ${text}${soon ? ` (${spec.action} 임박)` : ""}`}
            className="min-w-0 text-[11px] leading-tight whitespace-nowrap tabular-nums"
          >
            <div className="flex justify-between gap-1">
              <span className="font-medium">{tool}</span>
              <span className={`truncate ${soon ? "font-semibold" : "text-muted"}`}>
                {soon && "! "}
                {text}
              </span>
            </div>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-grid">
              <span
                className={`block h-full rounded-full ${soon ? "bg-warning" : "bg-accent"}`}
                style={{ width: `${Math.min(100, used ?? 0).toFixed(1)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
