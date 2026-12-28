"use client";

import { useState } from "react";

type PanelProps = {
  title: string;
  note?: string;
  aside?: React.ReactNode;
  toolbar?: React.ReactNode;
  /** 넓은 화면에서 넘치는 내용을 카드 안에서 스크롤한다. */
  scroll?: boolean;
  className?: string;
  children: React.ReactNode;
};

/** 주어진 칸을 꽉 채우는 카드 */
export function Panel({
  title,
  note,
  aside,
  toolbar,
  scroll = false,
  className = "",
  children,
}: PanelProps) {
  return (
    <section
      className={`flex min-w-0 flex-col rounded-lg border border-line bg-surface px-4 py-3 ${className}`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          {title}
          {note && <span className="ml-2 text-xs font-normal text-muted">{note}</span>}
        </h2>
        {aside}
      </div>
      {toolbar}
      {scroll ? (
        <div className="relative flex-1">
          <div className="xl:absolute xl:inset-0 xl:overflow-y-auto">{children}</div>
        </div>
      ) : (
        <div className="flex-1">{children}</div>
      )}
    </section>
  );
}

export function TabButtons({
  tabs,
  selected,
  onSelect,
}: {
  tabs: string[];
  selected: string;
  onSelect: (tab: string) => void;
}) {
  return (
    <div role="group" aria-label="데이터 종류" className="mb-2 flex flex-wrap gap-1">
      {tabs.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={name === selected}
          onClick={() => onSelect(name)}
          className={`cursor-pointer rounded-md px-2 py-1 text-xs ${
            name === selected ? "bg-ink font-medium text-page" : "hover:bg-grid"
          }`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export function TabbedPanel({
  tabs,
  ...props
}: Omit<PanelProps, "children" | "toolbar" | "aside"> & {
  tabs: { label: string; aside?: React.ReactNode; content: React.ReactNode }[];
}) {
  const [selected, setSelected] = useState(tabs[0]?.label);
  const tab = tabs.find((t) => t.label === selected) ?? tabs[0];
  return (
    <Panel
      {...props}
      scroll
      aside={tab?.aside}
      toolbar={
        <TabButtons
          tabs={tabs.map((t) => t.label)}
          selected={tab?.label ?? ""}
          onSelect={setSelected}
        />
      }
    >
      {tab?.content}
    </Panel>
  );
}
