-- EDS 검사의 처리 기록과 칩별 Bin 맵을 받는다.
ALTER TABLE "process_runs" DROP CONSTRAINT "process_runs_process_check";
ALTER TABLE "process_runs"
    ADD CONSTRAINT "process_runs_process_check" CHECK ("process_id" IN ('wafer', 'oxidation', 'photo', 'etch', 'cvd', 'implant', 'metal', 'eds'));

CREATE TABLE "run_bin_maps" (
    "run_id" TEXT NOT NULL,
    "bins" INTEGER[],
    CONSTRAINT "run_bin_maps_pkey" PRIMARY KEY ("run_id")
);
ALTER TABLE "run_bin_maps" ADD CONSTRAINT "run_bin_maps_run_id_fkey"
    FOREIGN KEY ("run_id") REFERENCES "process_runs"("run_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "run_bin_maps" ENABLE ROW LEVEL SECURITY;
