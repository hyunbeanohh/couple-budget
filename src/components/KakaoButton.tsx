"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import styles from "./account.module.css";

/** 심볼은 카카오가 배포하는 로그인 버튼 이미지에서 그대로 가져왔다 */
export function KakaoButton({ onClick }: { onClick: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);

  // 카카오 화면에서 뒤로 오면 브라우저가 눌린 상태 그대로 되살리므로 다시 누를 수 있게 한다
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  return (
    <button type="button" className={styles.kakao} disabled={busy} onClick={() => {
      setBusy(true);
      onClick().catch(() => setBusy(false));
    }}>
      <Image src="/kakao-symbol.png" alt="" width={20} height={20} unoptimized />
      카카오 로그인
    </button>
  );
}
