"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

const KEY = "theme";
const DARK = "(prefers-color-scheme: dark)";

/** 저장한 선택이 없으면 기기 설정을 따른다. layout.tsx의 첫 화면 스크립트와 같은 규칙이다. */
function preferred(): "dark" | "light" {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // 저장소를 쓸 수 없으면 기기 설정만 따른다.
  }
  return matchMedia(DARK).matches ? "dark" : "light";
}

const isDark = () => document.documentElement.dataset.theme === "dark";
const apply = (theme: string) => {
  document.documentElement.dataset.theme = theme;
};

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  const media = matchMedia(DARK);
  const follow = () => apply(preferred());
  media.addEventListener("change", follow);
  window.addEventListener("storage", follow);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", follow);
    window.removeEventListener("storage", follow);
  };
}

/** 라이트·다크 모드 스위치. 손잡이 위치는 CSS가 정해 첫 화면에서 움직이지 않는다. */
export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);

  // 개발 모드의 재마운트에서 지워진 속성을 다시 넣는다.
  useLayoutEffect(() => apply(preferred()), []);

  function toggle() {
    const next = isDark() ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // 저장하지 못해도 지금 화면에는 적용한다.
    }
    apply(next);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="다크 모드"
      title="라이트·다크 모드 전환"
      onClick={toggle}
      className="relative flex h-8 w-[3.75rem] shrink-0 cursor-pointer items-center justify-between rounded-full border border-line bg-grid px-2"
    >
      <span
        aria-hidden
        className="absolute top-0.5 left-0.5 size-[1.625rem] rounded-full bg-surface shadow motion-safe:transition-transform dark:translate-x-7"
      />
      <svg viewBox="0 0 24 24" className="relative size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
        <circle cx={12} cy={12} r={4} />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
      </svg>
      <svg viewBox="0 0 24 24" className="relative size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  );
}
