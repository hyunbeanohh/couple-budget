"use client";

import { useRef, useState } from "react";
import { CATEGORIES } from "@/lib/constants";
import { dayLabel, fromIso, md, toIso, won } from "@/lib/format";
import type { CategoryId, Transaction, TxType, Visibility } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { MoneyInput, Sheet, SheetButtons } from "../ui";

import styles from "./entry.module.css";

const QUICK_AMOUNTS = [10_000, 50_000, 100_000];

/** 지출·수입 빠른 입력 */
export function TxSheet({ item, initial }: { item?: Transaction; initial: { date?: string; type?: TxType; vis?: Visibility; returnTo?: unknown } }) {
  const { cloud, prefs, today, period, update } = useLedger();
  const { closeSheet, setPickedDate, showToast } = useUi();
  const { addTransaction, removeTransaction } = useLedgerActions();

  const [type, setType] = useState<TxType>(item?.type ?? initial.type ?? "expense");
  const [amount, setAmount] = useState(item?.amount ?? 0);
  const [cat, setCat] = useState<CategoryId>(item?.cat ?? "food");
  const [memo, setMemo] = useState(item?.memo ?? "");
  const [date, setDate] = useState(item?.date ?? initial.date ?? toIso(today));
  const [vis, setVis] = useState<Visibility>(item?.vis ?? initial.vis ?? "shared");

  const details = useRef<HTMLDetailsElement>(null);
  const dateInput = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = () => {
    if (!item) return;
    removeTransaction(item.id);
    closeSheet();
    showToast("내역을 삭제했어요", () => update(d => { if (!d.tx.some(t => t.id === item.id)) d.tx.push(item); }));
  };

  const save = () => {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      document.getElementById("tx-amount")?.focus();
      showToast("금액을 입력해 주세요");
      return;
    }
    if (!date || ((date < toIso(period.start) || date > toIso(period.end)) && date !== item?.date)) {
      if (details.current) details.current.open = true;
      dateInput.current?.focus();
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
    // 다음 입력이 지난 날짜로 들어가지 않게 달력 선택을 오늘로 돌린다
    if (!initial.returnTo) setPickedDate(null);
    closeSheet();
    showToast(`${date === toIso(today) ? "" : `${md(fromIso(date))} `}${type === "income" ? "수입" : "지출"} ${won(amount, prefs.hide)} 저장`, () =>
      removeTransaction(id),
    );
  };

  if (confirmDelete && item) return (
    <Sheet key="delete" title="내역 삭제" onClose={closeSheet}>
      <p>{item.date}의 {item.memo || (item.type === "income" ? "수입" : "지출")} 내역을 삭제할까요?</p>
      <SheetButtons onCancel={() => setConfirmDelete(false)} onSave={remove} saveLabel="삭제 확인" />
    </Sheet>
  );

  const typeLabel = type === "expense" ? "지출" : "수입";
  return (
    <Sheet key="entry" title={item ? "거래 수정" : "빠른 입력"} onClose={closeSheet} className={styles.entry}>
      <form className={styles.form} noValidate onSubmit={(event) => { event.preventDefault(); save(); }}>
        <div className={styles.scrollArea}>
          <div className={styles.date}>
            <strong>{date ? dayLabel(fromIso(date)) : "날짜를 선택해 주세요"}</strong>
            {!item && (date === toIso(today)
              ? <span>오늘</span>
              : <button type="button" onClick={() => setDate(toIso(today))}>오늘로 바꾸기</button>)}
          </div>
          <div className={styles.amountHeader}>
            <label htmlFor="tx-amount">금액</label>
            <div className={`seg ${styles.typePicker}`} role="group" aria-label="거래 종류">
              {(["expense", "income"] as const).map(t => (
                <button key={t} type="button" className={type === t ? "on" : ""} aria-pressed={type === t} onClick={() => setType(t)}>
                  {t === "expense" ? "지출" : "수입"}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.amount}>
            <MoneyInput id="tx-amount" large autoFocus value={amount} onChange={setAmount} />
            <span aria-hidden="true">원</span>
          </div>
          <div className={`quick ${styles.quick}`} aria-label="빠른 금액" role="group">
            {QUICK_AMOUNTS.map(n => (
              <button key={n} type="button" onClick={() => setAmount(v => v + n)}>+{n / 10_000}만</button>
            ))}
            <button type="button" onClick={() => setAmount(0)}>지우기</button>
          </div>

          <div className={styles.scope} role="group" aria-label="공개 범위">
            {(["shared", "private"] as const).map(v => (
              <button key={v} type="button" aria-pressed={vis === v}
                disabled={v === "private" && !!item && item.owner !== prefs.viewer}
                onClick={() => setVis(v)}>
                {vis === v && <span aria-hidden="true">✓ </span>}
                {v === "shared" ? "공동" : "개인"}
              </button>
            ))}
          </div>
          <p className={styles.note}>
            {vis === "private" ? "공동 잔액에 반영하지 않아요." : "두 사람의 공동 잔액에 반영해요."}
          </p>

          {type === "expense" && (
            <fieldset className={styles.group}>
              <legend>분류</legend>
              <div className={styles.categories}>
                {CATEGORIES.map(c => (
                  <button key={c.id} type="button" className={`opt${cat === c.id ? " on" : ""}`} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                    {c.name}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <details ref={details} className={styles.details}>
            <summary>
              <span>
                <strong>날짜·메모</strong>
                <small>{memo.trim() || "메모 추가"}</small>
              </span>
              <span className={styles.disclosure}>상세</span>
            </summary>
            <div className={styles.extra}>
              <div className="field">
                <label htmlFor="tx-memo">메모</label>
                <input id="tx-memo" className="input" placeholder="예: 마트 장보기" value={memo} onChange={e => setMemo(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="tx-date">날짜</label>
                <input ref={dateInput} id="tx-date" className="input" type="date" value={date} min={toIso(period.start)} max={toIso(period.end)} onChange={e => setDate(e.target.value)} />
              </div>
            </div>
          </details>
          {!cloud && <p className={styles.demo}><b>시연 모드</b> 개인 내역도 이 기기에서 볼 수 있어요.</p>}
          {item && <div className="sheet-danger"><button className="btn danger block" type="button" onClick={() => setConfirmDelete(true)}>이 내역 삭제</button></div>}
        </div>
        <div className={styles.actions}>
          <button type="button" className="btn ghost" onClick={closeSheet}>취소</button>
          <button type="submit" className="btn">{vis === "shared" ? "공동" : "개인"} {typeLabel} {item ? "수정 저장" : "저장"}</button>
        </div>
      </form>
    </Sheet>
  );
}
