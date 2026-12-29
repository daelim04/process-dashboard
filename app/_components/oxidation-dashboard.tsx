import { requireSession } from "../_lib/auth";
import { parsePeriod, periodOptions } from "../_lib/common";
import {
  getOxidationDetail,
  parseMethod,
  parseText,
  type MetricSeries,
} from "../_lib/detail/data";
import {
  OXIDATION_FLOW,
  uniformityOf,
} from "../_lib/detail/metrics";
import { BarCompare, FLAG_LEGEND, MetricGrid, RunPicker } from "./detail-ui";
import { KeyMetrics, MetricRows } from "./key-metrics";
import { ToolStatus } from "./tool-status";
import { LineChart } from "./line-chart";
import { PageControls } from "./page-controls";
import { PageShell } from "./page-shell";
import { Panel, TabbedPanel } from "./panel";
import { ThicknessHeatmap } from "./thickness-heatmap";
import {
  AlarmList,
  AlarmSplit,
  count,
  FilterGroup,
  FilterLink,
  Gauge,
  NoData,
  percent,
  Stat,
  ToolSummary,
} from "./ui";

const PATH = "/oxidation";

/** 산화 반응을 좌우하는 설비 조건. 결과인 두께와 균일도는 다른 카드에 있다. */
const conditions = (series: MetricSeries[]) =>
  series.filter(({ metric }) => !["uniformity", "oxide_thickness"].includes(metric.id));

