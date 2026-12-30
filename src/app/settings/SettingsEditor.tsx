"use client";

import { useState, type FormEvent } from "react";
import { MoneyInput, Sheet } from "@/components/ui";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { useLedgerActions } from "@/store/actions";
import type { CategoryId, Goal, Income, IncomeCategory } from "@/lib/types";
import { carryFor } from "@/lib/calc";
import { getCategory, incomeCategories } from "@/lib/constants";
import { getPeriod } from "@/lib/period";
import { md } from "@/lib/format";

export type Editor =
  | { kind: "period"; day: number }
  | { kind: "balance"; value: number }
  | { kind: "income"; income: Income }
  | { kind: "budget"; category: CategoryId; value: number }
  | { kind: "goal"; goal?: Goal }
  | { kind: "incomeCat"; category?: IncomeCategory }
  | { kind: "reset" };

const validMoney = (n: number) => Number.isSafeInteger(n) && n >= 0;

export function SettingsEditor({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const { data, allData, today, period, update, resetData } = useLedger();
  const { showToast } = useUi();
  const { newId, addIncomeCategory } = useLedgerActions();
  const [day, setDay] = useState(editor.kind === "period" ? editor.day : editor.kind === "income" ? editor.income.day : 1);
  const [amount, setAmount] = useState(editor.kind === "budget" || editor.kind === "balance" ? editor.value : editor.kind === "income" ? editor.income.amount : editor.kind === "goal" ? editor.goal?.target ?? 0 : 0);
  const [name, setName] = useState(editor.kind === "goal" ? editor.goal?.name ?? "" : editor.kind === "incomeCat" ? editor.category?.name ?? "" : "");
  const [saved, setSaved] = useState(editor.kind === "goal" ? editor.goal?.now ?? 0 : 0);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const title = editor.kind === "period" ? "한 달 시작일" : editor.kind === "balance" ? "지금 남아 있는 생활비" : editor.kind === "income" ? `${editor.income.name} 설정` : editor.kind === "budget" ? `${getCategory(editor.category).name} 예산` : editor.kind === "goal" ? (editor.goal ? "공동 목표 수정" : "공동 목표 추가") : editor.kind === "incomeCat" ? (editor.category ? "수입 분류 수정" : "수입 분류 추가") : "예시 데이터로 초기화";
  const finish = (message: string, undo?: () => void) => { onClose(); showToast(message, undo); };

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (editor.kind === "reset") {
      resetData();
      return finish("예시 데이터로 초기화했어요");
    }
    if (editor.kind === "goal" && editor.goal && deleting) {
      update(d => { d.goals = d.goals.filter(g => g.id !== editor.goal?.id); });
      return finish("공동 목표를 삭제했어요");
    }
    if (editor.kind === "incomeCat") {
      const { category } = editor;
      const trimmed = name.trim();
      const cats = incomeCategories(data);
      if (category && deleting) {
        update(d => { d.incomeCats = incomeCategories(d).filter(c => c.id !== category.id); });
        return finish("수입 분류를 삭제했어요", () => update(d => {
          const list = incomeCategories(d);
          if (!list.some(c => c.id === category.id)) d.incomeCats = [...list, category];
        }));
      }
      if (!trimmed) return setError("분류 이름을 입력해 주세요.");
      if (cats.some(c => c.name === trimmed && c.id !== category?.id)) return setError("같은 이름의 분류가 있어요.");
      if (category) update(d => { d.incomeCats = incomeCategories(d).map(c => c.id === category.id ? { ...c, name: trimmed } : c); });
      else addIncomeCategory(trimmed);
      return finish("수입 분류를 저장했어요");
    }
    if (!validMoney(amount) || !validMoney(saved)) return setError("금액은 0 이상의 정수로 입력해 주세요. 너무 큰 금액은 저장할 수 없어요.");
    if (editor.kind === "goal" && (!name.trim() || !amount)) return setError("목표 이름과 0원보다 큰 목표 금액을 입력해 주세요.");
    if (editor.kind === "balance") update(d => { d.carry = carryFor(amount, d, period, today); });
    if (editor.kind === "period") update(d => { d.startDay = day; });
    if (editor.kind === "income") update(d => {
      const row = d.incomes.find(i => i.id === editor.income.id);
      if (row) Object.assign(row, { amount, day });
    });
    if (editor.kind === "budget") update(d => { d.budgets[editor.category] = amount; });
    if (editor.kind === "goal") update(d => {
      const fields = { name: name.trim(), target: amount, now: saved };
      if (editor.goal) {
        const goal = d.goals.find(g => g.id === editor.goal?.id);
        if (goal) Object.assign(goal, fields);
      } else d.goals.push({ id: newId("g"), ...fields });
    });
    finish("설정을 저장했어요");
  }

  const preview = getPeriod(today, Math.min(day, 28));
  const usedCount = editor.kind === "incomeCat" ? allData.tx.filter(t => t.type === "income" && t.incomeCat === editor.category?.id).length : 0;
  const destructive = editor.kind === "reset" || deleting;
  return <Sheet title={title} onClose={onClose}>
    <form onSubmit={save}>
      {editor.kind === "reset" && <p>이 브라우저에 입력한 가계부 내역과 자산, 예산, 목표를 예시 데이터로 바꿉니다. 되돌릴 수 없어요. 화면 설정은 유지돼요.</p>}
      {deleting && editor.kind === "incomeCat" && <p>‘{editor.category?.name}’ 분류를 삭제할까요? {usedCount > 0 ? `이 분류를 쓴 내역 ${usedCount}건은 남고 분류만 없어져요.` : "입력한 내역은 바뀌지 않아요."}</p>}
      {editor.kind === "incomeCat" && !deleting && <div className="field">
        <label htmlFor="setting-category-name">분류 이름</label>
        <input id="setting-category-name" className="input" value={name} maxLength={12} placeholder="예: 용돈" autoComplete="off" onChange={e => setName(e.target.value)} />
      </div>}
      {deleting && editor.kind === "goal" && <p>‘{name}’ 목표를 삭제할까요? 가계부 내역과 자산은 바뀌지 않아요.</p>}
      {(editor.kind === "period" || editor.kind === "income") && <div className="field">
        <label htmlFor="setting-day">{editor.kind === "period" ? "매월 시작일" : "매월 급여일"}</label>
        <select id="setting-day" className="input" value={day} onChange={e => setDay(Number(e.target.value))}>
          {Array.from({ length: editor.kind === "period" ? 28 : 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}일</option>)}
        </select>
        {editor.kind === "period" && <p className="sub">적용할 기간: {md(preview.start)} ~ {md(preview.end)} ({preview.label})</p>}
      </div>}
      {editor.kind === "goal" && !deleting && <div className="field">
        <label htmlFor="setting-goal-name">목표 이름</label>
        <input id="setting-goal-name" className="input" value={name} maxLength={60} onChange={e => setName(e.target.value)} required />
      </div>}
      {editor.kind !== "reset" && editor.kind !== "period" && editor.kind !== "incomeCat" && !deleting && <div className="field">
        <label htmlFor="setting-amount">{editor.kind === "budget" ? "분류 예산" : editor.kind === "income" ? "월 급여" : editor.kind === "balance" ? "남아 있는 금액" : "목표 금액"} (원)</label>
        <MoneyInput id="setting-amount" value={amount} onChange={setAmount} />
        {editor.kind === "balance" && <p className="sub">이번 달에 이미 받은 급여와 낸 고정비를 먼저 체크하고, 지금 통장에 있는 생활비를 그대로 넣어 주세요. 남은 돈은 다음 달로 자동으로 넘어가요.</p>}
      </div>}
      {editor.kind === "goal" && !deleting && <div className="field">
        <label htmlFor="setting-saved">모은 금액 (원)</label>
        <MoneyInput id="setting-saved" value={saved} onChange={setSaved} />
      </div>}
      {error && <p role="alert">{error}</p>}
      <div className="sheetbtns">
        <button type="button" className="btn ghost" onClick={onClose}>취소</button>
        <button type="submit" className={`btn${destructive ? " danger" : ""}`}>{editor.kind === "reset" ? "초기화 확인" : deleting ? "삭제 확인" : "저장"}</button>
      </div>
      {editor.kind === "goal" && editor.goal && !deleting && <div className="sheet-danger"><button type="button" className="btn danger block" onClick={() => setDeleting(true)}>목표 삭제</button></div>}
      {editor.kind === "incomeCat" && editor.category && !deleting && <div className="sheet-danger"><button type="button" className="btn danger block" onClick={() => setDeleting(true)}>분류 삭제</button></div>}
    </form>
  </Sheet>;
}
