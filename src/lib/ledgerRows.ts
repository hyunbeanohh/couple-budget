import { stockTotals } from "./calc";
import { createSampleData } from "./sample";
import type { Asset, Budgets, FixedExpense, Goal, Income, LedgerData, NotifSettings, Payer, Person, Stock, Transaction, Visibility } from "./types";

/** DB의 ledger_items 한 줄. 권한은 owner와 vis로만 판단한다 (supabase/schema.sql) */
export interface Row {
  kind: "income" | "fixed" | "tx" | "goal" | "asset" | "stock" | "setting";
  id: string;
  owner: Payer;
  vis: Visibility;
  data: Record<string, unknown>;
}

export interface RowChanges {
  upserts: Row[];
  deletes: Pick<Row, "kind" | "id">[];
}

const NO_BUDGETS: Budgets = { food: 0, eat: 0, home: 0, car: 0, med: 0, gift: 0, etc: 0 };
const DEFAULT_NOTIF: NotifSettings = { due: true, salary: true, budget: true, partner: false };

export function createEmptyData(): LedgerData {
  return {
    version: 1,
    startDay: 1,
    incomes: [
      { id: "salary-me", owner: "me", name: "남편 급여", amount: 0, day: 25, received: false },
      { id: "salary-wife", owner: "wife", name: "아내 급여", amount: 0, day: 25, received: false },
    ],
    fixed: [],
    tx: [],
    budgets: { ...NO_BUDGETS },
    goals: [],
    assets: [],
    stocks: [],
    history: [],
    notif: { ...DEFAULT_NOTIF },
    stockShare: false,
  };
}

const keyOf = (r: Pick<Row, "kind" | "id">) => `${r.kind}/${r.id}`;
const settingIds = (role: Person) => ["startDay", "carry", "budgets", "incomeCats", "history", "stockShare", `notif-${role}`];

/** 화면 데이터를 DB 줄로 바꾼다. 상대의 비공개 항목은 저장할 권한이 없으므로 뺀다. */
export function toRows(d: LedgerData, role: Person): Row[] {
  const row = (kind: Row["kind"], id: string, owner: Payer, vis: Visibility, data: object): Row =>
    ({ kind, id, owner, vis, data: data as Record<string, unknown> });
  const total = role === "me" ? (d.stockShare ? stockTotals(d).evaluation : null) : d.stockTotal ?? null;
  return [
    ...d.incomes.map(({ id, owner, ...data }) => row("income", id, owner, "shared", data)),
    ...d.fixed.map(({ id, ...data }) => row("fixed", id, "joint", "shared", data)),
    ...d.tx.map(({ id, owner, vis, ...data }) => row("tx", id, owner, vis, data)),
    ...d.goals.map(({ id, ...data }) => row("goal", id, "joint", "shared", data)),
    ...d.assets.map(({ id, owner, vis, ...data }) => row("asset", id, owner, vis, data)),
    ...d.stocks.map(({ id, ...data }) => row("stock", id, "me", "private", data)),
    row("setting", "startDay", "joint", "shared", { value: d.startDay }),
    ...(d.carry ? [row("setting", "carry", "joint", "shared", d.carry)] : []),
    row("setting", "budgets", "joint", "shared", d.budgets),
    ...(d.incomeCats ? [row("setting", "incomeCats", "joint", "shared", { list: d.incomeCats })] : []),
    row("setting", "history", "joint", "shared", { months: d.history }),
    row("setting", "stockShare", "joint", "shared", { on: d.stockShare, total }),
    row("setting", `notif-${role}`, role, "private", d.notif),
  ].filter((r) => r.vis === "shared" || r.owner === role);
}

/** 이 버전이 아는 줄만 다룬다. 모르는 줄을 지운 것으로 착각하지 않기 위해서다. */
export function knownRows(rows: Row[], role: Person): Row[] {
  const settings = settingIds(role);
  const kinds = ["income", "fixed", "tx", "goal", "asset", "stock"];
  return rows.filter((r) => (r.kind === "setting" ? settings.includes(r.id) : kinds.includes(r.kind)));
}

