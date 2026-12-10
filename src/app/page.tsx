"use client";

import Link from "next/link";
import { FixedRow, IncomeRow, TxRow } from "@/components/rows";
import { useAnimatedNumber } from "@/components/useAnimatedNumber";
import { monthTotals, spendingByCategory, visibleTransactions } from "@/lib/calc";
import { getCategory, HOME_BUDGET_CATEGORIES } from "@/lib/constants";
import { won } from "@/lib/format";
import { dueDateInPeriod } from "@/lib/period";
import { useLedger } from "@/store/ledger";

export default function HomePage() {
  const { data, prefs, period } = useLedger();
  const hide = prefs.hide;
  const totals = monthTotals(data);
  const animatedLeft = useAnimatedNumber(totals.planLeft);

  const base = Math.max(totals.plan, 1);
  const fixedPct = (totals.fixedPaid / base) * 100;
  const varPct = (totals.sharedVar / base) * 100;

  const dueOf = (day: number) => dueDateInPeriod(day, period, data.startDay).getTime();
  const upcoming = data.fixed
    .filter((f) => !f.paid)
    .sort((a, b) => dueOf(a.day) - dueOf(b.day))
    .slice(0, 3);

  const spending = spendingByCategory(data);
  const recent = visibleTransactions(data, prefs.viewer)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, 5);

  const notReceived = data.incomes.filter((i) => !i.received);
  const nowLeftNote = notReceived.length
    ? `${notReceived.map((i) => i.name).join(", ")} 입금 전 기준`
    : "급여 모두 입금됨";

  return (
    <div className="grid home">
      <section className="card hero">
        <div className="label">{period.label} 남은 돈 (계획)</div>
        <div className="big num">{won(animatedLeft, hide)}</div>
        <div className="sub num">
          급여 {won(totals.plan, hide)} − 낸 고정지출 {won(totals.fixedPaid, hide)} − 공동 변동지출{" "}
          {won(totals.sharedVar, hide)}
        </div>
        <div className="stack" aria-hidden="true">
          <i style={{ width: `${fixedPct}%`, background: "var(--bar-fixed)" }} />
          <i style={{ width: `${varPct}%`, background: "var(--bar-var)" }} />
        </div>
        <div className="legend">
          <span>
            <i className="dot" style={{ background: "var(--bar-fixed)" }} />낸 고정지출
          </span>
          <span>
            <i className="dot" style={{ background: "var(--bar-var)" }} />변동지출
          </span>
          <span>
            <i className="dot" style={{ background: "var(--line)" }} />남은 돈
          </span>
        </div>
        <div className="split">
          <div className="pill">
            <div className="sub">지금 쓸 수 있는 돈</div>
            <div className="v num">{won(totals.nowLeft, hide)}</div>
            <div className="sub">{nowLeftNote}</div>
          </div>
          <div className="pill">
            <div className="sub">고정지출 다 내면</div>
            <div className="v num">{won(totals.planLeft - totals.fixedUnpaid, hide)}</div>
            <div className="sub num">안 낸 고정지출 {won(totals.fixedUnpaid, hide)}</div>
          </div>
        </div>
      </section>

      <section className="card">
        <h3>급여 입금 확인</h3>
        {data.incomes.map((i) => (
          <IncomeRow key={i.id} income={i} />
        ))}
      </section>

      <section className="card w2">
        <h3>
          다가오는 고정지출
          <Link className="more" href="/fixed">
            전체 보기
          </Link>
        </h3>
        {upcoming.length ? (
          upcoming.map((f) => <FixedRow key={f.id} item={f} />)
        ) : (
          <div className="empty">이번 달 고정지출을 모두 냈어요</div>
        )}
      </section>

      <section className="card">
        <h3>
          이번 달 예산
          <Link className="more" href="/settings">
            예산 설정
          </Link>
        </h3>
        {HOME_BUDGET_CATEGORIES.map((id) => {
          const spent = spending[id] ?? 0;
          const budget = data.budgets[id] || 1;
          const ratio = spent / budget;
          const tone = ratio > 1 ? "over" : ratio >= 0.8 ? "warn" : "";
          return (
            <div key={id} style={{ marginBottom: 12 }}>
              <div className="between">
                <span style={{ fontSize: 14, fontWeight: 600 }}>{getCategory(id).name}</span>
                <span className="sub num">
                  {won(spent, hide)} / {won(data.budgets[id] ?? 0, hide)}
                </span>
              </div>
              <div className="bar">
                <i className={tone} style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
              </div>
            </div>
          );
        })}
      </section>

      <section className="card">
        <h3>공동 목표</h3>
        {data.goals.map((g) => {
          const ratio = g.target ? g.now / g.target : 0;
          return (
            <div key={g.id} style={{ marginBottom: 14 }}>
              <div className="between">
                <span style={{ fontSize: 14, fontWeight: 600 }}>{g.name}</span>
                <span className="sub num">{Math.round(ratio * 100)}%</span>
              </div>
              <div className="bar">
                <i style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
              </div>
              <div className="sub num" style={{ marginTop: 4 }}>
                {won(g.now, hide)} / {won(g.target, hide)}
              </div>
            </div>
          );
        })}
      </section>

      <section className="card w2">
        <h3>
          최근 내역
          <Link className="more" href="/transactions">
            전체 보기
          </Link>
        </h3>
        {recent.length ? (
          recent.map((t) => <TxRow key={t.id} tx={t} />)
        ) : (
          <div className="empty">아직 내역이 없어요</div>
        )}
      </section>
    </div>
  );
}
