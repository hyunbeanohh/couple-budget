"use client";

import { useState } from "react";
import { CategoryDonut, MonthlyBarChart } from "@/components/charts";
import { incomeByCategory, monthlySeries, savingRate, spendingByCategory } from "@/lib/calc";
import { CATEGORIES } from "@/lib/constants";
import { pct, won } from "@/lib/format";
import { useLedger } from "@/store/ledger";

import styles from "./stats.module.css";

export default function StatsPage() {
  const { data, prefs, period } = useLedger();
  const hide = prefs.hide;
  const series = monthlySeries(data, period, prefs.viewer);
  const [selected, setSelected] = useState(series.length - 1);
  const current = series[selected] ?? series[series.length - 1];

  const spending = spendingByCategory(data);
  const items = CATEGORIES.filter((c) => spending[c.id])
    .map((c) => ({ category: c, amount: spending[c.id] ?? 0 }))
    .sort((a, b) => b.amount - a.amount);
  const totalSpent = items.reduce((s, x) => s + x.amount, 0) || 1;

  const incomes = incomeByCategory(data);
  const totalIncome = incomes.reduce((s, x) => s + x.amount, 0);

  const past = series.filter((m) => !m.current);
  const avgExp = past.length ? past.reduce((s, m) => s + m.exp, 0) / past.length : 0;
  const avgRate = past.length ? past.reduce((s, m) => s + savingRate(m), 0) / past.length : 0;
  const maxMonth = past.slice().sort((a, b) => b.exp - a.exp)[0];

  return (
    <div className="grid">
      <section className={`card span2 ${styles.monthCard}`}>
        <div className={styles.mobileSummary}>
          <div className={styles.summaryHead}>
            <h2>월 요약</h2>
            <select className="btn ghost" aria-label="요약할 월 선택" value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
              {series.map((month, i) => <option key={i} value={i}>{month.label}{month.current ? " (진행 중)" : ""}</option>)}
            </select>
          </div>
          <dl className={styles.totals}>
            <div><dt>{current.current ? "예정 수입" : "수입"}</dt><dd>{won(current.inc, hide)}</dd></div>
            <div><dt>{current.current ? "현재까지 지출" : "지출"}</dt><dd>{won(current.exp, hide)}</dd></div>
            <div><dt>저축률</dt><dd>{current.current ? "기간 종료 후 계산" : pct(savingRate(current))}</dd></div>
          </dl>
        </div>
        <h3>
          월별 수입·지출
          <span className="legend">
            <span>
              <i className="dot" style={{ background: "var(--chart-inc)" }} />
              수입
            </span>
            <span>
              <i className="dot" style={{ background: "var(--chart-exp)" }} />
              지출
            </span>
            <span>
              <i className="dot" style={{ background: "var(--chart-line)" }} />
              저축률
            </span>
          </span>
        </h3>
        <MonthlyBarChart data={series} selected={selected} onSelect={setSelected} />
        <div className={`tip num ${styles.desktopTip}`}>
          <b>
            {current.label}
            {current.current ? " (진행 중)" : ""}
          </b>{" "}
          · 수입 {won(current.inc, hide)} · 지출 {won(current.exp, hide)}
          {!current.current && ` · 저축률 ${pct(savingRate(current))}`}
          {current.current && (
            <div className="sub" style={{ marginTop: 4 }}>
              {current.label}은 아직 진행 중이라 지금까지 낸 돈만 지출로 잡혀요. 저축률은 기간이
              끝나면 계산해요.
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <h3>{period.label} 변동지출 분류</h3>
        {items.length ? (
          <div className="donutwrap">
            <CategoryDonut items={items} hide={hide} />
            <div className="lg">
              {items.map(({ category, amount }) => (
                <div key={category.id} className="r">
                  <span>
                    <i className="dot" style={{ background: category.color }} />
                    {category.name}
                  </span>
                  <span className="num">
                    {won(amount, hide)}{" "}
                    <span className="sub">{Math.round((amount / totalSpent) * 100)}%</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="empty">이번 달 공동 변동지출이 없어요</div>
        )}
      </section>

      {incomes.length > 0 && <section className="card">
        <h3>{period.label} 들어온 수입 분류</h3>
        {incomes.map((c) => (
          <div key={c.id} className="setrow">
            <span><i className="dot" style={{ background: c.color }} /> {c.name}</span>
            <span className="num">
              {won(c.amount, hide)} <span className="sub">{Math.round((c.amount / totalIncome) * 100)}%</span>
            </span>
          </div>
        ))}
      </section>}

      <section className="card">
        <h3>요약</h3>
        <div className="setrow">
          <span>최근 {past.length}개월 평균 지출</span>
          <b className="num">{won(avgExp, hide)}</b>
        </div>
        <div className="setrow">
          <span>최근 {past.length}개월 평균 저축률</span>
          <b className="num">{pct(avgRate)}</b>
        </div>
        <div className="setrow">
          <span>지출이 가장 많았던 달</span>
          <b>{maxMonth?.label ?? "-"}</b>
        </div>
        <div className="note">막대를 누르면 그 달 요약이 나와요.</div>
      </section>
    </div>
  );
}
