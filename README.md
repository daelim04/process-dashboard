# 반도체 공정 대시보드

반도체 8대 공정의 수율, SPC 관리도, 불량 유형, 장비 상태, 알람을 보여주는 Next.js 앱입니다.

## 화면

| 화면 | 내용 |
| --- | --- |
| `/` | 종합 현황: 포토, 식각, 증착, CMP, 이온주입의 실적과 라인별 수율·온도 |
| `/wafer` | 웨이퍼 제조: 단계·장비 선택, 공정 흐름, 세부 단계 애니메이션, 생산·품질 데이터, 최근 완료 Lot, 알람, 장비 상태. 시뮬레이션 데이터일 때는 실시간 처리 목업이 동작 |
| `/oxidation` | 산화: 건식·습식 산화 작업 애니메이션, 산화로 상태, 공정 데이터, 막 두께 분포, Deal-Grove 예측과 실측 비교 |
| `/photo` | 포토: 도포·노광·현상 작업 애니메이션, 품질 관리도(UCL·LCL, Cpk), 공정 데이터, 웨이퍼 분석(CD 분포·결함 위치), 불량 파레토 |
| `/etch` | 건식 식각: 플라즈마 식각 작업 애니메이션, 식각률·균일도·선택비·CD Bias, 챔버 압력·RF 전력, 웨이퍼 분석, 불량 파레토 |
| `/etch?step=wet` | 습식 식각: 용액 식각 애니메이션, 식각률·균일도·선택비·언더컷, 약액 온도·농도·담금 시간, 약액 교체 시점, 결함 유형 |
| `/deposition` | 증착: PVD·CVD·ALD별 작업 애니메이션, 막 두께·균일도·스텝 커버리지, 관리도, 웨이퍼 분석, 장비와 소모품(타깃·챔버 세정) |
| `/implant` | 이온주입: 이온 생성부터 열처리까지의 애니메이션, 도즈·에너지·면저항, 계산한 주입 깊이 분포 |
| `/metal` | 금속 배선: 배리어·씨앗층, 구리 도금, CMP·검사별 배선 단면 애니메이션, 배선·비아 저항, 디싱·에로전, 연마 패드 교체 시점 |
| `/eds` | EDS: 전기 검사와 불량 선별·수선 애니메이션, 칩 수율, 웨이퍼 Bin 맵, 불량 Bin 파레토, 장비와 소모품 |
| `/packaging` | 패키징: 칩 절단, 접착·배선, 성형, 파이널 테스트 애니메이션, 패키지 수율, 누적 수율, 불량 유형 파레토, 장비와 소모품 |

- 왼쪽 메뉴는 8대 공정과 하위 메뉴입니다. 하위 메뉴는 주소의 `?step=`, `?method=`로 구분합니다.
- 상세 화면은 `?tool=`(장비), `?period=`(기간)로 걸러 볼 수 있습니다.
- 모든 화면의 첫 줄은 수율, 장비 가동률, 미확인 알람 카드와 실시간 알람입니다.
- 밝은 화면·어두운 화면과 휴대폰 폭을 지원합니다.

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 화면 | React 19, Tailwind CSS 4, 직접 만든 SVG 차트와 CSS 애니메이션 |
| 서버 | Next.js 16(App Router), TypeScript 5 |
| 데이터 | Supabase PostgreSQL, Prisma 7 |
| 배포 | Vercel, GitHub |

## 로컬 개발

```bash
npm install
npm run dev
```

`.env`에 `DATABASE_URL`이 없으면 시뮬레이션 데이터로, 로그인 없이 동작합니다. `DATABASE_URL`에 운영 DB를 넣으면 로컬에서 바꾼 데이터(알람 확인 등)가 운영 사이트에도 반영됩니다.

작업 후에는 `npx tsc --noEmit`과 `npm run lint`로 확인합니다.

## Supabase + Vercel 배포

DB는 Supabase PostgreSQL, 조회와 테이블 관리는 Prisma 7을 씁니다.

1. [Supabase](https://supabase.com/dashboard)에서 프로젝트를 만듭니다. 현재 리전은 Tokyo(`ap-northeast-1`)입니다. 다른 리전을 쓰면 `vercel.json`의 `regions`도 가까운 곳으로 바꿉니다.
2. `.env.example`을 `.env`로 복사하고, 프로젝트의 Connect 화면에서 연결 문자열을 가져와 채웁니다.
   - `DATABASE_URL`: Transaction pooler(6543). 앱이 씁니다.
   - `DIRECT_URL`: Session pooler(5432). 마이그레이션과 샘플 데이터 입력에 씁니다.
3. 테이블을 만듭니다: `npm run db:deploy`
4. 샘플 데이터를 넣습니다: `npm run db:seed`
5. Vercel에 로그인하고 프로젝트를 연결합니다: `npx vercel login`, `npx vercel link`
6. 환경 변수를 등록합니다. 값은 물어볼 때 입력합니다. `DIRECT_URL`은 등록하지 않습니다.
   ```bash
   npx vercel env add DATABASE_URL production
   npx vercel env add DASHBOARD_PASSWORD production
   npx vercel env add SESSION_SECRET production
   ```
7. 배포합니다: `npx vercel --prod`. GitHub 저장소를 연결한 프로젝트는 `main`에 푸시하면 자동으로 배포됩니다.

테이블 구조를 바꿀 때는 `prisma/schema.prisma`를 고치고 `npm run db:migrate`로 마이그레이션을 만듭니다. 새 테이블에는 마이그레이션 SQL에 `ENABLE ROW LEVEL SECURITY`를 직접 추가해야 Supabase의 공개 API로 노출되지 않습니다. 배포할 때 마이그레이션은 실행되지 않으므로, 배포 전에 `npm run db:deploy`를 실행합니다.

운영 환경에서 환경 변수가 빠지면 가짜 데이터를 보여주거나 로그인을 건너뛰지 않고 오류를 냅니다.

## 실제 데이터 넣기

1. `npm run db:clear-seed`로 샘플 데이터를 지웁니다. 화면의 "시뮬레이션 데이터" 표시도 함께 사라집니다.
2. `prisma/schema.prisma`에 정의된 테이블에 데이터를 넣습니다. 대시보드는 `hourly_production`의 마지막 시간을 기준으로 기간을 계산합니다.
3. 라인별 수율(%)과 온도(℃)는 `lines`에 넣습니다. 수율 목표, 라인 기준 온도, SPC 관리 기준은 `app/_lib/processes.ts`에서 수정합니다.
4. 공정별 화면은 `process_runs`에 처리 1회당 한 행을 넣고, 측정값은 `run_measurements`, 결함 위치는 `run_defects`, 49점 분포(막 두께·CD·식각률)는 `run_thickness_maps`, EDS 칩별 Bin과 패키징 판정은 `run_bin_maps`에 넣습니다. 종합 현황에 있는 공정의 생산량과 불량은 `hourly_production`, `hourly_scrap`과 합계가 맞아야 같은 값이 나옵니다. 장비는 `tools`와 `tool_events`에 등록합니다.
5. 각 공정의 단계, 항목, 산화 조건, 관리 기준은 `app/_lib/detail/metrics.ts`에서 수정합니다. 현재 기준값은 임의 기본값이므로 실제 기준으로 바꿔야 합니다.

`npm run db:seed`는 알람 확인 기록을 포함해 기존 샘플 데이터를 지우고 새로 넣습니다. 샘플 표시가 없는 실제 데이터가 있으면 중단합니다.
