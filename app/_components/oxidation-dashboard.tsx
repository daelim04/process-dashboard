import { requireSession } from "../_lib/auth";
import { parsePeriod, periodOptions } from "../_lib/common";
import {
  getOxidationDetail,
  parseMethod,
  parseText,
  type BarRow,
  type MetricSeries,
} from "../_lib/detail/data";
import {
  OXIDATION_FLOW,
  uniformityOf,
} from "../_lib/detail/metrics";
import { FLAG_LEGEND, MetricGrid, RunPicker } from "./detail-ui";
import { KeyMetrics, MetricRows } from "./key-metrics";
import { ToolStatus } from "./tool-status";
import { LineChart } from "./line-chart";
import { OxidationScene } from "./oxidation-scene";
import { PageControls } from "./page-controls";
import { PageShell } from "./page-shell";
import { Panel, TabbedPanel } from "./panel";
import { ThicknessHeatmap } from "./thickness-heatmap";
import {
  count,
  FilterGroup,
  FilterLink,
  NoData,
  percent,
  ToolSummary,
  DETAIL_GRID,
  KpiRow,
} from "./ui";
import { WorkView } from "./work-view";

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

  const { current, previous, selectedMap } = data;
  const query = { period, method, tool };
  const running = data.tools.some((t) => t.state === "run");
  const work = data.methods.map(({ id, recipe, series, thickness }) => {
    const all = [...series, thickness];
    return {
      label: data.methods.length === 1 ? "작업 모습" : `${recipe.name} 작업 모습`,
      content: (
        <WorkView
          key={id}
          series={["temp_center", "gas_flow", "oxide_thickness"].map(
            (key) => all.find((s) => s.metric.id === key)!,
          )}
        >
          <OxidationScene
            method={id}
            values={Object.fromEntries(all.map((s) => [s.metric.id, s.points.at(-1)?.value]))}
            running={running}
          />
        </WorkView>
      ),
    };
  });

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
                {label.replace("최근 ", "")}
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

        <div className={DETAIL_GRID}>
          <KpiRow
            yieldAside={`양품 ${count(current.output)}매`}
            current={{ yield: current.wafers === 0 ? null : current.yield, uptime: current.uptime }}
            previous={previous}
            yieldTarget={data.yieldTarget}
            tools={data.tools}
            alarms={data.alarms}
          />
          <TabbedPanel
            title="산화 작업 모습"
            note={OXIDATION_FLOW.join(" → ")}
            tabs={[
              ...work,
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
            ]}
          />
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
                      heightClass="h-40 xl:h-[max(3.5rem,calc(45dvh-19.75rem))]"
                    />
                    <p className="mt-2 text-xs text-muted">
                      Deal-Grove 모델 예측값(가스 유량 제외)
                      {data.simulated && " · 가상 실측값도 이 모델로 만듦"}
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
          <Panel title="산화로별 생산" note={data.periodLabel} scroll>
            <ToolOutput rows={data.bars} />
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}

/** 산화로마다 양품 매수를 막대로, 불량률을 글자로 적는다. */
function ToolOutput({ rows }: { rows: BarRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted">조건에 맞는 실적이 없습니다.</p>;
  }
  const max = Math.max(...rows.map((row) => row.output)) || 1;
  return (
    <ul className="flex h-full flex-col justify-around gap-1">
      {rows.map((row) => (
        <li key={row.id} className="text-xs">
          <div className="flex justify-between gap-2 whitespace-nowrap">
            <span className="font-medium">{row.name}</span>
            <span className="tabular-nums">
              양품 {count(row.output)}매{" "}
              <span className="text-muted">· 불량률 {percent(row.defectRate, 2)}</span>
            </span>
          </div>
          <div className="mt-0.5 h-2.5">
            <span
              className="block h-full rounded-r bg-accent"
              style={{ width: `${(row.output / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
