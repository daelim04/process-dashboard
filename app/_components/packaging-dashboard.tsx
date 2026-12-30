import { requireSession } from "../_lib/auth";
import { parsePeriod, periodOptions } from "../_lib/common";
import { getPackagingDetail, parsePackagingStep, parseText } from "../_lib/detail/data";
import { ConsumableGauge } from "./consumable-gauge";
import { KeyValues } from "./film-dashboard";
import { MetricExplorer } from "./metric-explorer";
import { PageControls } from "./page-controls";
import { PackagingScene } from "./packaging-scene";
import { PageShell } from "./page-shell";
import { Panel } from "./panel";
import { Pareto } from "./pareto";
import { ToolStatus } from "./tool-status";
import { count, DETAIL_GRID, FilterGroup, FilterLink, KpiRow, NoData, percent } from "./ui";

const PATH = "/packaging";

/** 패키징 화면. 한 번에 한 단계만 보여준다. */
export async function PackagingDashboard({
  searchParams,
}: Pick<PageProps<"/packaging">, "searchParams">) {
  await requireSession();
  const params = await searchParams;
  const period = parsePeriod(params.period);
  const tool = parseText(params.tool);
  const step = parsePackagingStep(params.step);
  const data = await getPackagingDetail({ period, tool, run: null }, step.id);
  if (data === null) {
    return (
      <PageShell title="패키징" menu={{ path: PATH, step: step.id }}>
        <NoData />
      </PageShell>
    );
  }

  const { current, previous } = data;
  const query = { period, step: step.id, tool };
  const all = [...data.quality, ...data.inputs];

  return (
    <PageShell title="패키징" menu={{ path: PATH, period, step: step.id }} fill>
      <div className="flex flex-1 flex-col gap-3 xl:min-h-0">
        <div className="flex flex-wrap-reverse items-center gap-x-4 gap-y-2">
          <FilterGroup label="기간">
            {periodOptions.map(({ id, label }) => (
              <FilterLink key={id} active={id === period} pathname={PATH} query={{ ...query, period: id }}>
                {label.replace("최근 ", "")}
              </FilterLink>
            ))}
          </FilterGroup>
          <FilterGroup label="장비">
            <FilterLink active={tool === null} pathname={PATH} query={{ ...query, tool: null }}>
              전체
            </FilterLink>
            {data.toolOptions.map((id) => (
              <FilterLink key={id} active={id === tool} pathname={PATH} query={{ ...query, tool: id }}>
                {id}
              </FilterLink>
            ))}
          </FilterGroup>
          <PageControls simulated={data.simulated} dataTime={data.dataTime} />
        </div>

        <div className={DETAIL_GRID}>
          <KpiRow
            yieldLabel={step.id === "final" ? "최종 수율" : "조립 수율"}
            yieldAside={`웨이퍼 ${count(current.wafers)}매`}
            current={{ yield: current.yield, uptime: current.uptime }}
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
              <PackagingScene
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
                <ToolStatus tools={data.stepTools} selected={tool} />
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
            <Panel title="누적 수율" note="장비 필터와 무관" scroll>
              <CumulativeYield {...data.cumulative} />
            </Panel>
          </div>
          <Panel title="불량 유형 파레토" note={data.periodLabel} scroll>
            <Pareto rows={data.binPareto} unit="개" />
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}

/** EDS × 조립 × 파이널 테스트. 앞 단계에서 걸러지고 남는 비율을 함께 보여준다. */
function CumulativeYield({
  stages,
  total,
}: {
  stages: { name: string; value: number | null }[];
  total: number | null;
}) {
  const text = (value: number | null) => (value === null ? "–" : percent(value, 1));
  return (
    <div className="flex min-h-full flex-col justify-center gap-3 tabular-nums">
      <p className="leading-tight">
        <strong className="text-3xl font-semibold tracking-tight">{text(total)}</strong>{" "}
        <span className="text-xs text-muted">= 각 수율의 곱</span>
      </p>
      <ul className="flex flex-col gap-2">
        {stages.map(({ name, value }) => (
          <li key={name} className="text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-muted">{name} 수율</span>
              <span className="font-medium">{text(value)}</span>
            </div>
            <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-grid">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${(value ?? 0) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
