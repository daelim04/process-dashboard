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
