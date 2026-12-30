// 산화·포토·식각의 "작업 모습". 큰 애니메이션과 핵심 값을 나란히 둔다.

import type { MetricSeries } from "../_lib/detail/data";
import { KeyValues } from "./film-dashboard";

export function WorkView({ series, children }: { series: MetricSeries[]; children: React.ReactNode }) {
  return (
    <div className="grid h-[calc(100%-1px)] gap-4 md:grid-cols-[minmax(0,1fr)_13rem] md:grid-rows-[minmax(0,1fr)]">
      {children}
      <KeyValues series={series} />
    </div>
  );
}

/** running이 아니면 멈춘 그림으로 보인다. */
export function SceneFigure({
  label,
  running,
  children,
}: {
  label: string;
  running: boolean;
  children: React.ReactNode;
}) {
  return (
    <figure className="flex min-h-0 min-w-0 flex-col gap-1">
      <svg
        viewBox="0 0 360 194"
        role="img"
        aria-label={`${label}${running ? "" : " (멈춤)"}`}
        data-running={running}
        className="step-animation min-h-0 w-full flex-1"
      >
        {children}
      </svg>
      <figcaption className="flex flex-wrap justify-between gap-x-3 text-[11px] text-muted">
        <span>{running ? "가동 중 · 마지막 측정값 기준" : "가동 중인 장비가 없어 멈춤"}</span>
        <span>크기와 차이는 과장해서 표시</span>
      </figcaption>
    </figure>
  );
}
