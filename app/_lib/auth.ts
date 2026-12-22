import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isValidSession, SESSION_COOKIE } from "./session";

/** 로그인하지 않았으면 로그인 화면으로 보낸다. 데이터를 읽거나 바꾸기 전에 항상 호출한다. */
export async function requireSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // 세션 만료와 데이터는 현재 시각에 따라 달라지므로, 이후 작업을 프리렌더에서 제외한다.
  await io();
  if (!isValidSession(token)) redirect("/login");
}
