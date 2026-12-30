## 프로젝트
반도체 공정 운영 대시보드 (Next.js 16, React 19, TypeScript, Tailwind CSS 4)
대림대 풀스택 특강 실습 프로젝트. 장비 데이터는 지금은 lib/mock.ts의 가짜 데이터를 쓴다.

## 규칙
- 서버 작업은 Server Action 우선, 외부에 열어야 할 때만 API(Route Handler)
- 스타일은 Tailwind. 색은 app/globals.css의 테마 색(panel, line, muted, accent, warn)을 쓴다
- 사용자가 만지는 부분만 "use client", 나머지는 서버 컴포넌트
- 새 패키지 설치 전에 먼저 물어볼 것
- 큰 작업은 구현 전에 바꿀 파일 목록과 계획부터 보여 줄 것

@AGENTS.md

## 이 저장소(process-dashboard) 보충
위 내용은 기존 CLAUDE.md를 그대로 옮긴 것이다. 아래 항목이 위와 다르면 이 저장소에서는 아래를 따른다.

- 가짜 데이터는 `lib/mock.ts`가 아니라 `app/_lib/simulation.ts`, `app/_lib/detail/simulation.ts`에 있다.
- 테마 색에 `panel`, `warn`은 없다. `page`, `surface`, `ink`, `muted`, `grid`, `axis`, `line`, `accent`, `series-2`~`series-6`, `good`, `warning`, `critical`, `menu`를 쓴다. 새 색은 밝은 값과 어두운 값을 함께 넣는다. SVG 속성에는 `var(--ink)`처럼 `globals.css`의 `:root`에 있는 변수만 쓴다. `good`, `warning`, `critical`, `menu`는 Tailwind 클래스로만 쓴다(`var(--critical)`은 없음).
- DB는 Prisma 7 + Supabase PostgreSQL을 쓴다. 배포는 Vercel (README 참고). Prisma는 7.x를 유지한다. 버전 없이 설치하면 8.x가 들어온다.
- 로컬과 운영 사이트는 같은 DB를 쓴다. 로컬에서 알람을 확인하거나 데이터를 바꾸면 운영에도 반영된다.
- `main`에 푸시하면 Vercel 운영 사이트에 자동 배포된다. 커밋·푸시는 요청받았을 때만 한다.

### 명령
- `npm run dev` : `.env`에 `DATABASE_URL`이 없으면 시뮬레이션 데이터로, 로그인 없이 동작
- 작업 후 확인: `npx tsc --noEmit`, `npm run lint`, 브라우저에서 화면 확인
- `npm run db:migrate` : 스키마를 바꾼 뒤 마이그레이션 생성 / `npm run db:deploy` : 마이그레이션 적용
- `npm run db:seed` / `db:clear-seed` : DB의 샘플 데이터와 알람 확인 기록을 지우므로 실행 전에 물어볼 것

### 구조
- 화면: `/`(종합, `?process=`), `/wafer`(`?step=`, `?tool=`), `/oxidation`(`?method=`, `?tool=`), `/photo`(`?step=coat|expose|develop`, `?tool=`), `/etch`(`?step=wet`이면 습식 식각, `?tool=`), `/deposition`(`?step=pvd|cvd|ald`, `?tool=`), `/implant`(`?tool=`), `/metal`(`?step=barrier|ecd|cmp`, `?tool=`), `/eds`(`?step=test|repair`, `?tool=`), `/packaging`(`?step=dice|bond|mold|final`, `?tool=`). 공통 `?period=`
- `app/_components/`
  - 틀: `page-shell`(왼쪽 메뉴 + 본문), `side-menu`(8대 공정 메뉴), `page-controls`(새로고침·로그아웃), `theme-toggle`, `panel`(카드·탭)
  - 화면: `dashboard`(종합), `wafer-dashboard` + `wafer-live`, `oxidation-dashboard`, `pattern-dashboard`(포토·식각), `film-dashboard`(증착·이온주입·금속 배선·습식 식각), `work-view`(산화·포토·식각의 "작업 모습" 틀), `eds-dashboard`(EDS 검사, `bin-map`), `packaging-dashboard`(패키징)
  - 공통: `ui`(첫 줄 `KpiRow` = KPI 3개 + 알람, 상세 화면 배치 `DETAIL_GRID`, 상태 표시, 전체 장비 목록 `ToolTiles`), `key-metrics`(핵심 항목), `tool-status`(공정별 장비 카드), `consumable-gauge`(소모품), `metric-explorer`(항목 하나를 고르는 관리도), `donut`, `line-chart`
  - 애니메이션: `step-animation`(공정 흐름의 작은 그림), `step-scene`(웨이퍼 세부 단계의 큰 그림), `film-scene`(증착·이온주입·금속 배선의 큰 그림), `eds-scene`(EDS의 큰 그림), `packaging-scene`(패키징의 큰 그림), `oxidation-scene`(산화), `pattern-scene`(포토·건식 식각). 움직임(`anim-*`, `scene-follow`)은 모두 `globals.css`에 있다.
