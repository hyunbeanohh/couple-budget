"use client";

import { useState } from "react";
import Link from "next/link";
import { FixedRow, IncomeRow } from "@/components/rows";
import { TxCalendar } from "@/components/TxCalendar";
import { useAnimatedNumber } from "@/components/useAnimatedNumber";
import { monthTotals, spendingByCategory, visibleTransactions } from "@/lib/calc";
import { CATEGORIES } from "@/lib/constants";
import { won } from "@/lib/format";
import { dueDateInPeriod } from "@/lib/period";
import { useLedger } from "@/store/ledger";
import { useOpening } from "@/store/opening";
import { SettingsEditor, type Editor } from "./settings/SettingsEditor";
import styles from "./home.module.css";

export default function HomePage() {
  const { data, prefs, period } = useLedger();
  const totals = monthTotals(data);
  // 로딩 화면이 걷힐 때 0원부터 올라간다
  const opening = useOpening();
  const balance = useAnimatedNumber(opening ? 0 : totals.nowLeft - totals.fixedUnpaid);
  const [expanded, setExpanded] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const money = (n: number) => won(n, prefs.hide);
  const due = (day: number) => dueDateInPeriod(day, period, data.startDay);
  const received = data.incomes.filter(i => i.received);
  const tasks = [
    ...data.incomes.filter(i => !i.received),
    ...data.fixed.filter(f => !f.paid),
  ].sort((a, b) => +due(a.day) - +due(b.day));
  // 처음 한 번은 생활비 잔액을 받는다. 먼저 넣고 급여를 체크하면 두 번 더해지므로 맨 아래에 둔다
  const limit = data.carry ? 3 : 2;
  const setBalance = () => setEditor({ kind: "balance", value: Math.max(0, totals.nowLeft) });
  const spending = spendingByCategory(data);
  const budgetAlerts = CATEGORIES.filter(c => !!data.budgets[c.id] && (spending[c.id] ?? 0) >= data.budgets[c.id] * 0.8);
  return <div className={styles.home}>
    <section className={`card ${styles.balance}`}>
      <h1 className={styles.label}>지금 쓸 수 있는 돈</h1>
      <div className={`num ${styles.amount}`}>
        {money(Math.abs(balance))}
        {!prefs.hide && balance < 0 && <span>부족</span>}
      </div>
      <div className={styles.detail}>현재 남은 돈<b>{money(totals.nowLeft)}</b></div>
      <div className={styles.detail}>아직 안 낸 고정비<b>−{money(totals.fixedUnpaid)}</b></div>
      <details className={`${styles.calc} ${styles.breakdown}`}>
        <summary><span>아직 안 들어온 급여는 뺐어요</span>계산 기준</summary>
        <div className="setrow"><span>지난달에서 넘어온 돈</span><b>{money(totals.opening)}</b></div>
        <div className="setrow"><span>입금된 수입</span><b>{money(totals.received)}</b></div>
        <div className="setrow"><span>낸 고정지출</span><b>− {money(totals.fixedPaid)}</b></div>
        <div className="setrow"><span>공동 변동지출</span><b>− {money(totals.sharedVar)}</b></div>
        <div className="setrow"><span>미입금 급여 포함 예상 잔액<br />(남은 고정비 납부 후)</span><b>{money(totals.planLeft - totals.fixedUnpaid)}</b></div>
        <button type="button" className="btn block ghost" onClick={setBalance}>실제 통장 금액에 맞추기</button>
      </details>
    </section>
    <section id="home-tasks" className={`card ${styles.tasks}`}>
      <h3>
        <span>확인할 일 <span className={styles.badge}>{tasks.length + (data.carry ? 0 : 1)}</span></span>
        <Link className="more" href="/fixed">고정지출 보기</Link>
      </h3>
      <div id="pending-tasks">
        {tasks.slice(0, expanded ? tasks.length : limit).map(task =>
          "received" in task
            ? <IncomeRow key={task.id} income={task} onSetup={() => setEditor({ kind: "income", income: task })} />
            : <FixedRow key={task.id} item={task} />
        )}
        {!data.carry && <button type="button" className="item" onClick={setBalance}>
          <span className="grow">
            <span className="nm">지금 남아 있는 생활비</span>
            <span className="sub">받은 급여와 낸 고정비를 체크한 뒤 입력해 주세요</span>
          </span>
          <span className="amt act">입력하기</span>
        </button>}
      </div>
      {tasks.length > limit && (
        <button type="button" className={styles.expand} aria-expanded={expanded}
          aria-controls="pending-tasks" onClick={() => setExpanded(!expanded)}>
          {expanded ? "접기" : `나머지 ${tasks.length - limit}건 보기 ›`}
        </button>
      )}
      {!tasks.length && data.carry && <p className="sub">이번 기간의 급여 입금과 납부를 모두 확인했어요.</p>}
      {received.length > 0 && <details className={styles.calc}><summary>입금 확인한 급여 {received.length}건</summary>{received.map(i => <IncomeRow key={i.id} income={i} />)}</details>}
    </section>
    <section className={`card ${styles.calendar}`}><h3>날짜별 내역<Link className="more" href="/transactions">전체 보기</Link></h3>
      <TxCalendar list={visibleTransactions(data, prefs.viewer)} />
    </section>
    <section className={`card ${styles.progress}`}>
      <h3>예산과 공동 목표<Link className="more" href="/settings">설정</Link></h3>
      {budgetAlerts.map(c => <p className="sub" key={c.id}>{c.name} 예산 {Math.round((spending[c.id] ?? 0) / data.budgets[c.id] * 100)}% 사용</p>)}
      <details className={styles.calc}><summary>예산·목표 진행률 보기</summary>
        {CATEGORIES.map(c => <div className="setrow" key={c.id}><span>{c.name}</span><span className="num">{money(spending[c.id] ?? 0)} / {money(data.budgets[c.id] ?? 0)}</span></div>)}
        {data.goals.map(g => <div className="setrow" key={g.id}><b>{g.name}</b><span className="num">{g.target ? Math.round(100 * g.now / g.target) : 0}%</span></div>)}
      </details>
    </section>
    {editor && <SettingsEditor editor={editor} onClose={() => setEditor(null)} />}
  </div>;
}
