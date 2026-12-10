"use client";

import { WEEKDAYS } from "@/lib/constants";
import { fromIso, man, md, toIso, won } from "@/lib/format";
import { dueDateInPeriod, periodDays } from "@/lib/period";
import type { Transaction } from "@/lib/types";
import { useLedger } from "@/store/ledger";
import { TxRow } from "./rows";

/** 이번 기간 달력: 날짜별 지출 합계, 급여일·납부일 표시, 누르면 그날 상세 */
export function TxCalendar({
  list,
  selected,
  onSelect,
}: {
  list: Transaction[];
  selected: string | null;
  onSelect: (iso: string | null) => void;
}) {
  const { data, prefs, period, today } = useLedger();
  const hide = prefs.hide;
  const days = periodDays(period);
  const pad = days[0]?.getDay() ?? 0;
  const todayIso = toIso(today);

  const spentByDay: Record<string, number> = {};
  for (const t of list) {
    if (t.type === "expense") spentByDay[t.date] = (spentByDay[t.date] ?? 0) + t.amount;
  }
  const dueIso = (day: number) => toIso(dueDateInPeriod(day, period, data.startDay));
  const fixedDays = new Set(data.fixed.map((f) => dueIso(f.day)));
  const salaryDays = new Set(data.incomes.map((i) => dueIso(i.day)));

  const selectedTx = selected ? list.filter((t) => t.date === selected) : [];
  const selectedFixed = selected ? data.fixed.filter((f) => dueIso(f.day) === selected) : [];
  const selectedIncome = selected ? data.incomes.filter((i) => dueIso(i.day) === selected) : [];

  return (
    <>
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
              onClick={() => onSelect(selected === key ? null : key)}
            >
              <span className="d">
                {showMonth ? `${d.getMonth() + 1}/` : ""}
                {d.getDate()}
              </span>
              <span className="marks">
                {salaryDays.has(key) && <i style={{ background: "var(--brand)" }} />}
                {fixedDays.has(key) && <i style={{ background: "var(--fixed)" }} />}
              </span>
              {spentByDay[key] ? <span className="e num">-{man(spentByDay[key], hide)}</span> : null}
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

      {selected && (
        <>
          <div className="dayhead" style={{ marginTop: 8 }}>
            <span>{md(fromIso(selected))} 상세</span>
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