- `app/_lib/`: `common.ts`(기간·장비 이력·알람 계산, 캐시 설정), `data.ts`(종합), `detail/data.ts`(산화·포토·식각·증착 등 공정별 화면), `detail/live.ts`(웨이퍼 실시간 목업)
- 포토·식각은 `pattern-dashboard` 하나를 함께 쓴다. 장비·가동 이력·생산량·불량 매수는 종합 현황과 같은 값이어야 한다. 불량 파레토에는 장비 필터가 없다. 크게 보여줄 항목은 `metrics.ts`의 `key`에서 고르고, 대표 그림은 포토가 Overlay 산점도, 식각이 식각 시간·EPD 비교다.
- 증착(`cvd`)·이온주입(`implant`)·금속 배선(`metal`)은 `film-dashboard` 하나를 함께 쓰고, 항목·소모품·결함 종류는 `metrics.ts`의 `FILMS`에서 정한다. 한 번에 한 단계만 보여주며, 주소에 단계가 없으면 첫 단계다. 단계 id는 다른 공정과 겹치면 안 된다.
- 증착·이온주입·CMP 장비와 실적은 종합 현황과 같은 값이어야 한다. CMP 장비는 `tools`에 `cmp` 공정으로, 처리 기록은 `metal` 공정으로 들어 있다. CVD 막 두께·면저항·연마율의 중심·σ는 `processes.ts`와 같아야 한다.
- 습식 식각(`wet`)은 `film-dashboard`를 쓰고 `FILMS.wet`에서 정한다. 장비 `WET-01·02`는 처리 기록이 `wet` 공정이며 종합 현황에는 넣지 않는다. 설비 항목과 기준값은 산화막을 BOE 용액으로 식각한다고 가정한 값이다(노션에는 없다). 언더컷 폭 = 식각률 × 담금 시간.
- EDS 수율은 양품 칩 ÷ 전체 칩이며 `run_bin_maps`(처리마다 대표 웨이퍼 한 장의 칩별 Bin)에서 계산한다. 다른 공정의 웨이퍼 매수 수율과 달라 종합 현황에는 넣지 않는다. Bin 번호와 칩 배치는 `metrics.ts`의 `BINS`, `DIES`에 있고 순서를 바꾸면 저장한 데이터와 어긋난다.
- 패키징 수율은 양품 패키지 ÷ 판정 패키지이며 처리마다 `PACKAGE_SAMPLE`개의 판정을 `run_bin_maps`에 저장한다. 단계별 Bin 이름은 `PACKAGING_STEPS`의 `bins`에 있고 순서를 바꾸면 저장한 데이터와 어긋난다(1번만 양품). 조립 수율 = 절단 × 접착·배선 × 성형, 누적 수율 = EDS(수선 후) × 조립 × 파이널 테스트. 종합 현황에는 넣지 않는다.
- 소모품 사용률은 `consumable` 측정값으로 저장하고 관리한계를 적용하지 않는다. 교체 시점은 최근 24시간 증가 속도로 추정한다.
- `prisma/schema.prisma`, `prisma/migrations/`, `prisma.config.ts`. 생성 코드 `app/_lib/generated/`는 커밋하지 않는다(`npx prisma generate`).
- DB 접속은 `app/_lib/prisma.ts`에서만 만든다. 단순 조회는 Prisma 모델 API, 집계는 `postgres.ts`의 `query()`(값은 반드시 바인딩).
- 공정 기준은 `app/_lib/processes.ts`, `app/_lib/detail/metrics.ts`에서만 수정한다. 현재 값은 임의 기본값이다(Cpk 규격 한계 = 중심 ±4σ 포함). 포토 CD와 식각 깊이의 중심·σ는 두 파일에서 같아야 한다.
- `scripts/db.mts`가 직접 불러오는 `app/_lib` 파일은 import 경로에 `.ts` 확장자를 붙인다.

