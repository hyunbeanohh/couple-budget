/** Supabase 로그인·DB 호출. 서버 기능을 쓰지 않아 Vercel과 Docker에서 똑같이 동작한다. */

const BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
/** 공개용 키(sb_publishable_…). 비밀 키(sb_secret_…, service_role)는 절대 넣지 않는다. */
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** 값이 없으면 로그인 없는 시연 모드로 동작한다 */
export const cloudEnabled = !!(BASE && KEY);

const SESSION_KEY = "ttobuga-session";

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** 만료 시각 (ms) */
  expiresAt: number;
  userId: string;
  email: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/* ---------- 세션 보관 ---------- */

let cached: Session | null | undefined;
const listeners = new Set<() => void>();

function readSession(): Session | null {
  try {
    return JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? "null") as Session | null;
  } catch {
    return null;
  }
}

export function getSession(): Session | null {
  if (cached === undefined) cached = readSession();
  return cached;
}

export function subscribeSession(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== SESSION_KEY) return;
    cached = readSession();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function setSession(next: Session | null) {
  cached = next;
  try {
    if (next) window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // 저장소를 못 쓰면 이 탭에서만 로그인을 유지
  }
  listeners.forEach((l) => l());
}

/* ---------- 요청 ---------- */

async function send(path: string, init: { method?: string; body?: unknown; token?: string; prefer?: string }) {
  const response = await fetch(BASE + path, {
    method: init.method ?? "GET",
    headers: {
      apikey: KEY,
      "Content-Type": "application/json",
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // 점검 화면처럼 JSON이 아닌 응답
  }
  if (!response.ok) {
    const e = (json ?? {}) as { code?: unknown; error_code?: unknown; message?: string; msg?: string };
    throw new ApiError(response.status, String(e.error_code ?? e.code ?? ""), e.message ?? e.msg ?? response.statusText);
  }
  return json;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id: string; email?: string };
}

function toSession(r: TokenResponse): Session | null {
  if (!r.access_token || !r.refresh_token || !r.user) return null;
  return {
    accessToken: r.access_token,
    refreshToken: r.refresh_token,
    expiresAt: Date.now() + (r.expires_in ?? 3600) * 1000,
    userId: r.user.id,
    // 카카오로 가입하면 이메일을 받지 않는다
    email: r.user.email || "카카오 계정",
  };
}

/** 갱신 토큰은 한 번만 쓸 수 있어서 여러 탭이 동시에 갱신하지 않게 잠근다 */
async function refresh(stale: string): Promise<Session> {
  const run = async () => {
    const current = readSession() ?? getSession();
    if (!current) throw new ApiError(401, "no_session", "로그인이 필요해요");
    if (current.accessToken !== stale) {
      cached = current;
      return current;
    }
    try {
      const next = toSession((await send("/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        body: { refresh_token: current.refreshToken },
      })) as TokenResponse);
      if (!next) throw new ApiError(401, "no_session", "로그인이 필요해요");
      setSession(next);
      return next;
    } catch (e) {
      if (e instanceof ApiError && [400, 401, 403].includes(e.status)) setSession(null);
      throw e;
    }
  };
  return navigator.locks ? navigator.locks.request("ttobuga-refresh", run) : run();
}

interface ApiInit {
  method?: string;
  body?: unknown;
  prefer?: string;
}

/** 로그인한 사용자로 DB를 호출한다 */
export function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  return authorized<T>(`/rest/v1/${path}`, init);
}

async function authorized<T>(path: string, init: ApiInit = {}): Promise<T> {
  let session = getSession();
  if (!session) throw new ApiError(401, "no_session", "로그인이 필요해요");
  if (session.expiresAt < Date.now() + 60_000) session = await refresh(session.accessToken);
  try {
    return (await send(path, { ...init, token: session.accessToken })) as T;
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    session = await refresh(session.accessToken);
    return (await send(path, { ...init, token: session.accessToken })) as T;
  }
}

/* ---------- 최근 로그인 방법 ---------- */

const LAST_LOGIN_KEY = "ttobuga-last-login";
export type LoginMethod = "kakao" | "email";

/** 이 기기에서 마지막으로 성공한 로그인 방법. 로그아웃해도 남는다. */
export function lastLoginMethod(): LoginMethod | null {
  try {
    const method = window.localStorage.getItem(LAST_LOGIN_KEY);
    return method === "kakao" || method === "email" ? method : null;
  } catch {
    return null;
  }
}

function rememberLogin(method: LoginMethod) {
  try {
    window.localStorage.setItem(LAST_LOGIN_KEY, method);
  } catch {
    // 안내 표시만 빠지고 로그인에는 영향이 없다
  }
}

export async function signIn(email: string, password: string) {
  const session = toSession((await send("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: { email, password },
  })) as TokenResponse);
  if (!session) throw new ApiError(500, "", "로그인 응답을 읽지 못했어요");
  rememberLogin("email");
  setSession(session);
}

/** 바로 로그인되면 true, 메일 확인이 필요하면 false */
export async function signUp(email: string, password: string): Promise<boolean> {
  const session = toSession((await send("/auth/v1/signup", {
    method: "POST",
    body: { email, password },
  })) as TokenResponse);
  if (session) {
    rememberLogin("email");
    setSession(session);
  }
  return !!session;
}

/* ---------- 카카오 로그인 ---------- */

