# 또부가(가칭)

부부가 함께 쓰는 가계부. 웹과 모바일 반응형(PWA)으로 만든다.

## 주요 기능 (계획)

- 급여 입력 (사람별 급여일), 급여일 기준 한 달 단위로 계산 (예: 25일 ~ 다음 달 24일)
- 고정지출 추가·삭제와 매달 납부 체크, 체크하면 남은 돈에서 차감
- 변동지출 빠른 입력, 개인 지출은 "나만 보기"로 비공개
- 월별 수입·지출 그래프, 분류별 예산, 공동 저축 목표
- 순자산 요약, 주식 보유 종목 (토스증권 연동은 보류, 1차는 직접 입력)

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
npm install
npm run dev
```

[http://localhost:3000](http://localhost:3000) 에서 확인한다.

## 폴더 구조

```
src/
  app/          라우트 (App Router)
  styles/       디자인 토큰
docs/           기획서, 화면 시안
```
