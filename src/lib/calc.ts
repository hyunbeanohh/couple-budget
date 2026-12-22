import type { CategoryId, LedgerData, MonthSummary, Person, Transaction } from "./types";
import { periodDays, type Period } from "./period";
import { md, toIso } from "./format";

const sum = <T>(list: T[], pick: (item: T) => number) =>
  list.reduce((total, item) => total + pick(item), 0);

export interface MonthTotals {
  /** 이번 기간 수입 계획 (급여 + 공동 수입) */
  plan: number;
  /** 입금 체크된 수입 */
  received: number;
  fixedPaid: number;
  fixedUnpaid: number;
  /** 공동 변동지출 */
  sharedVar: number;
  /** 이번 달 남은 돈 (계획) */
  planLeft: number;
  /** 현재 남은 돈. 아직 안 낸 고정비를 빼면 홈의 ‘지금 쓸 수 있는 돈’이 된다 */
  nowLeft: number;
}

/**
 * 남은 돈 계산 (docs/기획서.md 4장)
 * - 개인(나만 보기) 지출은 용돈에서 이미 빠졌으므로 공동 계산에 넣지 않는다.
 * - 금액 변동 항목은 체크할 때 입력한 실제 금액을 쓴다.
 */
export function monthTotals(data: LedgerData): MonthTotals {
  const salaryPlan = sum(data.incomes, (i) => i.amount);
  const salaryReceived = sum(
    data.incomes.filter((i) => i.received),
    (i) => i.amount,
  );
  const sharedIncome = sum(
    data.tx.filter((t) => t.vis === "shared" && t.type === "income"),
    (t) => t.amount,
  );
  const fixedPaid = sum(
    data.fixed.filter((f) => f.paid),
    (f) => f.actual ?? f.amount,
  );
  const fixedUnpaid = sum(
    data.fixed.filter((f) => !f.paid),
    (f) => f.amount,
  );
  const sharedVar = sum(
    data.tx.filter((t) => t.vis === "shared" && t.type === "expense"),
    (t) => t.amount,
  );
  const plan = salaryPlan + sharedIncome;
  const received = salaryReceived + sharedIncome;
  return {
    plan,
    received,
    fixedPaid,
    fixedUnpaid,
    sharedVar,
    planLeft: plan - fixedPaid - sharedVar,
    nowLeft: received - fixedPaid - sharedVar,
  };
}

/** 지금 보는 사람에게 보이는 내역 (상대의 "나만 보기"는 제외) */
export function visibleTransactions(data: LedgerData, viewer: Person): Transaction[] {
  return data.tx.filter((t) => t.vis === "shared" || t.owner === viewer);
}

/** 공동 변동지출의 분류별 합계 */
export function spendingByCategory(data: LedgerData): Partial<Record<CategoryId, number>> {
  const result: Partial<Record<CategoryId, number>> = {};
  for (const t of data.tx) {
    if (t.vis !== "shared" || t.type !== "expense") continue;
    result[t.cat] = (result[t.cat] ?? 0) + t.amount;
  }
  return result;
}

export interface StockTotals {
  evaluation: number;
  purchase: number;
  profit: number;
  rate: number;
}

export function stockTotals(data: LedgerData): StockTotals {
  // 아내 계정에는 종목 없이 공개한 합계만 온다
  const evaluation = data.stocks.length ? sum(data.stocks, (s) => s.qty * s.price) : data.stockTotal ?? 0;
  const purchase = sum(data.stocks, (s) => s.qty * s.avg);
  const profit = evaluation - purchase;
  return { evaluation, purchase, profit, rate: purchase ? profit / purchase : 0 };
}

export interface NetWorth {
  /** 둘 다 보는 공개 기준 */
  shared: number;
  /** 내 비공개 자산까지 더한 값 */
  mine: number;
}

export function netWorth(data: LedgerData, viewer: Person): NetWorth {
  const stocks = stockTotals(data).evaluation;
  const value = (kind: string, amount: number) => (kind === "loan" ? -amount : amount);
  const shared =
    sum(
      data.assets.filter((a) => a.vis === "shared"),
      (a) => value(a.kind, a.amount),
    ) + (data.stockShare ? stocks : 0);
  const privateMine = sum(
    data.assets.filter((a) => a.vis === "private" && a.owner === viewer),
    (a) => value(a.kind, a.amount),
  );
  // 주식은 남편 계좌. 공개하지 않았으면 남편 화면에서만 더한다.
  const privateStocks = viewer === "me" && !data.stockShare ? stocks : 0;
  return { shared, mine: shared + privateMine + privateStocks };
}

/** 지난 달 기록 + 진행 중인 이번 달 */
export function monthlySeries(data: LedgerData, period: Period, viewer: Person): MonthSummary[] {
  const totals = monthTotals(data);
  return [
    ...data.history,
    {
      label: period.label,
      inc: totals.plan,
      exp: totals.fixedPaid + totals.sharedVar,
      nw: netWorth(data, viewer).shared,
      current: true,
    },
  ];
}

/** 저축률 = (수입 - 지출) / 수입, 0 미만은 0 */
export function savingRate(m: MonthSummary): number {
  return m.inc ? Math.max(0, (m.inc - m.exp) / m.inc) : 0;
}

/**
 * 저장본은 그대로 두고 현재 급여 주기에 해당하는 거래와 체크만 보여 준다.
 * 기존 v1 데이터에는 연도가 없는 M/D가 있어 이 기간에 실제로 지난 날짜만 인정한다.
 * 새 체크는 YYYY-MM-DD를 저장하므로 다음 해에 같은 체크가 되살아나지 않는다.
 */
export function ledgerForPeriod(data: LedgerData, period: Period, today: Date): LedgerData {
  const start = toIso(period.start);
  const end = toIso(period.end);
  const legacyDates = new Set(periodDays(period).filter(day => day <= today).map(md));
  const inPeriod = (date?: string | null) =>
    !!date && (date.includes("/") ? legacyDates.has(date) : date >= start && date <= end);

  return {
    ...data,
    tx: data.tx.filter(t => inPeriod(t.date)),
    incomes: data.incomes.map(i => i.received && !inPeriod(i.recvDate)
      ? { ...i, received: false, recvDate: null } : i),
    fixed: data.fixed.map(f => f.paid && !inPeriod(f.paidOn)
      ? { ...f, paid: false, paidOn: null, paidBy: null, actual: null } : f),
  };
}
