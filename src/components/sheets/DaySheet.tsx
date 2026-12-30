"use client";

import { ledgerOn, visibleTransactions } from "@/lib/calc";
import { WEEKDAYS } from "@/lib/constants";
import { fromIso, md, toIso, won } from "@/lib/format";
import { dueDateInPeriod } from "@/lib/period";
import type { TxType } from "@/lib/types";
import { useLedger } from "@/store/ledger";
import { useUi, type DayView } from "@/store/ui";
import { TxRow } from "../rows";
import { Sheet } from "../ui";

/** 홈 달력에서 연 날짜의 내역 관리. 예정 항목은 직접 입력한 거래와 구분한다. */
export function DaySheet({ view }: { view: DayView }) {
  const { allData, prefs, today } = useLedger();
  const { openSheet, closeSheet } = useUi();
  const { date, type } = view;
  const day = fromIso(date);
  const { data, period } = ledgerOn(day, allData, today);
  const label = type === "income" ? "수입" : "지출";
  const transactions = visibleTransactions(data, prefs.viewer).filter(t => t.date === date && (!view.filter || t.vis === view.filter));
  const items = transactions.filter(t => t.type === type);
  const total = (kind: TxType) => won(transactions.reduce((n, t) => n + (t.type === kind ? t.amount : 0), 0), prefs.hide);
  const isDue = (n: number) => toIso(dueDateInPeriod(n, period, data.startDay)) === date;
  const schedule = type === "income"
    ? data.incomes.filter(i => isDue(i.day)).map(i => ({ name: i.name, id: i.id, status: i.received ? "입금 완료" : "입금 예정", amount: i.amount }))
    : data.fixed.filter(f => isDue(f.day)).map(f => ({ name: f.name, id: f.id, status: f.paid ? "납부 완료" : "납부 예정", amount: f.actual ?? f.amount }));

  return <Sheet title={`${md(day)} (${WEEKDAYS[day.getDay()]}) 내역 관리`} onClose={closeSheet}>
    <p className="sub num">입력한 지출 {total("expense")} · 수입 {total("income")}</p>
    <div className="seg" role="group" aria-label="내역 종류">
      {(["expense", "income"] as const).map(kind => <button key={kind} type="button" className={type === kind ? "on" : ""} aria-pressed={type === kind} onClick={() => openSheet({ ...view, type: kind })}>{kind === "expense" ? "지출" : "수입"}</button>)}
    </div>
    {items.length ? items.map(tx => <TxRow key={tx.id} tx={tx} onEdit={() => openSheet({ kind: "tx", id: tx.id, returnTo: view })} />) : <p className="empty">이 날 입력한 {label}이 없어요.</p>}
    {schedule.length > 0 && <div className="note"><b>{type === "income" ? "급여 일정" : "고정지출 일정"} · 입력 합계와 별도</b>{schedule.map(s => <div className="between" key={s.id}><span>{s.name} · {s.status}</span><span className="num">{won(s.amount, prefs.hide)}</span></div>)}</div>}
    <div className="sheetbtns"><button type="button" className="btn ghost" onClick={closeSheet}>닫기</button><button type="button" className="btn" onClick={() => openSheet({ kind: "tx", date, type, vis: view.filter, returnTo: view })}>+ {label} 추가</button></div>
  </Sheet>;
}