/** Supabase에 등록한 카카오 연동 이름. 이메일 동의가 필요 없도록 OIDC로 연결한다 (README) */
const KAKAO = "custom:kakao";
const VERIFIER_KEY = "ttobuga-kakao-verifier";

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

/** 이 브라우저에서 시작한 로그인만 끝낼 수 있게 확인 값을 남긴다 (PKCE) */
async function kakaoParams() {
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  window.localStorage.setItem(VERIFIER_KEY, verifier);
  return new URLSearchParams({
    provider: KAKAO,
    redirect_to: `${window.location.origin}/`,
    code_challenge: challenge,
    code_challenge_method: "s256",
  });
}

export async function startKakaoSignIn() {
  const url = new URL("/auth/v1/authorize", BASE);
  url.search = String(await kakaoParams());
  window.location.assign(url.href);
}

/** 지금 로그인한 계정에 카카오를 붙인다. 이후에는 어느 쪽으로 로그인해도 같은 가계부가 열린다. */
export async function linkKakao() {
  const params = await kakaoParams();
  params.set("skip_http_redirect", "true");
  const { url } = await authorized<{ url: string }>(`/auth/v1/user/identities/authorize?${params}`);
  window.location.assign(url);
}

export async function hasKakao(): Promise<boolean> {
  const user = await authorized<{ identities?: { provider: string }[] }>("/auth/v1/user");
  return !!user.identities?.some((i) => i.provider === KAKAO);
}

/** 카카오에서 돌아온 주소인지 */
export function isKakaoReturn(): boolean {
  const query = new URLSearchParams(window.location.search);
  return (query.has("code") || query.has("error")) && !!window.localStorage.getItem(VERIFIER_KEY);
}

let finishing: Promise<string> | undefined;

/** 카카오에서 돌아온 뒤 로그인을 끝낸다. 문제가 있으면 안내 문구를 돌려준다. */
export function finishKakaoSignIn(): Promise<string> {
  // 인증 코드는 한 번만 쓸 수 있어 화면이 다시 그려져도 한 번만 요청한다
  finishing ??= (async () => {
    const query = new URLSearchParams(window.location.search);
    const verifier = window.localStorage.getItem(VERIFIER_KEY);
    window.localStorage.removeItem(VERIFIER_KEY);
    window.history.replaceState(null, "", window.location.pathname);
    const code = query.get("code");
    if (!code) {
      if (query.get("error") === "access_denied" && !query.get("error_code")) return "카카오 로그인을 취소했어요.";
      return MESSAGES[query.get("error_code") ?? ""] ?? "카카오 로그인을 마치지 못했어요. 다시 해 주세요.";
    }
    try {
      const session = toSession((await send("/auth/v1/token?grant_type=pkce", {
        method: "POST",
        body: { auth_code: code, code_verifier: verifier },
      })) as TokenResponse);
      if (session) {
        rememberLogin("kakao");
        setSession(session);
      }
      return session ? "" : "카카오 로그인을 마치지 못했어요. 다시 해 주세요.";
    } catch (e) {
      return errorMessage(e);
    }
  })();
  return finishing;
}

export async function signOut() {
  const session = getSession();
  setSession(null);
  if (!session) return;
  try {
    await send("/auth/v1/logout?scope=local", { method: "POST", token: session.accessToken });
  } catch {
    // 연결이 끊겨 있어도 이 기기에서는 로그아웃한다
  }
}

/** 계정과 내 기록을 지운다. 지우는 범위는 DB가 정한다 (supabase/schema.sql) */
export async function deleteAccount() {
  await api("rpc/delete_account", { method: "POST", body: {} });
  try {
    window.localStorage.removeItem(LAST_LOGIN_KEY);
  } catch {
    // 안내 표시만 남는다
  }
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "이메일이나 비밀번호가 맞지 않아요.",
  email_not_confirmed: "가입 확인 메일의 링크를 먼저 눌러 주세요.",
  user_already_exists: "이미 가입한 이메일이에요. 로그인해 주세요.",
  email_exists: "이미 가입한 이메일이에요. 로그인해 주세요.",
  signup_disabled: "새 가입을 받지 않고 있어요.",
  weak_password: "더 긴 비밀번호를 사용해 주세요.",
  email_address_invalid: "이메일 주소를 확인해 주세요.",
  validation_failed: "이메일 주소를 확인해 주세요.",
  identity_already_exists: "이 카카오 계정은 이미 다른 가계부 계정에 연결돼 있어요.",
  over_request_rate_limit: "시도가 너무 많아요. 잠시 뒤에 다시 해 주세요.",
  over_email_send_rate_limit: "확인 메일을 더 보낼 수 없어요. 잠시 뒤에 다시 해 주세요.",
};

const DB_MESSAGES: Record<string, string> = {
  BAD_CODE: "초대 코드가 틀렸거나 만료됐어요.",
  HOUSEHOLD_FULL: "이미 두 사람이 연결된 가계부예요.",
  ALREADY_MEMBER: "이미 가계부에 연결된 계정이에요. 새로고침해 주세요.",
  NOT_PAIRED: "이미 연결이 끊겼어요. 새로고침해 주세요.",
};

export function errorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return "연결하지 못했어요. 인터넷 상태를 확인해 주세요.";
  return MESSAGES[e.code] ?? DB_MESSAGES[e.message] ?? "처리하지 못했어요. 잠시 뒤에 다시 해 주세요.";
}
