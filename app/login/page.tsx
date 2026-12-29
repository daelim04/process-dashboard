import type { Metadata } from "next";
import { ThemeToggle } from "../_components/theme-toggle";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "로그인 · 반도체 공정 대시보드" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="fixed top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-6">
        <h1 className="mb-5 text-lg font-semibold">반도체 공정 대시보드</h1>
        <LoginForm />
      </div>
    </main>
  );
}
