import { requireSession } from "../_lib/auth";
import { parsePeriod, periodOptions } from "../_lib/common";
import { getPatternDetail, parseStage, parseText } from "../_lib/detail/data";
import {
  PATTERNS,
  PHOTO_STAGES,
  uniformityOf,
  type PatternId,
} from "../_lib/detail/metrics";
import { FLAG_LEGEND, MetricGrid, RunPicker } from "./detail-ui";
import { PageControls } from "./page-controls";
import { PageShell } from "./page-shell";
import { Pareto } from "./pareto";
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
  StateBand,
  ToolTiles,
} from "./ui";
import { WaferMap } from "./wafer-map";

/** 포토·식각 공정 화면 */
export async function PatternDashboard({
  process,
  searchParams,
}: {
  process: PatternId;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession();
  const params = await searchParams;
  const spec = PATTERNS[process];
  const path = `/${process}` as const;
  const title = `${spec.name} 공정`;
  const period = parsePeriod(params.period);
  const step = process === "photo" ? parseStage(params.step) : null;
  const tool = parseText(params.tool);
  const data = await getPatternDetail(
    process,
    { period, tool, run: parseText(params.run) },
    step,
  );
  if (data === null) {
    return (
      <PageShell title={title} menu={{ path }}>
        <NoData />
      </PageShell>
    );
  }

  const { current, previous, hourly, selectedMap } = data;
  const query = { period, step, tool };
  const openAlarms = data.alarms.filter((alarm) => !alarm.acknowledged);
  const noMap = <p className="text-sm text-muted">조건에 맞는 측정 결과가 없습니다.</p>;
  const picker = selectedMap && (
    <RunPicker
      maps={data.maps.slice(0, 2)}
      selected={selectedMap.run}
      pathname={path}
      query={query}
      className=""
    />
  );

  return (
    <PageShell title={title} menu={{ path, period, step }} fill>
      <div className="flex flex-1 flex-col gap-3 xl:min-h-0">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <FilterGroup label="기간">
            {periodOptions.map(({ id, label }) => (
              <FilterLink
                key={id}
                active={id === period}
                pathname={path}
                query={{ ...query, period: id }}
              >
                {label}
              </FilterLink>
            ))}
          </FilterGroup>
          <FilterGroup label="장비">
            <FilterLink active={tool === null} pathname={path} query={{ period, step }}>
              전체
            </FilterLink>
            {data.toolOptions.map((id) => (
              <FilterLink
                key={id}
                active={id === tool}
                pathname={path}
                query={{ period, step, tool: id }}
              >
                {id}
              </FilterLink>
            ))}
          </FilterGroup>
          <PageControls simulated={data.simulated} dataTime={data.dataTime} />
        </div>

        <section aria-label="핵심 지표" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat
            label="생산량 (WPH)"
            value={count(Math.round(hourly.current))}
            delta={
              hourly.previous ? (hourly.current / hourly.previous - 1) * 100 : null
            }
            note={`양품 ${count(current.output)}매`}
          />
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
            label="장비 가동률"
            value={percent(current.uptime, 1)}
            delta={previous && (current.uptime - previous.uptime) * 100}
            deltaUnit="%p"
          >
            <StateBand tools={data.tools} />
          </Stat>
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
              title={
                step
                  ? `${PHOTO_STAGES.find((s) => s.id === step)!.name} 데이터`
                  : "품질·공정 데이터"
              }
              note={spec.flow.join(" → ")}
              className="xl:min-h-[11rem] xl:flex-1"
              tabs={[
                {
                  label: "품질 관리도",
                  aside: FLAG_LEGEND,
                  content: (
                    <>
                      <MetricGrid
                        series={data.quality}
                        columnsClass="md:grid-cols-2"
                        heightClass="h-28 [@media(max-height:760px)]:h-20"
                      />
                      <p className="mt-3 text-xs text-muted">
                        Cpk는 최근 24시간 측정값 기준이며, 규격 한계는 임시로 중심
                        ±4σ를 씁니다.
                      </p>
                    </>
                  ),
                },
                {
                  label: "공정 데이터",
                  aside: FLAG_LEGEND,
                  content: (
                    <MetricGrid
                      series={data.inputs}
                      columnsClass="md:grid-cols-2"
                      heightClass="h-28 [@media(max-height:760px)]:h-20"
                    />
                  ),
                },
              ]}
            />
            <div className="grid gap-3 xl:h-[16.5rem] [@media(max-height:760px)]:xl:h-[14rem] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <TabbedPanel
                title="웨이퍼 분석"
                tabs={[
                  {
                    label: `${spec.map.name} 분포`,
                    aside: picker,
                    content: selectedMap?.sites ? (
                      <>
                        <ThicknessHeatmap
                          key={selectedMap.run}
                          sites={selectedMap.sites}
                          uniformity={uniformityOf(selectedMap.sites)}
                          name={`${selectedMap.tool} ${selectedMap.time}`}
                          label={spec.map.name}
                          unit={spec.map.unit}
                          compact
                          narrow
                        />
                      </>
                    ) : (
                      noMap
                    ),
                  },
                  {
                    label: "결함 위치",
                    aside: picker,
                    content: selectedMap ? (
                      <>
                        <WaferMap
                          key={selectedMap.run}
                          defects={selectedMap.defects}
                          kinds={spec.defectKinds}
                          name={`${selectedMap.tool} ${selectedMap.time}`}
                          compact
                        />
                      </>
                    ) : (
                      noMap
                    ),
                  },
                ]}
              />
              <Panel
                title="불량 유형 파레토"
                note={tool ? "전체 장비 기준" : data.periodLabel}
                scroll
              >
                <Pareto rows={data.pareto} />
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
            <Panel title="장비 상태" note="%는 가동률" scroll className="xl:min-h-[10rem] xl:flex-[2]">
              <ToolTiles tools={data.tools} />
            </Panel>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
