import type { Metadata } from "next";
import { Suspense } from "react";
import { FilmDashboard } from "../_components/film-dashboard";
import { Loading } from "../_components/page-shell";

export const metadata: Metadata = { title: "증착 공정 대시보드" };

export default function DepositionPage({ searchParams }: PageProps<"/deposition">) {
  return (
    <Suspense fallback={<Loading title="증착 공정" path="/deposition" />}>
      <FilmDashboard process="cvd" searchParams={searchParams} />
    </Suspense>
  );
}
