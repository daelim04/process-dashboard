// Prisma 7은 .env를 자동으로 읽지 않아서 dotenv로 직접 불러온다.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node scripts/db.mts seed",
  },
  datasource: {
    // 마이그레이션은 session pooler(DIRECT_URL, 5432)로 한다.
    // 주소가 없어도 prisma generate는 동작해야 하므로 여기서 오류를 내지 않는다.
    url: process.env.DIRECT_URL,
  },
});
