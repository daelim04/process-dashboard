import Link from "next/link";
import type { DetailTool } from "../_lib/detail/data";
import {
  EDS_STEPS,
  FILMS,
  METHODS,
  PACKAGING_STEPS,
  PHOTO_STAGES,
  RECIPES,
  WAFER_STEPS,
  type FilmId,
  type FilmSpec,
} from "../_lib/detail/metrics";

type Href = { pathname: string; query?: Record<string, string> };
/** href가 없으면 아직 화면이 없는 항목이다. */
type Item = { label: string; href?: Href; active?: boolean; children?: Item[] };
type Section = { label: string; icon: keyof typeof ICONS; items: Item[] };

export type MenuSelection = {
  path: "/" | "/wafer" | "/oxidation" | "/photo" | "/etch" | "/eds" | "/packaging" | FilmSpec["path"];
  period?: string;
  process?: string | null;
  step?: string | null;
  method?: string | null;
  tool?: string | null;
  /** 웨이퍼 단계 아래에 보여줄 장비 */
  tools?: DetailTool[];
};

const ICONS = {
  dashboard: "M4 13h6V4H4zm10 7h6v-9h-6zM4 20h6v-3H4zM14 4v3h6V4z",
  wafer: "M12 3a9 9 0 1 0 3.5 17.3V20h-7v-.3M12 3a9 9 0 0 1 3.5 17.3M9 4v16m6-16v16M4 9h16M4 15h16",
  oxidation: "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 2-2 2-6 1-9z",
  photo: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2",
  etch: "M3 20h18M5 20v-8h4v8m6 0v-8h4v8M12 3v10m-3-3 3 3 3-3",
  deposition: "M12 3 3 8l9 5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5",
  metal: "M4 6h6v6h10M4 18h10v-6M4 6h.01M20 12h.01M4 18h.01",
  test: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8",
  package: "M7 7h10v10H7zM10 3v4m4-4v4m-4 10v4m4-4v4M3 10h4m-4 4h4m10-4h4m-4 4h4",
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function sections({ path, period, step, method, tool, tools = [] }: MenuSelection) {
  const href = (pathname: string, query: Record<string, string> = {}): Href => ({
    pathname,
    query: period ? { period, ...query } : query,
  });
  const film = (id: FilmId): Item[] => {
    const { path: own, steps } = FILMS[id];
    return steps.map(({ id: stepId, name }, i) => ({
      label: name,
      href: href(own, steps.length > 1 ? { step: stepId } : {}),
      // 주소에 단계가 없으면 첫 단계를 보여준다.
      active: path === own && (step ? step === stepId : i === 0),
    }));
  };
  const onWafer = path === "/wafer";
  const onOxidation = path === "/oxidation";
  const onPhoto = path === "/photo";

  const list: Section[] = [
    {
      label: "웨이퍼 제조",
      icon: "wafer",
      items: [
        { label: "전체 공정", href: href("/wafer"), active: onWafer && !step && !tool },
        ...WAFER_STEPS.map(({ id, name }) => ({
          label: name,
          href: href("/wafer", { step: id }),
          active: onWafer && step === id && !tool,
          children:
            onWafer && step === id
              ? tools
                  .filter((item) => item.step === id)
                  .map((item) => ({
                    label: item.id,
                    href: href("/wafer", { step: id, tool: item.id }),
                    active: tool === item.id,
                  }))
              : undefined,
        })),
      ],
    },
    {
      label: "산화",
      icon: "oxidation",
      items: [
        { label: "전체 산화", href: href("/oxidation"), active: onOxidation && !method },
        ...METHODS.map((id) => ({
          label: `${RECIPES[id].name} 산화`,
          href: href("/oxidation", { method: id }),
          active: onOxidation && method === id,
        })),
      ],
    },
    {
      label: "포토",
      icon: "photo",
      items: [
        { label: "전체 포토", href: href("/photo"), active: onPhoto && !step },
        ...PHOTO_STAGES.map(({ id, name }) => ({
          label: name,
          href: href("/photo", { step: id }),
          active: onPhoto && step === id,
        })),
      ],
    },
    {
      label: "식각",
      icon: "etch",
      items: [
        { label: "건식 식각", href: href("/etch"), active: path === "/etch" && step !== "wet" },
        {
          label: "습식 식각",
          href: href("/etch", { step: "wet" }),
          active: path === "/etch" && step === "wet",
        },
      ],
    },
    {
      label: "증착·이온주입",
      icon: "deposition",
      items: [...film("cvd"), ...film("implant")],
    },
    {
      label: "금속 배선",
      icon: "metal",
      items: film("metal"),
    },
    {
      label: "EDS 검사",
      icon: "test",
      items: EDS_STEPS.map(({ id, name }, i) => ({
        label: name,
        href: href("/eds", { step: id }),
        active: path === "/eds" && (step ? step === id : i === 0),
      })),
    },
    {
      label: "패키징",
      icon: "package",
      items: PACKAGING_STEPS.map(({ id, name }, i) => ({
        label: name,
        href: href("/packaging", { step: id }),
        active: path === "/packaging" && (step ? step === id : i === 0),
      })),
    },
  ];
  return list;
}

const ROW = "flex items-center gap-2 rounded-lg px-3";
const ACTIVE = "bg-menu font-medium text-white";

function MenuItem({ label, href, active, children }: Item) {
  return (
    <li>
      {href ? (
        <Link
          href={href}
          scroll={false}
          aria-current={active ? "page" : undefined}
          className={`${ROW} py-1.5 text-sm ${active ? ACTIVE : "hover:bg-grid"}`}
        >
          {label}
        </Link>
      ) : (
        <span className={`${ROW} justify-between py-1.5 text-sm text-muted`}>
          {label}
          <span className="text-[10px]">준비 중</span>
        </span>
      )}
      {children && (
        <ul className="ml-3 border-l border-line pl-2">
          {children.map((child) => (
            <MenuItem key={child.label} {...child} />
          ))}
        </ul>
      )}
    </li>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => (
  <p className="px-1 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted">
    {children}
  </p>
);

/** 8대 공정을 큰 제목으로 두고, 그 아래에 세부 메뉴를 펼친다. */
export function SideMenu(selection: MenuSelection) {
  const { path, process } = selection;
  const list = sections(selection);
  const isOpen = ({ items }: Section) => items.some((item) => item.active || item.children);
  const home = path === "/" && !process;

  return (
    <nav
      aria-label="공정 메뉴"
      className="max-h-72 shrink-0 overflow-y-auto rounded-lg border border-line bg-surface p-2 xl:sticky xl:top-3 xl:h-[calc(100dvh-1.5rem)] xl:max-h-none xl:w-52 xl:self-start"
    >
      <Heading>MENU</Heading>
      <Link
        href={{ pathname: "/" }}
        aria-current={home ? "page" : undefined}
        className={`${ROW} py-2.5 text-sm font-medium ${home ? ACTIVE : "hover:bg-grid"}`}
      >
        <Icon name="dashboard" />
        종합 현황
      </Link>
      <Heading>8대 공정</Heading>
      {list.map((section, i) => (
        <details
          // 다른 화면으로 옮기면 지금 공정의 메뉴가 펼쳐지도록 다시 만든다.
          key={`${section.label}-${isOpen(section)}`}
          open={isOpen(section)}
          className="group"
        >
          <summary
            className={`${ROW} cursor-pointer list-none py-2.5 text-sm font-semibold hover:bg-grid [&::-webkit-details-marker]:hidden`}
          >
            <Icon name={section.icon} />
            <span className="flex-1">
              {i + 1}. {section.label}
            </span>
            <span aria-hidden className="text-muted group-open:rotate-90">
              ›
            </span>
          </summary>
          <ul className="mb-1 ml-5 border-l border-line pl-2">
            {section.items.map((item) => (
              <MenuItem key={item.label} {...item} />
            ))}
          </ul>
        </details>
      ))}
    </nav>
  );
}
