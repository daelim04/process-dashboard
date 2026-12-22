import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "반도체 공정 대시보드",
  description: "수율, SPC, 장비 상태와 알람을 한눈에 보는 공정 모니터링",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="antialiased">
      <body className="min-h-screen bg-page font-sans text-ink">{children}</body>
    </html>
  );
}