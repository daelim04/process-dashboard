import { requireSession } from "../_lib/auth";
import { parsePeriod, periodOptions } from "../_lib/common";
import { getOxidationDetail, parseMethod, parseText } from "../_lib/detail/data";
import {
  OXIDATION_FLOW,
  uniformityOf,
} from "../_lib/detail/metrics";
import { FLAG_LEGEND, MetricGrid, RunPicker } from "./detail-ui";
import { Donut, SERIES_COLORS } from "./donut";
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
  ToolTiles,
} from "./ui";

const PATH = "/oxidation";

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
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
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
            label="생산량 (양품)"
            value={count(current.output)}
            delta={
              previous && previous.output > 0
                ? (current.output / previous.output - 1) * 100
                : null
            }
          />
          <Stat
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
            label="미확인 알람"
            value={count(openAlarms.length)}
            note="현재 고장 및 최근 24시간 이탈"
          >
            <AlarmSplit alarms={data.alarms} />
          </Stat>
        </section>

        <div className="grid flex-1 gap-3 xl:min-h-[24rem] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <TabbedPanel
              title="두께와 공정 데이터"
              note={OXIDATION_FLOW.join(" → ")}
              className="xl:min-h-[11rem] xl:flex-1"
              tabs={[
                {
                  label: "막 두께 실측·예측",
                  aside: FLAG_LEGEND,
                  content: (
                    <>
                      <div
                        className={`grid gap-x-8 gap-y-4 ${
                          data.methods.length > 1 ? "lg:grid-cols-2" : ""
                        }`}
                      >
                        {data.methods.map(({ id, recipe, thickness }) => (
                          <div key={id} className="min-w-0">
                            <h3 className="mb-2 text-sm font-medium">
                              {recipe.name}({recipe.gas}){" "}
                              <span className="text-xs font-normal text-muted">
                                {recipe.celsius}°C · {recipe.minutes}분
                                {thickness.meanError !== null &&
                                  ` · 평균 오차 ${percent(thickness.meanError, 2)}`}
                              </span>
                            </h3>
                            <LineChart
                              name="실측 두께"
                              unit={thickness.metric.unit}
                              digits={thickness.metric.digits}
                              points={thickness.points}
                              references={thickness.references}
                              compare={{ name: "예측 두께", values: thickness.predicted }}
                              flagLabel="관리한계 이탈"
                              heightClass="h-48 xl:h-[max(7rem,calc(100dvh-45rem))]"
                            />
                          </div>
                        ))}
                      </div>
                      <p className="mt-3 text-xs text-muted">
                        Deal-Grove 모델에 온도·시간·압력을 넣은 예측값입니다. 가스 유량은
                        반영하지 않습니다.
                        {data.simulated &&
                          " 시뮬레이션의 실측값은 이 모델로 만들어 오차가 작게 나옵니다."}
                      </p>
                    </>
                  ),
                },
                ...data.methods.map(({ id, recipe, series }) => ({
                  label: `${recipe.name} 공정 데이터`,
                  aside: FLAG_LEGEND,
                  content: (
                    <MetricGrid key={id} series={series} heightClass="h-28" />
                  ),
                })),
              ]}
            />
            <div className="grid gap-3 xl:h-[16.5rem] [@media(max-height:760px)]:xl:h-[12.5rem] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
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
                    />
                  </>
                ) : (
                  <p className="text-sm text-muted">조건에 맞는 측정 결과가 없습니다.</p>
                )}
              </Panel>
              <Panel title="산화로별 생산과 불량률" note={data.periodLabel} scroll>
                <div className="flex h-full items-center justify-center">
                  <Donut
                    title="양품 매수 · 불량률"
                    center={count(current.output)}
                    caption="양품 합계"
                    format={(value) => `${count(value)}매`}
                    sizeClass="size-24 2xl:size-40"
                    segments={data.bars.map((bar, i) => ({
                      label: bar.name,
                      value: bar.output,
                      color: SERIES_COLORS[i % SERIES_COLORS.length],
                      note: percent(bar.defectRate, 2),
                    }))}
                  />
                </div>
              </Panel>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <Panel title="알람" note="미확인 먼저" scroll className="xl:min-h-[9rem] xl:flex-[3]">
              <AlarmList
                alarms={data.alarms}
                className="max-h-80 xl:max-h-none xl:overflow-visible"
              />
            </Panel>
            <Panel title="산화로 상태" note="%는 가동률" scroll className="xl:min-h-[10rem] xl:flex-[2]">
              <ToolTiles tools={data.tools} />
            </Panel>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
