import { refreshDashboard } from "../actions";
import { isAuthEnabled } from "../_lib/session";
import { logout } from "../login/actions";
import { SubmitButton } from "./submit-button";
import { ThemeToggle } from "./theme-toggle";

/** 시뮬레이션 표시, 집계 시각, 새로고침, 로그아웃, 화면 모드 */
export function PageControls({
  simulated,
  dataTime,
}: {
  simulated: boolean;
  dataTime: string;
}) {
  return (
    <div className="ml-auto flex flex-wrap items-center gap-x-2.5 gap-y-2">
      {simulated && (
        <span className="rounded border border-line px-2 py-0.5 text-xs text-muted">
          시뮬레이션 데이터
        </span>
      )}
      <span className="text-sm text-muted">{dataTime} 집계 기준</span>
      <form action={refreshDashboard}>
        <SubmitButton>새로고침</SubmitButton>
      </form>
      {isAuthEnabled() && (
        <form action={logout}>
          <SubmitButton>로그아웃</SubmitButton>
        </form>
      )}
      <div className="ml-auto">
        <ThemeToggle />
      </div>
    </div>
  );
}
