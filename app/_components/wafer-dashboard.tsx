import { requireSession } from "../_lib/auth";
import { parsePeriod, periodOptions } from "../_lib/common";
import { getWaferDetail, parseStep, parseText } from "../_lib/detail/data";
import { PageControls } from "./page-controls";
import { PageShell } from "./page-shell";
import { FilterGroup, FilterLink, NoData } from "./ui";
import { WaferLive } from "./wafer-live";

const PATH = "/wafer";

export async function WaferDashboard({
  searchParams,
}: Pick<PageProps<"/wafer">, "searchParams">) {
  await requireSession();
  const params = await searchParams;
  const period = parsePeriod(params.period);
  const step = parseStep(params.step);
  const tool = parseText(params.tool);
  const data = await getWaferDetail(
    { period, tool, run: null },
    step,
  );
  if (data === null) {
    return (
      <PageShell title="웨이퍼 제조 공정" menu={{ path: "/wafer" }}>
        <NoData />
      </PageShell>
    );
  }

  const query = { period, step, tool };

  return (
    <PageShell
      title="웨이퍼 제조 공정"
      menu={{ path: "/wafer", period, step, tool, tools: data.allTools }}
      fill
    >
      <div className="flex min-w-0 flex-1 flex-col gap-3 xl:min-h-0">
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
          <PageControls simulated={data.simulated} dataTime={data.dataTime} />
        </div>

        <WaferLive
          live={data.simulated}
          period={period}
          periodLabel={data.periodLabel}
          periodHours={data.periodHours}
          step={step}
          allTools={data.allTools}
          toolIds={data.tools.map(({ id }) => id)}
          previous={data.previous}
          yieldTarget={data.yieldTarget}
          bars={data.bars}
          series={data.series}
        toolBars={data.toolBars}
        recentLots={data.recentLots}
          alarms={data.alarms}
        />
      </div>
    </PageShell>
  );
}
