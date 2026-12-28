import { SideMenu, type MenuSelection } from "./side-menu";

/** 왼쪽 메뉴와 본문 */
export function PageShell({
  title,
  menu,
  fill = false,
  children,
}: {
  title: string;
  menu: MenuSelection;
  /** 넓은 화면에서 본문을 한 화면 높이에 맞춘다. */
  fill?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main
      className={`flex flex-col gap-3 p-3 xl:flex-row ${fill ? "min-h-dvh xl:h-dvh" : "min-h-dvh"}`}
    >
      <SideMenu {...menu} />
      <div className={`flex min-w-0 flex-1 flex-col ${fill ? "xl:min-h-0" : ""}`}>
        <h1 className={fill ? "sr-only" : "mb-4 text-xl font-semibold"}>{title}</h1>
        {children}
      </div>
    </main>
  );
}

export function Loading({ title, path }: { title: string; path: MenuSelection["path"] }) {
  return (
    <PageShell title={title} menu={{ path }}>
      <p className="text-sm text-muted">데이터를 불러오는 중…</p>
    </PageShell>
  );
}
