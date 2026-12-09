// Service worker (phase 4): the app is one HTML file plus its icons. Network first, so a new version
// arrives as soon as there is a connection; the cached copy opens the app offline or when the network
// hangs (a boat's connection often does).
const CACHE = "per-guide-v1";
const CORE = ["./", "./index.html"];
const EXTRA = [
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
];
const TIMEOUT_MS = 4000;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      // The app itself must be cached; icons are a bonus and never block the install.
      .then((c) => c.addAll(CORE).then(() => Promise.allSettled(EXTRA.map((f) => c.add(f)))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Only a complete, same-origin, HTML-or-asset 200 is worth keeping (no 206, no captive-portal page). */
function cacheable(req, res) {
  if (res.status !== 200 || res.type !== "basic") return false;
  if (req.mode === "navigate") return (res.headers.get("content-type") || "").includes("text/html");
  return true;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const fromCache = () =>
    caches
      .match(req, { ignoreSearch: true })
      .then((hit) => hit || (req.mode === "navigate" ? caches.match("./index.html") : undefined))
      .then((hit) => hit || Response.error());
  const network = fetch(req).then((res) => {
    if (cacheable(req, res)) {
      const copy = res.clone();
      e.waitUntil(
        caches
          .open(CACHE)
          .then((c) => c.put(req, copy))
          .catch(() => {}),
      );
      return res;
    }
    // A broken deploy (5xx, 404) shouldn't replace a working app: open the cached one if there is one.
    if (req.mode === "navigate" && !res.ok)
      return fromCache().then((hit) => (hit.type === "error" ? res : hit));
    return res;
  });
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS));
  e.respondWith(Promise.race([network, timeout]).catch(fromCache));
});
