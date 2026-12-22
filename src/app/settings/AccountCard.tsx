"use client";

import { useEffect, useState } from "react";
import styles from "@/components/account.module.css";
import { ConfirmRow, DeleteAccount } from "@/components/ConfirmRow";
import { WHO } from "@/lib/constants";
import { api, errorMessage, hasKakao, linkKakao } from "@/lib/supabase";
import type { CloudContext } from "@/store/ledger";

/** 내 계정, 저장 상태, 배우자 초대 */
export function AccountCard({ cloud }: { cloud: CloudContext }) {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [leaving, setLeaving] = useState(false);
  /** undefined: 확인하지 못함 */
  const [kakao, setKakao] = useState<boolean>();

  useEffect(() => {
    let alive = true;
    hasKakao().then((linked) => { if (alive) setKakao(linked); }, () => {});
    return () => { alive = false; };
  }, []);

  async function invite() {
    setMessage("");
    try {
      setCode(await api<string>("rpc/create_invite", { method: "POST", body: {} }));
    } catch (e) {
      setMessage(errorMessage(e));
    }
  }

  return <section className="card"><h3>계정</h3>
    <div className="setrow"><div>{cloud.email}<div className="sub">{WHO[cloud.role]} 계정</div></div>
      <button type="button" className="btn ghost sm" onClick={() => (cloud.pending ? setLeaving(true) : cloud.leave())}>로그아웃</button></div>
    {leaving && <div className="setrow"><div>저장하지 못한 변경 {cloud.pending}건이 사라져요.</div>
      <button type="button" className="btn danger sm" onClick={cloud.leave}>그래도 로그아웃</button></div>}
    {kakao !== undefined && <div className="setrow"><div>카카오 로그인<div className="sub">연결하면 카카오로도 이 가계부에 들어올 수 있어요.</div></div>
      {kakao ? <b>연결됨</b> : <button type="button" className="btn ghost sm" onClick={() => linkKakao().catch((e: unknown) => setMessage(errorMessage(e)))}>연결하기</button>}</div>}
    <div className="setrow"><span>저장 상태</span><b>{cloud.status === "offline" ? "연결 끊김" : cloud.pending ? "저장 중" : "저장됨"}</b></div>
    {cloud.paired
      ? <ConfirmRow title={<>배우자<div className="sub">연결됨</div></>} open="연결 끊기" confirm="연결 끊기" disabled={cloud.pending > 0 || cloud.status === "offline"}
        detail={cloud.first
          ? "배우자가 이 가계부에서 나가요. 함께 보던 기록은 여기에 남고, 배우자의 ‘나만 보기’ 기록은 배우자만 다시 볼 수 있게 보관해요. 새 초대 코드로 다시 연결할 수 있어요."
          : "내가 이 가계부에서 나가요. 함께 보던 기록은 배우자에게 남고, 내 ‘나만 보기’ 기록은 보관해 뒀다가 다시 들어오면 돌려드려요."}
        onConfirm={async () => {
          await api("rpc/disconnect_partner", { method: "POST", body: {} });
          setCode("");
          await cloud.refresh();
        }} />
      : <div className="setrow"><div>배우자 초대<div className="sub">코드는 24시간 동안 한 번만 쓸 수 있어요.</div></div>
        {code ? <span className={`num ${styles.code}`}>{code}</span> : <button type="button" className="btn sm" onClick={invite}>코드 만들기</button>}</div>}
    {message && <p role="alert" className="note">{message}</p>}
    <p className="note">‘나만 보기’ 항목은 배우자에게 내용과 금액이 모두 전달되지 않아요. 로그아웃하면 이 기기에 남은 가계부 사본도 지워져요.</p>
    <DeleteAccount onDeleted={cloud.leave} scope={cloud.paired
      ? "내 계정과 ‘나만 보기’ 기록, 주식이 지워져요. 함께 보는 기록은 배우자 가계부에 남아요."
      : "내 계정과 가계부 기록이 모두 지워져요. 필요하면 먼저 전체 백업을 저장해 주세요."} />
  </section>;
}
