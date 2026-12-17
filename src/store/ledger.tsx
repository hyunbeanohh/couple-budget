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
import { ledgerForPeriod } from "@/lib/calc";
import { fromIso, toIso } from "@/lib/format";
import { getPeriod, type Period } from "@/lib/period";
import { createSampleData } from "@/lib/sample";
import { STORAGE_KEY } from "@/lib/storage";
import type { LedgerData, Preferences, Theme } from "@/lib/types";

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

interface LedgerContextValue {
  /** 브라우저에서 저장소를 읽은 뒤 true (서버 렌더링과 어긋나지 않게 화면을 늦게 그린다) */
  ready: boolean;
  /** 현재 기간에 한정한 화면용 데이터 */
  data: LedgerData;
  /** CSV 내보내기에는 이전 기간 거래도 포함한다. */
  allTransactions: LedgerData["tx"];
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

export function LedgerProvider({ children }: { children: ReactNode }) {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const todayIso = useSyncExternalStore(subscribeDay, () => toIso(new Date()), () => "");
  const osTheme = useSyncExternalStore(subscribeColorScheme, getOsTheme, (): Theme => "light");

  const theme: Theme = stored.prefs.theme ?? osTheme;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const update = useCallback((recipe: (draft: LedgerData) => void) => {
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
    () => getPeriod(today, stored.data.startDay),
    [today, stored.data.startDay],
  );

  const data = useMemo(() => ledgerForPeriod(stored.data, period, today), [stored.data, period, today]);
  const value = useMemo<LedgerContextValue>(
    () => ({
      ready,
      data,
      allTransactions: stored.data.tx,
      prefs: stored.prefs,
      today,
      period,
      theme,
      update,
      setPrefs,
      toggleTheme,
      resetData,
    }),
    [ready, stored, data, today, period, theme, update, setPrefs, toggleTheme, resetData],
  );

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger(): LedgerContextValue {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error("useLedger는 LedgerProvider 안에서만 쓸 수 있어요");
  return ctx;
}
