/* X Clips — 오프라인 캐시 서비스 워커 */
const SHELL_VERSION = "v4";
const SHELL_CACHE = `x-clips-shell-${SHELL_VERSION}`;
const DATA_CACHE = "x-clips-data";

const DATA_ORIGIN = "https://raw.githubusercontent.com";
const DATA_PATH = "/panda-lror7l/chzzk-vod-worker/x-clips-data/clips.json";
const DATA_URL = DATA_ORIGIN + DATA_PATH;

const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/style.css?v=4",
  "./assets/app.js?v=4",
  "./assets/favicon.svg",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
];

const NAV_TIMEOUT_MS = 2500;
const DATA_TIMEOUT_MS = 7000;
const TIMEOUT = Symbol("timeout");

let lastDataFromCache = false;

/* ---------------------------------------------------------------- helpers */

function raceTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(TIMEOUT), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function cleanHeaders(source) {
  const headers = new Headers(source);
  headers.delete("content-encoding");
  headers.delete("content-length");
  return headers;
}

async function storeData(cache, res) {
  const body = await res.arrayBuffer();
  const headers = cleanHeaders(res.headers);
  headers.set("x-clips-synced-at", String(Date.now()));
  await cache.put(
    DATA_URL,
    new Response(body, { status: 200, statusText: "OK", headers })
  );
}

async function cachedResponse(cached) {
  const headers = cleanHeaders(cached.headers);
  headers.set("x-clips-cache", "hit");
  return new Response(await cached.arrayBuffer(), {
    status: 200,
    statusText: "OK",
    headers,
  });
}

async function refreshDataCache() {
  const res = await fetch(new Request(DATA_URL, { cache: "no-store" }));
  if (!res.ok) return false;
  const cache = await caches.open(DATA_CACHE);
  await storeData(cache, res);
  return true;
}

/* ---------------------------------------------------------------- lifecycle */

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        SHELL_ASSETS.map(async (path) => {
          const url = new URL(path, self.registration.scope).href;
          const res = await fetch(new Request(url, { cache: "reload" }));
          if (!res.ok) throw new Error(`precache failed ${path}: ${res.status}`);
          await cache.put(url, res);
        })
      );
      // 페이지가 아직 이 워커에 제어되지 않은 첫 방문에서도 오프라인용 스냅샷을 남겨 둔다
      try {
        await refreshDataCache();
      } catch (_) {}
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("x-clips-shell-") && key !== SHELL_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

/* ---------------------------------------------------------------- handlers */

async function handleNavigate(event) {
  const cache = await caches.open(SHELL_CACHE);
  const network = fetch(event.request).then((res) => {
    if (res && res.ok && !res.redirected) {
      const saved = cache.put("./index.html", res.clone()).catch(() => {});
      try {
        event.waitUntil(saved);
      } catch (_) {}
    }
    return res;
  });

  try {
    const raced = await raceTimeout(network, NAV_TIMEOUT_MS);
    if (raced !== TIMEOUT && raced && raced.ok) return raced;
  } catch (_) {}

  const cached =
    (await cache.match("./index.html")) || (await cache.match("./"));
  if (cached) return cached;

  try {
    return await network;
  } catch (_) {
    return Response.error();
  }
}

async function handleAsset(event) {
  const request = event.request;
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const res = await fetch(request);
    if (res && res.ok && res.type === "basic") {
      const saved = cache.put(request, res.clone()).catch(() => {});
      try {
        event.waitUntil(saved);
      } catch (_) {}
    }
    return res;
  } catch (_) {
    return Response.error();
  }
}

async function handleData(event) {
  const request = event.request;
  const cache = await caches.open(DATA_CACHE);

  const network = fetch(request).then((res) => {
    if (res && res.ok) {
      const saved = storeData(cache, res.clone()).catch(() => {});
      try {
        event.waitUntil(saved);
      } catch (_) {}
    }
    return res;
  });

  try {
    const raced = await raceTimeout(network, DATA_TIMEOUT_MS);
    if (raced !== TIMEOUT && raced && raced.ok) {
      lastDataFromCache = false;
      return raced;
    }

    const cached = await cache.match(DATA_URL);
    if (cached) {
      lastDataFromCache = true;
      return cachedResponse(cached);
    }
    lastDataFromCache = false;
    return await network;
  } catch (_) {
    const cached = await cache.match(DATA_URL);
    if (cached) {
      lastDataFromCache = true;
      return cachedResponse(cached);
    }
    try {
      return await network;
    } catch (_) {
      return Response.error();
    }
  }
}

self.addEventListener("message", (event) => {
  const port = event.ports && event.ports[0];
  if (!port) return;
  if (event.data && event.data.type === "data-source") {
    port.postMessage({ fromCache: lastDataFromCache });
  }
});

/* ---------------------------------------------------------------- fetch */

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin === DATA_ORIGIN && url.pathname === DATA_PATH) {
    event.respondWith(handleData(event));
    return;
  }

  // 외부 썸네일·아바타(pbs.twimg.com 등)는 캐시하지 않고 브라우저 네트워크로 그대로 보낸다
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigate(event));
    return;
  }

  if (url.href.startsWith(self.registration.scope)) {
    event.respondWith(handleAsset(event));
  }
});
