"use client";

import Image from "next/image";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import appIcon from "@/app/apple-icon.png";
import {
  dismissInstall, installDismissed, installMode, openOutsideKakao, promptInstall, subscribeInstall, type InstallMode,
} from "@/lib/install";
import { Icon, type IconName } from "./Icon";
import { Sheet } from "./ui";

import styles from "./installGuide.module.css";

type Phone = "ios" | "android";

// 서버에서는 어떤 기기인지 몰라 아무것도 그리지 않는다
const useInstallMode = () => useSyncExternalStore<InstallMode>(subscribeInstall, installMode, () => "app");
const useDismissed = () => useSyncExternalStore(subscribeInstall, installDismissed, () => true);

/** 화면에서 찾을 버튼을 모양과 이름으로 함께 보여 준다 */
function Key({ icon, children }: { icon?: IconName; children: ReactNode }) {
  return <b className={styles.key}>{icon && <Icon name={icon} size={15} />}{children}</b>;
}

/** 버전마다 이름이 달라서 모양만 보여 주는 버튼 */
function IconKey({ icon, label }: { icon: IconName; label: string }) {
  return <b className={`${styles.key} ${styles.only}`} role="img" aria-label={label}><Icon name={icon} size={15} /></b>;
}

const STEPS: Record<Phone, { title: ReactNode; hint?: string }[]> = {
  ios: [
    { title: <>Safari에서 <IconKey icon="dots" label="점 세 개 메뉴" /> 누르고 <Key icon="share">공유</Key> 누르기</>, hint: "공유 버튼이 바로 보이면 그 버튼을 누르면 돼요." },
    { title: <>목록을 내려 <Key icon="addbox">홈 화면에 추가</Key> 누르기</>, hint: "안 보이면 맨 아래 ‘동작 편집’에서 추가할 수 있어요." },
    { title: <><Key>웹 앱으로 열기</Key> 켜고 <Key>추가</Key> 누르기</>, hint: "이 항목이 안 보이면 바로 ‘추가’를 누르세요." },
  ],
  android: [
    { title: <>주소창 옆 <IconKey icon="more" label="점 세 개 메뉴" /> 누르기</>, hint: "삼성 인터넷은 화면 아래 ≡ 메뉴예요." },
    { title: <><Key icon="addbox">홈 화면에 추가</Key> 누르기</>, hint: "Chrome에서는 ‘설치 및 바로가기 만들기’로, 삼성 인터넷에서는 ‘현재 페이지 추가’로 보일 수 있어요." },
    { title: <><Key>설치</Key> 또는 <Key>추가</Key> 누르기</> },
  ],
};

function Guide({ mode, onClose }: { mode: InstallMode; onClose: () => void }) {
  const [phone, setPhone] = useState<Phone>(mode === "android" ? "android" : "ios");
  const [copied, setCopied] = useState("");

  if (mode === "kakao" || mode === "inapp") {
    const address = window.location.origin;
    return (
      <Sheet title="브라우저로 먼저 열어 주세요" onClose={onClose}>
        <p className={styles.lead}>{mode === "kakao" ? "카카오톡" : "다른 앱"} 안에서 연 화면은 홈 화면에 추가할 수 없어요. Safari나 Chrome으로 열면 추가할 수 있어요.</p>
        {mode === "kakao" && <button type="button" className="btn block" onClick={openOutsideKakao}>브라우저로 열기</button>}
        <p className="note">{mode === "kakao" ? "열리지 않으면 " : ""}화면의 메뉴나 공유 버튼에서 ‘다른 브라우저로 열기’ 또는 Safari를 고르세요. 주소를 복사해서 브라우저에 붙여 넣어도 돼요.</p>
        <div className="setrow">
          <span className={styles.address}>{address}</span>
          <button type="button" className="btn ghost sm" onClick={() => {
            navigator.clipboard.writeText(address).then(() => setCopied("복사했어요"), () => setCopied("길게 눌러 복사해 주세요"));
          }}>주소 복사</button>
        </div>
        <p role="status" className={styles.status}>{copied}</p>
        <button type="button" className="btn ghost block" onClick={onClose}>닫기</button>
      </Sheet>
    );
  }

  return (
    <Sheet title="홈 화면에 추가하기" onClose={onClose}>
      <p className={styles.lead}>{mode === "desktop" ? "휴대폰에서 이 주소를 열고 따라 해 주세요." : "한 번만 추가하면 앱처럼 아이콘을 눌러 바로 열 수 있어요."}</p>
      <div className={`seg ${styles.phones}`} role="group" aria-label="휴대폰 종류">
        {([["ios", "아이폰"], ["android", "안드로이드"]] as const).map(([value, label]) => (
          <button key={value} type="button" className={phone === value ? "on" : ""} aria-pressed={phone === value} onClick={() => setPhone(value)}>{label}</button>
        ))}
      </div>
      <ol className={styles.steps}>
        {STEPS[phone].map(({ title, hint }, i) => <li key={i}><div>{title}{hint && <small>{hint}</small>}</div></li>)}
      </ol>
      <p className="note">추가한 앱에서 로그인 화면이 나오면 한 번만 더 로그인해 주세요. 저장된 기록은 그대로예요.</p>
      <div className="sheetbtns">
        <button type="button" className="btn ghost" onClick={onClose}>닫기</button>
        <button type="button" className="btn" onClick={() => { dismissInstall(); onClose(); }}>추가했어요</button>
      </div>
    </Sheet>
  );
}

/** 설치 창을 띄울 수 있으면 바로 띄우고, 아니면 방법을 보여 준다 */
function useInstall() {
  const mode = useInstallMode();
  const [open, setOpen] = useState(false);
  return {
    mode,
    start: () => { if (mode === "prompt") void promptInstall(); else setOpen(true); },
    guide: open && mode !== "app" && <Guide mode={mode} onClose={() => setOpen(false)} />,
  };
}

/** 브라우저로 열었을 때만 보이는 한 줄 안내. 넓은 화면(사이드바)에서는 숨긴다. */
export function InstallBanner() {
  const { mode, start, guide } = useInstall();
  const dismissed = useDismissed();
  if (mode === "app") return null;
  const outside = mode === "kakao" || mode === "inapp";
  return (
    <>
      {!dismissed && (
        <aside className={styles.banner} aria-label="홈 화면에 추가 안내">
          <button type="button" className={styles.open} onClick={start}>
            <Image src={appIcon} alt="" width={40} height={40} />
            <span>
              <b>{outside ? "브라우저로 열어 주세요" : "홈 화면에 추가하기"}</b>
              <small>{outside ? "그래야 앱으로 추가할 수 있어요" : "주소창 없이 앱처럼 바로 열어요"}</small>
            </span>
          </button>
          <button type="button" className={styles.close} aria-label="안내 닫기" onClick={dismissInstall}><Icon name="close" size={18} /></button>
        </aside>
      )}
      {guide}
    </>
  );
}

/** 설정에서 언제든 다시 볼 수 있는 줄 */
export function InstallRow() {
  const { mode, start, guide } = useInstall();
  if (mode === "app") return null;
  return (
    <div className="setrow">
      <div>홈 화면에 추가<div className="sub">주소창 없이 앱처럼 바로 열어요</div></div>
      <button type="button" className="btn ghost sm" onClick={start}>{mode === "prompt" ? "추가하기" : "방법 보기"}</button>
      {guide}
    </div>
  );
}
