import type { AssetKind, Category, CategoryId, Payer } from "./types";

/** 분류 색은 TDS 팔레트에서 골랐다 (docs/기획서.md 7-1장) */
export const CATEGORIES: Category[] = [
  { id: "food", name: "식비", short: "식", color: "#3182F6" }, // blue500
  { id: "eat", name: "외식·배달", short: "외", color: "#FB8800" }, // orange600
  { id: "home", name: "생활용품", short: "생", color: "#A234C7" }, // purple500
  { id: "car", name: "교통·차량", short: "교", color: "#18A5A5" }, // teal500
  { id: "med", name: "의료", short: "의", color: "#F66570" }, // red400
  { id: "gift", name: "경조사·선물", short: "경", color: "#03B26C" }, // green500
  { id: "etc", name: "기타", short: "기", color: "#8B95A1" }, // grey500
];

export function getCategory(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export const WHO: Record<Payer, string> = {
  me: "남편",
  wife: "아내",
  joint: "공동",
};

export const ASSET_GROUPS: { kind: AssetKind; label: string }[] = [
  { kind: "cash", label: "예금·현금" },
  { kind: "saving", label: "적금·청약" },
  { kind: "etc", label: "기타 자산" },
  { kind: "loan", label: "대출" },
];

/** 홈 화면 예산 카드에 보여줄 분류 */
export const HOME_BUDGET_CATEGORIES: CategoryId[] = ["food", "eat", "home", "car"];

export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
