"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { getCategory, WEEKDAYS } from "@/lib/constants";
import { fromIso, md, toIso, won } from "@/lib/format";
import { dueDateInPeriod, periodDays } from "@/lib/period";
import type { Transaction, Visibility } from "@/lib/types";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { Icon } from "./Icon";
import styles from "./calendar.module.css";

const mobileQuery = "(max-width: 799px)";
const isMobile = () => window.matchMedia(mobileQuery).matches;
const serverMobile = () => false;

function subscribeMobile(notify: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function compact(amount: number, hide: boolean) {
  if (hide) return "•••";
  if (amount < 10_000) return amount.toLocaleString("ko-KR");
  const unit = amount >= 100_000_000 ? 100_000_000 : 10_000;
  const value = amount / unit;
  return Number(value.toFixed(value >= 100 ? 0 : 1)) + (unit === 10_000 ? "만" : "억");
}

type CalendarProps = { list: Transaction[]; filter?: Visibility };

/** 목록과 동일한 공개 범위를 사용한다. 예정 금액은 직접 입력한 거래에 합산하지 않는다. */
export function TxCalendar({ list, filter }: CalendarProps) {
  const { data, prefs, period, today } = useLedger();
  const { openSheet } = useUi();
  const mobile = useSyncExternalStore(subscribeMobile, isMobile, serverMobile);
  const detailId = useId();
  const hide = prefs.hide;
  const days = periodDays(period);
  const todayIso = toIso(today);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked && picked >= toIso(period.start) && picked <= toIso(period.end)
    ? picked : todayIso;
  const incomeByDay: Record<string, number> = {};
  const spentByDay: Record<string, number> = {};
  for (const t of list) {
    const amounts = t.type === "expense" ? spentByDay : incomeByDay;
    amounts[t.date] = (amounts[t.date] ?? 0) + t.amount;
  }
  const dueIso = (day: number) => toIso(dueDateInPeriod(day, period, data.startDay));
  const fixedDays = new Set(data.fixed.map(f => dueIso(f.day)));
  const salaryDays = new Set(data.incomes.map(i => dueIso(i.day)));
  const openDay = (date: string) => openSheet({
    kind: "day", filter, date,
    type: (incomeByDay[date] || salaryDays.has(date)) && !spentByDay[date] ? "income" : "expense",
  });

  return (
    <div className={styles.calendar}>
      <p className={styles.period}>
        <strong>{md(period.start)} – {md(period.end)}</strong>
        <span>{mobile ? (data.startDay > 1 ? `매월 ${data.startDay}일부터 한 달` : "1일부터 말일까지") : "날짜를 선택해 지출과 수입을 관리하세요."}</span>
      </p>
      <div className="cal">
        {WEEKDAYS.map(w => <div key={w} className="wd">{w}</div>)}
        {Array.from({ length: period.start.getDay() }, (_, i) => (
          <div key={i} className="cell out" aria-hidden="true" />
        ))}
        {days.map((day, index) => {
          const key = toIso(day);
          const earned = incomeByDay[key] ?? 0;
          const spent = spentByDay[key] ?? 0;
          const salary = salaryDays.has(key);
          const bill = fixedDays.has(key);
          const label = [
            md(day), key === todayIso && "오늘", salary && "급여일", bill && "고정지출 납부일",
            earned > 0 && `수입 ${won(earned, hide)}`, spent > 0 && `지출 ${won(spent, hide)}`,
          ].filter(Boolean).join(", ");
          return (
            <button key={key} type="button" className={`cell${key === todayIso ? " today" : ""}${selected === key ? " sel" : ""}`}
              aria-pressed={selected === key} aria-current={key === todayIso ? "date" : undefined}
              aria-label={label} aria-haspopup={mobile ? undefined : "dialog"}
              aria-controls={mobile ? detailId : undefined}
              onClick={() => {
                setPicked(key);
                if (!mobile) openDay(key);
              }}>
              <span className="d">{index === 0 || day.getDate() === 1 ? md(day) : day.getDate()}</span>
              <span className="marks" aria-hidden="true">
                {salary && <i className={styles.salary} />}
                {bill && <i className={styles.bill} />}
              </span>
              {earned > 0 && <span className={`e num ${styles.income}`}>+{compact(earned, hide)}</span>}
              {spent > 0 && <span className="e num">−{compact(spent, hide)}</span>}
            </button>
          );
        })}
      </div>
      <div className={`legend ${styles.legend}`}>
        <span><i className={`dot ${styles.salary}`} /> 급여일</span>
        <span><i className={`dot ${styles.bill}`} /> 고정지출 납부일</span>
        {mobile && <span><i className={styles.today} /> 오늘</span>}
      </div>
      {mobile && <SelectedDay id={detailId} date={selected} filter={filter}
        list={list.filter(t => t.date === selected).reverse()}
        spent={spentByDay[selected] ?? 0} earned={incomeByDay[selected] ?? 0}
        scheduled={salaryDays.has(selected) || fixedDays.has(selected)}
        onDetails={() => openDay(selected)} />}
    </div>
  );
}

function SelectedDay({ id, date, filter, list, spent, earned, scheduled, onDetails }: CalendarProps & {
  id: string; date: string; spent: number; earned: number; scheduled: boolean; onDetails: () => void;
}) {
  const { openSheet } = useUi();
  const { prefs } = useLedger();
  const day = fromIso(date);
  const label = `${day.getMonth() + 1}월 ${day.getDate()}일 (${WEEKDAYS[day.getDay()]})`;
  const expenses = list.filter(t => t.type === "expense").length;
  const incomes = list.length - expenses;
  const money = (n: number) => won(n, prefs.hide);

  return (
    <section id={id} className={styles.day} aria-label={`${label} 거래 요약`}>
      <div className={styles.dayHeader}>
        <div className={styles.summary} aria-live="polite" aria-atomic="true">
          <div>
            <h2>{label}</h2>
            <p>선택한 날짜 · 지출 {expenses}건{incomes > 0 && ` · 수입 ${incomes}건`}</p>
          </div>
          <div className="num">
            {incomes > 0 && <b className={styles.income}>+{money(earned)}</b>}
            {(expenses > 0 || !incomes) && <b>{money(spent)}</b>}
          </div>
        </div>
        <button type="button" className={styles.add} aria-label={`${label} 지출 추가`} aria-haspopup="dialog"
          onClick={() => openSheet({ kind: "tx", date, type: "expense", vis: filter })}>
          <Icon name="plus" />
        </button>
      </div>
      {list.map(tx => {
        const category = getCategory(tx.cat);
        const isIncome = tx.type === "income";
        const type = isIncome ? "수입" : category.name;
        return (
          <button key={tx.id} type="button" className={styles.row} aria-haspopup="dialog"
            onClick={() => openSheet({ kind: "tx", id: tx.id })}>
            <span className={styles.icon} aria-hidden="true"
              style={{ background: `color-mix(in oklab, ${category.color} 15%, var(--card))` }}>
              {isIncome ? "수" : category.short}
            </span>
            <span className={styles.description}>
              <strong>{tx.memo || type}</strong>
              <small>{type} · {tx.vis === "shared" ? "공동" : "나만 보기"}</small>
            </span>
            <b className={isIncome ? styles.income : undefined}>{isIncome && "+"}{money(tx.amount)}</b>
          </button>
        );
      })}
      {scheduled && <button type="button" className={styles.scheduled} aria-haspopup="dialog" onClick={onDetails}>
        이 날의 급여·납부 일정 보기 ›
      </button>}
    </section>
  );
}
