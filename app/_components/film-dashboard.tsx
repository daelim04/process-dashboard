import { requireSession } from "../_lib/auth";
import { parsePeriod, periodOptions } from "../_lib/common";
import { getFilmDetail, parseFilmStep, parseText, type MetricSeries } from "../_lib/detail/data";
import { FILMS, levelOf, uniformityOf, type FilmId } from "../_lib/detail/metrics";
import { ConsumableGauge } from "./consumable-gauge";
import { FilmScene } from "./film-scene";
import { RangeBar } from "./key-metrics";
import { MetricExplorer } from "./metric-explorer";
import { PageControls } from "./page-controls";
import { PageShell } from "./page-shell";
import { Pareto } from "./pareto";
import { Panel, TabbedPanel } from "./panel";
import { ThicknessHeatmap } from "./thickness-heatmap";
import { ToolStatus } from "./tool-status";
import { count, DETAIL_GRID, FilterGroup, FilterLink, KpiRow, LevelBadge, NoData } from "./ui";
import { WaferMap } from "./wafer-map";

/** 증착·이온주입·금속 배선 화면. 공정 애니메이션이 중심이고, 한 번에 한 단계만 보여준다. */
export async function FilmDashboard({
  process,
  searchParams,
}: {
  process: FilmId;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession();
  const params = await searchParams;
  const spec = FILMS[process];
  const pathname = spec.path;
  const title = `${spec.name} 공정`;
  const period = parsePeriod(params.period);
  const tool = parseText(params.tool);
  const step = parseFilmStep(process, params.step);
  // 습식 식각은 단계가 하나지만 주소의 step으로 건식 식각과 구분한다.
  const stepQuery = spec.steps.length > 1 || process === "wet" ? step.id : null;
  const data = await getFilmDetail(
    process,
    { period, tool, run: null },
    step.id,
  );
  if (data === null) {
    return (
      <PageShell title={title} menu={{ path: pathname, step: stepQuery }}>
        <NoData />
      </PageShell>
    );
  }

  const { current, previous, selectedMap } = data;
  const query = { period, step: stepQuery, tool };
  const all = [...data.quality, ...data.inputs];
  const mapMetric = step.quality.find((metric) => metric.id === step.map)!;
  const measured = selectedMap && (
    <span className="text-xs text-muted">
      {selectedMap.tool} · {selectedMap.time}
    </span>
  );
  const noMap = <p className="text-sm text-muted">조건에 맞는 측정 결과가 없습니다.</p>;

  return (
    <PageShell title={title} menu={{ path: pathname, period, step: stepQuery }} fill>
      <div className="flex flex-1 flex-col gap-3 xl:min-h-0">
        <div className="flex flex-wrap-reverse items-center gap-x-4 gap-y-2">
          <FilterGroup label="기간">
            {periodOptions.map(({ id, label }) => (
              <FilterLink key={id} active={id === period} pathname={pathname} query={{ ...query, period: id }}>
                {label.replace("최근 ", "")}
              </FilterLink>
            ))}
          </FilterGroup>
          {data.toolOptions.length > 1 && (
            <FilterGroup label="장비">
              <FilterLink active={tool === null} pathname={pathname} query={{ ...query, tool: null }}>
                전체
              </FilterLink>
              {data.toolOptions.map((id) => (
                <FilterLink key={id} active={id === tool} pathname={pathname} query={{ ...query, tool: id }}>
                  {id}
                </FilterLink>
              ))}
            </FilterGroup>
          )}
          <PageControls simulated={data.simulated} dataTime={data.dataTime} />
        </div>

        <div className={DETAIL_GRID}>
          <KpiRow
            yieldAside={`양품 ${count(current.output)}매`}
            current={{ yield: current.wafers === 0 ? null : current.yield, uptime: current.uptime }}
            previous={previous}
            yieldTarget={data.yieldTarget}
            tools={data.tools}
            alarms={data.alarms}
          />
          <section className="flex min-w-0 flex-col rounded-lg border border-line bg-surface px-4 py-3 xl:min-h-0">
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="font-semibold">{step.name} 작업 모습</h2>
              <p className="text-xs text-muted">{step.summary}</p>
            </div>
            <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[minmax(0,1fr)_13rem] md:grid-rows-[minmax(0,1fr)]">
              <FilmScene
                step={step}
                values={Object.fromEntries(all.map((s) => [s.metric.id, s.points.at(-1)?.value]))}
                running={data.tools.some((t) => t.state === "run")}
              />
              <KeyValues series={step.key.map((key) => all.find((s) => s.metric.id === key)!)} />
            </div>
          </section>
          <Panel title="장비와 소모품" note="원은 가동률, 띠는 상태 이력" scroll>
            <div className="flex min-h-full flex-col gap-2">
              <div className="flex-1">
                <ToolStatus tools={data.stepTools} production={data.toolBars} selected={tool} />
              </div>
              <div>
                <h3 className="mb-1 text-xs font-medium">
                  {step.consumable.name} 사용률{" "}
                  <span className="font-normal text-muted">· {step.consumable.action} 시점은 최근 속도로 추정</span>
                </h3>
                <ConsumableGauge items={data.consumables} spec={step.consumable} />
              </div>
            </div>
          </Panel>
          <div className="grid min-w-0 gap-3 xl:grid-cols-2">
            <MetricExplorer key={step.id} quality={data.quality} inputs={data.inputs} />
            <TabbedPanel
              title="웨이퍼 분석"
              tabs={[
                {
                  label: "분포",
                  aside: measured,
                  content: selectedMap?.sites ? (
                    <ThicknessHeatmap
                      key={selectedMap.run}
                      sites={selectedMap.sites}
                      uniformity={uniformityOf(selectedMap.sites)}
                      name={`${selectedMap.tool} ${selectedMap.time}`}
                      label={mapMetric.name}
                      unit={mapMetric.unit}
                      digits={mapMetric.digits}
                      compact
                      narrow
                    />
                  ) : (
                    noMap
                  ),
                },
                {
                  label: "결함 위치",
                  aside: measured,
                  content: selectedMap ? (
                    <WaferMap
                      key={selectedMap.run}
                      defects={selectedMap.defects}
                      kinds={step.defectKinds}
                      name={`${selectedMap.tool} ${selectedMap.time}`}
                      compact
                    />
                  ) : (
                    noMap
                  ),
                },
              ]}
            />
          </div>
          <Panel title="결함 유형" note={data.periodLabel} scroll>
            <Pareto rows={data.defects} unit="개" />
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}

/** 마지막 측정값과 관리 범위 안의 위치 */
export function KeyValues({ series }: { series: MetricSeries[] }) {
  return (
    <ul className="flex min-h-0 flex-col justify-around gap-2 [@media(max-height:760px)]:gap-0">
      {series.map(({ key, metric, points }) => {
        const value = points.at(-1)?.value;
        return (
          <li key={key}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-muted">{metric.name}</span>
              {value !== undefined && <LevelBadge level={levelOf(metric, value)} small />}
            </div>
            <p className="mb-1.5 leading-tight [@media(max-height:760px)]:mb-0.5 [@media(max-height:760px)]:leading-none whitespace-nowrap tabular-nums">
              <strong className="text-2xl font-semibold tracking-tight 2xl:text-3xl [@media(max-height:760px)]:text-lg [@media(max-height:760px)]:leading-none">
                {value === undefined ? "–" : value.toFixed(metric.digits)}
              </strong>{" "}
              <span className="text-xs text-muted">{metric.unit}</span>
            </p>
            {value !== undefined && <RangeBar metric={metric} value={value} />}
          </li>
        );
      })}
    </ul>
  );
}
