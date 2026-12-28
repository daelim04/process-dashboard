import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "../_components/page-shell";
import { WaferDashboard } from "../_components/wafer-dashboard";

export const metadata: Metadata = { title: "웨이퍼 제조 공정 대시보드" };

export default function WaferPage({ searchParams }: PageProps<"/wafer">) {
  return (
    <Suspense fallback={<Loading title="웨이퍼 제조 공정" path="/wafer" />}>
      <WaferDashboard searchParams={searchParams} />
    </Suspense>
  );
}
