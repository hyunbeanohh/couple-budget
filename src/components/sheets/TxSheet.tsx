"use client";

import { useState } from "react";
import { CATEGORIES } from "@/lib/constants";
import { toIso, won } from "@/lib/format";
import type { CategoryId, TxType, Visibility } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { MoneyInput, Sheet, SheetButtons } from "../ui";

const QUICK_AMOUNTS = [10_000, 50_000, 100_000];

/** 지출·수입 빠른 입력 */
export function TxSheet() {
  const { prefs, today, period } = useLedger();
  const { closeSheet, showToast } = useUi();
  const { addTransaction, removeTransaction } = useLedgerActions();

  const [type, setType] = useState<TxType>("expense");
  const [amount, setAmount] = useState(0);
  const [cat, setCat] = useState<CategoryId>("food");
  const [memo, setMemo] = useState("");
  const [date, setDate] = useState(toIso(today));
  const [vis, setVis] = useState<Visibility>("shared");

  const save = () => {
    if (!amount) {
      showToast("금액을 입력해 주세요");
      return;
    }
    const id = addTransaction({
      date: date || toIso(today),
      type,
      amount,
      cat: type === "income" ? "etc" : cat,
      memo: memo.trim(),
      owner: prefs.viewer,
      vis,
    });
    closeSheet();
    showToast(`${type === "income" ? "수입" : "지출"} ${won(amount)} 저장`, () =>
      removeTransaction(id),
    );
  };

  return (
    <Sheet title="지출·수입 입력" onClose={closeSheet}>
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
    </Sheet>
  );
}
