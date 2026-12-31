# 똔똔 가계부

> **개발 중인 프로젝트입니다.** 두 사람이 각자 로그인해 같은 가계부를 함께 쓰거나, 로그인 없이 브라우저에 저장하는 시연 모드로 실행할 수 있습니다.

![똔똔 가계부: 부부가 함께 쓰는 가계부](docs/images/cover.jpg)

매월 1일부터 말일까지를 한 달로 보고, 남은 돈을 다음 달로 넘기는 부부 가계부입니다. 한 달 시작일은 설정에서 바꿀 수 있습니다. 시연 모드에서 처음 표시되는 금액, 날짜, 항목과 종목은 모두 예시입니다.

## 구현된 화면

- `/`: 지금 쓸 수 있는 돈, 먼저 확인할 급여·납부 3건, 이번 달 쓴 돈과 예산 비율, 최근 지출 3건
- `/fixed`: 급여 입금 확인, 고정지출 편집과 납부 체크. 매달 금액이 다른 항목은 실제 납부액 입력
- `/transactions`: 지출·수입 입력, 날짜별 목록·캘린더, 지난달 보기, 공동·개인 필터
- `/stats`: 월별 수입·지출, 저축률, 공동 변동지출과 들어온 수입의 분류별 비중
- `/assets`: 예금·적금·기타 자산·대출 편집, 순자산 추이, 공동 목표 진행률, 주식 보유 수량·가격 직접 입력
- `/settings`: 급여·수입 분류·기간·예산·목표와 화면 환경 설정, 예시 데이터 초기화

## 데이터와 공개 범위

- **함께 쓰기 모드**: 기록을 Supabase DB에 저장합니다. ‘나만 보기’ 항목과 주식 종목은 DB의 행 단위 권한(RLS)으로 막아 배우자의 기기로 전송되지 않습니다. 인터넷이 끊기면 변경을 기기에 보관했다가 다시 연결될 때 저장하고, 배우자의 변경은 20초 안에 반영합니다. 같은 항목을 동시에 고치면 나중에 저장한 값이 남습니다.
- **시연 모드**: 입력값을 현재 브라우저의 `localStorage`에 저장합니다. 같은 브라우저에서 보는 사람을 바꾸는 것은 시연용 필터이지 로그인이나 접근 제어가 아닙니다. 공용 기기에 실제 금융정보를 입력하지 마세요.
- 상대방의 개인 항목은 화면과 공동 합계에서 제외합니다. 주식은 공유를 켜더라도 상대 화면에는 평가액 합계만 표시합니다.
- 카드로 결제한 금액을 변동지출로 기록했다면 카드 대금을 다시 고정지출로 등록하지 마세요.
- 서버 자동 백업, 증권사 연동, 실제 알림 발송, 월말 순자산 기록은 아직 지원하지 않습니다. 시연 모드에서 처음 보이는 지난달 그래프는 예시입니다.

## 기획 자료

자세한 내용은 [docs/기획서.md](docs/기획서.md), 화면 시안은 [docs/prototype.html](docs/prototype.html)을 내려받아 브라우저로 열어서 확인한다.

## 화면 미리보기

> 디자인 시안(`docs/prototype.html`)을 캡처한 샘플이다. 화면의 금액, 항목, 종목은 모두 예시 데이터다.

### 웹

![웹 홈](docs/images/web-home.png)

| 통계 | 자산 |
|---|---|
| ![웹 통계](docs/images/web-stats.png) | ![웹 자산](docs/images/web-assets.png) |

### 모바일

| 홈 | 고정지출 | 내역 | 다크 모드 |
|---|---|---|---|
| <img src="docs/images/mobile-home.png" width="200" alt="모바일 홈"> | <img src="docs/images/mobile-fixed.png" width="200" alt="모바일 고정지출"> | <img src="docs/images/mobile-list.png" width="200" alt="모바일 내역"> | <img src="docs/images/mobile-home-dark.png" width="200" alt="모바일 다크 모드"> |

## 개발 환경

- Next.js 16 (App Router, TypeScript, ESLint, `src/` 폴더, `@/*` 경로 별칭)
- 색상: 토스 디자인 시스템(TDS) 공개 팔레트 기반 토큰 `src/styles/tokens.css`

## 시작하기

```bash
npm ci
npm run dev
```

[http://localhost:3000](http://localhost:3000)에서 확인합니다. 정적 검사는 `npx tsc --noEmit`과 `npm run lint`, 배포용 빌드는 `npm run build`로 실행합니다.

## 함께 쓰기 설정

1. [Supabase](https://supabase.com)에서 서울 리전 프로젝트를 만들고 SQL Editor에서 [`supabase/schema.sql`](supabase/schema.sql)을 한 번 실행합니다.
2. Authentication에서 이메일 로그인을 켜고 Confirm email을 끕니다. 기본 메일 발송은 가족 주소로 보내지 못합니다.
3. 아래 두 값을 로컬에서는 `.env.local`, 배포에서는 Vercel 환경 변수에 넣고 다시 빌드합니다. 비밀 키(`sb_secret_…`, `service_role`)는 쓰지 않습니다.

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://프로젝트.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

4. 한 사람이 가입해 가계부를 만들고, 설정에서 만든 초대 코드로 배우자가 들어옵니다. 쓰던 기록은 설정의 전체 백업 파일로 가져올 수 있습니다.
5. 카카오 로그인을 쓰려면 [카카오 디벨로퍼스](https://developers.kakao.com) 앱에서 카카오 로그인과 OpenID Connect를 켭니다. Supabase에서 New Provider를 눌러 식별자 `custom:kakao`, Issuer `https://kauth.kakao.com`, Scopes `openid`로 등록하고 Allow users without email을 켭니다. Supabase가 보여 주는 Callback URL을 카카오 앱의 Redirect URI에 넣습니다. 기본 Kakao 연동은 비즈 앱에만 허용되는 이메일 동의를 요구하므로 쓰지 않습니다. Client Secret은 Supabase에만 저장합니다.
   URL Configuration의 Redirect URLs에 앱 주소를 넣고, 이메일 계정에 카카오를 연결할 수 있게 Allow manual linking을 켭니다.
6. 설정의 회원 탈퇴는 계정과 내 기록을 바로 지웁니다. 배우자가 연결돼 있으면 함께 보는 기록은 배우자 가계부에 남습니다.
7. 설정의 연결 끊기는 누가 누르든 나중에 들어온 사람을 내보냅니다. 함께 보던 기록은 남고, 나간 사람의 비공개 기록은 보관했다가 본인이 다시 연결할 때 돌려줍니다. 이전 버전의 `schema.sql`로 만든 DB라면 `supabase/migrations/`의 파일을 한 번 실행합니다.
8. 두 사람이 모두 들어오면 Supabase에서 새 가입(Allow new users to sign up)을 끕니다.

화면 서버는 데이터를 갖지 않으므로 같은 값으로 다른 서버에서 빌드해도 가계부가 그대로 이어집니다. 오라클 서버로 옮기는 방법은 [deploy/oci/README.md](deploy/oci/README.md)에 있습니다.

## 폴더 구조

```
src/
  app/          라우트 (App Router)
  components/   공통 화면 요소·입력 시트·차트
  lib/          도메인 타입·계산식·기간·예시 데이터
  store/        상태 관리와 브라우저 저장소
  styles/       디자인 토큰과 반응형 스타일
docs/           기획서, 화면 시안
supabase/       DB 테이블과 권한 규칙
deploy/oci/     오라클 서버용 Docker 설정
```
