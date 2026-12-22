"use client";

import { useActionState } from "react";
import { SubmitButton } from "../_components/submit-button";
import { login } from "./actions";

export function LoginForm() {
  const [error, action] = useActionState(login, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="password" className="text-sm text-muted">
        비밀번호
      </label>
      <input
        id="password"
        name="password"
        type="password"
        required
        autoFocus
        autoComplete="current-password"
        aria-describedby={error ? "login-error" : undefined}
        className="rounded-md border border-line bg-page px-3 py-2"
      />
      {error && (
        <p id="login-error" role="alert" className="text-sm text-bad-ink">
          {error}
        </p>
      )}
      <SubmitButton>로그인</SubmitButton>
    </form>
  );
}
