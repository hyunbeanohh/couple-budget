"use client";

import { useState } from "react";
import Link from "next/link";
import { FixedRow, IncomeRow } from "@/components/rows";
import { useAnimatedNumber } from "@/components/useAnimatedNumber";
import { monthTotals, spendingByCategory } from "@/lib/calc";
import { CATEGORIES, getCategory, WHO } from "@/lib/constants";
import { fromIso, md, won } from "@/lib/format";
import { dueDateInPeriod } from "@/lib/period";
import { useLedger } from "@/store/ledger";
import { useOpening } from "@/store/opening";
import { useUi } from "@/store/ui";
import { SettingsEditor, type Editor } from "./settings/SettingsEditor";
import styles from "./home.module.css";

/** 홈에는 급한 것만 보여 주고 나머지는 각 탭으로 보낸다 */
const MAX_ROWS = 3;

export default function HomePage() {
  const { data, prefs, period } = useLedger();
  const totals = monthTotals(data);
  // 로딩 화면이 걷힐 때 0원부터 올라간다
  const opening = useOpening();
  const balance = useAnimatedNumber(opening ? 0 : totals.nowLeft - totals.fixedUnpaid);
  const [editor, setEditor] = useState<Editor | null>(null);
  const money = (n: number) => won(n, prefs.hide);
  const due = (day: number) => dueDateInPeriod(day, period, data.startDay);
  const tasks = [
    ...data.incomes.filter(i => !i.received),
    ...data.fixed.filter(f => !f.paid),
  ].sort((a, b) => +due(a.day) - +due(b.day));
  // 처음 한 번은 생활비 잔액을 받는다. 먼저 넣고 급여를 체크하면 두 번 더해지므로 맨 아래에 둔다
  const taskCount = tasks.length + (data.carry ? 0 : 1);
  const setBalance = () => setEditor({ kind: "balance", value: Math.max(0, totals.nowLeft) });
  return <div className={styles.home}>
    <section className={`card ${styles.balance}`}>
      <details>
        <summary>
          <h1 className={styles.label}>지금 쓸 수 있는 돈</h1>
          <span className={`num ${styles.amount}`}>
            {money(Math.abs(balance))}
            {!prefs.hide && balance < 0 && <span>부족</span>}
          </span>
          <span className={`num ${styles.formula}`}>
            {totals.fixedUnpaid ? `남은 돈 ${money(totals.nowLeft)} − 낼 돈 ${money(totals.fixedUnpaid)}`
              : data.fixed.length ? "이번 달 고정지출을 모두 냈어요" : "아직 등록한 고정지출이 없어요"}
          </span>
        </summary>
        <div className={styles.breakdown}>
          <div className="setrow"><span>지난달에서 넘어온 돈</span><b>{money(totals.opening)}</b></div>
          <div className="setrow"><span>입금된 수입</span><b>{money(totals.received)}</b></div>
          <div className="setrow"><span>낸 고정지출</span><b>− {money(totals.fixedPaid)}</b></div>
          <div className="setrow"><span>공동 변동지출</span><b>− {money(totals.sharedVar)}</b></div>
          <div className="setrow"><span>아직 안 낸 고정지출</span><b>− {money(totals.fixedUnpaid)}</b></div>
          <div className="setrow"><span>안 들어온 급여까지 더하면</span><b>{money(totals.planLeft - totals.fixedUnpaid)}</b></div>
          <button type="button" className="btn block ghost" onClick={setBalance}>실제 통장 금액에 맞추기</button>
        </div>
      </details>
    </section>
    {taskCount > 0 && <section className={`card ${styles.tasks}`}>
      <h3>확인할 일 {taskCount}<Link className="more" href="/fixed">모두 보기</Link></h3>
      {tasks.slice(0, data.carry ? MAX_ROWS : MAX_ROWS - 1).map(task =>
        "received" in task
          ? <IncomeRow key={task.id} compact income={task} onSetup={() => setEditor({ kind: "income", income: task })} />
          : <FixedRow key={task.id} compact item={task} />
      )}
      {!data.carry && <button type="button" className="item" onClick={setBalance}>
        <span className="grow">
          <span className="nm">지금 남아 있는 생활비</span>
          <span className="sub">받은 급여와 낸 고정비를 체크한 뒤 입력해 주세요</span>
        </span>
        <span className="amt act">입력하기</span>
      </button>}
    </section>}
    <Spending />
    {editor && <SettingsEditor editor={editor} onClose={() => setEditor(null)} />}
  </div>;
}

/** 공동 변동지출 합계, 예산 대비 비율, 최근 내역. 분류별 금액은 통계, 날짜별 금액은 내역에서 본다 */
function Spending() {
  const { data, prefs } = useLedger();
  const { openSheet } = useUi();
  const money = (n: number) => won(n, prefs.hide);
  const spending = spendingByCategory(data);
  const spent = monthTotals(data).sharedVar;
  const budget = CATEGORIES.reduce((sum, c) => sum + (data.budgets[c.id] ?? 0), 0);
  const percent = budget ? Math.round(spent / budget * 100) : 0;
  const alerts = CATEGORIES.flatMap(c => {
    const limit = data.budgets[c.id];
    const used = spending[c.id] ?? 0;
    return limit && used >= limit * 0.8 ? [`${c.name} ${Math.round(used / limit * 100)}%`] : [];
  });
  // 같은 날이면 나중에 넣은 것이 먼저 온다
  const recent = data.tx.filter(t => t.vis === "shared" && t.type === "expense").reverse()
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_ROWS);
  return <section className={`card ${styles.spending}`}>
    <h3><span>이번 달 쓴 돈 <small>고정지출 제외</small></span><Link className="more" href="/transactions">내역 보기</Link></h3>
    <div className="between">
      <span className="mid num">{money(spent)}</span>
      {budget > 0 && <span className="sub num">예산의 {percent}%</span>}
    </div>
    {budget > 0 && <div className="bar"><i className={percent > 100 ? "over" : percent >= 80 ? "warn" : ""} style={{ width: `${Math.min(100, percent)}%` }} /></div>}
    {alerts.length > 0 && <p className={styles.alert}>예산을 80% 이상 썼어요: {alerts.join(", ")}</p>}
    {recent.length > 0 && <div className={styles.recent}>
      {recent.map(t => <button key={t.id} type="button" className="item" aria-haspopup="dialog" onClick={() => openSheet({ kind: "tx", id: t.id })}>
        <span className="grow">{t.memo || getCategory(t.cat).name}</span>
        <span className="sub">{WHO[t.owner]} · {md(fromIso(t.date))}</span>
        <span className="amt num">{money(t.amount)}</span>
      </button>)}
    </div>}
  </section>;
}
