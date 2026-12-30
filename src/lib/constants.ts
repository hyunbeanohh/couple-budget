import type { AssetKind, Category, CategoryId, IncomeCategory, LedgerData, Payer, Transaction } from "./types";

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

/** 처음 보여 줄 수입 분류. 급여는 고정지출 탭에서 따로 체크하므로 넣지 않는다 */
const DEFAULT_INCOME_CATEGORIES: IncomeCategory[] = [
  { id: "side", name: "부수입", color: "#03B26C" },
  { id: "bonus", name: "보너스", color: "#FB8800" },
  { id: "interest", name: "이자·배당", color: "#18A5A5" },
  { id: "resale", name: "중고 판매", color: "#A234C7" },
];

/** 새 수입 분류에 붙이는 색. 아직 안 쓴 색부터 고른다 */
export const INCOME_COLORS = ["#F66570", "#3182F6", "#03B26C", "#FB8800", "#18A5A5", "#A234C7"];

export const NO_CATEGORY = { name: "분류 안 함", color: "#8B95A1" };

export const incomeCategories = (data: Pick<LedgerData, "incomeCats">): IncomeCategory[] =>
  data.incomeCats ?? DEFAULT_INCOME_CATEGORIES;

/** 내역 한 줄에 보여 줄 분류 이름, 한 글자, 색 */
export function txCategory(tx: Transaction, data: Pick<LedgerData, "incomeCats">): Pick<Category, "name" | "short" | "color"> {
  if (tx.type === "expense") return getCategory(tx.cat);
  const found = incomeCategories(data).find((c) => c.id === tx.incomeCat);
  return found ? { ...found, short: Array.from(found.name)[0] } : { name: "수입", short: "수", color: NO_CATEGORY.color };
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
