"use client";

import { useState } from "react";
import { CATEGORIES } from "@/lib/constants";
import { toIso, won } from "@/lib/format";
import type { CategoryId, Transaction, TxType, Visibility } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { MoneyInput, Sheet, SheetButtons } from "../ui";

const QUICK_AMOUNTS = [10_000, 50_000, 100_000];

/** 지출·수입 빠른 입력 */
export function TxSheet({ item, initial }: { item?: Transaction; initial: { date?: string; type?: TxType; vis?: Visibility } }) {
  const { prefs, today, period, update } = useLedger();
  const { closeSheet, showToast } = useUi();
  const { addTransaction, removeTransaction } = useLedgerActions();

  const [type, setType] = useState<TxType>(item?.type ?? initial.type ?? "expense");
  const [amount, setAmount] = useState(item?.amount ?? 0);
  const [cat, setCat] = useState<CategoryId>(item?.cat ?? "food");
  const [memo, setMemo] = useState(item?.memo ?? "");
  const [date, setDate] = useState(item?.date ?? initial.date ?? toIso(today));
  const [vis, setVis] = useState<Visibility>(item?.vis ?? initial.vis ?? "shared");

  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = () => {
    if (!item) return;
    removeTransaction(item.id);
    closeSheet();
    showToast("내역을 삭제했어요", () => update(d => { if (!d.tx.some(t => t.id === item.id)) d.tx.push(item); }));
  };

  const save = () => {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      showToast("금액을 입력해 주세요");
      return;
    }
    if (!date || ((date < toIso(period.start) || date > toIso(period.end)) && date !== item?.date)) {
      showToast("가계부 기간 안의 날짜를 선택해 주세요");
      return;
    }
    const fields = {
      date,
      type,
      amount,
      cat: type === "income" ? "etc" as const : cat,
      memo: memo.trim(),
      owner: item?.owner ?? prefs.viewer,
      vis,
    };
    if (item) {
      update(d => { const row = d.tx.find(t => t.id === item.id && (t.vis === "shared" || t.owner === prefs.viewer)); if (row) Object.assign(row, fields); });
      closeSheet();
      showToast("내역을 수정했어요");
      return;
    }
    const id = addTransaction(fields);
    closeSheet();
    showToast(`${type === "income" ? "수입" : "지출"} ${won(amount, prefs.hide)} 저장`, () =>
      removeTransaction(id),
    );
  };

  if (confirmDelete && item) return (
    <Sheet title="내역 삭제" onClose={closeSheet}>
      <p>{item.date}의 {item.memo || (item.type === "income" ? "수입" : "지출")} 내역을 삭제할까요?</p>
      <SheetButtons onCancel={() => setConfirmDelete(false)} onSave={remove} saveLabel="삭제 확인" />
    </Sheet>
  );

  return (
    <Sheet title={item ? "지출·수입 수정" : "지출·수입 입력"} onClose={closeSheet}>
      <div className="field">
        <div className="seg">
          {(["expense", "income"] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={type === t ? "on" : ""}
              aria-pressed={type === t}
              onClick={() => setType(t)}
            >
              {t === "expense" ? "지출" : "수입"}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label htmlFor="tx-amount">금액</label>
        <MoneyInput id="tx-amount" large autoFocus value={amount} onChange={setAmount} />
        <div className="quick">
          {QUICK_AMOUNTS.map((n) => (
            <button key={n} type="button" onClick={() => setAmount((v) => v + n)}>
              +{n / 10_000}만
            </button>
          ))}
          <button type="button" onClick={() => setAmount(0)}>
            지우기
          </button>
        </div>
      </div>

      {type === "expense" && (
        <div className="field">
          <label>분류</label>
          <div className="opts">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`opt${cat === c.id ? " on" : ""}`}
                aria-pressed={cat === c.id}
                onClick={() => setCat(c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="field">
        <label htmlFor="tx-memo">메모</label>
        <input
          id="tx-memo"
          className="input"
          placeholder="예: 마트 장보기"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="tx-date">날짜</label>
        <input
          id="tx-date"
          className="input"
          type="date"
          value={date}
          min={toIso(period.start)}
          max={toIso(period.end)}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      <div className="field">
        <label>누가 볼까요</label>
        <div className="opts">
          <button
            type="button"
            className={`opt${vis === "shared" ? " on" : ""}`}
            aria-pressed={vis === "shared"}
            onClick={() => setVis("shared")}
          >
            공동 (둘 다 보기)
          </button>
          <button
            type="button"
            className={`opt${vis === "private" ? " on" : ""}`}
            aria-pressed={vis === "private"}
            disabled={!!item && item.owner !== prefs.viewer}
            onClick={() => setVis("private")}
          >
            나만 보기 (용돈에서)
          </button>
        </div>
        <div className="sub" style={{ marginTop: 6 }}>
          나만 보기는 상대에게 안 보이고, 공동 남은 돈에서도 빠지지 않아요 (용돈으로 이미
          빠졌으니까요).
        </div>
      </div>

      <SheetButtons onCancel={closeSheet} onSave={save} />
      {item && <div className="sheet-danger"><button className="btn danger block" type="button" onClick={() => setConfirmDelete(true)}>이 내역 삭제</button></div>}
    </Sheet>
  );
}
