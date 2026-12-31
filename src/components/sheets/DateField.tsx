"use client";

import { useState } from "react";
import { WEEKDAYS } from "@/lib/constants";
import { dayLabel, fromIso, toIso } from "@/lib/format";
import { useLedger } from "@/store/ledger";
import { Sheet } from "../ui";

import styles from "./entry.module.css";

/** 지금 날짜를 보여 주는 줄. 누르면 입력 창 위로 달력이 한 겹 더 열린다. max보다 뒤의 날짜는 고를 수 없다 */
export function DateField({ value, max, onChange }: { value: string; max: string; onChange: (date: string) => void }) {
  const { today } = useLedger();
  const [open, setOpen] = useState(false);
  const day = fromIso(value);

  return <>
    <button type="button" className={styles.row} aria-label={`날짜: ${dayLabel(day)}`} aria-haspopup="dialog"
      onClick={e => {
        // iOS는 버튼을 눌러도 초점이 옮겨지지 않아 키보드가 남는다
        e.currentTarget.focus();
        setOpen(true);
      }}>
      <b>날짜</b>
      <span className={styles.value}>
        <small>{value === toIso(today) ? "오늘" : `${WEEKDAYS[day.getDay()]}요일`}</small>
        <span className="num">{day.getFullYear()}. {day.getMonth() + 1}. {day.getDate()}.</span>
      </span>
    </button>
    {open && <CalendarSheet value={value} max={max} onPick={date => { onChange(date); setOpen(false); }} onClose={() => setOpen(false)} />}
  </>;
}

function CalendarSheet({ value, max, onPick, onClose }: {
  value: string;
  max: string;
  onPick: (date: string) => void;
  onClose: () => void;
}) {
  const { today } = useLedger();
  const todayIso = toIso(today);
  const [month, setMonth] = useState(() => {
    const day = fromIso(value);
    return new Date(day.getFullYear(), day.getMonth(), 1);
  });
  const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const isLast = toIso(next) > max;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

  return <Sheet className={styles.picker} title="날짜 선택" onBack={onClose} onClose={onClose}
    action={<button type="button" onClick={() => onPick(todayIso)}>오늘</button>}>
    <div className={styles.monthNav}>
      <button type="button" aria-label="이전 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
      <strong aria-live="polite">{month.getFullYear()}년 {month.getMonth() + 1}월</strong>
      <button type="button" aria-label="다음 달" aria-disabled={isLast} onClick={() => { if (!isLast) setMonth(next); }}>›</button>
    </div>
    <div className={styles.days}>
      {WEEKDAYS.map(w => <span key={w} aria-hidden="true">{w}</span>)}
      {Array.from({ length: count }, (_, i) => {
        const day = new Date(month.getFullYear(), month.getMonth(), i + 1);
        const iso = toIso(day);
        return <button key={iso} type="button" className="num" style={i ? undefined : { gridColumnStart: day.getDay() + 1 }}
          aria-label={dayLabel(day)} aria-pressed={iso === value} aria-current={iso === todayIso ? "date" : undefined}
          disabled={iso > max && iso !== value} onClick={() => onPick(iso)}>{i + 1}</button>;
      })}
    </div>
  </Sheet>;
}
