"use client";

import { useState } from "react";
import { FixedRow, IncomeRow } from "@/components/rows";
import { monthTotals } from "@/lib/calc";
import { WHO } from "@/lib/constants";
import { won } from "@/lib/format";
import { dueDateInPeriod } from "@/lib/period";
import type { Income, Payer } from "@/lib/types";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { SettingsEditor } from "../settings/SettingsEditor";

import styles from "./fixed.module.css";

type Filter = "all" | Payer;
const FILTERS: Filter[] = ["all", "me", "wife", "joint"];

export default function FixedPage() {
  const { data, prefs, period } = useLedger();
  const { openSheet } = useUi();
  const [filter, setFilter] = useState<Filter>("all");
  const [showPaid, setShowPaid] = useState(false);
  const [setup, setSetup] = useState<Income | null>(null);
  const hide = prefs.hide;
  const totals = monthTotals(data);

  const dueOf = (day: number) => dueDateInPeriod(day, period, data.startDay).getTime();
  const list = data.fixed
    .filter((f) => filter === "all" || f.payer === filter)
    .sort((a, b) => Number(a.paid) - Number(b.paid) || dueOf(a.day) - dueOf(b.day));
  const unpaid = list.filter((item) => !item.paid);
  const paid = list.filter((item) => item.paid);
  const paidCount = data.fixed.filter((f) => f.paid).length;
  const total = data.fixed.length;

  return (
    <div className={`grid ${styles.page}`}>
      <section className="card span2">
        <div className="between">
          <div>
            <div className="label">{period.label} 고정지출</div>
            <div className="mid num">
              {paidCount} / {total} 납부
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="sub">낸 금액</div>
            <div className="num" style={{ fontWeight: 700 }}>
              {won(totals.fixedPaid, hide)}
            </div>
            <div className="sub num">남은 금액 {won(totals.fixedUnpaid, hide)}</div>
          </div>
        </div>
        <div className="bar" style={{ height: 10, marginTop: 14 }}>
          <i style={{ width: `${total ? (paidCount / total) * 100 : 0}%` }} />
        </div>
      </section>

      {data.incomes.length > 0 && <section className="card span2">
        <h3>급여 입금</h3>
        {data.incomes.map((i) => <IncomeRow key={i.id} income={i} onSetup={() => setSetup(i)} />)}
      </section>}

      <section className="card span2">
        <div className="chips">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={`fchip${filter === f ? " on" : ""}`}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === "all" ? "전체" : WHO[f]}
            </button>
          ))}
        </div>

        {list.length ? (
          <>
            <h3 className={styles.mobileHeading}>미납 {unpaid.length}건</h3>
            {unpaid.map((f) => <FixedRow key={f.id} item={f} />)}
            {!unpaid.length && <p className={styles.noUnpaid}>미납 항목이 없어요.</p>}
            {paid.length > 0 && <>
              <button type="button" className={styles.paidToggle} aria-expanded={showPaid}
                aria-controls="fixed-paid-items" onClick={() => setShowPaid(!showPaid)}>
                <strong>납부 완료 {paid.length}건</strong><span>{showPaid ? "접기" : "펼치기"}</span>
              </button>
              <div id="fixed-paid-items" className={showPaid ? undefined : styles.folded}>
                {paid.map((f) => <FixedRow key={f.id} item={f} />)}
              </div>
            </>}
          </>
        ) : (
          <div className="empty">항목이 없어요</div>
        )}

        <button
          type="button"
          className="btn ghost block"
          style={{ marginTop: 12 }}
          onClick={() => openSheet({ kind: "fixed", id: null })}
        >
          + 고정지출 추가
        </button>
        <div className="note">
          카드값은 고정지출에 넣지 마세요. 카드로 쓴 돈은 이미 내역(변동지출)에 기록되니까 두 번
          빠지게 돼요. 금액이 매달 바뀌는 항목은 체크할 때 실제 금액을 입력해요.
        </div>
      </section>
      {setup && <SettingsEditor editor={{ kind: "income", income: setup }} onClose={() => setSetup(null)} />}
    </div>
  );
}
