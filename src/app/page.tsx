"use client";

import Link from "next/link";
import { FixedRow, IncomeRow } from "@/components/rows";
import { TxCalendar } from "@/components/TxCalendar";
import { useAnimatedNumber } from "@/components/useAnimatedNumber";
import { monthTotals, spendingByCategory, visibleTransactions } from "@/lib/calc";
import { CATEGORIES } from "@/lib/constants";
import { toIso, won } from "@/lib/format";
import { dueDateInPeriod } from "@/lib/period";
import { useLedger } from "@/store/ledger";
import styles from "./home.module.css";

export default function HomePage() {
  const { data, prefs, period, today } = useLedger();
  const totals = monthTotals(data);
  const balance = useAnimatedNumber(totals.nowLeft);
  const money = (n: number) => won(n, prefs.hide);
  const due = (day: number) => dueDateInPeriod(day, period, data.startDay);
  const pendingSalary = data.incomes.filter(i => !i.received);
  const received = data.incomes.filter(i => i.received);
  const unpaid = data.fixed.filter(f => !f.paid).sort((a,b) => +due(a.day) - +due(b.day));
  const todayKey = toIso(today);
  const dueToday = [...unpaid, ...pendingSalary].filter(x => toIso(due(x.day)) === todayKey).length;
  const spending = spendingByCategory(data);
  const budgetAlerts = CATEGORIES.filter(c => !!data.budgets[c.id] && (spending[c.id] ?? 0) >= data.budgets[c.id] * 0.8);
  return <div className={styles.home}>
    <section className={`card ${styles.balance}`}>
      <h1 className={styles.label}>지금 쓸 수 있는 돈</h1>
      <div className="big num">{money(balance)}</div>
      <details className={styles.calc}><summary>잔액 계산 기준</summary>
        <div className="setrow"><span>입금된 수입</span><b>{money(totals.received)}</b></div>
        <div className="setrow"><span>낸 고정지출</span><b>− {money(totals.fixedPaid)}</b></div>
        <div className="setrow"><span>공동 변동지출</span><b>− {money(totals.sharedVar)}</b></div>
        <div className="setrow"><span>미입금 급여까지 포함한 계획 잔액</span><b>{money(totals.planLeft)}</b></div>
        <div className="setrow"><span>고정지출까지 모두 낸 뒤</span><b>{money(totals.planLeft - totals.fixedUnpaid)}</b></div>
      </details>
      {dueToday > 0 && <a className={styles.textLink} href="#home-tasks">오늘 확인할 급여·납부 {dueToday}건 보기</a>}
    </section>
    <section className={`card ${styles.calendar}`}><h3>날짜별 내역<Link className="more" href="/transactions">전체 보기</Link></h3>
      <TxCalendar list={visibleTransactions(data, prefs.viewer)} />
    </section>
    <section id="home-tasks" className={`card ${styles.tasks}`}><h3>확인할 일<Link className="more" href="/fixed">고정지출 보기</Link></h3>
      {pendingSalary.map(i => <IncomeRow key={i.id} income={i} />)}
      {unpaid.slice(0,3).map(f => <FixedRow key={f.id} item={f} />)}
      {unpaid.length > 3 && <Link className={styles.textLink} href="/fixed">미납 {unpaid.length}건 전체 보기</Link>}
      {!pendingSalary.length && !unpaid.length && <p className="sub">이번 기간의 급여 입금과 납부를 모두 확인했어요.</p>}
      {received.length > 0 && <details className={styles.calc}><summary>입금 확인한 급여 {received.length}건</summary>{received.map(i => <IncomeRow key={i.id} income={i} />)}</details>}
    </section>
    <section className={`card ${styles.progress}`}>
      <h3>예산과 공동 목표<Link className="more" href="/settings">설정</Link></h3>
      {budgetAlerts.map(c => <p className="sub" key={c.id}>{c.name} 예산 {Math.round((spending[c.id] ?? 0) / data.budgets[c.id] * 100)}% 사용</p>)}
      <details className={styles.calc}><summary>예산·목표 진행률 보기</summary>
        {CATEGORIES.map(c => <div className="setrow" key={c.id}><span>{c.name}</span><span className="num">{money(spending[c.id] ?? 0)} / {money(data.budgets[c.id] ?? 0)}</span></div>)}
        {data.goals.map(g => <div className="setrow" key={g.id}><b>{g.name}</b><span className="num">{g.target ? Math.round(100 * g.now / g.target) : 0}%</span></div>)}
      </details>
    </section>
  </div>;
}