export function fromRows(rows: Row[], role: Person): LedgerData {
  // 화면 타입에 있는 권한 값(owner, vis)만 다시 붙인다
  const pick = <T>(kind: Row["kind"], ...extra: ("owner" | "vis")[]) =>
    rows
      .filter((r) => r.kind === kind)
      .map((r) => ({ ...r.data, id: r.id, ...Object.fromEntries(extra.map((k) => [k, r[k]])) }) as T);
  const setting = (id: string) => rows.find((r) => r.kind === "setting" && r.id === id)?.data;
  const share = setting("stockShare") as { on?: boolean; total?: number | null } | undefined;
  return {
    version: 1,
    startDay: (setting("startDay") as { value?: number } | undefined)?.value ?? 1,
    carry: setting("carry") as LedgerData["carry"],
    incomes: pick<Income>("income", "owner"),
    fixed: pick<FixedExpense>("fixed"),
    tx: pick<Transaction>("tx", "owner", "vis"),
    goals: pick<Goal>("goal"),
    assets: pick<Asset>("asset", "owner", "vis"),
    stocks: pick<Stock>("stock"),
    budgets: { ...NO_BUDGETS, ...setting("budgets") },
    incomeCats: (setting("incomeCats") as { list?: LedgerData["incomeCats"] } | undefined)?.list,
    history: (setting("history") as { months?: LedgerData["history"] } | undefined)?.months ?? [],
    notif: { ...DEFAULT_NOTIF, ...setting(`notif-${role}`) },
    stockShare: share?.on ?? false,
    stockTotal: share?.total ?? null,
  };
}

/** jsonb는 키 순서를 바꾸므로 정렬해서 비교한다 */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );
}

const same = (a: Row, b: Row) => a.owner === b.owner && a.vis === b.vis && canonical(a.data) === canonical(b.data);

export function diffRows(before: Row[], after: Row[]): RowChanges {
  const old = new Map(before.map((r) => [keyOf(r), r]));
  const keys = new Set(after.map(keyOf));
  return {
    upserts: after.filter((r) => {
      const prev = old.get(keyOf(r));
      return !prev || !same(prev, r);
    }),
    deletes: before.filter((r) => !keys.has(keyOf(r))).map(({ kind, id }) => ({ kind, id })),
  };
}

export function applyChanges(rows: Row[], changes: RowChanges): Row[] {
  const next = new Map(rows.map((r) => [keyOf(r), r]));
  for (const r of changes.deletes) next.delete(keyOf(r));
  for (const r of changes.upserts) next.set(keyOf(r), r);
  return [...next.values()];
}

export const countChanges = (c: RowChanges) => c.upserts.length + c.deletes.length;

/** 백업 파일이나 이 브라우저의 기록을 새 가계부의 첫 데이터로 바꾼다 */
export function prepareImport(value: unknown, role: Person): { data: LedgerData; skipped: number } | null {
  const raw = (value && typeof value === "object" && "data" in value ? value.data : value) as Partial<LedgerData> | null;
  const lists = ["incomes", "fixed", "tx", "goals", "assets", "stocks", "history"] as const;
  if (!raw || raw.version !== 1 || !lists.every((k) => Array.isArray(raw[k]))) return null;
  const source = { ...createEmptyData(), ...raw } as LedgerData;
  const mine = <T extends { owner: Payer; vis: Visibility }>(items: T[]) =>
    items.filter((i) => i.vis === "shared" || i.owner === role);
  const data: LedgerData = {
    ...source,
    tx: mine(source.tx),
    assets: mine(source.assets),
    stocks: role === "me" ? source.stocks : [],
    // 예시로 넣어 둔 지난달 그래프는 실제 기록이 아니므로 가져오지 않는다
    history: canonical(source.history) === canonical(createSampleData().history) ? [] : source.history,
  };
  const count = (d: LedgerData) => d.tx.length + d.assets.length + d.stocks.length;
  return { data, skipped: count(source) - count(data) };
}
