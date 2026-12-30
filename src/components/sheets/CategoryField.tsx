"use client";

import { useId, useState } from "react";
import { CATEGORIES, incomeCategories, NO_CATEGORY } from "@/lib/constants";
import type { TxType } from "@/lib/types";
import { useLedger } from "@/store/ledger";

import styles from "./entry.module.css";

/** 지금 분류를 보여 주는 버튼. 누르면 고를 분류가 아래에 펼쳐진다. 수입은 여기서 바로 새 분류를 만든다 */
export function CategoryField({ type, value, onChange, draft, onDraft, onAdd }: {
  type: TxType;
  value: string;
  onChange: (id: string) => void;
  /** 입력 중인 새 분류 이름. null이면 입력칸을 닫아 둔 상태 */
  draft: string | null;
  onDraft: (name: string | null) => void;
  onAdd: () => void;
}) {
  const { data } = useLedger();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const income = type === "income";
  const label = income ? "수입 분류" : "지출 분류";
  const options: { id: string; name: string; color: string }[] = income
    ? [{ id: "", ...NO_CATEGORY }, ...incomeCategories(data)]
    : CATEGORIES;
  const current = options.find(c => c.id === value) ?? options[0];
  const dot = (color: string) => <i className="dot" aria-hidden="true" style={{ background: color }} />;
  const add = () => {
    if (!draft?.trim()) return;
    onAdd();
    setOpen(false);
  };

  return <>
    <div className={styles.row}>
      <span className={styles.rowLabel}>{label}</span>
      <button type="button" className={styles.pill} aria-label={`${label}: ${current.name}`} aria-expanded={open} aria-controls={panelId}
        onClick={e => {
          // 휴대폰 키보드를 닫아 분류가 가려지지 않게 한다
          e.currentTarget.focus();
          setOpen(!open);
          onDraft(null);
        }}>
        {dot(current.color)}{current.name}
      </button>
    </div>
    {open && <div id={panelId} className={styles.options}>
      <div role="group" aria-label={label}>
        {options.map(c => <button key={c.id} type="button" className={`opt${current.id === c.id ? " on" : ""}`} aria-pressed={current.id === c.id}
          onClick={() => { onChange(c.id); onDraft(null); setOpen(false); }}>
          {dot(c.color)}{c.name}
        </button>)}
        {income && draft === null && <button type="button" className={`opt ${styles.addOption}`} onClick={() => onDraft("")}>+ 새 분류</button>}
      </div>
      {income && draft !== null && <div className={styles.newOption}>
        <input className="input" aria-label="새 수입 분류 이름" placeholder="예: 용돈" autoFocus autoComplete="off" enterKeyHint="done" maxLength={12}
          value={draft} onChange={e => onDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            // 한글을 조합하는 중의 Enter는 글자를 확정하는 용도다
            if (!e.nativeEvent.isComposing) add();
          }} />
        <button type="button" className="btn" disabled={!draft.trim()} onClick={add}>추가</button>
      </div>}
      {income && <p className={styles.note}>만든 분류는 두 사람이 함께 써요. 이름 변경과 삭제는 설정에서 할 수 있어요.</p>}
    </div>}
  </>;
}
