import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "../_components/page-shell";
import { PatternDashboard } from "../_components/pattern-dashboard";

export const metadata: Metadata = { title: "포토 공정 대시보드" };

export default function PhotoPage({ searchParams }: PageProps<"/photo">) {
  return (
    <Suspense fallback={<Loading title="포토 공정" path="/photo" />}>
      <PatternDashboard process="photo" searchParams={searchParams} />
    </Suspense>
  );
}
