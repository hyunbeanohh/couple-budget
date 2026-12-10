"use client";

import { useState } from "react";
import { useUi } from "@/store/ui";
import { WEEKDAYS } from "@/lib/constants";
import { fromIso, md, toIso, won } from "@/lib/format";
import { dueDateInPeriod, periodDays } from "@/lib/period";
import type { Transaction, Visibility } from "@/lib/types";
import { useLedger } from "@/store/ledger";
import { TxRow } from "./rows";

/** 이번 기간 달력: 날짜별 지출 합계, 급여일·납부일 표시, 누르면 그날 상세 */
export function TxCalendar({
  list,
  defaultVis = "shared",
  dayDialog = false,
}: {
  list: Transaction[];
  defaultVis?: Visibility;
  dayDialog?: boolean;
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

  const selectedTx = selected ? list.filter((t) => t.date === selected) : [];
  const selectedFixed = selected ? data.fixed.filter((f) => dueIso(f.day) === selected) : [];
  const selectedIncome = selected ? data.incomes.filter((i) => dueIso(i.day) === selected) : [];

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
              aria-haspopup={dayDialog ? "dialog" : undefined}
              onClick={() => {
                onSelect(key);
                if (dayDialog) openSheet({ kind: "day", date: key, type: incomeByDay[key] && !spentByDay[key] ? "income" : "expense" });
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

      {!dayDialog && selected && (
        <>
          <div className="dayhead" style={{ marginTop: 8 }}>
            <span>{md(fromIso(selected))} 상세</span>
          </div>
          <div className="sub num">입력한 지출 {won(spentByDay[selected] ?? 0, hide)} · 수입 {won(incomeByDay[selected] ?? 0, hide)}</div>
          <div className="sheetbtns" style={{ margin: "10px 0" }}>
            <button type="button" className="btn ghost sm" onClick={() => openSheet({ kind: "tx", date: selected, type: "expense", vis: defaultVis })}>+ 지출 추가</button>
            <button type="button" className="btn ghost sm" onClick={() => openSheet({ kind: "tx", date: selected, type: "income", vis: defaultVis })}>+ 수입 추가</button>
          </div>
          {selectedIncome.map((i) => (
            <div key={i.id} className="tx">
              <div className="ico" style={{ color: "var(--brand)" }}>
                급
              </div>
              <div className="grow">
                <div className="nm" style={{ fontSize: 14 }}>
                  {i.name}
                </div>
                <div className="sub">{i.received ? "입금 완료" : "입금 예정"}</div>
              </div>
              <div className="amt num" style={{ color: "var(--income)" }}>
                +{won(i.amount, hide)}
              </div>
            </div>
          ))}
          {selectedFixed.map((f) => (
            <div key={f.id} className="tx">
              <div className="ico" style={{ color: "var(--fixed)" }}>
                고
              </div>
              <div className="grow">
                <div className="nm" style={{ fontSize: 14 }}>
                  {f.name}
                </div>
                <div className="sub">고정지출 · {f.paid ? "납부 완료" : "납부 예정"}</div>
              </div>
              <div className="amt num">-{won(f.actual ?? f.amount, hide)}</div>
            </div>
          ))}
          {selectedTx.map((t) => (
            <TxRow key={t.id} tx={t} />
          ))}
          {!selectedTx.length && !selectedFixed.length && !selectedIncome.length && (
            <div className="empty">이 날은 내역이 없어요</div>
          )}
        </>
      )}
    </>
  );
}
