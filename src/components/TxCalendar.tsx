"use client";

import { useState } from "react";
import { useUi } from "@/store/ui";
import { WEEKDAYS } from "@/lib/constants";
import { md, toIso } from "@/lib/format";
import { dueDateInPeriod, periodDays } from "@/lib/period";
import type { Transaction, Visibility } from "@/lib/types";
import { useLedger } from "@/store/ledger";


/** 이번 기간 달력: 날짜별 지출 합계, 급여일·납부일 표시, 누르면 그날 상세 */
export function TxCalendar({
  list,
  filter,
}: {
  list: Transaction[];
  filter?: Visibility;
}) {
  const { data, prefs, period, today } = useLedger();
  const hide = prefs.hide;
  const days = periodDays(period);
  const pad = days[0]?.getDay() ?? 0;
  const todayIso = toIso(today);

  const { openSheet } = useUi();
  const [picked, onSelect] = useState(todayIso);
  const selected = picked >= toIso(period.start) && picked <= toIso(period.end) ? picked : todayIso;
  const compact = (n: number) => hide ? "•••" : n < 10000 ? n.toLocaleString("ko-KR") : `${Number((n / 10000).toFixed(1))}만`;
  const incomeByDay: Record<string, number> = {};
  const spentByDay: Record<string, number> = {};
  for (const t of list) {
    const amounts = t.type === "expense" ? spentByDay : incomeByDay;
    amounts[t.date] = (amounts[t.date] ?? 0) + t.amount;
  }
  const dueIso = (day: number) => toIso(dueDateInPeriod(day, period, data.startDay));
  const fixedDays = new Set(data.fixed.map((f) => dueIso(f.day)));
  const salaryDays = new Set(data.incomes.map((i) => dueIso(i.day)));

  return (
    <>
      <p className="sub">{md(period.start)} ~ {md(period.end)} · 날짜를 선택해 지출과 수입을 관리하세요.</p>
      <div className="cal">
        {WEEKDAYS.map((w) => (
          <div key={w} className="wd">
            {w}
          </div>
        ))}
        {Array.from({ length: pad }, (_, i) => (
          <div key={`pad-${i}`} className="cell out" />
        ))}
        {days.map((d, index) => {
          const key = toIso(d);
          const showMonth = index === 0 || d.getDate() === 1;
          return (
            <button
              key={key}
              type="button"
              className={`cell${key === todayIso ? " today" : ""}${selected === key ? " sel" : ""}`}
              aria-pressed={selected === key}
              aria-label={`${md(d)} 상세`}
              aria-haspopup="dialog"
              onClick={() => {
                onSelect(key);
                openSheet({ kind: "day", filter, date: key, type: incomeByDay[key] && !spentByDay[key] ? "income" : "expense" });
              }}
            >
              <span className="d">
                {showMonth ? `${d.getMonth() + 1}/` : ""}
                {d.getDate()}
              </span>
              <span className="marks">
                {salaryDays.has(key) && <i style={{ background: "var(--brand)" }} />}
                {fixedDays.has(key) && <i style={{ background: "var(--fixed)" }} />}
              </span>
              {incomeByDay[key] > 0 && <span className="e num" style={{ color: "var(--income)" }}>+{compact(incomeByDay[key])}</span>}
              {spentByDay[key] > 0 && <span className="e num">-{compact(spentByDay[key])}</span>}
            </button>
          );
        })}
      </div>

      <div className="legend" style={{ marginTop: 10 }}>
        <span>
          <i className="dot" style={{ background: "var(--brand)" }} />
          급여일
        </span>
        <span>
          <i className="dot" style={{ background: "var(--fixed)" }} />
          고정지출 납부일
        </span>
      </div>

    </>
  );
}
