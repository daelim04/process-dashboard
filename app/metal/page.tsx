import type { Metadata } from "next";
import { Suspense } from "react";
import { FilmDashboard } from "../_components/film-dashboard";
import { Loading } from "../_components/page-shell";

export const metadata: Metadata = { title: "금속 배선 공정 대시보드" };

export default function MetalPage({ searchParams }: PageProps<"/metal">) {
  return (
    <Suspense fallback={<Loading title="금속 배선 공정" path="/metal" />}>
      <FilmDashboard process="metal" searchParams={searchParams} />
    </Suspense>
  );
}
