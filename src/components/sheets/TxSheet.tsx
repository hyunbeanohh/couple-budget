"use client";

import { useState, type KeyboardEvent } from "react";
import { formatMoneyInput, fromIso, md, toIso, won } from "@/lib/format";
import type { CategoryId, Transaction, TxType, Visibility } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { Icon } from "../Icon";
import { MoneyInput, Sheet, SheetButtons } from "../ui";
import { CategoryField } from "./CategoryField";
import { DateField } from "./DateField";

import styles from "./entry.module.css";

const QUICK_AMOUNTS = [10_000, 50_000, 100_000];

/** 휴대폰 키보드의 완료는 저장하지 않고 키보드만 닫아 아래 항목을 고를 수 있게 한다 */
function closeKeyboard(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "Enter" || !window.matchMedia("(pointer: coarse)").matches) return;
  event.preventDefault();
  event.currentTarget.blur();
}

/** 지출·수입 입력. 휴대폰에서는 화면 전체를 쓴다 */
export function TxSheet({ item, initial }: { item?: Transaction; initial: { date?: string; type?: TxType; vis?: Visibility } }) {
  const { cloud, data, prefs, today, period, update } = useLedger();
  const { closeSheet, showToast } = useUi();
  const { addTransaction, removeTransaction } = useLedgerActions();

  const [type, setType] = useState<TxType>(item?.type ?? initial.type ?? "expense");
  const [amount, setAmount] = useState(item?.amount ?? 0);
  const [cat, setCat] = useState<CategoryId>(item?.cat ?? "food");
  const [incomeCat, setIncomeCat] = useState(item?.incomeCat ?? "");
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

  const todayIso = toIso(today);
  const save = () => {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      document.getElementById("tx-amount")?.focus();
      showToast("금액을 입력해 주세요");
      return;
    }
    const fields = {
      date,
      type,
      amount,
      cat: type === "income" ? "etc" as const : cat,
      incomeCat: type === "income" && incomeCat ? incomeCat : undefined,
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
    <Sheet key="entry" title={item ? "거래 수정" : "빠른 입력"} onClose={closeSheet} className={styles.entry} header={
      <div className={styles.entryHeader}>
        <button type="button" className={styles.close} aria-label="닫기" onClick={closeSheet}><Icon name="close" size={22} /></button>
        <div className={`seg ${styles.typePicker}`} role="group" aria-label="거래 종류">
          {(["expense", "income"] as const).map(t => (
            <button key={t} type="button" className={type === t ? "on" : ""} aria-pressed={type === t} onClick={() => setType(t)}>
              {t === "expense" ? "지출" : "수입"}
            </button>
          ))}
        </div>
      </div>
    }>
      <form className={styles.form} noValidate onSubmit={(event) => { event.preventDefault(); save(); }}>
        <div className={styles.scrollArea}>
          <label className={styles.amount} data-empty={!amount}>
            <small>{typeLabel} 금액</small>
            {/* 입력칸 너비를 숫자 길이에 맞춰 '원'이 바로 뒤에 붙게 한다 */}
            <span className="num" data-value={formatMoneyInput(amount) || "0"}>
              <MoneyInput id="tx-amount" label={`${typeLabel} 금액`} large autoFocus value={amount} onChange={setAmount} />
            </span>원
          </label>
          <div className={`quick ${styles.quick}`} aria-label="빠른 금액" role="group">
            {QUICK_AMOUNTS.map(n => (
              <button key={n} type="button" onClick={() => setAmount(v => v + n)}>+{n / 10_000}만</button>
            ))}
            <button type="button" onClick={() => setAmount(0)}>지우기</button>
          </div>

          <CategoryField key={type} type={type} value={type === "income" ? incomeCat : cat}
            onChange={id => type === "income" ? setIncomeCat(id) : setCat(id as CategoryId)} />
          <DateField value={date} max={toIso(period.end)} onChange={setDate} />
          <label className={styles.row}>
            <b>메모</b>
            <input id="tx-memo" placeholder="예: 마트 장보기" autoComplete="off" enterKeyHint="done"
              value={memo} onChange={e => setMemo(e.target.value)} onKeyDown={closeKeyboard} />
          </label>
          <div className={styles.row}>
            <b>공개 범위</b>
            <div className={`seg ${styles.scope}`} role="group" aria-label="공개 범위">
              {(["shared", "private"] as const).map(v => (
                <button key={v} type="button" className={vis === v ? "on" : ""} aria-pressed={vis === v}
                  disabled={v === "private" && !!item && item.owner !== prefs.viewer}
                  onClick={() => setVis(v)}>
                  {v === "shared" ? "공동" : "개인"}
                </button>
              ))}
            </div>
          </div>
          <p className={`${styles.note} ${styles.scopeNote}`}>
            {vis === "private" ? "공동 잔액에 반영하지 않아요."
              : date >= toIso(period.start) ? "두 사람의 공동 잔액에 반영해요."
              : data.carry && date < data.carry.start ? "잔액을 맞추기 전 날짜라 지금 남은 돈은 바뀌지 않아요."
              : "지난 기간 내역이라 넘어온 돈에 반영해요."}
          </p>

          {!cloud && <p className={styles.demo}><b>시연 모드</b> 개인 내역도 이 기기에서 볼 수 있어요.</p>}
          {item && <div className="sheet-danger"><button className="btn danger block" type="button" onClick={() => setConfirmDelete(true)}>이 내역 삭제</button></div>}
        </div>
        <div className={styles.actions}>
          <button type="submit" className="btn block" data-empty={!amount}>{vis === "shared" ? "공동" : "개인"} {typeLabel} {item ? "수정 저장" : "저장"}</button>
        </div>
      </form>
    </Sheet>
  );
}
