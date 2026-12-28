import { Suspense } from "react";
import { Dashboard } from "./_components/dashboard";
import { Loading } from "./_components/page-shell";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<Loading title="반도체 공정 대시보드" path="/" />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}
