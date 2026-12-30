"use client";

import { getCategory, WHO } from "@/lib/constants";
import { fromIso, md, won } from "@/lib/format";
import { daysUntil, dueDateInPeriod } from "@/lib/period";
import type { FixedExpense, Income, Transaction } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { Icon } from "./Icon";
import { PersonChip, PrivateChip } from "./ui";

function checkDate(date?: string | null) {
  return date?.includes("-") ? md(fromIso(date)) : date ?? "";
}

/** 오늘 / D-3 / 2일 지남 */
export function DueTag({ date }: { date: Date }) {
  const { today } = useLedger();
  const n = daysUntil(date, today);
  if (n === 0) return <span className="dd today">오늘</span>;
  if (n > 0) return <span className="dd">D-{n}</span>;
  return <span className="dd late">{-n}일 지남</span>;
}

/** 급여 입금 체크 줄. 금액을 아직 안 넣었으면 체크 대신 입력을 안내한다. compact는 홈에 쓰는 한 줄 모양 */
export function IncomeRow({ income, onSetup, compact }: { income: Income; onSetup?: () => void; compact?: boolean }) {
  const { data, prefs, period } = useLedger();
  const { toggleIncome } = useLedgerActions();
  const due = dueDateInPeriod(income.day, period, data.startDay);

  if (onSetup && !income.amount && !income.received) {
    return (
      <button type="button" className="item" onClick={onSetup}>
        <span className="grow">
          <span className="nm">
            {income.name} <PersonChip who={income.owner} />
          </span>
          <span className="sub">급여를 입력해 주세요</span>
        </span>
        <span className="amt act">입력하기</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`item${income.received ? " done" : ""}`}
      aria-pressed={income.received}
      onClick={() => toggleIncome(income.id)}
    >
      <span className="check">
        <Icon name="ok" />
      </span>
      <span className="grow">
        <span className="nm">
          {income.name} <PersonChip who={income.owner} />
          {compact && <DueTag date={due} />}
        </span>
        {!compact && <span className="sub">
          매월 {income.day}일 ·{" "}
          {income.received ? (
            `입금 완료 ${checkDate(income.recvDate)}`
          ) : (
            <>
              {md(due)} 예정 <DueTag date={due} />
            </>
          )}
        </span>}
      </span>
      <span className="amt num">{compact && "+"}{won(income.amount, prefs.hide)}</span>
    </button>
  );
}

/** 고정지출 납부 체크 줄. compact는 홈에 쓰는 한 줄 모양이고 수정은 고정지출 탭에서 한다 */
export function FixedRow({ item, compact }: { item: FixedExpense; compact?: boolean }) {
  const { data, prefs, period } = useLedger();
  const { toggleFixed } = useLedgerActions();
  const { openSheet } = useUi();
  const due = dueDateInPeriod(item.day, period, data.startDay);
  const paidAmount = item.paid && item.actual != null ? item.actual : item.amount;
  const toggle = () => toggleFixed(item.id, prefs.viewer);

  return (
    <div className={`item${item.paid ? " done" : ""}`}>
      <button
        type="button"
        className="check"
        aria-label={`${item.name} ${item.paid ? "체크 해제" : "납부 체크"}`}
        aria-pressed={item.paid}
        onClick={toggle}
      >
        <Icon name="ok" />
      </button>
      <button type="button" className="grow" onClick={toggle}>
        <span className="nm">
          {item.name} <PersonChip who={item.payer} />
          {compact ? <DueTag date={due} /> : <>
            {item.varies && <span className="chip vary">금액 변동</span>}
            {item.endNext && <span className="chip">다음 달부터 삭제</span>}
          </>}
        </span>
        {!compact && <span className="sub">
          {item.paid ? (
            `${WHO[item.paidBy ?? "me"]}가 체크 · ${checkDate(item.paidOn)}`
          ) : (
            <>
              매월 {item.day}일 · {md(due)} <DueTag date={due} />
            </>
          )}
        </span>}
      </button>
      <div className="amt num">
        {won(paidAmount, prefs.hide)}
        {item.paid && item.actual != null && item.actual !== item.amount && (
          <div className="sub">예상 {won(item.amount, prefs.hide)}</div>
        )}
      </div>
      {!compact && <button
        type="button"
        className="menu"
        aria-label={`${item.name} 수정`}
        onClick={() => openSheet({ kind: "fixed", id: item.id })}
      >
        <Icon name="dots" size={18} />
      </button>}
    </div>
  );
}

/** 변동지출·수입 내역 줄 */
export function TxRow({ tx, onEdit }: { tx: Transaction; onEdit?: () => void }) {
  const { prefs } = useLedger();
  const { openSheet } = useUi();
  const c = getCategory(tx.cat);
  const income = tx.type === "income";

  return (
    <div className="tx">
      <div
        className="ico"
        style={{ color: c.color, background: `color-mix(in oklab, ${c.color} 14%, transparent)` }}
      >
        {c.short}
      </div>
      <div className="grow">
        <div className="nm" style={{ fontSize: 14 }}>
          {tx.memo || (income ? "수입" : c.name)} {tx.vis === "private" && <PrivateChip />}
        </div>
        <div className="sub">
          {income ? "수입" : c.name} · {WHO[tx.owner]} · {md(fromIso(tx.date))}
        </div>
      </div>
      <div className="amt num" style={income ? { color: "var(--income)" } : undefined}>
        {income ? "+" : "-"}
        {won(tx.amount, prefs.hide)}
      </div>
      <button type="button" className="menu" aria-label={`${tx.memo || (income ? "수입" : c.name)} 수정`} onClick={onEdit ?? (() => openSheet({ kind: "tx", id: tx.id }))}><Icon name="dots" size={18} /></button>
    </div>
  );
}
