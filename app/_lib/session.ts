import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "dashboard_session";
export const SESSION_SECONDS = 12 * 60 * 60;

const MIN_PASSWORD_LENGTH = 12;
const MIN_SECRET_LENGTH = 32;

/** 인증 설정. 로컬 개발에서 둘 다 없으면 null(로그인 없이 사용)이다. */
function authConfig() {
  const password = process.env.DASHBOARD_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  if (!password && !secret && process.env.NODE_ENV !== "production") return null;
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `DASHBOARD_PASSWORD를 ${MIN_PASSWORD_LENGTH}자 이상으로 설정해야 합니다.`,
    );
  }
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SESSION_SECRET을 ${MIN_SECRET_LENGTH}자 이상으로 설정해야 합니다.`,
    );
  }
  return { password, secret };
}

export function isAuthEnabled(): boolean {
  return authConfig() !== null;
}

function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

// 비밀번호를 키에 섞어, 비밀번호를 바꾸면 기존 세션이 모두 만료되게 한다.
function sign(value: string, config: { password: string; secret: string }) {
  return createHmac("sha256", `${config.secret}:${config.password}`)
    .update(value)
    .digest("base64url");
}

export function isCorrectPassword(input: string): boolean {
  const config = authConfig();
  return config === null || safeEqual(input, config.password);
}

export function createSessionToken(): string | null {
  const config = authConfig();
  if (config === null) return null;
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires, config)}`;
}

export function isValidSession(token: string | undefined): boolean {
  const config = authConfig();
  if (config === null) return true;
  const [expires, signature] = token?.split(".") ?? [];
  if (!expires || !signature) return false;
  return safeEqual(signature, sign(expires, config)) && Number(expires) > Date.now();
}
