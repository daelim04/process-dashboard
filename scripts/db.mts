// DB 관리 스크립트
//   npm run db:seed        기존 샘플을 지우고 최근 61일 시뮬레이션 데이터 입력
//   npm run db:clear-seed  시뮬레이션 데이터 삭제 (실제 데이터를 넣기 전에 실행)
// 테이블은 먼저 npm run db:deploy로 만든다.

import "dotenv/config";
import type { Prisma } from "../app/_lib/generated/prisma/client.ts";
import { createPrisma } from "../app/_lib/prisma.ts";
import { PROCESSES } from "../app/_lib/processes.ts";
import {
  SAMPLE_LINES,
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
const mode = process.argv[2] ?? "";
if (!["seed", "clear-seed"].includes(mode)) {
  console.error(`알 수 없는 명령: ${mode}`);
  process.exit(1);
}
// 큰 트랜잭션이므로 session pooler(DIRECT_URL)로 접속한다.
if (!process.env.DIRECT_URL) {
  console.error("DIRECT_URL이 없습니다. .env에 설정해 주세요.");
  process.exit(1);
}

const timestamp = (hour: number) => new Date(hour * 3_600_000).toISOString();
const prisma = createPrisma(process.env.DIRECT_URL);

async function clearData(tx: Prisma.TransactionClient) {
  await tx.$executeRawUnsafe(
    `truncate lines, hourly_production, hourly_scrap, spc_measurements, tool_events,
              tools, process_wip, alarm_acknowledgements, dashboard_meta,
              process_runs, run_measurements, run_defects, run_thickness_maps,
              run_bin_maps`,
  );
}

async function seedRuns(tx: Prisma.TransactionClient, from: number, to: number): Promise<number> {
  const runs = DETAIL_TOOLS.flatMap((tool) =>
    Array.from({ length: to - from + 1 }, (_, i) => simulateRun(tool, from + i)),
  ).filter((run) => run !== null);
  const values = runs.flatMap((r) =>
    Object.entries(r.values).map(([metric, value]) => ({ run: r.run, metric, value })),
  );
  const defects = runs.flatMap((r) => r.defects.map((d) => ({ run: r.run, ...d })));
  const maps = runs.filter((r) => r.sites !== null);

  await tx.$executeRawUnsafe(
    `insert into process_runs
       (run_id, process_id, step, tool_id, method, finished_at, wafers_in, scrap)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[],
                          $6::timestamptz[], $7::int[], $8::int[])`,
    runs.map((r) => r.run),
    runs.map((r) => r.process),
    runs.map((r) => r.step),
    runs.map((r) => r.tool),
    runs.map((r) => r.method),
    runs.map((r) => timestamp(r.at)),
    runs.map((r) => r.wafers),
    runs.map((r) => r.scrap),
  );
  await tx.$executeRawUnsafe(
    `insert into run_measurements (run_id, metric, value)
     select * from unnest($1::text[], $2::text[], $3::float8[])`,
    values.map((v) => v.run),
    values.map((v) => v.metric),
    values.map((v) => v.value),
  );
  await tx.$executeRawUnsafe(
    `insert into run_defects (run_id, x, y, kind)
     select * from unnest($1::text[], $2::float8[], $3::float8[], $4::text[])`,
    defects.map((d) => d.run),
    defects.map((d) => d.x),
    defects.map((d) => d.y),
    defects.map((d) => d.kind),
  );
  // unnest는 2차원 배열을 모두 펼치므로 행마다 배열 리터럴로 넘긴다.
  await tx.$executeRawUnsafe(
    `insert into run_thickness_maps (run_id, sites)
     select run_id, sites::float8[] from unnest($1::text[], $2::text[]) as t (run_id, sites)`,
    maps.map((r) => r.run),
    maps.map((r) => `{${r.sites!.join(",")}}`),
  );
  const binMaps = runs.filter((r) => r.bins !== null);
  await tx.$executeRawUnsafe(
    `insert into run_bin_maps (run_id, bins)
     select run_id, bins::int[] from unnest($1::text[], $2::text[]) as t (run_id, bins)`,
    binMaps.map((r) => r.run),
    binMaps.map((r) => `{${r.bins!.join(",")}}`),
  );
  return runs.length;
}

async function seed(tx: Prisma.TransactionClient) {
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
    // 종합 현황과 함께 쓰는 장비의 이력은 위에서 이미 넣었다.
    ...DETAIL_TOOLS.filter((tool) => !tool.shared).flatMap((tool) =>
      simulateDetailToolEvents(tool, from, to).map((e) => ({
        ...e,
        process: tool.process,
      })),
    ),
  ];
  const tools = new Map(events.map((e) => [e.tool, e.process]));

  await tx.$executeRawUnsafe(
    `insert into hourly_production (process_id, hour, moves)
     select * from unnest($1::text[], $2::timestamptz[], $3::int[])`,
    production.process,
    production.hour,
    production.moves,
  );
  await tx.$executeRawUnsafe(
    `insert into hourly_scrap (process_id, hour, defect, wafers)
     select * from unnest($1::text[], $2::timestamptz[], $3::text[], $4::int[])`,
    scrap.process,
    scrap.hour,
    scrap.defect,
    scrap.wafers,
  );
  await tx.$executeRawUnsafe(
    `insert into spc_measurements (process_id, measured_at, value)
     select * from unnest($1::text[], $2::timestamptz[], $3::float8[])`,
    production.process,
    production.hour,
    spcValues,
  );
  await tx.$executeRawUnsafe(
    `insert into tools (id, process_id) select * from unnest($1::text[], $2::text[])`,
    [...tools.keys()],
    [...tools.values()],
  );
  await tx.$executeRawUnsafe(
    `insert into tool_events (tool_id, started_at, state)
     select * from unnest($1::text[], $2::timestamptz[], $3::text[])`,
    events.map((e) => e.tool),
    events.map((e) => timestamp(e.startedAt)),
    events.map((e) => e.state),
  );
  await tx.$executeRawUnsafe(
    `insert into process_wip (process_id, wafers) select * from unnest($1::text[], $2::int[])`,
    PROCESSES.map((p) => p.id),
    PROCESSES.map((_, i) => simulateWip(i, to)),
  );
  await tx.line.createMany({ data: SAMPLE_LINES });
  const runCount = await seedRuns(tx, from, to);
  await tx.$executeRawUnsafe(
    `insert into dashboard_meta (key, value) values ('simulated', 'true')`,
  );
  console.log(
    `시뮬레이션 데이터 입력 완료: 라인 ${SAMPLE_LINES.length}개, 실적 ${production.hour.length}행, 불량 ${scrap.hour.length}행, 장비 이력 ${events.length}행, 상세 공정 처리 ${runCount}건`,
  );
}

try {
  await prisma.$transaction(
    async (tx) => {
      const [found] = await tx.$queryRaw<{ simulated: boolean; has_data: boolean }[]>`
        select exists (select 1 from dashboard_meta where key = 'simulated') as simulated,
               exists (select 1 from lines)
                 or exists (select 1 from hourly_production)
                 or exists (select 1 from hourly_scrap)
                 or exists (select 1 from spc_measurements)
                 or exists (select 1 from tools)
                 or exists (select 1 from process_wip)
                 or exists (select 1 from process_runs) as has_data`;
      // 시뮬레이션 표시가 없는 데이터는 실제 데이터로 보고 절대 지우지 않는다.
      if (found.has_data && !found.simulated) {
        throw new Error("시뮬레이션이 아닌 데이터가 이미 있어 중단했습니다.");
      }
      await clearData(tx);
      if (mode === "seed") await seed(tx);
      else console.log("시뮬레이션 데이터 삭제 완료");
    },
    { maxWait: 15_000, timeout: 300_000 },
  );
} catch (error) {
  console.error("실패, 변경 사항을 되돌렸습니다:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
