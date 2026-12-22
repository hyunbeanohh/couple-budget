// 인터넷이 없어도 앱이 열리도록 화면 파일만 저장한다.
// 가계부 기록과 로그인 정보는 다른 주소(Supabase)에서 오므로 여기에 저장되지 않는다.
const CACHE = "ttontton-shell-v1";
const PAGES = ["/", "/fixed", "/transactions", "/stats", "/assets", "/settings"];
const FILES = ["/manifest.webmanifest", "/icons/icon-192.png", "/kakao-symbol.png"];
/** 이보다 느리면 저장해 둔 화면을 먼저 연다 */
const SLOW_MS = 4000;

const usable = (response) => response.ok && !response.redirected;
const assetsIn = (html) => html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? [];

let saving;
/** 모든 화면과 거기서 쓰는 파일을 같은 버전으로 맞춰 저장한다 */
function saveShell() {
  saving ??= (async () => {
    const cache = await caches.open(CACHE);
    const pages = await Promise.all(PAGES.map(async (path) => {
      const response = await fetch(path, { cache: "no-cache" });
      if (!usable(response)) throw new Error(`${path} ${response.status}`);
      return { path, response, assets: assetsIn(await response.clone().text()) };
    }));
    const assets = new Set(pages.flatMap((page) => page.assets));
    // 파일을 먼저 받고 화면을 나중에 바꾼다. 중간에 끊겨도 이전 화면은 그대로 열린다
    await Promise.all([...assets].map(async (url) => {
      if (!(await cache.match(url))) await cache.add(url);
    }));
    await cache.addAll(FILES);
    await Promise.all(pages.map((page) => cache.put(page.path, page.response)));
    // 이제 쓰지 않는 이전 버전 파일을 지운다
    for (const request of await cache.keys()) {
      const { pathname, search } = new URL(request.url);
      if (pathname.startsWith("/_next/static/") && !assets.has(pathname + search)) await cache.delete(request);
    }
  })().finally(() => { saving = undefined; });
  return saving;
}

/** 새 버전이 배포됐으면 저장해 둔 화면도 바꾼다 */
async function updateIfChanged(path, response) {
  if (!PAGES.includes(path) || !usable(response)) return;
  const saved = await (await caches.open(CACHE)).match(path, { ignoreVary: true });
  if (!saved || (await saved.text()) !== (await response.text())) await saveShell();
}

/** 화면은 항상 최신을 먼저 받고, 안 되거나 느리면 저장해 둔 것을 연다 */
async function openPage(event) {
  const path = new URL(event.request.url).pathname;
  const saved = await (await caches.open(CACHE)).match(PAGES.includes(path) ? path : "/", { ignoreVary: true });
  const network = fetch(event.request);
  event.waitUntil(network.then((response) => updateIfChanged(path, response.clone())).catch(() => {}));
  if (!saved) return network;
  return Promise.race([
    network.then((response) => (response.status >= 500 ? saved : response), () => saved),
    new Promise((resolve) => setTimeout(resolve, SLOW_MS, saved)),
  ]);
}

/** 이름에 버전이 들어 있는 파일은 내용이 바뀌지 않는다 */
async function openAsset(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, { ignoreVary: true });
  if (saved) return saved;
  const response = await fetch(request);
  if (usable(response)) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("install", (event) => {
  event.waitUntil(saveShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(openPage(event));
  else if (url.pathname.startsWith("/_next/static/")) event.respondWith(openAsset(request));
  else if (FILES.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(url.pathname)) ?? Response.error()));
  }
});
