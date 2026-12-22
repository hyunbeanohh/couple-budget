"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { WHO } from "@/lib/constants";
import { createEmptyData, prepareImport } from "@/lib/ledgerRows";
import { api, errorMessage, signOut } from "@/lib/supabase";
import type { Person } from "@/lib/types";
import { seedCache } from "@/store/cloudLedger";
import { DeleteAccount } from "./DeleteAccount";

import styles from "./account.module.css";

/** 새 가계부를 만들거나, 배우자가 보낸 초대 코드로 들어간다 */
export function HouseholdSetup({ userId, email, onDone }: { userId: string; email: string; onDone: () => void }) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [role, setRole] = useState<Person>("me");
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState<{ name: string; content: unknown } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const imported = backup && prepareImport(backup.content, role);

  async function chooseBackup(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setBackup(null);
    setMessage("");
    if (!file) return;
    try {
      const content: unknown = JSON.parse(await file.text());
      if (!prepareImport(content, role)) throw new Error("not a backup");
      setBackup({ name: file.name, content });
    } catch {
      e.target.value = "";
      setMessage("똔똔 가계부 백업 파일이 아니에요.");
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (mode === "join") {
        await api("rpc/join_household", { method: "POST", body: { p_code: code } });
      } else {
        const householdId = await api<string>("rpc/create_household", { method: "POST", body: { p_role: role } });
        seedCache(userId, { householdId, role, paired: false }, imported?.data ?? createEmptyData());
      }
      onDone();
    } catch (error) {
      setMessage(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <form className={`card ${styles.panel} ${styles.setup}`} onSubmit={submit}>
        <p className={styles.brand}>똔똔 가계부</p>
        <h1>가계부 연결</h1>
        <div className={`seg ${styles.choice}`} role="group" aria-label="연결 방법">
          {(["create", "join"] as const).map((m) => (
            <button key={m} type="button" className={mode === m ? "on" : ""} aria-pressed={mode === m} onClick={() => { setMode(m); setMessage(""); }}>
              {m === "create" ? "새로 만들기" : "초대 코드 입력"}
            </button>
          ))}
        </div>

        {mode === "create" ? (
          <>
            <fieldset className={styles.role}>
              <legend>나는</legend>
              <div className={`seg ${styles.choice}`}>
                {(["me", "wife"] as const).map((p) => (
                  <button key={p} type="button" className={role === p ? "on" : ""} aria-pressed={role === p} onClick={() => setRole(p)}>{WHO[p]}</button>
                ))}
              </div>
            </fieldset>
            {/* 브라우저 기본 파일 버튼은 모양이 제각각이라 숨기고 칸 전체를 버튼으로 쓴다 */}
            <label className={styles.file}>
              <span className={styles.fileLabel}>쓰던 기록 가져오기 (선택)</span>
              <input type="file" accept="application/json,.json" onChange={chooseBackup} />
              <span className={styles.fileBox}>
                <span>{backup?.name ?? "백업 파일 없음"}</span>
                <b>파일 선택</b>
              </span>
            </label>
            {imported ? (
              <p>
                내역 {imported.data.tx.length}건, 고정지출 {imported.data.fixed.length}건, 자산 {imported.data.assets.length}건을 가져와요.
                {imported.skipped > 0 && ` 배우자만 볼 수 있는 항목 ${imported.skipped}건은 빼고 가져와요.`}
              </p>
            ) : (
              <p>파일이 없으면 빈 가계부로 시작해요. 배우자는 만든 뒤 설정에서 초대할 수 있어요.</p>
            )}
          </>
        ) : (
          <div className="field">
            <label htmlFor="setup-code">초대 코드</label>
            <input id="setup-code" className="input" required autoComplete="off" autoCapitalize="characters" placeholder="12자리" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
        )}
        {message && <p role="alert" className={styles.message}>{message}</p>}
        <button type="submit" className="btn block" disabled={busy}>{busy ? "연결 중…" : mode === "create" ? "가계부 만들기" : "가계부 들어가기"}</button>
        <div className={styles.account}>
          <div className="setrow">
            <div>{email}<div className="sub">다른 방법으로 가입한 적이 있으면 그 계정으로 로그인해 주세요.</div></div>
            <button type="button" className="btn ghost sm" onClick={() => void signOut()}>로그아웃</button>
          </div>
          <DeleteAccount scope="내 계정이 지워져요." onDeleted={() => void signOut()} />
        </div>
      </form>
    </main>
  );
}
