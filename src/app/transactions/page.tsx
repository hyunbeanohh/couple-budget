"use client";

import { useState } from "react";
import { TxRow } from "@/components/rows";
import { TxCalendar } from "@/components/TxCalendar";
import { ledgerOn, visibleTransactions } from "@/lib/calc";
import { WEEKDAYS, WHO } from "@/lib/constants";
import { fromIso, md, toIso, won } from "@/lib/format";
import { getPeriod } from "@/lib/period";
import type { Transaction } from "@/lib/types";
import { useLedger } from "@/store/ledger";
import { useUi, type TxFilter } from "@/store/ui";

import styles from "./transactions.module.css";

type Mode = "list" | "cal";

const MODES: [Mode, string][] = [
  ["cal", "캘린더"],
  ["list", "목록"],
];
const FILTERS: [TxFilter, string][] = [
  ["all", "전체"],
  ["shared", "공동"],
  ["private", "나만 보기"],
];

export default function TransactionsPage() {
  const { cloud, allData, prefs, today } = useLedger();
  const [mode, setMode] = useState<Mode>("cal");
  const { txFilter: filter, setTxFilter: setFilter, setPickedDate } = useUi();
  const hide = prefs.hide;
  // 비어 있으면 오늘이 들어 있는 기간을 본다
  const [anchor, setAnchor] = useState<Date | null>(null);
  const { data, period } = ledgerOn(anchor ?? today, allData, today);
  const isCurrent = period.end >= today;
  const year = period.end.getFullYear();
  /** 지난 기간의 달력을 보는 동안에는 하단 + 버튼도 그 기간의 날짜로 연다 */
  const show = (nextMode: Mode, date: Date | null) => {
    setMode(nextMode);
    setAnchor(date);
    const next = date && getPeriod(date, allData.startDay);
    setPickedDate(nextMode === "cal" && next && next.end < today ? toIso(next.end) : null);
  };
  const move = (from: Date, days: number) => show(mode, new Date(from.getFullYear(), from.getMonth(), from.getDate() + days));

  const list = visibleTransactions(data, prefs.viewer).filter(
    (t) => filter === "all" || t.vis === filter,
  );

  const groups = new Map<string, Transaction[]>();
  for (const t of list.slice().sort((a, b) => b.date.localeCompare(a.date))) {
    groups.set(t.date, [...(groups.get(t.date) ?? []), t]);
  }

  return (
    <>
      <div className={styles.month} role="group" aria-label="볼 기간">
        <button type="button" aria-label="이전 달 보기" onClick={() => move(period.start, -1)}>‹</button>
        <strong aria-live="polite">{year !== today.getFullYear() && `${year}년 `}{period.label}</strong>
        <button type="button" aria-label="다음 달 보기" disabled={isCurrent} onClick={() => move(period.end, 1)}>›</button>
        {!isCurrent && <button type="button" className={styles.now} onClick={() => show(mode, null)}>이번 달로</button>}
      </div>
      <div className="between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
        <div className="seg">
          {MODES.map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={mode === k ? "on" : ""}
              aria-pressed={mode === k}
              onClick={() => show(k, anchor)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="chips" style={{ margin: 0 }}>
          {FILTERS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`fchip${filter === k ? " on" : ""}`}
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <section className="card">
        {mode === "cal" ? (
          <TxCalendar data={data} period={period} list={list} filter={filter === "all" ? undefined : filter} />
        ) : groups.size ? (
          [...groups.entries()].map(([date, items]) => {
            const d = fromIso(date);
            const total = (type: Transaction["type"]) =>
              items.filter((t) => t.type === type).reduce((n, t) => n + t.amount, 0);
            const earned = total("income");
            const spent = total("expense");
            return (
              <div key={date}>
                <div className="dayhead">
                  <span>
                    {md(d)} ({WEEKDAYS[d.getDay()]})
                  </span>
                  <span className="num">
                    {[earned > 0 && `+${won(earned, hide)}`, spent > 0 && `-${won(spent, hide)}`].filter(Boolean).join(" · ")}
                  </span>
                </div>
                {items.map((t) => (
                  <TxRow key={t.id} tx={t} />
                ))}
              </div>
            );
          })
        ) : (
          <div className="empty">내역이 없어요</div>
        )}
      </section>

      <div className="note">
        {cloud
          ? "개인 내역은 나만 볼 수 있고 공동 합계에서 제외돼요."
          : `시연 모드 · ${WHO[prefs.viewer]} 화면이에요. 개인 내역은 공동 합계에서 제외돼요. 이 브라우저의 설정에서 보는 사람을 바꾸면 각자의 개인 내역도 확인할 수 있어요.`}
      </div>
    </>
  );
}
