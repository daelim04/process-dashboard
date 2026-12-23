# 반도체 공정 대시보드

수율, SPC 관리도, 불량 유형, 장비 상태, 알람을 보여주는 Next.js 앱입니다.

## 로컬 개발

```bash
npm install
npm run dev
```

`.env.local`이 없으면 시뮬레이션 데이터로, 로그인 없이 동작합니다.

## Neon + Vercel 배포

1. [Neon](https://console.neon.tech)에서 프로젝트를 만듭니다. 리전은 Singapore(`aws-ap-southeast-1`)를 고릅니다. 다른 리전을 쓰면 `vercel.json`의 `regions`도 가까운 곳으로 바꿉니다.
2. `.env.example`을 `.env.local`로 복사하고 세 값을 채웁니다. 연결 문자열은 Pooled connection을 씁니다.
3. 테이블과 샘플 데이터를 만듭니다: `npm run db:seed` (테이블만 만들려면 `npm run db:setup`)
4. Vercel에 로그인하고 프로젝트를 연결합니다: `npx vercel login`, `npx vercel link`
5. 환경 변수를 등록합니다. 값은 물어볼 때 입력합니다.
   ```bash
   npx vercel env add DATABASE_URL production
   npx vercel env add DASHBOARD_PASSWORD production
   npx vercel env add SESSION_SECRET production
   ```
6. 배포합니다: `npx vercel --prod`

운영 환경에서 환경 변수가 빠지면 가짜 데이터를 보여주거나 로그인을 건너뛰지 않고 오류를 냅니다.

## 실제 데이터 넣기

1. `npm run db:clear-seed`로 샘플 데이터를 지웁니다. 화면의 "시뮬레이션 데이터" 표시도 함께 사라집니다.
2. `db/schema.sql`의 테이블에 데이터를 넣습니다. 대시보드는 `hourly_production`의 마지막 시간을 기준으로 기간을 계산합니다.
3. 수율 목표와 SPC 관리 기준은 `app/_lib/processes.ts`에서 수정합니다.
푸시 권한 확인용 테스트 라인입니다.
