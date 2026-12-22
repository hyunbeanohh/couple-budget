"use client";

import { useEffect } from "react";

/** 인터넷이 없어도 앱이 열리도록 public/sw.js를 등록한다 */
export function OfflineSupport() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      // 등록하지 못해도 온라인에서는 똑같이 쓸 수 있다
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    } else {
      // 개발 서버에서 저장된 옛 화면이 보이지 않게 한다
      void navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => void r.unregister()));
    }
  }, []);
  return null;
}
