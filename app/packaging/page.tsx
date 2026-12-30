import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "../_components/page-shell";
import { PackagingDashboard } from "../_components/packaging-dashboard";

export const metadata: Metadata = { title: "패키징 대시보드" };

export default function PackagingPage({ searchParams }: PageProps<"/packaging">) {
  return (
    <Suspense fallback={<Loading title="패키징" path="/packaging" />}>
      <PackagingDashboard searchParams={searchParams} />
    </Suspense>
  );
}
