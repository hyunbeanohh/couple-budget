import { startOfDay } from "./format";

/**
 * 가계부의 한 달. 기본은 1일 ~ 말일이다.
 * 시작일을 25일로 바꾸면 11/25 ~ 12/24가 한 기간이고, 이름은 끝나는 달 기준 "12월"이다.
 */
export interface Period {
  start: Date;
  end: Date;
  /** 끝나는 달 (1~12) */
  month: number;
  /** "12월" */
  label: string;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** 날짜가 그 달에 없으면 (예: 2월 30일) 그 달 마지막 날로 맞춘다 */
function clampedDate(year: number, month: number, day: number): Date {
  return new Date(year, month, Math.min(day, lastDayOfMonth(year, month)));
}

export function getPeriod(today: Date, startDay: number): Period {
  const t = startOfDay(today);
  const startMonthOffset = t.getDate() >= startDay ? 0 : -1;
  const start = clampedDate(t.getFullYear(), t.getMonth() + startMonthOffset, startDay);
  // 다음 기간 시작 전날이 끝
  const nextStart = clampedDate(start.getFullYear(), start.getMonth() + 1, startDay);
  const end = new Date(nextStart.getFullYear(), nextStart.getMonth(), nextStart.getDate() - 1);
  const month = end.getMonth() + 1;
  return { start, end, month, label: `${month}월` };
}

/**
 * 매월 N일이 이번 기간 안에서 실제로 며칠인지.
 * 시작일 이후 날짜는 시작 달, 그 전 날짜는 끝나는 달에 있다.
 */
export function dueDateInPeriod(day: number, period: Period, startDay: number): Date {
  const base = day >= startDay ? period.start : period.end;
  return clampedDate(base.getFullYear(), base.getMonth(), day);
}

/** 오늘 기준 남은 일수 (지났으면 음수) */
export function daysUntil(target: Date, today: Date): number {
  return Math.round((startOfDay(target).getTime() - startOfDay(today).getTime()) / 86_400_000);
}

/** 기간 안의 모든 날짜 */
export function periodDays(period: Period): Date[] {
  const days: Date[] = [];
  for (
    let d = new Date(period.start);
    d <= period.end;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
  ) {
    days.push(d);
  }
  return days;
}
