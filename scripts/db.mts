// DB 관리 스크립트
//   npm run db:setup       테이블 생성 (여러 번 실행해도 안전)
//   npm run db:seed        테이블 생성 + 최근 61일 시뮬레이션 데이터 입력
//   npm run db:clear-seed  시뮬레이션 데이터 삭제 (실제 데이터를 넣기 전에 실행)

import { readFile } from "node:fs/promises";
import pg from "pg";
import { PROCESSES } from "../app/_lib/processes.ts";
import {
  simulateHour,
  simulateToolEvents,
  simulateWip,
} from "../app/_lib/simulation.ts";
import {
  DETAIL_TOOLS,
  simulateDetailToolEvents,
  simulateRun,
} from "../app/_lib/detail/simulation.ts";

const SEED_HOURS = 61 * 24;
const mode = process.argv[2] ?? "setup";
if (!["setup", "seed", "clear-seed"].includes(mode)) {
  console.error(`알 수 없는 명령: ${mode}`);
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL이 없습니다. .env.local에 설정해 주세요.");
  process.exit(1);
}

const timestamp = (hour: number) => new Date(hour * 3_600_000).toISOString();
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

async function clearData() {
  await client.query(
    `truncate hourly_production, hourly_scrap, spc_measurements, tool_events,
              tools, process_wip, alarm_acknowledgements, dashboard_meta,
              process_runs, run_measurements, run_defects, run_thickness_maps`,
  );
}

async function seedRuns(from: number, to: number): Promise<number> {
  const runs = DETAIL_TOOLS.flatMap((tool) =>
    Array.from({ length: to - from + 1 }, (_, i) => simulateRun(tool, from + i)),
  ).filter((run) => run !== null);
  const values = runs.flatMap((r) =>
    Object.entries(r.values).map(([metric, value]) => ({ run: r.run, metric, value })),
  );
  const defects = runs.flatMap((r) => r.defects.map((d) => ({ run: r.run, ...d })));
  const maps = runs.filter((r) => r.sites !== null);

  await client.query(
    `insert into process_runs
       (run_id, process_id, step, tool_id, method, finished_at, wafers_in, scrap)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[],
                          $6::timestamptz[], $7::int[], $8::int[])`,
    [
      runs.map((r) => r.run),
      runs.map((r) => r.process),
      runs.map((r) => r.step),
      runs.map((r) => r.tool),
      runs.map((r) => r.method),
      runs.map((r) => timestamp(r.at)),
      runs.map((r) => r.wafers),
      runs.map((r) => r.scrap),
    ],
  );
  await client.query(
    `insert into run_measurements (run_id, metric, value)
     select * from unnest($1::text[], $2::text[], $3::float8[])`,
    [values.map((v) => v.run), values.map((v) => v.metric), values.map((v) => v.value)],
  );
  await client.query(
    `insert into run_defects (run_id, x, y, kind)
     select * from unnest($1::text[], $2::float8[], $3::float8[], $4::text[])`,
    [
      defects.map((d) => d.run),
      defects.map((d) => d.x),
      defects.map((d) => d.y),
      defects.map((d) => d.kind),
    ],
  );
  // unnest는 2차원 배열을 모두 펼치므로 행마다 배열 리터럴로 넘긴다.
  await client.query(
    `insert into run_thickness_maps (run_id, sites)
     select run_id, sites::float8[] from unnest($1::text[], $2::text[]) as t (run_id, sites)`,
    [maps.map((r) => r.run), maps.map((r) => `{${r.sites!.join(",")}}`)],
  );
  return runs.length;
}

