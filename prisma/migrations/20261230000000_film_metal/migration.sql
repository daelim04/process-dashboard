-- 증착·이온주입·금속 배선 상세 화면의 처리 기록을 받는다.
ALTER TABLE "process_runs" DROP CONSTRAINT "process_runs_process_check";
ALTER TABLE "process_runs"
    ADD CONSTRAINT "process_runs_process_check" CHECK ("process_id" IN ('wafer', 'oxidation', 'photo', 'etch', 'cvd', 'implant', 'metal'));
