import { WEEKDAYS } from "./constants";

/** 금액을 "1,234원"으로. hide가 켜져 있으면 가린다. */
export function won(n: number, hide = false): string {
  if (hide) return "•••••원";
  const sign = n < 0 ? "-" : "";
  return sign + Math.abs(Math.round(n)).toLocaleString("ko-KR") + "원";
}

/** 금액을 만원 단위로 ("12만") */
export function man(n: number, hide = false): string {
  if (hide) return "•••";
  return Math.round(n / 10000).toLocaleString("ko-KR") + "만";
}

/** 0.1234 -> "12.3%" */
export function pct(ratio: number): string {
  return (Math.round(ratio * 1000) / 10).toFixed(1) + "%";
}

/** 입력칸 문자열에서 숫자만 뽑는다 */
export function parseMoney(text: string): number {
  return Number(text.replace(/[^0-9]/g, "")) || 0;
}

/** 입력칸에 보여줄 콤마 형식 ("" 또는 "1,234") */
export function formatMoneyInput(n: number): string {
  return n ? n.toLocaleString("ko-KR") : "";
}

/** M/D */
export function md(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** 12월 20일 (일) */
export function dayLabel(d: Date): string {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}

/** YYYY-MM-DD */
export function toIso(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** YYYY-MM-DD -> 로컬 자정 Date */
export function fromIso(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
