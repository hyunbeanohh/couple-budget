"use client";

import { useState } from "react";
import { TxRow } from "@/components/rows";
import { TxCalendar } from "@/components/TxCalendar";
import { visibleTransactions } from "@/lib/calc";
import { WEEKDAYS, WHO } from "@/lib/constants";
import { fromIso, md, won } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { useLedger } from "@/store/ledger";

type Mode = "list" | "cal";
type Filter = "all" | "shared" | "private";

const MODES: [Mode, string][] = [
  ["list", "목록"],
  ["cal", "캘린더"],
];
const FILTERS: [Filter, string][] = [
  ["all", "전체"],
  ["shared", "공동"],
  ["private", "나만 보기"],
];

export default function TransactionsPage() {
  const { data, prefs } = useLedger();
  const [mode, setMode] = useState<Mode>("list");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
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
          <TxCalendar list={list} selected={selectedDay} onSelect={setSelectedDay} />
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
        {WHO[prefs.viewer]} 화면이에요. 상대가 &quot;나만 보기&quot;로 입력한 지출은 내역·금액·합계
        모두 보이지 않아요. 위의 보는 사람을 바꿔서 확인해 보세요.
      </div>
    </>
  );
}
