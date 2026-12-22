"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { ledgerForPeriod, settleChecks } from "@/lib/calc";
import { fromIso, toIso } from "@/lib/format";
import { getPeriod, type Period } from "@/lib/period";
import { createSampleData } from "@/lib/sample";
import { STORAGE_KEY } from "@/lib/storage";
import type { LedgerData, PeriodData, Person, Preferences, Theme } from "@/lib/types";

interface Stored {
  data: LedgerData;
  prefs: Preferences;
}

const DEFAULT_PREFS: Preferences = { viewer: "me", hide: false, theme: null };

/* ---------- 브라우저 저장소를 감싼 외부 스토어 ---------- */

const SERVER_STATE: Stored = { data: createSampleData(), prefs: DEFAULT_PREFS };
let clientState: Stored | null = null;
const listeners = new Set<() => void>();

function loadStored(): Stored {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Stored>;
      if (parsed.data?.version === 1) {
        return { data: parsed.data, prefs: { ...DEFAULT_PREFS, ...parsed.prefs } };
      }
    }
  } catch {
    // 저장소를 못 읽으면 예시 데이터로 시작
  }
  return { data: createSampleData(), prefs: DEFAULT_PREFS };
}

function getSnapshot(): Stored {
  if (!clientState) clientState = loadStored();
  return clientState;
}

function getServerSnapshot(): Stored {
  return SERVER_STATE;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 다른 탭에서 바꾼 내용도 반영
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    clientState = loadStored();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function setStored(updater: (prev: Stored) => Stored) {
  clientState = updater(getSnapshot());
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clientState));
  } catch {
    // 저장 공간이 없거나 시크릿 모드면 화면에만 반영
  }
  listeners.forEach((l) => l());
}

/* ---------- 브라우저 값 구독 (서버 렌더링 때는 기본값) ---------- */

const noopSubscribe = () => () => {};

function subscribeDay(listener: () => void) {
  const id = window.setInterval(listener, 60_000);
  return () => window.clearInterval(id);
}

function subscribeColorScheme(listener: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

const getOsTheme = (): Theme =>
  window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

/* ---------- 컨텍스트 ---------- */

/** 로그인해서 배우자와 함께 쓸 때의 정보 */
export interface CloudContext {
  email: string;
  data: LedgerData;
  role: Person;
  paired: boolean;
  /** 가계부를 먼저 만든 쪽인지. 연결을 끊으면 나중에 들어온 쪽이 나간다 */
  first: boolean;
  status: "syncing" | "saved" | "offline";
  pending: number;
  rejected: number;
  update: (recipe: (draft: LedgerData) => void) => void;
  dismissRejected: () => void;
  /** 서버와 바로 맞춘다 */
  refresh: () => Promise<void>;
  leave: () => void;
}

interface LedgerContextValue {
  /** 로그인 없는 시연 모드에서는 null */
  cloud: CloudContext | null;
  /** 브라우저에서 저장소를 읽은 뒤 true (서버 렌더링과 어긋나지 않게 화면을 늦게 그린다) */
  ready: boolean;
  /** 현재 기간에 한정한 화면용 데이터 */
  data: PeriodData;
  /** 내보내기용 전체 데이터. 이전 기간 거래도 포함한다. */
  allData: LedgerData;
  prefs: Preferences;
  today: Date;
  period: Period;
  /** 화면에 실제로 적용된 테마 */
  theme: Theme;
  /** 데이터 복사본을 고치는 함수를 받아 저장한다 */
  update: (recipe: (draft: LedgerData) => void) => void;
  setPrefs: (patch: Partial<Preferences>) => void;
  toggleTheme: () => void;
  resetData: () => void;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

export function LedgerProvider({ children, cloud = null }: { children: ReactNode; cloud?: CloudContext | null }) {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const todayIso = useSyncExternalStore(subscribeDay, () => toIso(new Date()), () => "");
  const osTheme = useSyncExternalStore(subscribeColorScheme, getOsTheme, (): Theme => "light");

  const allData = cloud?.data ?? stored.data;
  const role = cloud?.role;
  // 로그인했으면 언제나 내 계정 기준으로 본다
  const prefs = useMemo(() => (role ? { ...stored.prefs, viewer: role } : stored.prefs), [stored.prefs, role]);
  const theme: Theme = prefs.theme ?? osTheme;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const updateLocal = useCallback((recipe: (draft: LedgerData) => void) => {
    setStored((prev) => {
      const draft = structuredClone(prev.data);
      recipe(draft);
      return { ...prev, data: draft };
    });
  }, []);

  const setPrefs = useCallback((patch: Partial<Preferences>) => {
    setStored((prev) => ({ ...prev, prefs: { ...prev.prefs, ...patch } }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPrefs({ theme: theme === "dark" ? "light" : "dark" });
  }, [setPrefs, theme]);

  const resetData = useCallback(() => {
    setStored((prev) => ({ ...prev, data: createSampleData() }));
  }, []);

  // 서버 렌더링 때는 날짜를 모르므로 예시 데이터 기준일을 쓴다 (화면은 ready 이후에 그림)
  const today = useMemo(
    () => (todayIso ? fromIso(todayIso) : new Date(2026, 11, 10)),
    [todayIso],
  );
  const period = useMemo(
    () => getPeriod(today, allData.startDay),
    [today, allData.startDay],
  );

  const save = cloud?.update ?? updateLocal;
  // 금액이나 체크를 고치기 전에 지난달 체크를 먼저 보관한다
  const update = useCallback(
    (recipe: (draft: LedgerData) => void) =>
      save((draft) => {
        Object.assign(draft, settleChecks(draft, period, today));
        recipe(draft);
      }),
    [save, period, today],
  );

  const data = useMemo(() => ledgerForPeriod(allData, period, today), [allData, period, today]);
  const value = useMemo<LedgerContextValue>(
    () => ({
      cloud,
      ready,
      data,
      allData,
      prefs,
      today,
      period,
      theme,
      update,
      setPrefs,
      toggleTheme,
      resetData,
    }),
    [cloud, ready, data, allData, prefs, today, period, theme, update, setPrefs, toggleTheme, resetData],
  );

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger(): LedgerContextValue {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error("useLedger는 LedgerProvider 안에서만 쓸 수 있어요");
  return ctx;
}
