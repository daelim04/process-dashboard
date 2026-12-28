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
- 테마 색에 `panel`, `warn`은 없다. `page`, `surface`, `ink`, `muted`, `grid`, `axis`, `line`, `accent`, `series-2`~`series-6`, `good`, `warning`, `critical`, `menu`를 쓴다. 밝은·어두운 화면 값을 함께 정의한다.
- DB는 Prisma 7 + Supabase PostgreSQL을 쓴다. 배포는 Vercel (README 참고). Prisma는 7.x를 유지한다. 버전 없이 설치하면 8.x가 들어온다.

### 명령
- `npm run dev` : `.env`에 `DATABASE_URL`이 없으면 시뮬레이션 데이터로, 로그인 없이 동작
- 작업 후 확인: `npx tsc --noEmit`, `npm run lint`, 브라우저에서 화면 확인
- `npm run db:migrate` : 스키마를 바꾼 뒤 마이그레이션 생성 / `npm run db:deploy` : 마이그레이션 적용
- `npm run db:seed` / `db:clear-seed` : DB의 샘플 데이터와 알람 확인 기록을 지우므로 실행 전에 물어볼 것

### 구조
- 화면: `/`(종합, `?process=`), `/wafer`(`?step=`, `?tool=`), `/oxidation`(`?method=`, `?tool=`), `/photo`(`?step=coat|expose|develop`, `?tool=`), `/etch`(`?tool=`). 공통 `?period=`
- `app/_components/`: `page-shell`(왼쪽 메뉴 + 본문), `side-menu`(8대 공정 메뉴), `panel`(카드·탭), `donut`, `line-chart`, `ui`(KPI `Stat`, 알람, 장비 목록)
- `app/_lib/`: `data.ts`(종합), `detail/data.ts`(웨이퍼·산화·포토·식각), `detail/live.ts`(웨이퍼 실시간 목업)
- 포토·식각은 `pattern-dashboard` 하나를 함께 쓴다. 장비·가동 이력·생산량·불량 매수는 종합 현황과 같은 값이어야 한다. 불량 파레토에는 장비 필터가 없다.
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

### 화면 규칙
- 1280px 이상: 왼쪽 메뉴 + 본문 2/3 + 오른쪽 1/3(알람·장비 상태). 페이지는 스크롤하지 않고, 넘치는 카드만 내부 스크롤
- 카드에 빈 곳이 크게 남지 않게 한다. 여러 항목 비교는 막대, 항목이 적거나 구성비는 도넛
- KPI 카드는 크게, 알람 영역은 화면의 1/3 폭 이내
- 색만으로 상태를 구분하지 않고 아이콘이나 글자를 함께 쓴다
- 화면 확인 크기: 1280×720, 1440×800, 1920×1080, 390px 폭
- 메뉴에 `<details name>`을 쓰지 않는다. 로딩 화면의 메뉴와 겹쳐 하이드레이션 오류가 난다.
- 화면이 없는 공정 항목은 누를 수 없게 하고 "준비 중"으로 표시한다.
