import type { CategoryId, LedgerData, MonthSummary, PastCheck, PeriodData, Person, Transaction } from "./types";
import { getPeriod, periodDays, type Period } from "./period";
import { incomeCategories, NO_CATEGORY } from "./constants";
import { md, toIso } from "./format";

const sum = <T>(list: T[], pick: (item: T) => number) =>
  list.reduce((total, item) => total + pick(item), 0);

export interface MonthTotals {
  /** 지난달에서 넘어온 돈 */
  opening: number;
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
 * - 지난달에서 넘어온 돈은 잔액에만 더하고 이번 달 수입으로는 세지 않는다.
 * - 개인(나만 보기) 지출은 용돈에서 이미 빠졌으므로 공동 계산에 넣지 않는다.
 * - 금액 변동 항목은 체크할 때 입력한 실제 금액을 쓴다.
 */
export function monthTotals(data: PeriodData): MonthTotals {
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
  const { opening } = data;
  return {
    opening,
    plan,
    received,
    fixedPaid,
    fixedUnpaid,
    sharedVar,
    planLeft: opening + plan - fixedPaid - sharedVar,
    nowLeft: opening + received - fixedPaid - sharedVar,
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

/** 이번 기간에 들어온 공동 수입의 분류별 합계. 큰 금액부터. 체크한 급여도 한 줄로 넣는다 */
export function incomeByCategory(data: LedgerData): { id: string; name: string; color: string; amount: number }[] {
  const shared = data.tx.filter((t) => t.vis === "shared" && t.type === "income");
  const cats = incomeCategories(data);
  const total = (list: Transaction[]) => sum(list, (t) => t.amount);
  return [
    { id: "salary", name: "급여", color: "#3182F6", amount: sum(data.incomes.filter((i) => i.received), (i) => i.amount) },
    ...cats.map((c) => ({ ...c, amount: total(shared.filter((t) => t.incomeCat === c.id)) })),
    { id: "none", ...NO_CATEGORY, amount: total(shared.filter((t) => !cats.some((c) => c.id === t.incomeCat))) },
  ].filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount);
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
export function monthlySeries(data: PeriodData, period: Period, viewer: Person): MonthSummary[] {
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
 * 이번 기간이 아닌 체크를 past로 옮긴다. 저장하기 전과 화면에 보여 주기 전에 똑같이 적용한다.
 * 시작일을 바꿔 지난 체크가 다시 이번 기간에 들어오면 되살린다.
 * 기존 v1 데이터에는 연도가 없는 M/D가 있어 이 기간에 실제로 지난 날짜만 인정한다.
 */
export function settleChecks(data: LedgerData, period: Period, today: Date): Pick<LedgerData, "incomes" | "fixed"> {
  const start = toIso(period.start);
  const end = toIso(period.end);
  const legacyDates = new Map(periodDays(period).filter((day) => day <= today).map((day) => [md(day), toIso(day)]));

  const roll = (checked: boolean, date: string | null | undefined, amount: number, past: PastCheck[] = [], by?: Person | null) => {
    const iso = checked && date ? (date.includes("/") ? legacyDates.get(date) : date) : undefined;
    if (iso && iso === date && iso >= start && iso <= end) return null;
    const list = iso ? [...past, { date: iso, amount, ...(by ? { by } : {}) }] : past;
    const index = list.findLastIndex((c) => c.date >= start && c.date <= end);
    if (!checked && index < 0) return null;
    return { now: list[index] as PastCheck | undefined, past: list.filter((_, i) => i !== index) };
  };

  return {
    incomes: data.incomes.map((i) => {
      const next = roll(i.received, i.recvDate, i.amount, i.past);
      return next ? { ...i, received: !!next.now, recvDate: next.now?.date ?? null, past: next.past } : i;
    }),
    fixed: data.fixed.map((f) => {
      const next = roll(f.paid, f.paidOn, f.actual ?? f.amount, f.past, f.paidBy);
      if (!next) return f;
      const { now, past } = next;
      return {
        ...f,
        paid: !!now,
        paidOn: now?.date ?? null,
        paidBy: now?.by ?? null,
        actual: now && now.amount !== f.amount ? now.amount : null,
        past,
      };
    }),
  };
}

/** 공동 수입·지출을 날짜로 모은다. 체크한 급여와 고정지출은 체크한 날로 센다. */
function sharedFlows(data: LedgerData) {
  const flows = data.tx
    .filter((t) => t.vis === "shared")
    .map((t) => ({ date: t.date, inc: t.type === "income" ? t.amount : 0, exp: t.type === "expense" ? t.amount : 0 }));
  for (const i of data.incomes) {
    for (const c of i.past ?? []) flows.push({ date: c.date, inc: c.amount, exp: 0 });
    if (i.received && i.recvDate) flows.push({ date: i.recvDate, inc: i.amount, exp: 0 });
  }
  for (const f of data.fixed) {
    for (const c of f.past ?? []) flows.push({ date: c.date, inc: 0, exp: c.amount });
    if (f.paid && f.paidOn) flows.push({ date: f.paidOn, inc: 0, exp: f.actual ?? f.amount });
  }
  return flows;
}

/** 통계에 보여 줄 지난달 수 */
const PAST_MONTHS = 5;

/**
 * 저장본은 그대로 두고 이번 기간의 거래와 체크만 보여 준다.
 * 넘어온 돈과 지난달 요약은 저장하지 않고 기록에서 매번 구한다. 다른 기기의 기록이 늦게 올라와도 맞는다.
 */
export function ledgerForPeriod(data: LedgerData, period: Period, today: Date): PeriodData {
  const start = toIso(period.start);
  const end = toIso(period.end);
  const settled = { ...data, ...settleChecks(data, period, today) };
  const flows = sharedFlows(settled);
  const between = (from: string, to: string) => {
    const list = flows.filter((f) => f.date >= from && f.date <= to);
    return { inc: sum(list, (f) => f.inc), exp: sum(list, (f) => f.exp) };
  };

  const first = flows.reduce((min, f) => (f.date < min ? f.date : min), start);
  const months: MonthSummary[] = [];
  for (let p = period; months.length < PAST_MONTHS; ) {
    p = getPeriod(new Date(p.start.getFullYear(), p.start.getMonth(), p.start.getDate() - 1), data.startDay);
    if (toIso(p.end) < first) break;
    months.unshift({ label: p.label, ...between(toIso(p.start), toIso(p.end)) });
  }

  const view: PeriodData = {
    ...settled,
    tx: data.tx.filter((t) => t.date >= start && t.date <= end),
    fixed: settled.fixed.filter((f) => !f.endsOn || f.endsOn >= start),
    history: [...data.history.filter((h) => !months.some((m) => m.label === h.label)), ...months].slice(-PAST_MONTHS),
    opening: 0,
  };
  // 전체 기록으로 구한 잔액에서 이번 기간에 보이는 몫을 빼면 넘어온 돈이다
  const total = between(data.carry?.start ?? "", end);
  view.opening = (data.carry?.amount ?? 0) + total.inc - total.exp - monthTotals(view).nowLeft;
  return view;
}

/**
 * 그 날짜가 들어 있는 기간의 화면용 데이터.
 * 지난 기간에서 체크하지 않은 급여와 고정지출은 그때 없던 항목일 수 있어 뺀다.
 */
export function ledgerOn(date: Date, data: LedgerData, today: Date): { period: Period; data: PeriodData } {
  const period = getPeriod(date, data.startDay);
  const view = ledgerForPeriod(data, period, today);
  if (period.end >= today) return { period, data: view };
  return { period, data: { ...view, incomes: view.incomes.filter((i) => i.received), fixed: view.fixed.filter((f) => f.paid) } };
}

/** 지금 실제로 남은 돈이 amount가 되도록 시작 금액을 거꾸로 구한다 */
export function carryFor(amount: number, data: LedgerData, period: Period, today: Date): LedgerData["carry"] {
  const view = ledgerForPeriod(data, period, today);
  return { start: toIso(period.start), amount: amount - (monthTotals(view).nowLeft - view.opening) };
}
