/** 홈 화면에 추가(앱 설치) 안내에 필요한 기기 확인과 설치 창 */

/** 크롬 계열이 설치할 수 있을 때 주는 이벤트. 표준 타입에는 아직 없다. */
interface InstallPrompt extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window { installPrompt?: InstallPrompt | null }
}

const CHANGE = "install-change";
const DISMISS_KEY = "ttobuga-install-dismissed";

/** 설치 이벤트는 화면이 준비되기 전에 올 수 있어 <head>에서 먼저 받아 둔다. */
export const INSTALL_INIT_SCRIPT = `addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.installPrompt=e;dispatchEvent(new Event('${CHANGE}'))});`;

/**
 * app: 이미 앱으로 열었음, prompt: 설치 창을 바로 띄울 수 있음,
 * kakao·inapp: 다른 앱 안의 브라우저라 추가할 수 없음, 나머지는 직접 추가하는 방법을 안내
 */
export type InstallMode = "app" | "prompt" | "kakao" | "inapp" | "ios" | "android" | "desktop";

export function installMode(): InstallMode {
  const ua = navigator.userAgent;
  if (window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true)) return "app";
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  if (/NAVER\(inapp|Instagram|FBAN|FBAV|\bLine\/|; wv\)/i.test(ua)) return "inapp";
  if (window.installPrompt) return "prompt";
  // iPadOS의 Safari는 Mac이라고 알려 준다
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return /Android/.test(ua) ? "android" : "desktop";
}

export function installDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/** 한 줄 안내를 이 기기에서 더 보여 주지 않는다. 설정에서는 계속 볼 수 있다. */
export function dismissInstall() {
  try {
    window.localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // 저장할 수 없으면 다음에 다시 보인다
  }
  window.dispatchEvent(new Event(CHANGE));
}

export function subscribeInstall(listener: () => void) {
  const display = window.matchMedia("(display-mode: standalone)");
  window.addEventListener(CHANGE, listener);
  window.addEventListener("appinstalled", dismissInstall);
  display.addEventListener("change", listener);
  return () => {
    window.removeEventListener(CHANGE, listener);
    window.removeEventListener("appinstalled", dismissInstall);
    display.removeEventListener("change", listener);
  };
}

/** 브라우저의 설치 창을 띄운다. 이벤트 하나로 한 번만 띄울 수 있다. */
export async function promptInstall() {
  const event = window.installPrompt;
  if (!event) return;
  window.installPrompt = null;
  try {
    const { outcome } = await event.prompt();
    if (outcome === "accepted") dismissInstall();
  } finally {
    window.dispatchEvent(new Event(CHANGE));
  }
}

/** 카카오톡 안에서 기본 브라우저로 넘긴다. 공식 지원 기능이 아니라 화면에 직접 여는 방법도 함께 적는다. */
export function openOutsideKakao() {
  window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(`${window.location.origin}/`)}`;
}
