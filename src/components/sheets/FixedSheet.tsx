"use client";

import { useState } from "react";
import { WHO } from "@/lib/constants";
import { toIso } from "@/lib/format";
import type { FixedExpense, Payer } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { MoneyInput, Sheet, SheetButtons, Switch } from "../ui";

const PAYERS: Payer[] = ["me", "wife", "joint"];
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

/** 고정지출 추가·수정·삭제 */
export function FixedSheet({ id }: { id: string | null }) {
  const { data, period, update } = useLedger();
  const { closeSheet, showToast } = useUi();
  const { newId } = useLedgerActions();
  const existing = id ? data.fixed.find((f) => f.id === id) : undefined;

  const [name, setName] = useState(existing?.name ?? "");
  const [amount, setAmount] = useState(existing?.amount ?? 0);
  const [day, setDay] = useState(existing?.day ?? data.startDay);
  const [payer, setPayer] = useState<Payer>(existing?.payer ?? "joint");
  const [varies, setVaries] = useState(existing?.varies ?? false);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed || !amount) {
      showToast("이름과 금액을 입력해 주세요");
      return;
    }
    const fields = { name: trimmed, amount, day, payer, varies };
    update((d) => {
      if (existing) {
        const f = d.fixed.find((x) => x.id === existing.id);
        if (f) Object.assign(f, fields);
      } else {
        d.fixed.push({ id: newId("f"), ...fields, paid: false });
      }
    });
    closeSheet();
    showToast(existing ? "수정했어요" : "추가했어요. 다음 달부터 자동으로 생겨요");
  };

  /** now: 이번 달부터 바로 삭제, next: 이번 달까지만 남기고 다음 달부터 삭제 */
  const remove = (mode: "now" | "next") => {
    if (!existing) return;
    const snapshot: FixedExpense = { ...existing };
    const index = data.fixed.findIndex((f) => f.id === existing.id);
    closeSheet();
    if (mode === "now") {
      update((d) => {
        const f = d.fixed.find((x) => x.id === snapshot.id);
        if (!f?.past?.length) {
          d.fixed = d.fixed.filter((x) => x.id !== snapshot.id);
          return;
        }
        // 지난달에 낸 기록은 잔액과 통계에 필요하므로 이번 달부터 숨기기만 한다
        const { start } = period;
        const endsOn = toIso(new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1));
        Object.assign(f, { endsOn, paid: false, actual: null, paidBy: null, paidOn: null });
      });
      showToast(`${snapshot.name} 삭제`, () =>
        update((d) => {
          const f = d.fixed.find((x) => x.id === snapshot.id);
          if (f) Object.assign(f, { endsOn: null }, snapshot);
          else d.fixed.splice(index, 0, snapshot);
        }),
      );
    } else {
      update((d) => {
        const f = d.fixed.find((x) => x.id === snapshot.id);
        if (f) Object.assign(f, { endNext: true, endsOn: toIso(period.end) });
      });
      showToast(`${snapshot.name}은(는) 이번 달까지만 나와요`, () =>
        update((d) => {
          const f = d.fixed.find((x) => x.id === snapshot.id);
          if (f) Object.assign(f, { endNext: false, endsOn: null });
        }),
      );
    }
  };

  return (
    <Sheet title={existing ? "고정지출 수정" : "고정지출 추가"} onClose={closeSheet}>
      <div className="field">
        <label htmlFor="fx-name">이름</label>
        <input
          id="fx-name"
          className="input"
          placeholder="예: 관리비"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="fx-amount">매월 금액</label>
        <MoneyInput id="fx-amount" value={amount} onChange={setAmount} placeholder="" />
      </div>
      <div className="field">
        <label htmlFor="fx-day">납부일</label>
        <select
          id="fx-day"
          className="input"
          value={day}
          onChange={(e) => setDay(Number(e.target.value))}
        >
          {DAYS.map((d) => (
            <option key={d} value={d}>
              매월 {d}일
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>누가 내나요</label>
        <div className="opts">
          {PAYERS.map((p) => (
            <button
              key={p}
              type="button"
              className={`opt${payer === p ? " on" : ""}`}
              aria-pressed={payer === p}
              onClick={() => setPayer(p)}
            >
              {WHO[p]}
            </button>
          ))}
        </div>
      </div>
      <div className="setrow" style={{ border: 0, paddingTop: 0 }}>
        <span>
          매달 금액이 바뀌어요
          <div className="sub">체크할 때 실제 금액을 입력해요 (관리비, 통신비 등)</div>
        </span>
        <Switch on={varies} onToggle={() => setVaries((v) => !v)} label="매달 금액이 바뀌어요" />
      </div>

      <SheetButtons onCancel={closeSheet} onSave={save} />

      {existing && (
        <div className="sheet-danger">
          <div className="sub" style={{ marginBottom: 8 }}>
            삭제
          </div>
          <div className="sheetbtns" style={{ margin: 0 }}>
            <button type="button" className="btn danger" onClick={() => remove("now")}>
              이번 달부터 삭제
            </button>
            <button type="button" className="btn ghost" onClick={() => remove("next")}>
              다음 달부터 삭제
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
