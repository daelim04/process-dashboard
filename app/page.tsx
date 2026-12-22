import { Suspense } from "react";
import { Dashboard } from "./_components/dashboard";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto max-w-screen-2xl px-4 py-6 sm:px-6">
      <h1 className="mb-5 text-xl font-semibold">반도체 공정 대시보드</h1>
      <Suspense
        fallback={
          <p className="min-h-screen text-sm text-muted">데이터를 불러오는 중…</p>
        }
      >
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}