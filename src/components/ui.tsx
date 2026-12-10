"use client";

import { useEffect, type ReactNode } from "react";
import { WHO } from "@/lib/constants";
import { formatMoneyInput, parseMoney } from "@/lib/format";
import type { Payer } from "@/lib/types";
import { Icon } from "./Icon";

/** 남편 / 아내 / 공동 칩 */
export function PersonChip({ who }: { who: Payer }) {
  return <span className={`chip ${who}`}>{WHO[who]}</span>;
}

/** 나만 보기 표시 */
export function PrivateChip() {
  return (
    <span className="chip">
      <Icon name="lock" size={11} /> 나만 보기
    </span>
  );
}

/** 켜고 끄는 스위치 */
export function Switch({
  on,
  onToggle,
  label,
  disabled,
}: {
  on: boolean;
  onToggle: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={`switch${on ? " on" : ""}`}
      onClick={onToggle}
    />
  );
}

/** 콤마가 붙는 금액 입력칸 */
export function MoneyInput({
  id,
  value,
  onChange,
  large,
  autoFocus,
  placeholder = "0",
}: {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  large?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  return (
    <input
      id={id}
      className={`input num${large ? " amtinput" : ""}`}
      inputMode="numeric"
      autoComplete="off"
      placeholder={placeholder}
      autoFocus={autoFocus}
      value={formatMoneyInput(value)}
      onChange={(e) => onChange(parseMoney(e.target.value))}
    />
  );
}

/** 아래에서 올라오는 입력 시트 (넓은 화면에서는 가운데 창) */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** 시트 아래 취소 / 저장 버튼 */
export function SheetButtons({
  onCancel,
  onSave,
  saveLabel = "저장",
}: {
  onCancel: () => void;
  onSave: () => void;
  saveLabel?: string;
}) {
  return (
    <div className="sheetbtns">
      <button type="button" className="btn ghost" onClick={onCancel}>
        취소
      </button>
      <button type="button" className="btn" onClick={onSave}>
        {saveLabel}
      </button>
    </div>
  );
}
