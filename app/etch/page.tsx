import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "../_components/page-shell";
import { PatternDashboard } from "../_components/pattern-dashboard";

export const metadata: Metadata = { title: "식각 공정 대시보드" };

export default function EtchPage({ searchParams }: PageProps<"/etch">) {
  return (
    <Suspense fallback={<Loading title="식각 공정" path="/etch" />}>
      <PatternDashboard process="etch" searchParams={searchParams} />
    </Suspense>
  );
}
