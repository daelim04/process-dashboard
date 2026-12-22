import Link from "next/link";
import { acknowledgeAlarm, refreshDashboard } from "../actions";
import { requireSession } from "../_lib/auth";
import { isAuthEnabled } from "../_lib/session";
import { logout } from "../login/actions";
import {
  getDashboard,
  parsePeriod,
  parseProcess,
  periodOptions,
  processOptions,
  type Alarm,
  type PeriodId,
  type ProcessId,
  type Tool,
  type ToolState,
} from "../_lib/data";
import { LineChart } from "./line-chart";
import { SubmitButton } from "./submit-button";

const percent = (ratio: number, digits = 1) =>
  `${(ratio * 100).toFixed(digits)}%`;
const count = (value: number) => value.toLocaleString("ko-KR");

const TOOL_STATES: Record<
  ToolState,
  { label: string; icon: string; className: string }
> = {
  down: { label: "고장", icon: "✕", className: "bg-critical text-white" },
  pm: { label: "정비", icon: "!", className: "bg-warning text-black" },
  idle: { label: "대기", icon: "–", className: "bg-grid text-ink" },
  run: { label: "가동", icon: "✓", className: "bg-good text-white" },
};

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
      <p className="rounded-lg border border-line bg-surface p-5 text-sm">
        데이터베이스에 연결했지만 아직 실적 데이터가 없습니다. 샘플 데이터를
        넣으려면 <code>npm run db:seed</code>를 실행하세요.
      </p>
    );
  }
  const { current, previous } = data;
  const openAlarms = data.alarms.filter((alarm) => !alarm.acknowledged);
  const yieldName = process === null ? "누적 수율" : "공정 수율";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <FilterGroup label="기간">
          {periodOptions.map(({ id, label }) => (
            <FilterLink key={id} active={id === period} period={id} process={process}>
              {label}
            </FilterLink>
          ))}
        </FilterGroup>
        <FilterGroup label="공정">
          <FilterLink active={process === null} period={period} process={null}>
            전체
          </FilterLink>
          {processOptions.map(({ id, name }) => (
            <FilterLink key={id} active={id === process} period={period} process={id}>
              {name}
            </FilterLink>
          ))}
        </FilterGroup>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {data.simulated && (
            <span className="rounded border border-line px-2 py-0.5 text-xs text-muted">
              시뮬레이션 데이터
            </span>
          )}
          <span className="text-sm text-muted">{data.dataTime} 집계 기준</span>
          <form action={refreshDashboard}>
            <SubmitButton>새로고침</SubmitButton>
          </form>
          {isAuthEnabled() && (
            <form action={logout}>
              <SubmitButton>로그아웃</SubmitButton>
            </form>
          )}
        </div>
      </div>

      <section
        aria-label="핵심 지표"
        className="grid grid-cols-2 gap-4 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]"
      >
        <Stat
          hero
          label={yieldName}
          value={percent(current.yield, 2)}
          delta={previous && (current.yield - previous.yield) * 100}
          deltaUnit="%p"
          note={`목표 ${percent(data.yieldTarget, 0)}`}
        />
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
        />
        <Stat
          label="미확인 알람"
          value={count(openAlarms.length)}
          note="현재 고장 및 최근 24시간 이탈"
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title={`${yieldName} 추이`}
          subtitle={
            process === null
              ? `${data.periodLabel} · 5개 공정 수율의 곱 (%)`
              : `${data.periodLabel} · 처리량 대비 양품 비율 (%)`
          }
        >
          <LineChart
            name={yieldName}
            unit="%"
            digits={2}
            points={data.yieldTrend}
            references={[
              { label: "목표", value: Math.round(data.yieldTarget * 100) },
            ]}
          />
        </Card>
        <Card title="알람" subtitle="미확인 항목이 먼저 표시됩니다">
          <AlarmList alarms={data.alarms} />
        </Card>
      </div>

      <Card
        title="SPC 관리도"
        subtitle={`${data.periodLabel} · 구간별 마지막 Lot 측정값, 관리한계 ±3σ`}
        aside={
          <span className="flex items-center gap-2 text-xs text-muted">
            <span className="size-2 rotate-45 bg-critical" />
            관리한계 이탈
          </span>
        }
      >
        <div
          className={`grid gap-x-8 gap-y-6 ${
            data.spc.length > 1 ? "md:grid-cols-2 xl:grid-cols-3" : ""
          }`}
        >
          {data.spc.map((series) => (
            <div key={series.processName} className="min-w-0">
              <h3 className="mb-3 text-sm font-medium">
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
                heightClass={data.spc.length > 1 ? "h-36" : "h-56"}
              />
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="불량 유형" subtitle={`${data.periodLabel} · 웨이퍼 매수`}>
          <DefectBars defects={data.defects} total={current.scrap} />
        </Card>
        <Card
          className="lg:col-span-2"
          title="공정별 현황"
          subtitle={`${data.periodLabel} · WIP는 현재 재공 매수`}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-md text-right text-sm tabular-nums">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-2 text-left font-medium">공정</th>
                  <th className="py-2 font-medium">수율</th>
                  <th className="py-2 font-medium">처리량</th>
                  <th className="py-2 font-medium">불량</th>
                  <th className="py-2 font-medium">가동률</th>
                  <th className="py-2 font-medium">WIP</th>
                </tr>
              </thead>
              <tbody>
                {data.processRows.map((row) => (
                  <tr key={row.id} className="border-t border-grid">
                    <th className="py-2.5 text-left font-medium">{row.name}</th>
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
        </Card>
      </div>

      <Card
        title="장비 상태"
        subtitle={`현재 상태 · 가동률은 ${data.periodLabel} 기준`}
        aside={<ToolSummary tools={data.tools} />}
      >
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.tools.map((tool) => (
            <li key={tool.id} className="rounded-md border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{tool.id}</span>
                <StateBadge state={tool.state} />
              </div>
              <div className="mt-2 flex justify-between text-xs text-muted">
                <span>
                  {tool.processName} · {tool.since}부터
                </span>
                <span>가동률 {percent(tool.uptime, 0)}</span>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="mr-1 text-sm text-muted">{label}</span>
      {children}
    </nav>
  );
}

function FilterLink({
  active,
  period,
  process,
  children,
}: {
  active: boolean;
  period: PeriodId;
  process: ProcessId | null;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={{ pathname: "/", query: process ? { period, process } : { period } }}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`rounded-md px-3 py-1.5 text-sm ${
        active ? "bg-ink font-medium text-page" : "hover:bg-grid"
      }`}
    >
      {children}
    </Link>
  );
}

function Card({
  title,
  subtitle,
  aside,
  className = "",
  children,
}: {
  title: string;
  subtitle: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`min-w-0 rounded-lg border border-line bg-surface p-5 ${className}`}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  delta,
  deltaUnit = "%",
  lowerIsBetter = false,
  note,
  hero = false,
}: {
  label: string;
  value: string;
  delta?: number | null;
  deltaUnit?: string;
  lowerIsBetter?: boolean;
  note?: string;
  hero?: boolean;
}) {
  const digits = hero ? 2 : 1;
  const rounded = Number((delta ?? 0).toFixed(digits));
  const improved = lowerIsBetter ? rounded < 0 : rounded > 0;
  const tone =
    rounded === 0 ? "text-muted" : improved ? "text-good-ink" : "text-bad-ink";
  return (
    <div
      className={`flex flex-col rounded-lg border border-line bg-surface p-5 ${
        hero ? "col-span-2 lg:col-span-1" : ""
      }`}
    >
      <div className="text-sm text-muted">{label}</div>
      <div
        className={`mt-1 font-semibold tracking-tight ${hero ? "text-5xl" : "text-3xl"}`}
      >
        {value}
      </div>
      <div className="mt-auto pt-3 text-xs text-muted">
        {typeof delta === "number" && (
          <>
            <span className={`font-medium ${tone}`}>
              {rounded > 0 ? "▲ +" : rounded < 0 ? "▼ −" : ""}
              {Math.abs(rounded).toFixed(digits)}
              {deltaUnit}
            </span>{" "}
            직전 기간 대비
          </>
        )}
        {typeof delta === "number" && note && " · "}
        {note}
      </div>
    </div>
  );
}

function AlarmList({ alarms }: { alarms: Alarm[] }) {
  if (alarms.length === 0) {
    return <p className="text-sm text-muted">발생한 알람이 없습니다.</p>;
  }
  return (
    <ul className="-my-3 max-h-80 divide-y divide-grid overflow-y-auto">
      {alarms.map((alarm) => (
        <li key={alarm.id} className="flex items-center gap-3 py-3">
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ${
              alarm.severity === "critical"
                ? "bg-critical text-white"
                : "bg-warning text-black"
            }`}
          >
            {alarm.severity === "critical" ? "✕ 심각" : "! 경고"}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">{alarm.title}</div>
            <div className="mt-0.5 text-xs text-muted">
              {alarm.detail} · {alarm.time}
            </div>
          </div>
          {alarm.acknowledged ? (
            <span className="shrink-0 text-xs text-muted">✓ 확인됨</span>
          ) : (
            <form action={acknowledgeAlarm}>
              <input type="hidden" name="id" value={alarm.id} />
              <SubmitButton label={`${alarm.title} 알람 확인`}>확인</SubmitButton>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}

function DefectBars({
  defects,
  total,
}: {
  defects: { name: string; count: number }[];
  total: number;
}) {
  const max = Math.max(1, ...defects.map((defect) => defect.count));
  return (
    <ul className="flex flex-col gap-1">
      {defects.map(({ name, count: value }) => {
        const share = percent(total === 0 ? 0 : value / total);
        return (
          <li
            key={name}
            tabIndex={0}
            aria-label={`${name} ${count(value)}매, 비중 ${share}`}
            className="group relative grid grid-cols-[6rem_1fr] items-center gap-3 py-1.5 text-sm"
          >
            <span>{name}</span>
            <span className="flex items-center gap-2 pr-10">
              <span
                className="h-4 shrink-0 rounded-r bg-accent group-hover:brightness-110"
                style={{ width: `${(value / max) * 100}%` }}
              />
              <span className="tabular-nums">{count(value)}</span>
            </span>
            <span className="pointer-events-none absolute right-0 bottom-full z-10 hidden rounded-md border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-md group-hover:block group-focus:block">
              <strong>{count(value)}매</strong>{" "}
              <span className="text-muted">
                {name} · 비중 {share}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function StateBadge({ state }: { state: ToolState }) {
  const { label, icon, className } = TOOL_STATES[state];
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium">
      <span
        aria-hidden
        className={`flex size-4 items-center justify-center rounded-full text-[10px] font-bold ${className}`}
      >
        {icon}
      </span>
      {label}
    </span>
  );
}

function ToolSummary({ tools }: { tools: Tool[] }) {
  return (
    <div className="flex flex-wrap gap-4">
      {(Object.keys(TOOL_STATES) as ToolState[]).map((state) => (
        <span key={state} className="flex items-center gap-1.5 text-xs">
          <StateBadge state={state} />
          <span className="text-muted">
            {tools.filter((tool) => tool.state === state).length}대
          </span>
        </span>
      ))}
    </div>
  );
}
