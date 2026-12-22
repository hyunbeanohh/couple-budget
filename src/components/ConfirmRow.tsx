"use client";

import { useState, type ReactNode } from "react";
import { deleteAccount, errorMessage } from "@/lib/supabase";

/** 되돌리기 어려운 동작. 무엇이 바뀌는지 보여 주고 한 번 더 묻는다. */
export function ConfirmRow({ title, open, detail, confirm, disabled, onConfirm }: {
  title: ReactNode;
  /** 확인 창을 여는 버튼 글자 */
  open: string;
  detail: string;
  confirm: string;
  disabled?: boolean;
  onConfirm: () => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    setBusy(true);
    setMessage("");
    try {
      await onConfirm();
      setAsking(false);
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!asking) {
    return <div className="setrow"><div>{title}</div><button type="button" className="btn ghost sm" disabled={disabled} onClick={() => setAsking(true)}>{open}</button></div>;
  }
  return (
    <div role="group" aria-label={confirm}>
      <p className="note">{detail}</p>
      {message && <p role="alert" className="note">{message}</p>}
      <div className="setrow">
        <button type="button" className="btn ghost sm" disabled={busy} onClick={() => { setAsking(false); setMessage(""); }}>취소</button>
        <button type="button" className="btn danger sm" disabled={busy} onClick={run}>{busy ? "처리 중…" : confirm}</button>
      </div>
    </div>
  );
}

export function DeleteAccount({ scope, onDeleted }: { scope: string; onDeleted: () => void }) {
  return <ConfirmRow title="회원 탈퇴" open="탈퇴하기" confirm="지우고 탈퇴" detail={`${scope} 되돌릴 수 없어요.`}
    onConfirm={async () => { await deleteAccount(); onDeleted(); }} />;
}
