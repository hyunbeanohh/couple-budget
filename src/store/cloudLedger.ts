import { applyChanges, countChanges, diffRows, fromRows, knownRows, toRows, type Row, type RowChanges } from "@/lib/ledgerRows";
import { api, ApiError } from "@/lib/supabase";
import type { LedgerData, Person } from "@/lib/types";

export interface Membership {
  householdId: string;
  role: Person;
  /** 배우자까지 연결됐는지 */
  paired: boolean;
  /** 먼저 들어온 쪽인지 */
  first: boolean;
}

interface Cache {
  member: Membership;
  /** 마지막으로 서버에서 받은 줄 */
  base: Row[];
  /** 화면 데이터. base와 다른 만큼이 아직 저장하지 못한 변경이다. */
  data: LedgerData;
}

export interface CloudState {
  member: Membership;
  data: LedgerData | null;
  status: "syncing" | "saved" | "offline";
  /** 아직 서버에 저장하지 못한 변경 수 */
  pending: number;
  /** 권한 문제로 서버가 받지 않은 변경 수 */
  rejected: number;
}

const POLL_MS = 20_000;
const PAGE = 1000;
const cacheKey = (userId: string) => `ttobuga-cloud-${userId}`;

function readCache(userId: string): Cache | null {
  try {
    return JSON.parse(window.localStorage.getItem(cacheKey(userId)) ?? "null") as Cache | null;
  } catch {
    return null;
  }
}

function writeCache(userId: string, cache: Cache) {
  try {
    window.localStorage.setItem(cacheKey(userId), JSON.stringify(cache));
  } catch {
    // 저장 공간이 없으면 화면에만 들고 있는다
  }
}

/** 새 가구의 첫 데이터를 저장 대기 상태로 둔다. 중간에 끊겨도 다음에 이어서 올린다. */
export function seedCache(userId: string, member: Membership, data: LedgerData) {
  writeCache(userId, { member, base: [], data });
}

/** 이 기기에 남은 가계부 사본을 지우고, 있었는지 알려 준다 */
export function dropCache(userId: string): boolean {
  const had = !!readCache(userId);
  window.localStorage.removeItem(cacheKey(userId));
  return had;
}

async function fetchMembership(userId: string): Promise<Membership | null> {
  const rows = await api<{ household_id: string; user_id: string; role: Person; joined_at: string }[]>(
    "household_members?select=household_id,user_id,role,joined_at",
  );
  const mine = rows.find((r) => r.user_id === userId);
  if (!mine) return null;
  const first = rows.every((r) => Date.parse(r.joined_at) >= Date.parse(mine.joined_at));
  return { householdId: mine.household_id, role: mine.role, paired: rows.length > 1, first };
}

/** 이 기기에 남은 사본의 가구. 앱을 다시 열 때 서버를 기다리지 않고 바로 보여 주는 데 쓴다. */
export const cachedMembership = (userId: string): Membership | undefined => readCache(userId)?.member;

/** 연결된 가구가 없으면 null. 인터넷이 끊겼으면 마지막으로 받은 정보를 쓴다. */
export async function loadMembership(userId: string): Promise<Membership | null> {
  try {
    return await fetchMembership(userId);
  } catch (e) {
    const cache = readCache(userId);
    if (cache && !(e instanceof ApiError && e.status === 401)) return cache.member;
    throw e;
  }
}

async function fetchRows(): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const page = await api<Row[]>(
      `ledger_items?select=kind,id,owner,vis,data&order=created_at,kind,id&limit=${PAGE}&offset=${rows.length}`,
    );
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

/** 다시 보내도 받아 주지 않을 요청인지 (권한, 잘못된 값) */
const isRejected = (e: unknown) =>
  e instanceof ApiError && e.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status);

