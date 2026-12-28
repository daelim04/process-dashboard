import { Pool, type QueryResultRow } from "pg";
import type { DataSource, LoadOptions, RawData } from "./source.ts";

const store = globalThis as typeof globalThis & { dashboardPool?: Pool };

function getPool(): Pool {
  if (!store.dashboardPool) {
    store.dashboardPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 6,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
    });
    // 유휴 연결이 끊겨도 서버 프로세스가 죽지 않게 한다. 다음 쿼리에서 다시 연결된다.
    store.dashboardPool.on("error", (error) => {
      console.error("Postgres 유휴 연결 오류:", error.message);
    });
  }
  return store.dashboardPool;
}

export async function query<Row extends QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<Row[]> {
  return (await getPool().query<Row>(text, values)).rows;
}

export const timestamp = (hour: number) => new Date(hour * 3_600_000).toISOString();

export const postgresSource: DataSource = {
  async isSimulated() {
    const rows = await query(
      `select 1 from dashboard_meta where key = 'simulated'`,
    );
    return rows.length > 0;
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
            where process_id = any($1::text[]) and hour >= $4 and hour < $5
            group by 1, 2`,
          [processes, origin, bucketSeconds, start, end],
        ),
        query<RawData["scrap"][number]>(
          `select process_id as process, ${bucketOf("hour")} as bucket,
                  defect, sum(wafers)::int as count
             from hourly_scrap
            where process_id = any($1::text[]) and hour >= $4 and hour < $5
            group by 1, 2, 3`,
          [processes, origin, bucketSeconds, start, end],
        ),
        query<RawData["spcByBucket"][number]>(
          `select distinct on (process, bucket) process, bucket, value
             from (select process_id as process, ${bucketOf("measured_at")} as bucket,
                          value, measured_at
                     from spc_measurements
                    where process_id = any($1::text[])
                      and measured_at >= $2 and measured_at < $4) samples
            order by process, bucket, measured_at desc`,
          [processes, origin, bucketSeconds, end],
        ),
        query<RawData["spcRecent"][number]>(
          `select process_id as process, value,
                  (extract(epoch from measured_at) / 3600)::float8 as at
             from spc_measurements
            where process_id = any($1::text[])
              and measured_at >= $2 and measured_at < $3`,
          [processes, timestamp(to - 23), end],
        ),
        query<RawData["toolEvents"][number]>(
          `select t.id as tool, t.process_id as process, e.state,
                  (extract(epoch from e.started_at) / 3600)::float8 as "startedAt"
             from tools t
             join tool_events e on e.tool_id = t.id
            where t.process_id = any($1::text[])
              and e.started_at < $3
              and e.started_at >= coalesce(
                    (select max(p.started_at) from tool_events p
                      where p.tool_id = t.id and p.started_at <= $2), $2)
            order by t.id, e.started_at`,
          [processes, start, end],
        ),
        query<RawData["wip"][number]>(
          `select process_id as process, wafers from process_wip
            where process_id = any($1::text[])`,
          [processes],
        ),
      ]);
    return { production, scrap, spcByBucket, spcRecent, toolEvents, wip };
  },

  async acknowledgedAlarms(ids) {
    const rows = await query<{ alarm_id: string }>(
      `select alarm_id from alarm_acknowledgements where alarm_id = any($1::text[])`,
      [ids],
    );
    return new Set(rows.map((row) => row.alarm_id));
  },

  async acknowledge(id) {
    await query(
      `insert into alarm_acknowledgements (alarm_id) values ($1)
       on conflict (alarm_id) do nothing`,
      [id],
    );
  },
};
