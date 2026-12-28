import { getPrisma } from "./prisma.ts";
import type { ProcessId } from "./processes.ts";
import type { DataSource, LoadOptions, RawData } from "./source.ts";

/** 구간 집계처럼 Prisma 모델 API로 표현하기 어려운 조회에 쓴다. 값은 반드시 values로 넘긴다. */
export function query<Row>(text: string, values: unknown[] = []): Promise<Row[]> {
  return getPrisma().$queryRawUnsafe<Row[]>(text, ...values);
}

export const timestamp = (hour: number) => new Date(hour * 3_600_000).toISOString();

export const postgresSource: DataSource = {
  async isSimulated() {
    const meta = await getPrisma().dashboardMeta.findUnique({
      where: { key: "simulated" },
    });
    return meta !== null;
  },

  async latestHour() {
    const [row] = await query<{ hour: number | null }>(
      `select floor(extract(epoch from max(hour)) / 3600)::int as hour
         from hourly_production`,
    );
    return row.hour;
  },

  async load({ processes, from, to, bucketHours, bucketCount }: LoadOptions) {
    const origin = timestamp(from);
    const start = timestamp(from - bucketHours * bucketCount);
    const end = timestamp(to + 1); // 포함하지 않는 끝 시각
    const bucketSeconds = bucketHours * 3600;
    const bucketOf = (column: string) =>
      `floor(extract(epoch from ${column} - $2::timestamptz) / $3::int)::int`;

    const [production, scrap, spcByBucket, spcRecent, toolEvents, wip] =
      await Promise.all([
        query<RawData["production"][number]>(
          `select process_id as process, ${bucketOf("hour")} as bucket,
                  sum(moves)::int as moves
             from hourly_production
            where process_id = any($1::text[]) and hour >= $4::timestamptz and hour < $5::timestamptz
            group by 1, 2`,
          [processes, origin, bucketSeconds, start, end],
        ),
        query<RawData["scrap"][number]>(
          `select process_id as process, ${bucketOf("hour")} as bucket,
                  defect, sum(wafers)::int as count
             from hourly_scrap
            where process_id = any($1::text[]) and hour >= $4::timestamptz and hour < $5::timestamptz
            group by 1, 2, 3`,
          [processes, origin, bucketSeconds, start, end],
        ),
        query<RawData["spcByBucket"][number]>(
          `select distinct on (process, bucket) process, bucket, value
             from (select process_id as process, ${bucketOf("measured_at")} as bucket,
                          value, measured_at
                     from spc_measurements
                    where process_id = any($1::text[])
                      and measured_at >= $2::timestamptz and measured_at < $4::timestamptz) samples
            order by process, bucket, measured_at desc`,
          [processes, origin, bucketSeconds, end],
        ),
        query<RawData["spcRecent"][number]>(
          `select process_id as process, value,
                  (extract(epoch from measured_at) / 3600)::float8 as at
             from spc_measurements
            where process_id = any($1::text[])
              and measured_at >= $2::timestamptz and measured_at < $3::timestamptz`,
          [processes, timestamp(to - 23), end],
        ),
        query<RawData["toolEvents"][number]>(
          `select t.id as tool, t.process_id as process, e.state,
                  (extract(epoch from e.started_at) / 3600)::float8 as "startedAt"
             from tools t
             join tool_events e on e.tool_id = t.id
            where t.process_id = any($1::text[])
              and e.started_at < $3::timestamptz
              and e.started_at >= coalesce(
                    (select max(p.started_at) from tool_events p
                      where p.tool_id = t.id and p.started_at <= $2::timestamptz), $2::timestamptz)
            order by t.id, e.started_at`,
          [processes, start, end],
        ),
        getPrisma().processWip.findMany({ where: { processId: { in: processes } } }),
      ]);
    return {
      production,
      scrap,
      spcByBucket,
      spcRecent,
      toolEvents,
      wip: wip.map((row) => ({
        process: row.processId as ProcessId,
        wafers: row.wafers,
      })),
    };
  },

  async lines() {
    return getPrisma().line.findMany({ orderBy: { id: "asc" } });
  },

  async acknowledgedAlarms(ids) {
    const rows = await getPrisma().alarmAcknowledgement.findMany({
      where: { alarmId: { in: ids } },
      select: { alarmId: true },
    });
    return new Set(rows.map((row) => row.alarmId));
  },

  async acknowledge(id) {
    // 이미 확인한 알람이면 처음 확인한 시각을 그대로 둔다.
    await getPrisma().alarmAcknowledgement.createMany({
      data: [{ alarmId: id }],
      skipDuplicates: true,
    });
  },
};
