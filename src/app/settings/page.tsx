"use client";

import { useState, type ReactNode } from "react";
import { InstallRow } from "@/components/InstallGuide";
import { PersonChip, Switch } from "@/components/ui";
import { monthTotals, visibleTransactions } from "@/lib/calc";
import { CATEGORIES, incomeCategories, txCategory, WHO } from "@/lib/constants";
import { md, toIso, won } from "@/lib/format";
import type { NotifSettings } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { AccountCard } from "./AccountCard";
import { SettingsEditor, type Editor } from "./SettingsEditor";

import styles from "./settings.module.css";

function SettingsGroup({ id, title, description, initialOpen = false, children }: {
  id: string; title: string; description: string; initialOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  return <section className={styles.group} aria-label={title}>
    <h2 className={styles.heading}><button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <span>{title}<small>{description}</small></span><span className={styles.foldLabel}>{open ? "접기" : "펼치기"}</span>
    </button></h2>
    <div id={id} className={styles.groupBody} data-open={open}>{children}</div>
  </section>;
}

const notifications: [keyof NotifSettings, string][] = [
  ["due", "납부일 하루 전"], ["salary", "급여일 입금 확인"], ["budget", "예산 80% 도달"], ["partner", "배우자의 납부 체크"],
];

function EditButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="btn sm ghost num" aria-label={label} onClick={onClick}>{children}</button>;
}

/** 메모·이름을 수식이 아니라 일반 텍스트로 읽도록 한다. */
function csvCell(value: string | number) {
  const text = String(value);
  const literal = /^\s*[=+@-]|^[\t\r\n]/u.test(text) ? `'${text}` : text;
  return `"${literal.replaceAll('"', '""')}"`;
}

