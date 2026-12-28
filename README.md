# 반도체 공정 대시보드

수율, SPC 관리도, 불량 유형, 장비 상태, 알람을 보여주는 Next.js 앱입니다.

| 화면 | 내용 |
| --- | --- |
| `/` | 포토, 식각, 증착, CMP, 이온주입 종합 현황 |
| `/wafer` | 웨이퍼 제조: 단계·장비 선택 메뉴, 최근 완료 Lot, 공정 흐름, 실시간 알람, 생산·품질 데이터, 전체 장비 상태. 시뮬레이션 데이터일 때는 실시간 처리 목업이 동작 |
| `/oxidation` | 산화: 산화로 상태, 공정 데이터, 막 두께 분포, Deal-Grove 예측과 실측 비교 |

왼쪽 메뉴는 8대 공정과 하위 메뉴입니다. 화면이 없는 항목은 "준비 중"으로 표시합니다.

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
4. 웨이퍼 제조·산화 화면은 `process_runs`에 처리 1회당 한 행을 넣고, 측정값은 `run_measurements`, 결함 위치는 `run_defects`, 막 두께 49점은 `run_thickness_maps`에 넣습니다. 장비는 `tools`와 `tool_events`에 등록합니다.
5. 두 공정의 단계, 항목, 산화 조건, 관리 기준은 `app/_lib/detail/metrics.ts`에서 수정합니다. 현재 기준값은 임의 기본값이므로 실제 기준으로 바꿔야 합니다.

이전 버전에서 샘플 데이터를 넣은 DB는 `npm run db:seed`를 다시 실행해야 두 화면에 데이터가 나옵니다. 기존 샘플 데이터는 지우고 새로 넣으며, 샘플 표시가 없는 실제 데이터가 있으면 중단합니다.

푸시 권한 확인용 테스트 라인입니다.
