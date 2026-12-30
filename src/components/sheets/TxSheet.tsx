"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { WEEKDAYS } from "@/lib/constants";
import { fromIso, md, toIso, won } from "@/lib/format";
import type { CategoryId, Transaction, TxType, Visibility } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { MoneyInput, Sheet, SheetButtons } from "../ui";
import { CategoryField } from "./CategoryField";

import styles from "./entry.module.css";

const QUICK_AMOUNTS = [10_000, 50_000, 100_000];

/** 연도를 잘못 입력한 날짜를 막는다 */
const MIN_DATE = "2000-01-01";

/** 휴대폰 키보드의 완료는 저장하지 않고 키보드만 닫아 아래 분류를 고를 수 있게 한다 */
function closeKeyboard(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "Enter" || !window.matchMedia("(pointer: coarse)").matches) return;
  event.preventDefault();
  event.currentTarget.blur();
}

/** 지출·수입 빠른 입력 */
export function TxSheet({ item, initial }: { item?: Transaction; initial: { date?: string; type?: TxType; vis?: Visibility } }) {
  const { cloud, data, prefs, today, period, update } = useLedger();
  const { closeSheet, showToast } = useUi();
  const { addTransaction, removeTransaction, addIncomeCategory } = useLedgerActions();

  const [type, setType] = useState<TxType>(item?.type ?? initial.type ?? "expense");
  const [amount, setAmount] = useState(item?.amount ?? 0);
  const [cat, setCat] = useState<CategoryId>(item?.cat ?? "food");
  const [incomeCat, setIncomeCat] = useState(item?.incomeCat ?? "");
  const [newCat, setNewCat] = useState<string | null>(null);
  const [memo, setMemo] = useState(item?.memo ?? "");
  const [date, setDate] = useState(item?.date ?? initial.date ?? toIso(today));
  const [vis, setVis] = useState<Visibility>(item?.vis ?? initial.vis ?? "shared");

  const dateInput = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = () => {
    if (!item) return;
    removeTransaction(item.id);
    closeSheet();
    showToast("내역을 삭제했어요", () => update(d => { if (!d.tx.some(t => t.id === item.id)) d.tx.push(item); }));
  };

  const todayIso = toIso(today);
  const lastDate = toIso(period.end);
  const save = () => {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      document.getElementById("tx-amount")?.focus();
      showToast("금액을 입력해 주세요");
      return;
    }
    if (!date || date < MIN_DATE || (date > lastDate && date !== item?.date)) {
      dateInput.current?.focus();
      showToast(date > lastDate ? `${md(period.end)}까지의 날짜를 입력해 주세요` : "날짜를 확인해 주세요");
      return;
    }
    // 새 분류 이름을 쓰고 추가를 누르지 않은 채 저장해도 그 분류로 저장한다
    const typedCat = newCat?.trim();
    const savedCat = typedCat ? addIncomeCategory(typedCat) : incomeCat;
    const fields = {
      date,
      type,
      amount,
      cat: type === "income" ? "etc" as const : cat,
      incomeCat: type === "income" && savedCat ? savedCat : undefined,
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
    showToast(`${date === todayIso ? "" : `${md(fromIso(date))} `}${type === "income" ? "수입" : "지출"} ${won(amount, prefs.hide)} 저장`, () =>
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
          <div className={`seg ${styles.typePicker}`} role="group" aria-label="거래 종류">
            {(["expense", "income"] as const).map(t => (
              <button key={t} type="button" className={type === t ? "on" : ""} aria-pressed={type === t} onClick={() => { setType(t); setNewCat(null); }}>
                {t === "expense" ? "지출" : "수입"}
              </button>
            ))}
          </div>
          <div className={styles.amount}>
            <MoneyInput id="tx-amount" label={`${typeLabel} 금액`} placeholder={`${typeLabel} 금액`} large autoFocus value={amount} onChange={setAmount} />
            <span aria-hidden="true">원</span>
          </div>
          <div className={`quick ${styles.quick}`} aria-label="빠른 금액" role="group">
            {QUICK_AMOUNTS.map(n => (
              <button key={n} type="button" onClick={() => setAmount(v => v + n)}>+{n / 10_000}만</button>
            ))}
            <button type="button" onClick={() => setAmount(0)}>지우기</button>
          </div>

          <CategoryField key={type} type={type} value={type === "income" ? incomeCat : cat}
            onChange={id => type === "income" ? setIncomeCat(id) : setCat(id as CategoryId)}
            draft={newCat} onDraft={setNewCat}
            onAdd={() => { if (newCat?.trim()) setIncomeCat(addIncomeCategory(newCat.trim())); setNewCat(null); }} />
          <div className={styles.row}>
            <label className={styles.rowLabel} htmlFor="tx-date">
              날짜 {date && <small>{date === todayIso ? "오늘" : `${WEEKDAYS[fromIso(date).getDay()]}요일`}</small>}
            </label>
            {!item && date !== todayIso && <button type="button" className={styles.today} onClick={() => setDate(todayIso)}>오늘로</button>}
            <input ref={dateInput} id="tx-date" type="date" className={`num ${styles.pill}`} value={date} min={MIN_DATE} max={lastDate}
              onChange={e => setDate(e.target.value)} />
          </div>
          <input className={`input ${styles.memo}`} id="tx-memo" aria-label="메모" placeholder="메모" autoComplete="off" enterKeyHint="done"
            value={memo} onChange={e => setMemo(e.target.value)} onKeyDown={closeKeyboard} />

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
            {vis === "private" ? "공동 잔액에 반영하지 않아요."
              : !date || date >= toIso(period.start) ? "두 사람의 공동 잔액에 반영해요."
              : data.carry && date < data.carry.start ? "잔액을 맞추기 전 날짜라 지금 남은 돈은 바뀌지 않아요."
              : "지난 기간 내역이라 넘어온 돈에 반영해요."}
          </p>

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
