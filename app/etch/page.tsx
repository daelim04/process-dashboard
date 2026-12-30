import type { Metadata } from "next";
import { Suspense } from "react";
import { FilmDashboard } from "../_components/film-dashboard";
import { Loading } from "../_components/page-shell";
import { PatternDashboard } from "../_components/pattern-dashboard";

export const metadata: Metadata = { title: "식각 공정 대시보드" };

/** `?step=wet`은 습식 식각, 그 밖에는 건식 식각이다. */
async function Etch({ searchParams }: Pick<PageProps<"/etch">, "searchParams">) {
  const { step } = await searchParams;
  return step === "wet" ? (
    <FilmDashboard process="wet" searchParams={searchParams} />
  ) : (
    <PatternDashboard process="etch" searchParams={searchParams} />
  );
}

export default function EtchPage({ searchParams }: PageProps<"/etch">) {
  return (
    <Suspense fallback={<Loading title="식각 공정" path="/etch" />}>
      <Etch searchParams={searchParams} />
    </Suspense>
  );
}
