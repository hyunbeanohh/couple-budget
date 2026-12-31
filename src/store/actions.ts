"use client";

import { useCallback } from "react";
import { toIso } from "@/lib/format";
import { INCOME_COLORS, incomeCategories, WHO } from "@/lib/constants";
import type { FixedExpense, Income, IncomeCategory, Person, Transaction } from "@/lib/types";
import { useLedger } from "./ledger";
import { useUi } from "./ui";

function newId(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/** 여러 화면에서 같이 쓰는 동작 (체크, 실행취소, 저장) */
export function useLedgerActions() {
  const { data, today, update, setPrefs } = useLedger();
  const { showToast, openSheet } = useUi();

  /** 체크만 이전 상태로 되돌리는 실행취소. 지난달 기록은 건드리지 않는다 */
  const restoreIncome = useCallback(
    (prev: Income) => () =>
      update((d) => {
        const i = d.incomes.find((x) => x.id === prev.id);
        if (i) Object.assign(i, { received: prev.received, recvDate: prev.recvDate ?? null });
      }),
    [update],
  );

  const restoreFixed = useCallback(
    (prev: FixedExpense) => () =>
      update((d) => {
        const f = d.fixed.find((x) => x.id === prev.id);
        if (f) Object.assign(f, { paid: prev.paid, actual: prev.actual ?? null, paidBy: prev.paidBy ?? null, paidOn: prev.paidOn ?? null });
      }),
    [update],
  );

  const toggleIncome = useCallback(
    (id: string) => {
      const prev = data.incomes.find((i) => i.id === id);
      if (!prev) return;
      const received = !prev.received;
      update((d) => {
        const i = d.incomes.find((x) => x.id === id);
        if (!i) return;
        i.received = received;
        i.recvDate = received ? toIso(today) : null;
      });
      showToast(`${prev.name} ${received ? "입금 확인" : "입금 체크 해제"}`, restoreIncome(prev));
    },
    [data.incomes, today, update, showToast, restoreIncome],
  );

  /** 납부 체크. 금액 변동 항목은 실제 금액 입력 시트를 연다. */
  const toggleFixed = useCallback(
    (id: string, viewer: Person) => {
      const prev = data.fixed.find((f) => f.id === id);
      if (!prev) return;
      if (!prev.paid && prev.varies) {
        openSheet({ kind: "actual", id });
        return;
      }
      update((d) => {
        const f = d.fixed.find((x) => x.id === id);
        if (!f) return;
        if (prev.paid) {
          f.paid = false;
          f.actual = null;
          f.paidBy = null;
          f.paidOn = null;
        } else {
          f.paid = true;
          f.actual = null;
          f.paidBy = viewer;
          f.paidOn = toIso(today);
        }
      });
      showToast(`${prev.name} ${prev.paid ? "체크 해제" : "납부 체크"}`, restoreFixed(prev));
    },
    [data.fixed, today, update, showToast, openSheet, restoreFixed],
  );

  const payFixedWithActual = useCallback(
    (id: string, actual: number, viewer: Person) => {
      const prev = data.fixed.find((f) => f.id === id);
      if (!prev) return;
      update((d) => {
        const f = d.fixed.find((x) => x.id === id);
        if (!f) return;
        f.paid = true;
        f.actual = actual;
        f.paidBy = viewer;
        f.paidOn = toIso(today);
      });
      showToast(`${prev.name} 납부 체크`, restoreFixed(prev));
    },
    [data.fixed, today, update, showToast, restoreFixed],
  );

  const addTransaction = useCallback(
    (tx: Omit<Transaction, "id">) => {
      const id = newId("t");
      update((d) => {
        d.tx.push({ ...tx, id });
      });
      return id;
    },
    [update],
  );

  const removeTransaction = useCallback(
    (id: string) =>
      update((d) => {
        d.tx = d.tx.filter((t) => t.id !== id);
      }),
    [update],
  );

  /** 수입 분류를 추가하고 id를 돌려준다. 같은 이름이 있으면 그 분류를 쓴다 */
  const addIncomeCategory = useCallback(
    (name: string) => {
      const same = incomeCategories(data).find((c) => c.name === name);
      if (same) return same.id;
      const id = newId("ic");
      update((d) => {
        const list = incomeCategories(d);
        const color = INCOME_COLORS.find((c) => !list.some((x) => x.color === c)) ?? INCOME_COLORS[list.length % INCOME_COLORS.length];
        d.incomeCats = [...list, { id, name, color }];
      });
      return id;
    },
    [data, update],
  );

  /** 분류 id별 새 이름을 저장한다 */
  const renameIncomeCategories = useCallback(
    (names: Record<string, string>) =>
      update((d) => {
        d.incomeCats = incomeCategories(d).map((c) => ({ ...c, name: names[c.id] ?? c.name }));
      }),
    [update],
  );

  /** 분류만 지운다. 내역에는 id가 남아 있어 실행취소하면 원래 분류로 돌아온다 */
  const removeIncomeCategory = useCallback(
    (category: IncomeCategory) => {
      const at = incomeCategories(data).findIndex((c) => c.id === category.id);
      update((d) => {
        d.incomeCats = incomeCategories(d).filter((c) => c.id !== category.id);
      });
      showToast(`‘${category.name}’ 분류를 삭제했어요`, () =>
        update((d) => {
          const list = incomeCategories(d);
          if (!list.some((c) => c.id === category.id)) d.incomeCats = [...list.slice(0, at), category, ...list.slice(at)];
        }),
      );
    },
    [data, update, showToast],
  );

  const switchViewer = useCallback(
    (viewer: Person) => {
      setPrefs({ viewer });
      showToast(`${WHO[viewer]} 화면으로 바꿨어요`);
    },
    [setPrefs, showToast],
  );

  return {
    toggleIncome,
    toggleFixed,
    payFixedWithActual,
    addTransaction,
    removeTransaction,
    addIncomeCategory,
    renameIncomeCategories,
    removeIncomeCategory,
    switchViewer,
    newId,
  };
}
