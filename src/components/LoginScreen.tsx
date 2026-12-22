"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import appIcon from "@/app/apple-icon.png";
import { errorMessage, lastLoginMethod, signIn, signUp, startKakaoSignIn } from "@/lib/supabase";
import { InstallBanner } from "./InstallGuide";
import { KakaoButton } from "./KakaoButton";

import styles from "./account.module.css";

const recent = <p className={styles.recent}>최근에 로그인했어요</p>;

/** 카카오 버튼을 먼저 보여 주고, 이메일 입력칸은 골랐을 때만 펼친다 */
export function LoginScreen({ message, setMessage }: { message: string; setMessage: (message: string) => void }) {
  const [step, setStep] = useState<"start" | "login" | "join">("start");
  const [last] = useState(lastLoginMethod);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const joining = step === "join";

  function go(next: typeof step) {
    setStep(next);
    setVisible(false);
    setMessage("");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (!joining) await signIn(email.trim(), password);
      else if (!(await signUp(email.trim(), password))) {
        go("login");
        setMessage("확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.");
      }
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const alert = message && <p role="alert" className={styles.message}>{message}</p>;

  if (step === "start") {
    return (
      <main className={styles.page}>
        <div className={styles.login}>
          <InstallBanner />
          <div className={styles.intro}>
            <Image className={styles.icon} src={appIcon} alt="" width={72} height={72} priority />
            <h1>둘이 같이 쓰는<br />똔똔 가계부</h1>
            {last ? <p>다시 오셨네요. 이어서 써 볼까요?</p> : <p>공동 생활비는 함께 보고,<br />개인 지출은 나만 봐요.</p>}
          </div>
          <div className={styles.actions}>
            {alert}
            {last === "kakao" && recent}
            <KakaoButton onClick={startKakaoSignIn} />
            {last === "email" && recent}
            <button type="button" className={styles.text} onClick={() => go("login")}>이메일로 계속하기</button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.login}>
        <div className={styles.intro}>
          <h1>{joining ? "이메일로 가입하기" : "이메일로 계속하기"}</h1>
          <form className={styles.form} onSubmit={submit}>
            <div className="field">
              <label htmlFor="login-email">이메일</label>
              <input id="login-email" className="input" type="email" autoComplete="username" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="login-password">비밀번호{joining && " (10자 이상)"}</label>
              <div className={styles.password}>
                <input id="login-password" className="input" type={visible ? "text" : "password"} required minLength={joining ? 10 : undefined}
                  autoComplete={joining ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className={styles.reveal} aria-label={visible ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setVisible(!visible)}>
                  {visible ? "숨기기" : "보기"}
                </button>
              </div>
            </div>
            {alert}
            <button type="submit" className="btn block" disabled={busy}>{busy ? "확인 중…" : joining ? "가입하기" : "로그인"}</button>
            <button type="button" className={styles.text} onClick={() => go(joining ? "login" : "join")}>
              {joining ? "이미 계정이 있어요" : "처음이에요. 계정 만들기"}
            </button>
          </form>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.text} onClick={() => go("start")}>다른 방법으로 로그인</button>
        </div>
      </div>
    </main>
  );
}
