"use client";

import { useState, type KeyboardEvent } from "react";
import { CATEGORIES, incomeCategories, NO_CATEGORY } from "@/lib/constants";
import type { TxType } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { Icon } from "../Icon";
import { Sheet } from "../ui";

import styles from "./entry.module.css";

type Option = { id: string; name: string; color: string };

const dot = (color: string) => <i className="dot" aria-hidden="true" style={{ background: color }} />;

/** 입력 창 안에서 Enter가 내역 저장으로 이어지지 않게 막는다. 한글을 조합하는 중이면 글자만 확정한다 */
const onEnter = (run: () => void) => (e: KeyboardEvent) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  if (!e.nativeEvent.isComposing) run();
};

/** 지금 분류를 보여 주는 버튼. 누르면 입력 창 위로 분류 팝업이 한 겹 더 열린다 */
export function CategoryField({ type, value, onChange }: {
  type: TxType;
  value: string;
  onChange: (id: string) => void;
}) {
  const { data } = useLedger();
  const [open, setOpen] = useState(false);
  const label = type === "income" ? "수입 분류" : "지출 분류";
  const options: Option[] = type === "income" ? [{ id: "", ...NO_CATEGORY }, ...incomeCategories(data)] : CATEGORIES;
  const current = options.find(c => c.id === value) ?? options[0];

  return <>
    <div className={styles.row}>
      <span className={styles.rowLabel}>{label}</span>
      <button type="button" className={`${styles.pill} ${styles.pick}`} aria-label={`${label}: ${current.name}`} aria-haspopup="dialog"
        onClick={e => {
          // iOS는 버튼을 눌러도 초점이 옮겨지지 않아 키보드가 남는다. 팝업을 닫으면 이 버튼으로 돌아온다
          e.currentTarget.focus();
          setOpen(true);
        }}>
        {dot(current.color)}<span>{current.name}</span>
      </button>
    </div>
    {open && <CategorySheet label={label} options={options} currentId={current.id} editable={type === "income"}
      onPick={id => { onChange(id); setOpen(false); }} onClose={() => setOpen(false)} />}
  </>;
}

/** 분류 고르기 팝업. 지출 분류는 예산과 이어져 있어 고르기만 하고, 수입 분류는 추가·이름 변경·삭제까지 한다 */
function CategorySheet({ label, options, currentId, editable, onPick, onClose }: {
  label: string;
  options: Option[];
  currentId: string;
  editable: boolean;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const { data } = useLedger();
  const { addIncomeCategory, renameIncomeCategories, removeIncomeCategory } = useLedgerActions();
  const [mode, setMode] = useState<"pick" | "add" | "edit">("pick");
  const [draft, setDraft] = useState("");
  /** 편집 중에 고친 이름. 고치지 않은 분류는 들어 있지 않다 */
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const editing = mode === "edit";
  const cats = incomeCategories(data);

  const add = () => {
    const name = draft.trim();
    if (name) onPick(addIncomeCategory(name));
  };
  /** 고친 이름을 저장한다. 저장할 수 없으면 false를 돌려주고 편집 화면에 머문다 */
  const saveNames = () => {
    const next = cats.map(c => (names[c.id] ?? c.name).trim());
    const problem = next.includes("") ? "분류 이름을 입력해 주세요." : new Set(next).size < next.length ? "같은 이름의 분류가 있어요." : "";
    setError(problem);
    if (problem) return false;
    if (cats.some((c, i) => c.name !== next[i])) renameIncomeCategories(Object.fromEntries(cats.map((c, i) => [c.id, next[i]])));
    setNames({});
    setMode("pick");
    return true;
  };
  const back = () => {
    if (editing) saveNames();
    else if (mode === "add") setMode("pick");
    else onClose();
  };

  return <Sheet className={styles.picker} title={editing ? `${label} 편집` : label} onBack={back}
    onClose={() => { if (!editing || saveNames()) onClose(); }}
    action={editable && mode !== "add" && <button type="button" onClick={() => editing ? saveNames() : setMode("edit")}>{editing ? "완료" : "편집"}</button>}>
    <div className={styles.pickerList} role="group" aria-label={label}>
      {editing ? cats.map(c => <div key={c.id} className={styles.option}>
        {dot(c.color)}
        <input className="input" aria-label={`${c.name} 이름`} autoComplete="off" enterKeyHint="done" maxLength={12}
          value={names[c.id] ?? c.name} onChange={e => { setNames({ ...names, [c.id]: e.target.value }); setError(""); }}
          onKeyDown={onEnter(saveNames)} />
        <button type="button" className={styles.remove} aria-label={`${c.name} 삭제`}
          onClick={e => {
            // 누른 버튼이 사라져도 초점이 팝업 안에 남게 한다
            e.currentTarget.closest<HTMLElement>("[role=dialog]")?.focus();
            removeIncomeCategory(c);
          }}>삭제</button>
      </div>) : options.map(c => <button key={c.id} type="button" className={styles.option} aria-pressed={c.id === currentId} onClick={() => onPick(c.id)}>
        {dot(c.color)}<span>{c.name}</span>{c.id === currentId && <Icon name="ok" size={18} />}
      </button>)}
      {editing && !cats.length && <p className="empty">만든 분류가 없어요</p>}
    </div>
    {editing && error && <p className={styles.pickerError} role="alert">{error}</p>}
    {editing && !error && <p className={styles.note}>분류를 지워도 입력한 내역은 남아요.</p>}
    {editable && mode === "pick" && <button type="button" className={styles.addOption} onClick={() => { setDraft(""); setMode("add"); }}>+ 새 분류 추가</button>}
    {mode === "add" && <>
      <div className={styles.newOption}>
        <input className="input" aria-label="새 수입 분류 이름" placeholder="예: 용돈" autoFocus autoComplete="off" enterKeyHint="done" maxLength={12}
          value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={onEnter(add)} />
        <button type="button" className="btn" disabled={!draft.trim()} onClick={add}>추가</button>
      </div>
      <p className={styles.note}>만든 분류는 두 사람이 함께 써요.</p>
    </>}
  </Sheet>;
}
