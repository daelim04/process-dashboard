import type { Metadata } from "next";
import { Suspense } from "react";
import { FilmDashboard } from "../_components/film-dashboard";
import { Loading } from "../_components/page-shell";

export const metadata: Metadata = { title: "이온주입 공정 대시보드" };

export default function ImplantPage({ searchParams }: PageProps<"/implant">) {
  return (
    <Suspense fallback={<Loading title="이온주입 공정" path="/implant" />}>
      <FilmDashboard process="implant" searchParams={searchParams} />
    </Suspense>
  );
}
