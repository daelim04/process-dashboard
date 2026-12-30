import type { Metadata } from "next";
import { Suspense } from "react";
import { EdsDashboard } from "../_components/eds-dashboard";
import { Loading } from "../_components/page-shell";

export const metadata: Metadata = { title: "EDS 검사 대시보드" };

export default function EdsPage({ searchParams }: PageProps<"/eds">) {
  return (
    <Suspense fallback={<Loading title="EDS 검사" path="/eds" />}>
      <EdsDashboard searchParams={searchParams} />
    </Suspense>
  );
}
