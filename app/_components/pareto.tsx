import { count, percent } from "./ui";

/** 많은 순으로 정렬된 불량 유형. 누적 비율은 두 번째 축 대신 글자로 적는다. */
export function Pareto({
  rows,
  unit = "매",
}: {
  rows: { name: string; count: number }[];
  unit?: string;
}) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) {
    return <p className="text-sm text-muted">이 기간에는 불량이 없습니다.</p>;
  }
  return (
    <ol className="flex h-full flex-col justify-around gap-1">
      {rows.map((row, i) => {
        const cumulative = rows.slice(0, i + 1).reduce((sum, r) => sum + r.count, 0);
        return (
          <li key={row.name} className="text-xs">
            <div className="flex justify-between gap-2 whitespace-nowrap">
              <span className="truncate font-medium">{row.name}</span>
              <span className="tabular-nums">
                {count(row.count)}
                {unit}{" "}
                <span className="text-muted">· 누적 {percent(cumulative / total, 0)}</span>
              </span>
            </div>
            <div className="mt-0.5 h-2.5">
              <span
                className="block h-full rounded-r bg-accent"
                style={{ width: `${(row.count / rows[0].count) * 100}%` }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
