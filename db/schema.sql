-- 반도체 공정 대시보드 스키마. 여러 번 실행해도 안전하다.
-- process_id 값은 app/_lib/processes.ts의 id와 같아야 한다.

create table if not exists dashboard_meta (
  key   text primary key,
  value text not null
);

-- 공정별 시간당 처리량. hour는 정시(예: 14:00)이며 집계가 끝난 시간만 넣는다.
create table if not exists hourly_production (
  process_id text        not null,
  hour       timestamptz not null,
  moves      integer     not null check (moves >= 0),
  primary key (process_id, hour)
);
create index if not exists hourly_production_hour_idx on hourly_production (hour);

-- 공정별 시간당 불량 웨이퍼 매수
create table if not exists hourly_scrap (
  process_id text        not null,
  hour       timestamptz not null,
  defect     text        not null,
  wafers     integer     not null check (wafers >= 0),
  primary key (process_id, hour, defect)
);

create table if not exists spc_measurements (
  process_id  text             not null,
  measured_at timestamptz      not null,
  value       double precision not null,
  primary key (process_id, measured_at)
);

create table if not exists tools (
  id         text primary key,
  process_id text not null
);

-- 상태가 바뀔 때마다 한 행. 다음 행이 생길 때까지 그 상태가 유지된다.
create table if not exists tool_events (
  tool_id    text        not null references tools (id),
  started_at timestamptz not null,
  state      text        not null check (state in ('run', 'idle', 'pm', 'down')),
  primary key (tool_id, started_at)
);

create table if not exists process_wip (
  process_id text primary key,
  wafers     integer not null check (wafers >= 0)
);

create table if not exists alarm_acknowledgements (
  alarm_id        text        primary key,
  acknowledged_at timestamptz not null default now()
);

-- 웨이퍼 제조·산화 상세 화면. 장비가 한 번 처리할 때마다 한 행.
-- process_id, step, metric 값은 app/_lib/detail/metrics.ts의 id와 같아야 한다.
create table if not exists process_runs (
  run_id      text        primary key,
  process_id  text        not null check (process_id in ('wafer', 'oxidation')),
  step        text        not null,
  tool_id     text        not null references tools (id),
  method      text        check (method in ('dry', 'wet')),
  finished_at timestamptz not null,
  wafers_in   integer     not null check (wafers_in > 0),
  scrap       integer     not null check (scrap between 0 and wafers_in),
  -- 산화 공정은 산화 방식이 꼭 있어야 한다.
  check ((process_id = 'oxidation') = (method is not null))
);
create index if not exists process_runs_process_idx on process_runs (process_id, finished_at);
create index if not exists process_runs_tool_idx on process_runs (tool_id, finished_at);

create table if not exists run_measurements (
  run_id text             not null references process_runs (run_id) on delete cascade,
  metric text             not null,
  value  double precision not null,
  primary key (run_id, metric)
);

-- 웨이퍼 표면 결함 위치. 웨이퍼 중심이 (0, 0), 가장자리 반지름이 1이다.
create table if not exists run_defects (
  run_id text             not null references process_runs (run_id) on delete cascade,
  x      double precision not null,
  y      double precision not null,
  kind   text             not null,
  check (x * x + y * y <= 1.0001)
);
create index if not exists run_defects_run_idx on run_defects (run_id);

-- 산화막 두께(nm) 49점. 순서는 metrics.ts의 THICKNESS_SITES와 같다.
create table if not exists run_thickness_maps (
  run_id text               primary key references process_runs (run_id) on delete cascade,
  sites  double precision[] not null check (cardinality(sites) = 49)
);
