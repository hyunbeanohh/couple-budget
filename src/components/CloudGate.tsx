"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { errorMessage, finishKakaoSignIn, getSession, isKakaoReturn, signOut, subscribeSession, type Session } from "@/lib/supabase";
import { cachedMembership, CloudLedger, dropCache, loadMembership, type Membership } from "@/store/cloudLedger";
import { LedgerProvider } from "@/store/ledger";
import { OpeningContext } from "@/store/opening";
import { HouseholdSetup } from "./HouseholdSetup";
import { LoginScreen } from "./LoginScreen";
import { OpeningScene, type OpeningError } from "./opening/OpeningScene";

import styles from "./account.module.css";

const noopSubscribe = () => () => {};

/** 가계부 기록을 어디까지 받았는지 */
type Loaded = "loading" | "offline" | "ready";

/** 로그인 → 가구 연결 → 가계부 순서로 보여 준다 */
export function CloudGate({ children }: { children: ReactNode }) {
  // undefined: 서버 렌더링 중이라 아직 모름
  const session = useSyncExternalStore<Session | null | undefined>(subscribeSession, getSession, () => undefined);
  const returning = useSyncExternalStore(noopSubscribe, isKakaoReturn, () => false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (returning) void finishKakaoSignIn().then(setNotice);
  }, [returning]);

  if (session === undefined || returning) return <OpeningScene step={0} />;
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
  // 이 기기에 사본이 있으면 바로 열고, 연결이 그대로인지는 CloudLedger.sync가 뒤에서 확인한다
  const [member, setMember] = useState<Membership | null | undefined>(() => cachedMembership(userId));
  const [attempt, setAttempt] = useState(member ? 0 : 1);
  // loading: 로딩 화면이 가림, reveal: 홈이 드러나는 중, done: 로딩 화면 없음
  const [phase, setPhase] = useState<"loading" | "reveal" | "done">(member ? "done" : "loading");
  const [loaded, setLoaded] = useState<Loaded>("loading");
  const [sync, setSync] = useState<(() => Promise<void>) | null>(null);
  const [disconnected, setDisconnected] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!attempt) return;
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
    setLoaded("loading");
    setPhase("loading");
    setAttempt((n) => n + 1);
  }, []);
  const onLoaded = useCallback((next: Loaded, retry: () => Promise<void>) => {
    setLoaded(next);
    setSync(() => retry);
  }, []);
  const onReveal = useCallback(() => setPhase("reveal"), []);
  const onDone = useCallback(() => setPhase("done"), []);

  if (member === null) return <HouseholdSetup userId={userId} email={email} disconnected={disconnected} onDone={reload} />;

  const problem: OpeningError | null = error ? {
    title: "가계부를 열지 못했어요",
    message: error,
    retry: () => { setError(""); reload(); },
    signOut: () => void signOut(),
  } : loaded === "offline" && sync ? {
    title: "가계부를 불러오지 못했어요",
    message: "인터넷 상태를 확인해 주세요. 연결되면 자동으로 다시 불러와요.",
    retry: sync,
  } : null;
  return (
    <OpeningContext value={phase === "loading"}>
      {member && (
        <CloudLedgerView
          key={`${member.householdId}-${member.role}`}
          userId={userId}
          email={email}
          member={member}
          onMemberChange={reload}
          onLoaded={onLoaded}
        >
          {children}
        </CloudLedgerView>
      )}
      {phase !== "done" && (
        <OpeningScene
          step={!member ? 0 : loaded === "ready" ? 2 : 1}
          error={problem}
          onReveal={onReveal}
          onDone={onDone}
        />
      )}
    </OpeningContext>
  );
}

function CloudLedgerView({ userId, email, member, onMemberChange, onLoaded, children }: {
  userId: string; email: string; member: Membership; onMemberChange: () => void;
  onLoaded: (loaded: Loaded, retry: () => Promise<void>) => void; children: ReactNode;
}) {
  const [ledger] = useState(() => new CloudLedger(userId, member, onMemberChange));
  const state = useSyncExternalStore(ledger.subscribe, ledger.getSnapshot, ledger.getSnapshot);
  useEffect(() => ledger.start(), [ledger]);

  const loaded: Loaded = state.data ? "ready" : state.status === "offline" ? "offline" : "loading";
  useEffect(() => onLoaded(loaded, ledger.sync), [loaded, ledger, onLoaded]);

  // 받는 동안에는 Household의 로딩 화면이 대신 보인다
  if (!state.data) return null;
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
