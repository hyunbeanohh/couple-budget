# 똔똔 가계부

> **개발 중인 프로젝트입니다.** 지금은 로그인 없이 브라우저에 저장하는 시연 버전이고, 두 사람이 각자 로그인해 같은 가계부를 함께 쓰는 기능을 만들고 있습니다.

![똔똔 가계부: 부부가 함께 쓰는 가계부](docs/images/cover.jpg)

급여일부터 다음 급여일 전날까지를 한 달로 보는 부부 가계부입니다. 지금은 로그인 없이 브라우저에서 실행하는 반응형 시연 앱입니다. 처음 표시되는 금액, 날짜, 항목과 종목은 모두 예시입니다.

## 구현된 화면

- `/`: 계획 잔액과 지금 쓸 수 있는 돈, 급여 입금 확인, 납부 예정 항목
- `/fixed`: 고정지출 편집과 납부 체크. 매달 금액이 다른 항목은 실제 납부액 입력
- `/transactions`: 지출·수입 입력, 날짜별 목록·캘린더, 공동·개인 필터
- `/stats`: 월별 수입·지출, 저축률, 공동 변동지출의 분류별 비중
- `/assets`: 예금·적금·기타 자산·대출 편집, 순자산 추이, 주식 보유 수량·가격 직접 입력
- `/settings`: 급여·기간·예산·목표와 화면 환경 설정, 예시 데이터 초기화

## 데이터와 공개 범위

- 입력값은 현재 브라우저의 `localStorage`에 저장합니다. 같은 브라우저에서 보는 사람을 바꾸는 것은 시연용 필터이지 로그인이나 접근 제어가 아닙니다. 공용 기기에 실제 금융정보를 입력하지 마세요.
- 상대방의 개인 항목은 화면과 공동 합계에서 제외합니다. 주식은 공유를 켜더라도 상대 화면에는 평가액 합계만 표시합니다.
- 카드로 결제한 금액을 변동지출로 기록했다면 카드 대금을 다시 고정지출로 등록하지 마세요.
- 서버 백업, 기기 간 동기화, 증권사 연동, 실제 알림 발송, 월 마감·자동 이월은 아직 지원하지 않습니다. 월별 그래프의 과거 기록은 예시입니다.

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

## 폴더 구조

```
src/
  app/          라우트 (App Router)
  components/   공통 화면 요소·입력 시트·차트
  lib/          도메인 타입·계산식·기간·예시 데이터
  store/        상태 관리와 브라우저 저장소
  styles/       디자인 토큰과 반응형 스타일
docs/           기획서, 화면 시안
```
