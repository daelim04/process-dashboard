"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSessionToken,
  isCorrectPassword,
  SESSION_COOKIE,
  SESSION_SECONDS,
} from "../_lib/session";

export async function login(
  _previous: string | null,
  formData: FormData,
): Promise<string | null> {
  const password = formData.get("password");
  if (typeof password !== "string" || !isCorrectPassword(password)) {
    return "비밀번호가 올바르지 않습니다.";
  }
  const token = createSessionToken();
  if (token) {
    (await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_SECONDS,
      path: "/",
    });
  }
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
