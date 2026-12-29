import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";

// Supabase 루트 인증서(공개 정보). 유효 기간: 2031-04-26
// https://supabase.com/docs/guides/platform/ssl-enforcement
const SUPABASE_CA = `
-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----
`;

/** scripts/db.mts도 쓰므로 import 경로에 .ts 확장자가 필요하다. */
export function createPrisma(databaseUrl: string): PrismaClient {
  const url = new URL(databaseUrl);
  // pg 드라이버가 모르는 값이다.
  url.searchParams.delete("pgbouncer");
  const supabase = /\.supabase\.(com|co)$/.test(url.hostname);
  // 연결 문자열의 sslmode가 아래 인증서 설정을 덮어쓰지 않게 한다.
  if (supabase) url.searchParams.delete("sslmode");
  return new PrismaClient({
    adapter: new PrismaPg(
      {
        connectionString: url.toString(),
        ssl: supabase ? { ca: SUPABASE_CA } : undefined,
        max: 6,
        // 다시 연결하는 데 0.6초쯤 걸리므로, 화면을 보는 동안 연결을 유지한다.
        idleTimeoutMillis: 60_000,
        connectionTimeoutMillis: 10_000,
      },
      {
        // 유휴 연결이 끊겨도 다음 쿼리에서 다시 연결된다.
        onPoolError: (error) => console.error("Postgres 유휴 연결 오류:", error.message),
      },
    ),
  });
}

const store = globalThis as typeof globalThis & {
  dashboardPrisma?: { url: string; client: PrismaClient };
};

/**
 * 개발 중 파일을 고칠 때마다 연결이 새로 생기지 않도록 하나만 만들어 재사용한다.
 * .env의 주소를 고치면 새로 만든다. 틀린 비밀번호로 계속 접속하면 Supabase가 접속을 차단한다.
 */
export function getPrisma(): PrismaClient {
  const url = process.env.DATABASE_URL!;
  if (store.dashboardPrisma?.url !== url) {
    void store.dashboardPrisma?.client.$disconnect();
    store.dashboardPrisma = { url, client: createPrisma(url) };
  }
  return store.dashboardPrisma.client;
}
