-- 습식 식각의 처리 기록을 받는다.
ALTER TABLE "process_runs" DROP CONSTRAINT "process_runs_process_check";
ALTER TABLE "process_runs"
    ADD CONSTRAINT "process_runs_process_check" CHECK ("process_id" IN ('wafer', 'oxidation', 'photo', 'etch', 'cvd', 'implant', 'metal', 'eds', 'packaging', 'wet'));