async function seed() {
  const to = Math.floor(Date.now() / 3_600_000) - 1;
  const from = to - SEED_HOURS + 1;
  const production = { process: [] as string[], hour: [] as string[], moves: [] as number[] };
  const scrap = {
    process: [] as string[],
    hour: [] as string[],
    defect: [] as string[],
    wafers: [] as number[],
  };
  const spcValues: number[] = [];

  PROCESSES.forEach(({ id }, index) => {
    for (let hour = from; hour <= to; hour++) {
      const result = simulateHour(index, hour);
      production.process.push(id);
      production.hour.push(timestamp(hour));
      production.moves.push(result.moves);
      spcValues.push(result.spcValue);
      for (const { defect, count } of result.scrap) {
        if (count === 0) continue;
        scrap.process.push(id);
        scrap.hour.push(timestamp(hour));
        scrap.defect.push(defect);
        scrap.wafers.push(count);
      }
    }
  });
  const events: { tool: string; process: string; state: string; startedAt: number }[] = [
    ...PROCESSES.flatMap((_, i) => simulateToolEvents(i, from, to)),
    ...DETAIL_TOOLS.flatMap((tool) =>
      simulateDetailToolEvents(tool, from, to).map((e) => ({
        ...e,
        process: tool.process,
      })),
    ),
  ];
  const tools = new Map(events.map((e) => [e.tool, e.process]));

  await client.query(
    `insert into hourly_production (process_id, hour, moves)
     select * from unnest($1::text[], $2::timestamptz[], $3::int[])`,
    [production.process, production.hour, production.moves],
  );
  await client.query(
    `insert into hourly_scrap (process_id, hour, defect, wafers)
     select * from unnest($1::text[], $2::timestamptz[], $3::text[], $4::int[])`,
    [scrap.process, scrap.hour, scrap.defect, scrap.wafers],
  );
  await client.query(
    `insert into spc_measurements (process_id, measured_at, value)
     select * from unnest($1::text[], $2::timestamptz[], $3::float8[])`,
    [production.process, production.hour, spcValues],
  );
  await client.query(
    `insert into tools (id, process_id) select * from unnest($1::text[], $2::text[])`,
    [[...tools.keys()], [...tools.values()]],
  );
  await client.query(
    `insert into tool_events (tool_id, started_at, state)
     select * from unnest($1::text[], $2::timestamptz[], $3::text[])`,
    [
      events.map((e) => e.tool),
      events.map((e) => timestamp(e.startedAt)),
      events.map((e) => e.state),
    ],
  );
  await client.query(
    `insert into process_wip (process_id, wafers) select * from unnest($1::text[], $2::int[])`,
    [PROCESSES.map((p) => p.id), PROCESSES.map((_, i) => simulateWip(i, to))],
  );
  const runCount = await seedRuns(from, to);
  await client.query(
    `insert into dashboard_meta (key, value) values ('simulated', 'true')`,
  );
  console.log(
    `시뮬레이션 데이터 입력 완료: 실적 ${production.hour.length}행, 불량 ${scrap.hour.length}행, 장비 이력 ${events.length}행, 상세 공정 처리 ${runCount}건`,
  );
}

try {
  await client.query("begin");
  await client.query(
    await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"),
  );
  console.log("테이블 준비 완료");

  if (mode !== "setup") {
    const { rows } = await client.query<{ simulated: boolean; has_data: boolean }>(
      `select exists (select 1 from dashboard_meta where key = 'simulated') as simulated,
              exists (select 1 from hourly_production)
                or exists (select 1 from hourly_scrap)
                or exists (select 1 from spc_measurements)
                or exists (select 1 from tools)
                or exists (select 1 from process_wip)
                or exists (select 1 from process_runs) as has_data`,
    );
    // 시뮬레이션 표시가 없는 데이터는 실제 데이터로 보고 절대 지우지 않는다.
    if (rows[0].has_data && !rows[0].simulated) {
      throw new Error("시뮬레이션이 아닌 데이터가 이미 있어 중단했습니다.");
    }
    await clearData();
    if (mode === "seed") await seed();
    else console.log("시뮬레이션 데이터 삭제 완료");
  }
  await client.query("commit");
} catch (error) {
  await client.query("rollback");
  console.error("실패, 변경 사항을 되돌렸습니다:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
