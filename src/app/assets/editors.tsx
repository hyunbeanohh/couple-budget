"use client";

import { useState } from "react";
import { MoneyInput, Sheet, SheetButtons, Switch } from "@/components/ui";
import { ASSET_GROUPS, WHO } from "@/lib/constants";
import type { Asset, Payer, Stock } from "@/lib/types";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";

export function AssetEditor({ item, close }: { item?: Asset; close: () => void }) {
  const { update, prefs } = useLedger();
  const { showToast } = useUi();
  const [name, setName] = useState(item?.name ?? "");
  const [amount, setAmount] = useState(item?.amount ?? 0);
  const [kind, setKind] = useState<Asset["kind"]>(item?.kind ?? "cash");
  const [owner, setOwner] = useState<Payer>(item?.owner ?? "joint");
  const [privateOnly, setPrivate] = useState(item?.vis === "private");
  const save = () => {
    if (!name.trim() || !Number.isSafeInteger(amount) || amount < 0) return showToast("이름과 올바른 잔액을 입력해 주세요");
    const next: Asset = { id: item?.id ?? crypto.randomUUID(), name: name.trim(), kind, owner, amount, vis: privateOnly && owner === prefs.viewer ? "private" : "shared" };
    update(d => { if (item) d.assets = d.assets.map(a => a.id === item.id ? next : a); else d.assets.push(next); });
    close(); showToast("자산 내역을 저장했어요");
  };
  const remove = () => {
    if (!item) return;
    update(d => { d.assets = d.assets.filter(a => a.id !== item.id); }); close();
    showToast("항목을 삭제했어요", () => update(d => { if (!d.assets.some(a => a.id === item.id)) d.assets.push(item); }));
  };
  return <Sheet title={item ? "자산·부채 수정" : "자산·부채 추가"} onClose={close}>
    <div className="field"><label htmlFor="asset-name">이름</label><input id="asset-name" className="input" value={name} onChange={e => setName(e.target.value)} autoFocus /></div>
    <div className="field"><label htmlFor="asset-kind">구분</label><select id="asset-kind" className="input" value={kind} onChange={e => setKind(e.target.value as Asset["kind"])}>{ASSET_GROUPS.map(g => <option value={g.kind} key={g.kind}>{g.label}</option>)}</select></div>
    <div className="field"><label htmlFor="asset-value">{kind === "loan" ? "남은 대출 원금" : "현재 잔액"} (원)</label><MoneyInput id="asset-value" value={amount} onChange={setAmount} /></div>
    <div className="field"><label htmlFor="asset-owner">소유자</label><select id="asset-owner" className="input" value={owner} onChange={e => { setOwner(e.target.value as Payer); setPrivate(false); }}>{Object.entries(WHO).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></div>
    <div className="setrow"><div>나만 보기<div className="sub">내 소유의 항목만 비공개로 저장할 수 있어요.</div></div><Switch on={privateOnly} disabled={owner !== prefs.viewer} onToggle={() => setPrivate(!privateOnly)} label="자산 나만 보기" /></div>
    <SheetButtons onCancel={close} onSave={save} />
    {item && <button type="button" className="btn danger block" onClick={remove}>이 항목 삭제</button>}
  </Sheet>;
}

export function StockEditor({ item, close }: { item?: Stock; close: () => void }) {
  const { update } = useLedger();
  const { showToast } = useUi();
  const [name, setName] = useState(item?.name ?? "");
  const [qty, setQty] = useState(item ? String(item.qty) : "");
  const [avg, setAvg] = useState(item?.avg ?? 0);
  const [price, setPrice] = useState(item?.price ?? 0);
  const save = () => {
    const n = Number(qty);
    if (!name.trim() || !Number.isFinite(n) || n <= 0 || avg <= 0 || price <= 0 || ![avg, price].every(v => Number.isSafeInteger(v) && v * n <= Number.MAX_SAFE_INTEGER)) return showToast("종목명과 0보다 큰 수량·단가를 입력해 주세요");
    const next = { id: item?.id ?? crypto.randomUUID(), name: name.trim(), qty: n, avg, price };
    update(d => { if (item) d.stocks = d.stocks.map(s => s.id === item.id ? next : s); else d.stocks.push(next); });
    close(); showToast("종목을 저장했어요");
  };
  const remove = () => {
    if (!item) return;
    update(d => { d.stocks = d.stocks.filter(s => s.id !== item.id); }); close();
    showToast("종목을 삭제했어요", () => update(d => { if (!d.stocks.some(s => s.id === item.id)) d.stocks.push(item); }));
  };
  return <Sheet title={item ? "종목 수정" : "종목 추가"} onClose={close}>
    <div className="field"><label htmlFor="stock-name">종목명</label><input id="stock-name" className="input" value={name} onChange={e => setName(e.target.value)} autoFocus /></div>
    <div className="field"><label htmlFor="stock-qty">보유 수량 (주)</label><input id="stock-qty" type="number" min="0" step="any" className="input" value={qty} onChange={e => setQty(e.target.value)} /></div>
    <div className="field"><label htmlFor="stock-avg">평균 매입가 (원)</label><MoneyInput id="stock-avg" value={avg} onChange={setAvg} /></div>
    <div className="field"><label htmlFor="stock-price">현재가 (원)</label><MoneyInput id="stock-price" value={price} onChange={setPrice} /></div>
    <SheetButtons onCancel={close} onSave={save} />
    {item && <button type="button" className="btn danger block" onClick={remove}>종목 삭제</button>}
  </Sheet>;
}
