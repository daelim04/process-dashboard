import type { Metadata } from "next";
import { Suspense } from "react";
import { OxidationDashboard } from "../_components/oxidation-dashboard";
import { Loading } from "../_components/page-shell";

export const metadata: Metadata = { title: "산화 공정 대시보드" };

export default function OxidationPage({ searchParams }: PageProps<"/oxidation">) {
  return (
    <Suspense fallback={<Loading title="산화 공정" path="/oxidation" />}>
      <OxidationDashboard searchParams={searchParams} />
    </Suspense>
  );
}
