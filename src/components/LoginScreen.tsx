"use client";

import { useState, type FormEvent } from "react";
import { errorMessage, signIn, signUp, startKakaoSignIn } from "@/lib/supabase";
import { KakaoButton } from "./KakaoButton";

import styles from "./account.module.css";

export function LoginScreen({ notice }: { notice: string }) {
  const [joining, setJoining] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ownMessage, setMessage] = useState<string>();
  const message = ownMessage ?? notice;
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (!joining) await signIn(email.trim(), password);
      else if (!(await signUp(email.trim(), password))) {
        setJoining(false);
        setMessage("확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.");
      }
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <form className={`card ${styles.panel}`} onSubmit={submit}>
        <p className={styles.brand}>똔똔 가계부</p>
        <h1>{joining ? "계정 만들기" : "로그인"}</h1>
        <p>부부가 각자 계정으로 들어와 같은 가계부를 써요.</p>
        <KakaoButton onClick={startKakaoSignIn} />
        <div className={styles.divider}>또는 이메일로</div>
        <div className="field">
          <label htmlFor="login-email">이메일</label>
          <input id="login-email" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="login-password">비밀번호{joining && " (10자 이상)"}</label>
          <input id="login-password" className="input" type="password" required minLength={joining ? 10 : undefined}
            autoComplete={joining ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {message && <p role="alert" className={styles.message}>{message}</p>}
        <button type="submit" className="btn block" disabled={busy}>{busy ? "확인 중…" : joining ? "가입하기" : "로그인"}</button>
        <button type="button" className="btn ghost block" onClick={() => { setJoining(!joining); setMessage(""); }}>
          {joining ? "이미 계정이 있어요" : "처음이에요. 계정 만들기"}
        </button>
      </form>
    </main>
  );
}