/** 바뀐 줄만 올리고, 서버가 거절한 줄 수를 돌려준다 */
async function pushChanges(householdId: string, changes: RowChanges): Promise<number> {
  const upsert = (rows: Row[]) =>
    api("ledger_items?on_conflict=household_id,kind,id", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: rows.map((r) => ({ ...r, household_id: householdId })),
    });
  let rejected = 0;
  for (let i = 0; i < changes.upserts.length; i += 200) {
    const batch = changes.upserts.slice(i, i + 200);
    try {
      await upsert(batch);
    } catch (e) {
      if (!isRejected(e)) throw e;
      // 한 줄 때문에 나머지까지 버리지 않도록 하나씩 다시 보낸다
      for (const row of batch) {
        try {
          await upsert([row]);
        } catch (single) {
          if (!isRejected(single)) throw single;
          rejected += 1;
        }
      }
    }
  }
  for (const { kind, id } of changes.deletes) {
    await api(`ledger_items?household_id=eq.${householdId}&kind=eq.${kind}&id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      prefer: "return=minimal",
    });
  }
  return rejected;
}

/** 두 사람이 함께 쓰는 가계부. 화면은 바로 바꾸고 저장은 뒤에서 한다. */
export class CloudLedger {
  private base: Row[];
  private state: CloudState;
  private listeners = new Set<() => void>();
  private active = false;
  private running = false;
  private again = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly userId: string,
    member: Membership,
    /** 가구 연결이 바뀌었을 때 처음부터 다시 확인한다 */
    private readonly onMemberChange: () => void,
  ) {
    const cache = readCache(userId);
    const usable = cache?.member.householdId === member.householdId && cache.member.role === member.role ? cache : null;
    this.base = usable?.base ?? [];
    this.state = { member, data: usable?.data ?? null, status: "syncing", pending: 0, rejected: 0 };
    this.state.pending = this.countPending();
  }

  getSnapshot = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  start = () => {
    this.active = true;
    const wake = () => {
      if (document.visibilityState === "visible") void this.sync();
    };
    const poll = window.setInterval(wake, POLL_MS);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    void this.sync();
    return () => {
      this.active = false;
      clearTimeout(this.timer);
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  };

  update = (recipe: (draft: LedgerData) => void) => {
    if (!this.state.data) return;
    const draft = structuredClone(this.state.data);
    recipe(draft);
    this.set({ data: draft });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.sync(), 300);
  };

  dismissRejected = () => this.set({ rejected: 0 });

  /** 이 기기에 남은 가계부 사본을 지운다 (로그아웃) */
  forget = () => {
    this.active = false;
    dropCache(this.userId);
  };

  /** 저장 → 새로 받기 → 그 사이 바뀐 내용을 다시 얹기 */
  sync = async (): Promise<void> => {
    if (!this.active) return;
    if (this.running) {
      this.again = true;
      return;
    }
    this.running = true;
    try {
      do {
        this.again = false;
        const { householdId, role } = this.state.member;
        const sent = this.localRows();
        if (this.state.pending) this.set({ status: "syncing" });
        const rejected = sent ? await pushChanges(householdId, diffRows(this.base, sent)) : 0;
        const [member, fetched] = await Promise.all([fetchMembership(this.userId), fetchRows()]);
        if (!this.active) return;
        if (!member || member.householdId !== householdId || member.role !== role) {
          // 사본은 다시 확인하면서 지운다 (CloudGate)
          this.active = false;
          this.onMemberChange();
          return;
        }
        const now = this.localRows();
        const since = sent && now ? diffRows(sent, now) : { upserts: [], deletes: [] };
        this.base = knownRows(fetched, role);
        this.set({
          member,
          data: fromRows(applyChanges(this.base, since), role),
          status: "saved",
          rejected: this.state.rejected + rejected,
        });
      } while (this.again);
    } catch {
      this.set({ status: "offline" });
    } finally {
      this.running = false;
    }
  };

  private localRows() {
    return this.state.data && toRows(this.state.data, this.state.member.role);
  }

  private countPending() {
    const rows = this.localRows();
    return rows ? countChanges(diffRows(this.base, rows)) : 0;
  }

  private set(patch: Partial<CloudState>) {
    if (!this.active) return;
    this.state = { ...this.state, ...patch };
    this.state.pending = this.countPending();
    const { member, data } = this.state;
    if (data) writeCache(this.userId, { member, base: this.base, data });
    this.listeners.forEach((l) => l());
  }
}