export default function SettingsPage() {
  const { cloud, data, allData, prefs, today, period, setPrefs, update } = useLedger();
  const { switchViewer } = useLedgerActions();
  const { showToast } = useUi();
  const [editor, setEditor] = useState<Editor | null>(null);
  const money = (value: number) => won(value, prefs.hide);
  const { nowLeft } = monthTotals(data);

  function download(parts: string[], type: string, name: string) {
    const url = URL.createObjectURL(new Blob(parts, { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportBackup() {
    if (prefs.hide) return;
    download([JSON.stringify({ data: allData }, null, 2)], "application/json", `똔똔가계부-백업-${toIso(today)}.json`);
    showToast("백업 파일을 내려받도록 요청했어요");
  }

  function exportTransactions() {
    if (prefs.hide) return;
    const rows: (string | number)[][] = [["날짜", "구분", "금액(원)", "분류", "메모", "작성자", "공개 범위"]];
    for (const t of visibleTransactions(allData, prefs.viewer)) rows.push([
      t.date, t.type === "income" ? "수입" : "지출", t.amount, txCategory(t, allData).name,
      t.memo, WHO[t.owner], t.vis === "shared" ? "공동" : "나만 보기",
    ]);
    download(["\uFEFF", rows.map(row => row.map(csvCell).join(",")).join("\r\n")], "text/csv;charset=utf-8", `똔똔가계부-내역-${toIso(today)}.csv`);
    showToast("내역 CSV를 내려받도록 요청했어요");
  }

  return <div className={`grid ${styles.page}`}>
    <SettingsGroup id="settings-household" title="가구 설정" description={cloud ? "계정 · 배우자 초대 · 가계부 기간" : "멤버 전환 · 가계부 기간"} initialOpen>
    {cloud && <AccountCard cloud={cloud} />}
    <section className="card"><h3>가구와 기간</h3>
      {!cloud && <div className={`setrow ${styles.viewer}`}>
        <div>시연용 화면 전환<div className="sub">누구의 가계부를 볼까요?</div></div>
        <div className="seg" role="group" aria-label="시연용 화면 선택">
          {(["me", "wife"] as const).map(person => <button type="button" key={person} aria-pressed={prefs.viewer === person}
            className={prefs.viewer === person ? "on" : ""} onClick={() => switchViewer(person)}>{WHO[person]}</button>)}
        </div>
      </div>}
      <div className="setrow"><span>가계부 이름</span><b>똔똔 가계부</b></div>
      <div className="setrow"><div>한 달 시작일<div className="sub">매월 1일부터 28일 중 선택</div></div><EditButton label="한 달 시작일 변경" onClick={() => setEditor({ kind: "period", day: data.startDay })}>매월 {data.startDay}일</EditButton></div>
      <div className="setrow"><div>이번 기간<div className="sub">끝나는 달을 기준으로 표시해요</div></div><b>{md(period.start)} ~ {md(period.end)} ({period.label})</b></div>
      <div className="setrow"><div>지금 남아 있는 생활비<div className="sub">실제 통장 금액과 다르면 맞춰 주세요</div></div><EditButton label="지금 남아 있는 생활비 맞추기" onClick={() => setEditor({ kind: "balance", value: Math.max(0, nowLeft) })}>{money(nowLeft)}</EditButton></div>
      <div className="setrow"><span>멤버</span><div><PersonChip who="me" /> <PersonChip who="wife" /></div></div>
      {!cloud && <p className="note">이 브라우저에서 두 사람의 화면을 전환하는 시연용 가계부예요. 계정 초대나 기기 간 동기화는 지원하지 않아요.</p>}
    </section>
    </SettingsGroup>
    <SettingsGroup id="settings-money" title="가계 관리" description="급여 · 수입 분류 · 예산 · 공동 목표">
    <section className="card"><h3>급여</h3>
      {data.incomes.map(i => <div className="setrow" key={i.id}><div>{i.name}<div className="sub">매월 {i.day}일</div></div><EditButton label={`${i.name} 급여일과 금액 변경`} onClick={() => setEditor({ kind: "income", income: i })}>{money(i.amount)}</EditButton></div>)}
      <p className="note">급여일을 바꿔도 가계부의 한 달 시작일은 바뀌지 않아요.</p>
    </section>
    <section className="card"><h3>수입 분류</h3>
      {incomeCategories(data).map(c => <div className="setrow" key={c.id}><span><i className="dot" style={{ background: c.color }} /> {c.name}</span><EditButton label={`${c.name} 분류 수정`} onClick={() => setEditor({ kind: "incomeCat", category: c })}>수정</EditButton></div>)}
      <button type="button" className="btn block ghost" onClick={() => setEditor({ kind: "incomeCat" })}>+ 수입 분류 추가</button>
    </section>
    <section className="card"><h3>분류별 예산</h3>
      {CATEGORIES.map(c => <div className="setrow" key={c.id}><span><i className="dot" style={{ background: c.color }} /> {c.name}</span><EditButton label={`${c.name} 예산 수정`} onClick={() => setEditor({ kind: "budget", category: c.id, value: data.budgets[c.id] })}>{money(data.budgets[c.id])}</EditButton></div>)}
    </section>
    <section className="card"><h3>공동 목표</h3>
      {data.goals.map(g => <div className="setrow" key={g.id}><div>{g.name}<div className="sub num">{money(g.now)} / {money(g.target)}</div></div><EditButton label={`${g.name} 목표 수정`} onClick={() => setEditor({ kind: "goal", goal: g })}>수정</EditButton></div>)}
      {!data.goals.length && <div className="empty">등록된 목표가 없어요</div>}
      <button type="button" className="btn block ghost" onClick={() => setEditor({ kind: "goal" })}>+ 공동 목표 추가</button>
    </section>
    </SettingsGroup>
    <SettingsGroup id="settings-preferences" title="환경과 데이터" description="알림 · 화면 설정 · 내역 내보내기">
    <section className="card"><h3>알림 설정</h3>
      {notifications.map(([key, label]) => <div className="setrow" key={key}><span>{label}</span><Switch label={label} on={data.notif[key]} onToggle={() => update(d => { d.notif[key] = !d.notif[key]; })} /></div>)}
      <p className="note">지금은 알림 설정만 저장돼요. 푸시 알림은 발송하지 않아요.</p>
    </section>
    <section className="card"><h3>화면 설정</h3>
      <InstallRow />
      <div className="setrow"><span>금액 가리기</span><Switch on={prefs.hide} label="금액 가리기" onToggle={() => setPrefs({ hide: !prefs.hide })} /></div>
      <div className="setrow"><label htmlFor="setting-theme">화면 테마</label><select className="btn ghost sm" id="setting-theme" value={prefs.theme ?? "system"} onChange={e => setPrefs({ theme: e.target.value === "dark" ? "dark" : e.target.value === "light" ? "light" : null })}>
        <option value="system">기기 설정 따르기</option><option value="light">라이트 모드</option><option value="dark">다크 모드</option>
      </select></div>
    </section>
    <section className="card"><h3>데이터와 연동</h3>
      <div className="setrow"><div>내역 CSV 내보내기<div className="sub">{prefs.hide ? "금액 가리기를 끄면 내보낼 수 있어요." : `${WHO[prefs.viewer]} 화면에서 볼 수 있는 수입·지출만 포함해요.`}</div></div><button type="button" disabled={prefs.hide} className="btn ghost sm" onClick={exportTransactions}>내보내기</button></div>
      <div className="setrow"><div>전체 백업 파일 저장<div className="sub">{prefs.hide ? "금액 가리기를 끄면 저장할 수 있어요." : `${cloud ? "내가 볼 수 있는 기록을" : "두 사람의 기록을"} 모두 담아요. 새 가계부를 만들 때 불러올 수 있어요.`}</div></div><button type="button" disabled={prefs.hide} className="btn ghost sm" onClick={exportBackup}>저장</button></div>
      <div className="setrow"><div>토스증권 연동<div className="sub">주식은 자산 화면에서 직접 입력해요.</div></div><span className="chip">보류 중</span></div>
      {!cloud && <div className="setrow"><div>예시 데이터로 초기화<div className="sub">이 기기에서 입력한 가계부를 교체해요.</div></div><button type="button" className="btn danger sm" onClick={() => setEditor({ kind: "reset" })}>초기화</button></div>}
    </section>
    </SettingsGroup>
    {editor && <SettingsEditor editor={editor} onClose={() => setEditor(null)} />}
  </div>;
}
