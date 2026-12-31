"use client";

import { useCallback, useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./sheets/entry.module.css";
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
  label,
  value,
  onChange,
  large,
  autoFocus,
  placeholder = "0",
}: {
  id?: string;
  /** 따로 보이는 이름표가 없을 때 읽어 줄 이름 */
  label?: string;
  value: number;
  onChange: (value: number) => void;
  large?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  return (
    <input
      id={id}
      aria-label={label}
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

function tabStops(dialog: HTMLElement) {
  return Array.from(dialog.querySelectorAll<HTMLElement>(
    'button, a[href], input, select, textarea, summary, [tabindex]',
  )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') &&
    !el.closest('[inert]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible');
}

/** 아래에서 올라오는 입력 시트 (넓은 화면에서는 가운데 창) */
export function Sheet({
  title,
  onClose,
  onBack,
  action,
  header,
  children,
  className = "",
}: {
  title: string;
  onClose: () => void;
  /** 다른 시트 위에 한 겹 더 열 때 제목 왼쪽에 두는 뒤로 버튼 */
  onBack?: () => void;
  /** 제목 오른쪽 버튼 */
  action?: ReactNode;
  /** 제목 대신 보여 줄 윗줄. 제목은 화면 낭독기에만 읽힌다 */
  header?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const lastInside = useRef<HTMLElement | null>(null);
  // 제목은 자식 input의 React autoFocus보다 먼저 마운트된다.
  const rememberOpener = useCallback((heading: HTMLHeadingElement | null) => {
    const active = document.activeElement;
    if (heading && active instanceof HTMLElement && !heading.closest("[role=dialog]")?.contains(active)) {
      opener.current = active;
    }
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const overlay = dialog.parentElement!;
    const root = document.documentElement;
    const body = document.body;
    const rootOverflow = root.style.overflow;
    const bodyOverflow = body.style.overflow;
    root.style.overflow = body.style.overflow = "hidden";

    // iOS의 화면 키보드는 layout viewport 대신 visual viewport만 줄일 수 있다.
    const viewport = window.visualViewport;
    const resize = () => {
      if (!viewport) return;
      overlay.style.setProperty("--sheet-top", `${viewport.offsetTop}px`);
      overlay.style.setProperty("--sheet-height", `${viewport.height}px`);
    };
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);

    const enter = () => dialog.focus({ preventScroll: true });
    if (!dialog.contains(document.activeElement)) {
      // Strict Mode의 효과 재실행에서도 자식의 autoFocus를 잃지 않는다.
      if (lastInside.current && dialog.contains(lastInside.current)) lastInside.current.focus({ preventScroll: true });
      else enter();
    }
    const contain = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialog.contains(event.target)) enter();
    };
    document.addEventListener("focusin", contain);
    return () => {
      const active = document.activeElement;
      lastInside.current = active instanceof HTMLElement && dialog.contains(active) ? active : null;
      document.removeEventListener("focusin", contain);
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      root.style.overflow = rootOverflow;
      body.style.overflow = bodyOverflow;
      if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className={`backdrop ${styles.backdrop}`}
      onKeyDown={(event) => {
        if (event.defaultPrevented || event.nativeEvent.isComposing) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        } else if (event.key === "Tab") {
          const dialog = dialogRef.current!;
          const stops = tabStops(dialog);
          const at = stops.indexOf(document.activeElement as HTMLElement);
          if (!stops.length || (event.shiftKey ? at <= 0 : at === stops.length - 1)) {
            event.preventDefault();
            (stops[event.shiftKey ? stops.length - 1 : 0] ?? dialog).focus();
          }
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} className={`sheet ${styles.dialog} ${className}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        {onBack ? <div className={styles.header}>
          <button type="button" className={styles.back} aria-label="뒤로" onClick={onBack} />
          <h2 ref={rememberOpener}>{title}</h2>
          {action}
        </div> : <h2 ref={rememberOpener} className={header ? styles.hiddenTitle : undefined}>{title}</h2>}
        {header}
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
