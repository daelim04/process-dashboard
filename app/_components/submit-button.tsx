"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  label,
}: {
  children: React.ReactNode;
  label?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={label}
      className="shrink-0 cursor-pointer rounded-md border border-line bg-surface px-3 py-1.5 text-sm font-medium hover:bg-page disabled:cursor-default disabled:opacity-50"
    >
      {children}
    </button>
  );
}
