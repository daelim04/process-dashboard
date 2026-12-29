import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "반도체 공정 대시보드",
  description: "수율, SPC, 장비 상태와 알람을 한눈에 보는 공정 모니터링",
};

// 저장한 화면 모드(없으면 기기 설정)를 첫 화면이 그려지기 전에 적용한다.
const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-page font-sans text-ink">{children}</body>
    </html>
  );
}