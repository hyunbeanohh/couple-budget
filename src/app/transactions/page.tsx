"use client";

import { useState } from "react";
import { TxRow } from "@/components/rows";
import { TxCalendar } from "@/components/TxCalendar";
import { visibleTransactions } from "@/lib/calc";
import { WEEKDAYS, WHO } from "@/lib/constants";
import { fromIso, md, won } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { useLedger } from "@/store/ledger";
import { useUi, type TxFilter } from "@/store/ui";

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
  const { cloud, data, prefs } = useLedger();
  const [mode, setMode] = useState<Mode>("cal");
  const { txFilter: filter, setTxFilter: setFilter } = useUi();
  const hide = prefs.hide;

  const list = visibleTransactions(data, prefs.viewer).filter(
    (t) => filter === "all" || t.vis === filter,
  );

  const groups = new Map<string, Transaction[]>();
  for (const t of list.slice().sort((a, b) => b.date.localeCompare(a.date))) {
    groups.set(t.date, [...(groups.get(t.date) ?? []), t]);
  }

  return (
    <>
      <div className="between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
        <div className="seg">
          {MODES.map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={mode === k ? "on" : ""}
              aria-pressed={mode === k}
              onClick={() => setMode(k)}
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
          <TxCalendar list={list} filter={filter === "all" ? undefined : filter} />
        ) : groups.size ? (
          [...groups.entries()].map(([date, items]) => {
            const d = fromIso(date);
            const spent = items
              .filter((t) => t.type === "expense")
              .reduce((total, t) => total + t.amount, 0);
            return (
              <div key={date}>
                <div className="dayhead">
                  <span>
                    {md(d)} ({WEEKDAYS[d.getDay()]})
                  </span>
                  <span className="num">-{won(spent, hide)}</span>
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