### 데이터
- 새 테이블은 마이그레이션 SQL에 `ENABLE ROW LEVEL SECURITY`를 직접 넣는다. 빠지면 Supabase 공개 API로 노출될 수 있다. CHECK 제약도 SQL에 직접 적는다.
- 연결 문자열과 비밀번호는 `.env`에만 두고 출력하거나 커밋하지 않는다.
- 실제 데이터에는 목업 실적을 섞지 않는다. 실시간 목업은 시뮬레이션 데이터일 때만 돈다.
- 운영 환경에서 환경 변수가 없으면 가짜 데이터나 로그인 생략 대신 오류를 낸다.
- 데이터를 읽거나 바꾸기 직전에 `requireSession()`을 호출한다.
- 화면 데이터(`getDashboard`, `get*Detail`)는 `"use cache"`로 60초 저장한다. 로그인 검사는 캐시 함수 밖에서 하고, 데이터를 바꾸는 Server Action은 `updateTag(DASHBOARD_CACHE_TAG)`로 캐시를 비운다. 캐시는 서버 메모리에 있어 Vercel에서는 요청 사이에 남지 않을 수 있다.
- DB 재연결에 0.6초쯤 걸리므로 `prisma.ts`의 유휴 연결 시간(60초)을 줄이지 않는다.
- 웨이퍼의 장비별 실적(`toolBars`)과 `allTools`에는 단계·장비 필터를 적용하지 않는다. 장비를 골라도 같은 단계의 다른 장비를 함께 보여주기 때문이다.

### 화면 규칙
- 1280px 이상: 왼쪽 메뉴 + 본문 2/3 + 오른쪽 1/3(알람·장비 상태). 페이지는 스크롤하지 않고, 넘치는 카드만 내부 스크롤
- 카드에 빈 곳이 크게 남지 않게 한다. 여러 항목 비교는 막대, 항목이 적거나 구성비는 도넛
- 오른쪽 열은 알람 → 장비 상태 → 보조 카드 순서다. 보조 카드는 웨이퍼 최근 완료 Lot, 산화 산화로별 생산, 포토·식각 불량 파레토, 증착·이온주입·금속 배선·습식 식각 결함 유형, EDS 불량 Bin 파레토, 패키징 불량 유형 파레토이고 종합 현황에는 없다. 종합 현황과 웨이퍼 "전체 공정"은 전체 장비를, 나머지 화면은 그 공정의 장비만 보여준다. 왼쪽 카드와 같은 그리드 행을 써서 위아래 선을 맞춘다.
- 공정별 장비 카드는 가동률 원형, 현재 상태와 지속 시간, 상태 이력 띠를 보여준다. 2대 이하는 큰 카드(실적·Lot 진행률 포함), 그보다 많으면 두 칸짜리 작은 카드다.
- 증착·이온주입·금속 배선 화면은 단순하게 유지한다: 공통 첫 줄, 큰 애니메이션과 핵심 값 3~4개, 관리도 1개, 웨이퍼 분석, 장비와 소모품, 결함 유형.
- 공정 흐름 카드는 웨이퍼 "전체 공정"에서만 보인다. 세부 단계에서는 그 단계의 큰 애니메이션과 핵심 항목을 보여준다.
- 큰 애니메이션은 마지막 측정값, 장비 상태, Lot 진행률을 따른다. 진행률은 실시간 목업에만 있고, 없으면 작업을 반복해 보여준다. 과장하거나 예시로 그린 부분은 화면에 적는다.
- 애니메이션은 모든 공정 화면에 쓴다. 산화·포토·건식 식각은 첫 행 아래 왼쪽 카드의 첫 탭 "작업 모습"에 큰 그림과 핵심 값 3개를 둔다. 가동 중인 장비가 있을 때만 움직이고, "동작 줄이기" 설정에서는 멈춘다.
- 화면 모드는 `<html data-theme>`로 정하고 브라우저에 저장한다. 저장한 값이 없으면 기기 설정을 따른다.
- 모든 화면의 첫 줄은 `KpiRow`로 통일한다: 왼쪽 2/3에 KPI 카드 3개(수율, 장비 가동률, 미확인 알람), 오른쪽 1/3에 같은 높이의 실시간 알람. 생산량은 카드 오른쪽 위에 작게 적고 KPI 카드를 더 늘리지 않는다.
- 색만으로 상태를 구분하지 않고 아이콘이나 글자를 함께 쓴다
- 화면 확인 크기: 1280×720, 1440×800, 1920×1080, 390px 폭
- 메뉴에 `<details name>`을 쓰지 않는다. 로딩 화면의 메뉴와 겹쳐 하이드레이션 오류가 난다.
- 화면이 없는 공정 항목은 누를 수 없게 하고 "준비 중"으로 표시한다.
