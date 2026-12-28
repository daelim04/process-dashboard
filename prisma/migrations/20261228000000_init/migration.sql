-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "lines" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "yield" DOUBLE PRECISION NOT NULL,
    "temp" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard_meta" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "dashboard_meta_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "hourly_production" (
    "process_id" TEXT NOT NULL,
    "hour" TIMESTAMPTZ(6) NOT NULL,
    "moves" INTEGER NOT NULL,

    CONSTRAINT "hourly_production_pkey" PRIMARY KEY ("process_id","hour")
);

-- CreateTable
CREATE TABLE "hourly_scrap" (
    "process_id" TEXT NOT NULL,
    "hour" TIMESTAMPTZ(6) NOT NULL,
    "defect" TEXT NOT NULL,
    "wafers" INTEGER NOT NULL,

    CONSTRAINT "hourly_scrap_pkey" PRIMARY KEY ("process_id","hour","defect")
);

-- CreateTable
CREATE TABLE "spc_measurements" (
    "process_id" TEXT NOT NULL,
    "measured_at" TIMESTAMPTZ(6) NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "spc_measurements_pkey" PRIMARY KEY ("process_id","measured_at")
);

-- CreateTable
CREATE TABLE "tools" (
    "id" TEXT NOT NULL,
    "process_id" TEXT NOT NULL,

    CONSTRAINT "tools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tool_events" (
    "tool_id" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "state" TEXT NOT NULL,

    CONSTRAINT "tool_events_pkey" PRIMARY KEY ("tool_id","started_at")
);

-- CreateTable
CREATE TABLE "process_wip" (
    "process_id" TEXT NOT NULL,
    "wafers" INTEGER NOT NULL,

    CONSTRAINT "process_wip_pkey" PRIMARY KEY ("process_id")
);

-- CreateTable
CREATE TABLE "alarm_acknowledgements" (
    "alarm_id" TEXT NOT NULL,
    "acknowledged_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alarm_acknowledgements_pkey" PRIMARY KEY ("alarm_id")
);

-- CreateTable
CREATE TABLE "process_runs" (
    "run_id" TEXT NOT NULL,
    "process_id" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "tool_id" TEXT NOT NULL,
    "method" TEXT,
    "finished_at" TIMESTAMPTZ(6) NOT NULL,
    "wafers_in" INTEGER NOT NULL,
    "scrap" INTEGER NOT NULL,

    CONSTRAINT "process_runs_pkey" PRIMARY KEY ("run_id")
);

-- CreateTable
CREATE TABLE "run_measurements" (
    "run_id" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "run_measurements_pkey" PRIMARY KEY ("run_id","metric")
);

-- CreateTable
CREATE TABLE "run_defects" (
    "id" SERIAL NOT NULL,
    "run_id" TEXT NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "kind" TEXT NOT NULL,

    CONSTRAINT "run_defects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "run_thickness_maps" (
    "run_id" TEXT NOT NULL,
    "sites" DOUBLE PRECISION[],

    CONSTRAINT "run_thickness_maps_pkey" PRIMARY KEY ("run_id")
);

-- CreateIndex
CREATE INDEX "hourly_production_hour_idx" ON "hourly_production"("hour");

-- CreateIndex
CREATE INDEX "process_runs_process_idx" ON "process_runs"("process_id", "finished_at");

-- CreateIndex
CREATE INDEX "process_runs_tool_idx" ON "process_runs"("tool_id", "finished_at");

-- CreateIndex
CREATE INDEX "run_defects_run_idx" ON "run_defects"("run_id");

-- AddForeignKey
ALTER TABLE "tool_events" ADD CONSTRAINT "tool_events_tool_id_fkey" FOREIGN KEY ("tool_id") REFERENCES "tools"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "process_runs" ADD CONSTRAINT "process_runs_tool_id_fkey" FOREIGN KEY ("tool_id") REFERENCES "tools"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "run_measurements" ADD CONSTRAINT "run_measurements_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "process_runs"("run_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "run_defects" ADD CONSTRAINT "run_defects_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "process_runs"("run_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "run_thickness_maps" ADD CONSTRAINT "run_thickness_maps_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "process_runs"("run_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- 여기부터는 Prisma 스키마로 표현할 수 없어 직접 적은 부분이다.

-- 값 범위 제약
ALTER TABLE "hourly_production" ADD CONSTRAINT "hourly_production_moves_check" CHECK ("moves" >= 0);
ALTER TABLE "hourly_scrap" ADD CONSTRAINT "hourly_scrap_wafers_check" CHECK ("wafers" >= 0);
ALTER TABLE "tool_events" ADD CONSTRAINT "tool_events_state_check" CHECK ("state" IN ('run', 'idle', 'pm', 'down'));
ALTER TABLE "process_wip" ADD CONSTRAINT "process_wip_wafers_check" CHECK ("wafers" >= 0);
ALTER TABLE "lines" ADD CONSTRAINT "lines_yield_check" CHECK ("yield" BETWEEN 0 AND 100);
ALTER TABLE "process_runs"
    ADD CONSTRAINT "process_runs_process_check" CHECK ("process_id" IN ('wafer', 'oxidation')),
    ADD CONSTRAINT "process_runs_method_check" CHECK ("method" IN ('dry', 'wet')),
    ADD CONSTRAINT "process_runs_wafers_check" CHECK ("wafers_in" > 0),
    ADD CONSTRAINT "process_runs_scrap_check" CHECK ("scrap" BETWEEN 0 AND "wafers_in"),
    -- 산화 공정은 산화 방식이 꼭 있어야 한다.
    ADD CONSTRAINT "process_runs_oxidation_method_check" CHECK (("process_id" = 'oxidation') = ("method" IS NOT NULL));
ALTER TABLE "run_defects" ADD CONSTRAINT "run_defects_position_check" CHECK ("x" * "x" + "y" * "y" <= 1.0001);
ALTER TABLE "run_thickness_maps"
    ALTER COLUMN "sites" SET NOT NULL,
    ADD CONSTRAINT "run_thickness_maps_sites_check" CHECK (cardinality("sites") = 49);

-- Supabase는 public 스키마의 테이블을 공개 API로 노출할 수 있다.
-- 정책 없이 RLS를 켜서 막는다. 앱은 테이블 소유자(postgres)로 접속하므로 영향을 받지 않는다.
ALTER TABLE "lines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dashboard_meta" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hourly_production" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hourly_scrap" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "spc_measurements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tools" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tool_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "process_wip" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "alarm_acknowledgements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "process_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "run_measurements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "run_defects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "run_thickness_maps" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
