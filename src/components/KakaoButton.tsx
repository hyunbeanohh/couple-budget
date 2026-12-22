"use client";

import Image from "next/image";
import { useState } from "react";

import styles from "./account.module.css";

/** 심볼은 카카오가 배포하는 로그인 버튼 이미지에서 그대로 가져왔다 */
export function KakaoButton({ onClick }: { onClick: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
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
