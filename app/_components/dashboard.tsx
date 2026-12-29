import { requireSession } from "../_lib/auth";
import { parsePeriod, periodOptions } from "../_lib/common";
import { getDashboard, parseProcess } from "../_lib/data";
import { Donut, NEUTRAL_COLOR, SERIES_COLORS } from "./donut";
import { LineChart } from "./line-chart";
import { PageControls } from "./page-controls";
import { PageShell } from "./page-shell";
import { Panel, TabbedPanel } from "./panel";
import {
  AlarmList,
  AlarmSplit,
  count,
  FilterGroup,
  FilterLink,
  Gauge,
  LineTiles,
  NoData,
  percent,
  Stat,
  StateBand,
  ToolSummary,
  ToolTiles,
} from "./ui";

export async function Dashboard({
  searchParams,
}: Pick<PageProps<"/">, "searchParams">) {
  await requireSession();
  const params = await searchParams;
  const period = parsePeriod(params.period);
  const process = parseProcess(params.process);
  const data = await getDashboard(period, process);
  if (data === null) {
    return (
      <PageShell title="반도체 공정 대시보드" menu={{ path: "/" }}>
        <NoData />
      </PageShell>
    );
  }
  const { current, previous } = data;
  const openAlarms = data.alarms.filter((alarm) => !alarm.acknowledged);
  const single = data.spc.length === 1;
  const yieldName = process === null ? "누적 수율" : "공정 수율";

  return (
    <PageShell title="반도체 공정 대시보드" menu={{ path: "/", period, process }} fill>
      <div className="flex flex-1 flex-col gap-3 xl:min-h-0">
        <div className="flex flex-wrap-reverse items-center gap-x-4 gap-y-2">
          <FilterGroup label="기간">
            {periodOptions.map(({ id, label }) => (
              <FilterLink key={id} active={id === period} query={{ period: id, process }}>
                {label}
              </FilterLink>
            ))}
          </FilterGroup>
          <PageControls simulated={data.simulated} dataTime={data.dataTime} />
        </div>

        <section aria-label="핵심 지표" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat
            label={yieldName}
            value={percent(current.yield, 2)}
            delta={previous && (current.yield - previous.yield) * 100}
            deltaUnit="%p"
            digits={2}
            note={`목표 ${percent(data.yieldTarget, 0)}`}
          >
            <Gauge value={current.yield} target={data.yieldTarget} />
          </Stat>
          <Stat
            label="처리량 (Moves)"
            value={count(current.moves)}
            delta={previous && (current.moves / previous.moves - 1) * 100}
          />
          <Stat
            label="불량 웨이퍼"
            value={count(current.scrap)}
            delta={
              previous && previous.scrap > 0
                ? (current.scrap / previous.scrap - 1) * 100
                : null
            }
            lowerIsBetter
          />
          <Stat
            label="장비 가동률"
            value={percent(current.uptime)}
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

        <div className="grid flex-1 gap-3 xl:min-h-[30rem] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)_auto_14.5rem] [@media(max-height:760px)]:xl:grid-rows-[minmax(0,1fr)_auto_13rem]">
            <TabbedPanel
              title={`${yieldName} · SPC`}
              note={data.periodLabel}
              tabs={[
                {
                  label: "수율 추이",
                  content: (
                    <LineChart
                      name={yieldName}
                      unit="%"
                      digits={2}
                      points={data.yieldTrend}
                      references={[
                        { label: "목표", value: Math.round(data.yieldTarget * 100) },
                      ]}
                      heightClass="h-56 xl:h-[max(4.5rem,calc(100dvh-44.5rem))]"
                    />
                  ),
                },
                {
                  label: "SPC 관리도",
                  aside: (
                    <span className="flex items-center gap-2 text-xs text-muted">
                    <span className="size-2 rotate-45 bg-critical" />
                    관리한계 이탈
                  </span>
                  ),
                  content: (
                    <div
                      className={`grid gap-x-8 gap-y-6 ${single ? "" : "md:grid-cols-2 2xl:grid-cols-3"}`}
                    >
                      {data.spc.map((series) => (
                        <div key={series.processName} className="min-w-0">
                          <h3 className="mb-2 text-sm font-medium">
                            {series.processName} · {series.name}{" "}
                            <span className="font-normal text-muted">({series.unit})</span>
                          </h3>
                          <LineChart
                            name={series.name}
                            unit={series.unit}
                            digits={series.digits}
                            points={series.points}
                            references={[
                              { label: "UCL", value: series.ucl },
                              { label: "CL", value: series.center },
                              { label: "LCL", value: series.lcl },
                            ]}
                            flagLabel="관리한계 이탈"
                            heightClass={
                              single ? "h-56 xl:h-[max(5rem,calc(100dvh-45rem))]" : "h-32"
                            }
                          />
                        </div>
                      ))}
                    </div>
                  ),
                },
              ]}
            />
            <Panel title="알람" note="미확인 먼저" scroll>
              <AlarmList
                alarms={data.alarms}
                className="max-h-80 xl:max-h-none xl:overflow-visible"
              />
            </Panel>
            <section
              aria-label="라인 현황"
              className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line bg-surface px-4 py-2 sm:flex-nowrap"
            >
              <h2 className="shrink-0 font-semibold">
                라인 현황
                <span className="block text-xs font-normal text-muted">수율 · 온도</span>
              </h2>
              <div className="min-w-0 flex-1">
                <LineTiles lines={data.lines} />
              </div>
            </section>
            <Panel
              title="전체 장비 상태"
              note="%는 가동률"
              scroll
              className="xl:row-span-2"
              toolbar={
                <div className="mb-2">
                  <ToolSummary tools={data.tools} />
                </div>
              }
            >
              <ToolTiles
                dense={data.tools.length > 12}
                tools={data.tools.toSorted(
                  (a, b) => Number(a.state === "run") - Number(b.state === "run"),
                )}
              />
            </Panel>
            <div className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <Panel title="불량 유형" scroll>
                <div className="flex h-full items-center justify-center">
                  <Donut
                    title={data.periodLabel}
                    center={count(current.scrap)}
                    caption="불량 매수"
                    format={count}
                    sizeClass="size-32 max-[1439px]:size-24 2xl:size-36"
                    segments={data.defects.map(({ name, count: value }, i) => ({
                      label: name,
                      value,
                      color: name === "기타" ? NEUTRAL_COLOR : SERIES_COLORS[i],
                    }))}
                  />
                </div>
              </Panel>
              <Panel title="공정별 현황" note="WIP는 현재 재공" scroll>
                <div className="h-full overflow-x-auto">
                  <table className="h-full w-full min-w-96 text-right text-sm tabular-nums">
                    <thead className="text-xs text-muted">
                      <tr>
                        <th className="py-1 text-left font-medium">공정</th>
                        <th className="py-1 font-medium">수율</th>
                        <th className="py-1 font-medium">처리량</th>
                        <th className="py-1 font-medium">불량</th>
                        <th className="py-1 font-medium">가동률</th>
                        <th className="py-1 font-medium">WIP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.processRows.map((row) => (
                        <tr key={row.id} className="border-t border-grid">
                          <th className="py-1 text-left font-medium">{row.name}</th>
                          <td>{percent(row.stepYield, 2)}</td>
                          <td>{count(row.moves)}</td>
                          <td>{count(row.scrap)}</td>
                          <td>{percent(row.uptime)}</td>
                          <td>{row.wip === null ? "–" : count(row.wip)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
        </div>
      </div>
    </PageShell>
  );
}