export async function OxidationDashboard({
  searchParams,
}: Pick<PageProps<"/oxidation">, "searchParams">) {
  await requireSession();
  const params = await searchParams;
  const period = parsePeriod(params.period);
  const method = parseMethod(params.method);
  const tool = parseText(params.tool);
  const data = await getOxidationDetail(
    { period, tool, run: parseText(params.run) },
    method,
  );
  if (data === null) {
    return (
      <PageShell title="산화 공정" menu={{ path: "/oxidation" }}>
        <NoData />
      </PageShell>
    );
  }

  const { current, previous, uniformity, selectedMap } = data;
  const query = { period, method, tool };
  const openAlarms = data.alarms.filter((alarm) => !alarm.acknowledged);

  return (
    <PageShell title="산화 공정" menu={{ path: "/oxidation", period, method }} fill>
      <div className="flex flex-1 flex-col gap-3 xl:min-h-0">
        <div className="flex flex-wrap-reverse items-center gap-x-4 gap-y-2">
          <FilterGroup label="기간">
            {periodOptions.map(({ id, label }) => (
              <FilterLink
                key={id}
                active={id === period}
                pathname={PATH}
                query={{ ...query, period: id }}
              >
                {label}
              </FilterLink>
            ))}
          </FilterGroup>
          <FilterGroup label="장비">
            <FilterLink active={tool === null} pathname={PATH} query={{ period, method }}>
              전체
            </FilterLink>
            {data.toolOptions.map((id) => (
              <FilterLink
                key={id}
                active={id === tool}
                pathname={PATH}
                query={{ period, method, tool: id }}
              >
                {id}
              </FilterLink>
            ))}
          </FilterGroup>
          <PageControls simulated={data.simulated} dataTime={data.dataTime} />
        </div>

        <section aria-label="핵심 지표" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat
            compact
            label="공정 수율"
            value={current.wafers === 0 ? "–" : percent(current.yield, 2)}
            delta={
              previous && current.wafers > 0
                ? (current.yield - previous.yield) * 100
                : null
            }
            deltaUnit="%p"
            digits={2}
            note={`목표 ${percent(data.yieldTarget, 0)}`}
          >
            {current.wafers > 0 && (
              <Gauge value={current.yield} target={data.yieldTarget} />
            )}
          </Stat>
          <Stat
            compact
            label="생산량 (양품)"
            value={count(current.output)}
            delta={
              previous && previous.output > 0
                ? (current.output / previous.output - 1) * 100
                : null
            }
          />
          <Stat
            compact
            label="불량률"
            value={current.wafers === 0 ? "–" : percent(current.defectRate, 2)}
            delta={
              previous && current.wafers > 0
                ? (current.defectRate - previous.defectRate) * 100
                : null
            }
            deltaUnit="%p"
            digits={2}
            lowerIsBetter
          />
          <Stat
            compact
            label="두께 균일도 (낮을수록 좋음)"
            value={uniformity.current === null ? "–" : `${uniformity.current.toFixed(2)}%`}
            delta={
              uniformity.current !== null && uniformity.previous !== null
                ? uniformity.current - uniformity.previous
                : null
            }
            deltaUnit="%p"
            digits={2}
            lowerIsBetter
          />
          <Stat
            compact
            label="미확인 알람"
            value={count(openAlarms.length)}
            note="현재 고장 및 최근 24시간 이탈"
          >
            <AlarmSplit alarms={data.alarms} />
          </Stat>
        </section>

        <div className="grid flex-1 gap-3 xl:min-h-[24rem] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)_16.5rem] [@media(max-height:760px)]:xl:grid-rows-[minmax(0,1fr)_14rem]">
          <TabbedPanel
            title="산화로 핵심 조건"
            note={OXIDATION_FLOW.join(" → ")}
            tabs={[
              {
                label: "온도·압력·가스",
                content:
                  data.methods.length === 1 ? (
                    <KeyMetrics series={conditions(data.methods[0].series)} />
                  ) : (
                    <div className="grid min-h-full gap-x-8 gap-y-4 md:grid-cols-2">
                      {data.methods.map(({ id, recipe, series }) => (
                        <div key={id} className="flex min-w-0 flex-col">
                          <h3 className="mb-2 text-sm font-medium">
                            {recipe.name}({recipe.gas}){" "}
                            <span className="text-xs font-normal text-muted">
                              기준 {recipe.celsius}°C · {recipe.minutes}분
                            </span>
                          </h3>
                          <MetricRows series={conditions(series)} />
                        </div>
                      ))}
                    </div>
                  ),
              },
              ...data.methods.map(({ id, recipe, series }) => ({
                label: `${recipe.name} 관리도`,
                aside: FLAG_LEGEND,
                content: <MetricGrid key={id} series={series} columnsClass="md:grid-cols-2" heightClass="h-28" />,
              })),
              {
                label: "산화로별 생산",
                content: <BarCompare rows={data.bars} compact />,
              },
            ]}
          />
          <Panel title="알람" note="미확인 먼저" scroll>
            <AlarmList
              alarms={data.alarms}
              className="max-h-80 xl:max-h-none xl:overflow-visible"
            />
          </Panel>
          <div className="grid min-w-0 gap-3 xl:grid-cols-2">
            <TabbedPanel
              title="막 두께 실측·예측"
              tabs={data.methods.map(({ id, recipe, thickness }) => ({
                label: `${recipe.name} 산화`,
                aside: thickness.meanError !== null && (
                  <span className="text-xs text-muted">
                    평균 오차 {percent(thickness.meanError, 2)}
                  </span>
                ),
                content: (
                  <div key={id}>
                    <LineChart
                      name="실측 두께"
                      unit={thickness.metric.unit}
                      digits={thickness.metric.digits}
                      points={thickness.points}
                      references={thickness.references}
                      compare={{ name: "예측 두께", values: thickness.predicted }}
                      flagLabel="관리한계 이탈"
                      heightClass="h-40 xl:h-20 [@media(max-height:760px)]:h-16"
                    />
                    <p className="mt-2 text-xs text-muted">
                      Deal-Grove 모델에 온도·시간·압력을 넣은 예측값입니다. 가스 유량은
                      반영하지 않습니다.
                      {data.simulated &&
                        " 시뮬레이션의 실측값은 이 모델로 만들어 오차가 작게 나옵니다."}
                    </p>
                  </div>
                ),
              }))}
            />
            <Panel title="산화막 두께 분포" note="49점 측정" scroll>
              {selectedMap?.sites ? (
                <>
                  <RunPicker
                    maps={data.maps.slice(0, 2)}
                    selected={selectedMap.run}
                    pathname={PATH}
                    query={query}
                  />
                  <ThicknessHeatmap
                    key={selectedMap.run}
                    sites={selectedMap.sites}
                    uniformity={uniformityOf(selectedMap.sites)}
                    name={`${selectedMap.tool} ${selectedMap.time}`}
                    compact
                    narrow
                  />
                </>
              ) : (
                <p className="text-sm text-muted">조건에 맞는 측정 결과가 없습니다.</p>
              )}
            </Panel>
          </div>
          <Panel
            title="산화로 상태"
            note="원은 가동률, 띠는 상태 이력"
            scroll
            toolbar={
              <div className="mb-2">
                <ToolSummary tools={data.tools} />
              </div>
            }
          >
            <ToolStatus tools={data.tools} production={data.bars} />
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}
