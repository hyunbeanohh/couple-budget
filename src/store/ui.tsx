"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { TxType, Visibility } from "@/lib/types";

export type TxFilter = "all" | Visibility;

export type DayView = { kind: "day"; date: string; type: TxType; filter?: Visibility };

/** 아래에서 올라오는 입력 시트 종류 */
export type SheetState =
  | DayView
  | { kind: "tx"; id?: string; date?: string; type?: TxType; vis?: Visibility; returnTo?: DayView }
  | { kind: "fixed"; id: string | null }
  | { kind: "actual"; id: string }
  | { kind: "stock"; id: string | null }
  | { kind: "money"; title: string; value: number; onSave: (value: number) => void };

export interface ToastState {
  id: number;
  message: string;
  undo?: () => void;
}

interface UiContextValue {
  txFilter: TxFilter;
  setTxFilter: (filter: TxFilter) => void;
  /** 달력에서 고른 날짜 (YYYY-MM-DD). 하단 + 버튼이 이 날짜로 입력 창을 연다 */
  pickedDate: string | null;
  setPickedDate: (date: string | null) => void;
  sheet: SheetState | null;
  openSheet: (sheet: SheetState) => void;
  closeSheet: () => void;
  toast: ToastState | null;
  /** 5초 동안 보이는 알림. undo를 주면 실행취소 버튼이 붙는다. */
  showToast: (message: string, undo?: () => void) => void;
  hideToast: () => void;
}

const UiContext = createContext<UiContextValue | null>(null);

const TOAST_MS = 5000;

export function UiProvider({ children }: { children: ReactNode }) {
  const [txFilter, setTxFilter] = useState<TxFilter>("all");
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, undo });
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const openSheet = useCallback((next: SheetState) => setSheet(next), []);
  const closeSheet = useCallback(() => {
    setSheet(current => current?.kind === "tx" ? current.returnTo ?? null : null);
  }, []);

  const value = useMemo(
    () => ({ txFilter, setTxFilter, pickedDate, setPickedDate, sheet, openSheet, closeSheet, toast, showToast, hideToast }),
    [txFilter, pickedDate, sheet, openSheet, closeSheet, toast, showToast, hideToast],
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi(): UiContextValue {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi는 UiProvider 안에서만 쓸 수 있어요");
  return ctx;
}
