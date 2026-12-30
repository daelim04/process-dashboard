import { postgresSource, query, timestamp } from "../postgres.ts";
import type { DetailProcessId } from "./metrics.ts";
import type { DetailRaw, DetailSource, RunMap } from "./source.ts";

const EPOCH_HOUR = (column: string) =>
  `(extract(epoch from ${column}) / 3600)::float8`;

/** 종합 현황과 함께 쓰는 CMP 장비는 tools에 cmp 공정으로 들어 있다. */
const toolProcesses = (process: DetailProcessId): string[] =>
  process === "metal" ? ["metal", "cmp"] : [process];

export const detailPostgresSource: DetailSource = {
  isSimulated: postgresSource.isSimulated,
  acknowledgedAlarms: postgresSource.acknowledgedAlarms,
  acknowledge: postgresSource.acknowledge,

  async latestHour(process) {
    const [row] = await query<{ hour: number | null }>(
      `select floor(extract(epoch from max(finished_at)) / 3600)::int as hour
         from process_runs where process_id = $1`,
      [process],
    );
    return row.hour;
  },

  async defects(process, from, to) {
    return query<{ name: string; count: number }>(
      `select defect as name, sum(wafers)::int as count
         from hourly_scrap
        where process_id = $1 and hour >= $2::timestamptz and hour < $3::timestamptz
        group by 1`,
      [process, timestamp(from), timestamp(to + 1)],
    );
  },

  async defectKinds({ process, step, tool, from, to }) {
    return query<{ name: string; count: number }>(
      `select d.kind as name, count(*)::int as count
         from process_runs r
         join run_defects d on d.run_id = r.run_id
        where r.process_id = $1 and r.step = $2
          and r.finished_at >= $3::timestamptz and r.finished_at < $4::timestamptz
          and ($5::text is null or r.tool_id = $5)
        group by 1`,
      [process, step, timestamp(from), timestamp(to + 1), tool],
    );
  },

  async binCounts({ process, step, tool, from, to, bucketHours, bucketCount }) {
    return query<{ bucket: number; bin: number; count: number }>(
      `select floor(extract(epoch from r.finished_at - $1::timestamptz) / $2::int)::int as bucket,
              die.bin::int as bin, count(*)::int as count
         from process_runs r
         join run_bin_maps b on b.run_id = r.run_id
        cross join unnest(b.bins) as die (bin)
        where r.process_id = $7 and r.step = $3
          and r.finished_at >= $4::timestamptz and r.finished_at < $5::timestamptz
          and ($6::text is null or r.tool_id = $6)
        group by 1, 2`,
      [
        timestamp(from),
        bucketHours * 3600,
        step,
        timestamp(from - bucketHours * bucketCount),
        timestamp(to + 1),
        tool,
        process,
      ],
    );
  },

  async load({ process, tool, from, to, bucketHours, bucketCount }) {
    const origin = timestamp(from);
    const start = timestamp(from - bucketHours * bucketCount);
    const end = timestamp(to + 1); // 포함하지 않는 끝 시각
    const bucketSeconds = bucketHours * 3600;
    const bucket = `floor(extract(epoch from r.finished_at - $2::timestamptz) / $3::int)::int`;
    const measurement = `r.run_id as run, r.tool_id as tool, r.step, r.method, m.metric, m.value`;

    const [production, byBucket, recent, uniformity, toolEvents] =
      await Promise.all([
        query<DetailRaw["production"][number]>(
          `select r.step, r.tool_id as tool, r.method, ${bucket} as bucket,
                  sum(r.wafers_in)::int as wafers, sum(r.scrap)::int as scrap
             from process_runs r
            where r.process_id = $1 and r.finished_at >= $4::timestamptz and r.finished_at < $5::timestamptz
            group by 1, 2, 3, 4`,
          [process, origin, bucketSeconds, start, end],
        ),
        query<DetailRaw["byBucket"][number]>(
          `select distinct on (step, method, metric, bucket)
                  run, tool, step, method, metric, value, bucket
             from (select ${measurement}, ${bucket} as bucket, r.finished_at
                     from process_runs r
                     join run_measurements m on m.run_id = r.run_id
                    where r.process_id = $1
                      and r.finished_at >= $2::timestamptz and r.finished_at < $4::timestamptz
                      and ($5::text is null or r.tool_id = $5)) samples
            order by step, method, metric, bucket, finished_at desc, run desc`,
          [process, origin, bucketSeconds, end, tool],
        ),
        query<DetailRaw["recent"][number]>(
          `select ${measurement}, ${EPOCH_HOUR("r.finished_at")} as at
             from process_runs r
             join run_measurements m on m.run_id = r.run_id
            where r.process_id = $1 and r.finished_at >= $2::timestamptz and r.finished_at < $3::timestamptz
            order by r.finished_at, r.run_id`,
          [process, timestamp(to - 23), end],
        ),
        query<DetailRaw["uniformity"][number]>(
          `select r.method, r.finished_at < $2::timestamptz as previous,
                  sum(m.value)::float8 as total, count(*)::int as count
             from process_runs r
             join run_measurements m on m.run_id = r.run_id
            where r.process_id = $1 and m.metric = 'uniformity'
              and r.method is not null
              and r.finished_at >= $3::timestamptz and r.finished_at < $4::timestamptz
              and ($5::text is null or r.tool_id = $5)
            group by 1, 2`,
          [process, origin, start, end, tool],
        ),
        query<DetailRaw["toolEvents"][number]>(
          `select t.id as tool, last_run.step, e.state,
                  ${EPOCH_HOUR("e.started_at")} as "startedAt"
             from tools t
             join tool_events e on e.tool_id = t.id
             left join lateral (
                    select r.step from process_runs r
                     where r.tool_id = t.id
                     order by r.finished_at desc limit 1) last_run on true
            where t.process_id = any($1::text[])
              and e.started_at < $3::timestamptz
              and e.started_at >= coalesce(
                    (select max(p.started_at) from tool_events p
                      where p.tool_id = t.id and p.started_at <= $2::timestamptz), $2::timestamptz)
            order by t.id, e.started_at`,
          [toolProcesses(process), start, end],
        ),
      ]);
    return { production, byBucket, recent, uniformity, toolEvents };
  },

  async recentMaps({ process, step, tool, method, to, limit }) {
    return query<RunMap>(
      `select r.run_id as run, r.tool_id as tool, r.method,
              ${EPOCH_HOUR("r.finished_at")} as at,
              coalesce((select json_agg(json_build_object('x', d.x, 'y', d.y, 'kind', d.kind))
                          from run_defects d where d.run_id = r.run_id), '[]') as defects,
              t.sites, b.bins
         from process_runs r
         left join run_thickness_maps t on t.run_id = r.run_id
         left join run_bin_maps b on b.run_id = r.run_id
        where r.process_id = $1 and r.step = $2 and r.finished_at < $3::timestamptz
          and ($4::text is null or r.tool_id = $4)
          and ($5::text is null or r.method = $5)
        order by r.finished_at desc, r.run_id
        limit $6::int`,
      [process, step, timestamp(to + 1), tool, method, limit],
    );
  },
};
