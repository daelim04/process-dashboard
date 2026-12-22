"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="max-w-md rounded-lg border border-line bg-surface p-6">
        <h1 className="font-semibold">데이터를 불러오지 못했습니다</h1>
        <p className="mt-2 text-sm text-muted">
          데이터베이스 연결이나 환경 변수 설정에 문제가 있을 수 있습니다. 자세한
          원인은 서버 로그에서 확인할 수 있습니다.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-4 cursor-pointer rounded-md border border-line px-3 py-1.5 text-sm font-medium hover:bg-page"
        >
          다시 시도
        </button>
      </div>
    </main>
  );
}