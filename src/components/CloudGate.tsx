"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { errorMessage, finishKakaoSignIn, getSession, isKakaoReturn, signOut, subscribeSession, type Session } from "@/lib/supabase";
import { CloudLedger, dropCache, loadMembership, type Membership } from "@/store/cloudLedger";
import { LedgerProvider } from "@/store/ledger";
import { HouseholdSetup } from "./HouseholdSetup";
import { LoginScreen } from "./LoginScreen";

import styles from "./account.module.css";

const noopSubscribe = () => () => {};

const loading = <div className="loading">불러오는 중…</div>;

/** 로그인 → 가구 연결 → 가계부 순서로 보여 준다 */
export function CloudGate({ children }: { children: ReactNode }) {
  // undefined: 서버 렌더링 중이라 아직 모름
  const session = useSyncExternalStore<Session | null | undefined>(subscribeSession, getSession, () => undefined);
  const returning = useSyncExternalStore(noopSubscribe, isKakaoReturn, () => false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (returning) void finishKakaoSignIn().then(setNotice);
  }, [returning]);

  if (session === undefined || returning) return loading;
  if (!session) return <LoginScreen message={notice} setMessage={setNotice} />;
  return (
    <>
      {notice && <div className={styles.banner} role="alert">{notice}</div>}
      <Household key={session.userId} userId={session.userId} email={session.email}>{children}</Household>
    </>
  );
}

function Household({ userId, email, children }: { userId: string; email: string; children: ReactNode }) {
  // undefined: 확인 중, null: 연결된 가구 없음
  const [member, setMember] = useState<Membership | null | undefined>();
  const [disconnected, setDisconnected] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    loadMembership(userId).then(
      (m) => {
        if (!alive) return;
        setError("");
        // 가구가 없는데 사본이 남아 있으면 배우자와 연결이 끊긴 것이다
        if (!m) setDisconnected(dropCache(userId));
        setMember(m);
      },
      (e: unknown) => { if (alive) setError(errorMessage(e)); },
    );
    return () => { alive = false; };
  }, [userId, attempt]);

  const reload = useCallback(() => {
    setMember(undefined);
    setAttempt((n) => n + 1);
  }, []);

  if (member) return <CloudLedgerView key={`${member.householdId}-${member.role}`} userId={userId} email={email} member={member} onMemberChange={reload}>{children}</CloudLedgerView>;
  if (member === null) return <HouseholdSetup userId={userId} email={email} disconnected={disconnected} onDone={reload} />;
  if (!error) return loading;
  return (
    <main className={styles.page}>
      <section className={`card ${styles.panel}`}>
        <h1>가계부를 열지 못했어요</h1>
        <p role="alert">{error}</p>
        <button type="button" className="btn block" onClick={() => { setError(""); reload(); }}>다시 시도</button>
        <button type="button" className="btn ghost block" onClick={() => void signOut()}>로그아웃</button>
      </section>
    </main>
  );
}

function CloudLedgerView({ userId, email, member, onMemberChange, children }: {
  userId: string; email: string; member: Membership; onMemberChange: () => void; children: ReactNode;
}) {
  const [ledger] = useState(() => new CloudLedger(userId, member, onMemberChange));
  const state = useSyncExternalStore(ledger.subscribe, ledger.getSnapshot, ledger.getSnapshot);
  useEffect(() => ledger.start(), [ledger]);

  if (!state.data) {
    return state.status === "offline" ? (
      <main className={styles.page}>
        <section className={`card ${styles.panel}`}>
          <h1>가계부를 불러오지 못했어요</h1>
          <p role="alert">인터넷 상태를 확인해 주세요. 연결되면 자동으로 다시 불러와요.</p>
          <button type="button" className="btn block" onClick={() => void ledger.sync()}>다시 시도</button>
        </section>
      </main>
    ) : loading;
  }
  return (
    <LedgerProvider cloud={{
      email,
      data: state.data,
      role: state.member.role,
      paired: state.member.paired,
      first: state.member.first,
      status: state.status,
      pending: state.pending,
      rejected: state.rejected,
      update: ledger.update,
      dismissRejected: ledger.dismissRejected,
      refresh: ledger.sync,
      leave: () => { ledger.forget(); void signOut(); },
    }}>{children}</LedgerProvider>
  );
}
