"use client";

import { useState } from "react";
import { deleteAccount, errorMessage } from "@/lib/supabase";

/** 회원 탈퇴. 되돌릴 수 없으므로 지워지는 범위를 보여 주고 한 번 더 묻는다. */
export function DeleteAccount({ scope, onDeleted }: { scope: string; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function remove() {
    setBusy(true);
    setMessage("");
    try {
      await deleteAccount();
      onDeleted();
    } catch (e) {
      setMessage(errorMessage(e));
      setBusy(false);
    }
  }

  if (!asking) {
    return <div className="setrow"><span>회원 탈퇴</span><button type="button" className="btn ghost sm" onClick={() => setAsking(true)}>탈퇴하기</button></div>;
  }
  return (
    <div role="group" aria-label="회원 탈퇴 확인">
      <p className="note">{scope} 되돌릴 수 없어요.</p>
      {message && <p role="alert" className="note">{message}</p>}
      <div className="setrow">
        <button type="button" className="btn ghost sm" disabled={busy} onClick={() => { setAsking(false); setMessage(""); }}>취소</button>
        <button type="button" className="btn danger sm" disabled={busy} onClick={remove}>{busy ? "지우는 중…" : "지우고 탈퇴"}</button>
      </div>
    </div>
  );
}
