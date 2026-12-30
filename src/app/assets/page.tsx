"use client";

import { useId, useState, type ReactNode } from "react";
import { NetWorthLine } from "@/components/charts";
import { PersonChip, PrivateChip, Switch } from "@/components/ui";
import { monthlySeries, netWorth, stockTotals } from "@/lib/calc";
import { ASSET_GROUPS } from "@/lib/constants";
import { pct, won } from "@/lib/format";
import type { Goal } from "@/lib/types";
import { useLedger } from "@/store/ledger";
import { SettingsEditor } from "../settings/SettingsEditor";
import { AssetEditor, StockEditor } from "./editors";

import styles from "./assets.module.css";

function AssetGroup({ title, total, desktopHeading, wide, children }: {
  title: string; total: string; desktopHeading: ReactNode; wide?: boolean; children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return <section className={`card ${wide ? "span2" : ""} ${styles.group}`}>
    <h3 className={styles.desktopHeading}>{desktopHeading}</h3>
    <h3 className={styles.mobileHeading}>
      <button type="button" className={styles.groupButton} aria-controls={id} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{title}</span><span className={styles.groupTotal}>{total}</span><span className={styles.chevron} aria-hidden="true" />
      </button>
    </h3>
    <div id={id} className={open ? undefined : styles.folded}>{children}</div>
  </section>;
}

type Editor = { kind: "asset" | "stock"; id?: string };

export default function AssetsPage() {
  const { prefs } = useLedger();
  return <Portfolio key={prefs.viewer} />;
}

function Portfolio() {
  const { data, period, prefs: { viewer, hide }, update } = useLedger();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const close = () => setEditor(null);
  const money = (n: number) => won(n, hide);
  const worth = netWorth(data, viewer);
  const stock = stockTotals(data);
  const visible = data.assets.filter(a => a.vis === "shared" || a.owner === viewer);
  const selectedAsset = visible.find(a => a.id === editor?.id);
  const selectedStock = data.stocks.find(s => s.id === editor?.id);

  return <div className={`grid ${styles.page}`}>
    <section className="card span2">
      <div className="between"><div className="label">우리집 순자산 (공개 기준)</div><button className="btn sm ghost" onClick={() => setEditor({ kind: "asset" })}>+ 자산·부채 추가</button></div>
      <div className="big num">{money(worth.shared)}</div>
      {worth.mine !== worth.shared && <div className="sub num">내 비공개 항목 포함 {money(worth.mine)}</div>}
      <NetWorthLine data={monthlySeries(data, period, viewer)} hide={hide} />
    </section>
    {data.goals.length > 0 && <section className="card span2">
      <h3>공동 목표</h3>
      {data.goals.map(g => {
        const percent = g.target ? Math.round(g.now / g.target * 100) : 0;
        return <button type="button" className={`item ${styles.goal}`} key={g.id} aria-haspopup="dialog" onClick={() => setGoal(g)}>
          <span className="between"><span className="nm">{g.name}</span><span className="amt num">{percent}%</span></span>
          <span className="bar"><i style={{ width: `${Math.min(100, percent)}%` }} /></span>
          <span className="sub num">{money(g.now)} / {money(g.target)}</span>
        </button>;
      })}
    </section>}
    {ASSET_GROUPS.map(({ kind, label }) => {
      const items = visible.filter(a => a.kind === kind);
      const sign = kind === "loan" ? -1 : 1;
      const total = money(sign * items.reduce((n, a) => n + a.amount, 0));
      return <AssetGroup key={kind} title={label} total={total} desktopHeading={<>{label}<span className="sub num">{total}</span></>}>
        {items.length ? items.map(a => <button className="item" key={a.id} onClick={() => setEditor({ kind: "asset", id: a.id })}>
          <span className="grow"><span className="nm">{a.name} <PersonChip who={a.owner} /> {a.vis === "private" && <PrivateChip />}</span></span>
          <span className="amt num">{money(sign * a.amount)}</span>
        </button>) : <div className="empty">등록된 항목이 없어요</div>}
      </AssetGroup>;
    })}
    {viewer === "me" ? <AssetGroup title="주식 · 남편" total={money(stock.evaluation)} wide
      desktopHeading={<>주식 · 남편 <span className="chip">직접 입력</span></>}>
      <div className="between"><div><div className="sub">평가금액</div><div className="mid num">{money(stock.evaluation)}</div><div className="sub num">평가손익 {money(stock.profit)}{!hide && ` (${pct(stock.rate)})`}</div></div>
        <button className="btn sm ghost" onClick={() => setEditor({ kind: "stock" })}>+ 종목 추가</button></div>
      {data.stocks.map(s => <button className="item" key={s.id} onClick={() => setEditor({ kind: "stock", id: s.id })}>
        <span className="grow"><span className="nm">{s.name}</span><span className="sub num">{hide ? "•••" : s.qty}주 · 평단 {money(s.avg)} · 현재가 {money(s.price)}</span></span>
        <span className="amt num">{money(s.qty * s.price)}</span>
      </button>)}
      <div className="setrow"><div>아내에게 주식 합계 보여주기<div className="sub">종목명과 매입가는 공유하지 않아요.</div></div>
        <Switch label="주식 합계 공개" on={data.stockShare} onToggle={() => update(d => { d.stockShare = !d.stockShare; })} /></div>
      <div className="note">증권 계좌와 연결하지 않아요. 현재가가 달라지면 종목을 눌러 수정하세요.</div>
    </AssetGroup> : data.stockShare && <section className="card span2"><h3>주식 · 남편 <span className="chip">합계만 공개</span></h3><div className="mid num">{money(stock.evaluation)}</div></section>}
    {goal && <SettingsEditor editor={{ kind: "goal", goal }} onClose={() => setGoal(null)} />}
    {editor?.kind === "asset" && (!editor.id || selectedAsset) && <AssetEditor item={selectedAsset} close={close} />}
    {editor?.kind === "stock" && viewer === "me" && (!editor.id || selectedStock) && <StockEditor item={selectedStock} close={close} />}
  </div>;
}
