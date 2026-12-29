"use client";

import { useState } from "react";
import type { MetricSeries } from "../_lib/detail/data";
import { LineChart } from "./line-chart";
import { Panel } from "./panel";

/** 목록에서 고른 항목 하나만 크게 그린다. */
export function MetricExplorer({
  quality,
  inputs,
}: {
  quality: MetricSeries[];
  inputs: MetricSeries[];
}) {
  const [selected, setSelected] = useState(quality[0].key);
  const { metric, points, references, cpk } =
    [...quality, ...inputs].find((s) => s.key === selected) ?? quality[0];
  const options = (series: MetricSeries[]) =>
    series.map((s) => (
      <option key={s.key} value={s.key}>
        {s.metric.name}
      </option>
    ));
  return (
    <Panel
      title="관리도"
      scroll
      aside={
        <select
          aria-label="관리도로 볼 항목"
          value={metric.id}
          onChange={(event) => setSelected(event.target.value)}
          className="max-w-44 cursor-pointer rounded-md border border-line bg-surface px-2 py-1 text-sm"
        >
          <optgroup label="품질 결과">{options(quality)}</optgroup>
          <optgroup label="공정 조건">{options(inputs)}</optgroup>
        </select>
      }
    >
      <p className="mb-3 text-xs text-muted">
        단위 {metric.unit}
        {typeof cpk === "number" && (
          <span title="최근 24시간 측정값 기준. 규격 한계는 임시로 중심 ±4σ">
            {" · "}
            <span className="font-medium text-ink">
              {cpk < 1 ? "! " : ""}Cpk {cpk.toFixed(2)}
            </span>
          </span>
        )}
        <span className="ml-2 inline-block size-2 rotate-45 bg-critical" /> 관리한계 이탈
      </p>
      <LineChart
        key={metric.id}
        name={metric.name}
        unit={metric.unit}
        digits={metric.digits}
        points={points}
        references={references}
        flagLabel="관리한계 이탈"
        heightClass="h-36 xl:h-[max(4rem,calc(45dvh-16.5rem))]"
      />
    </Panel>
  );
}
