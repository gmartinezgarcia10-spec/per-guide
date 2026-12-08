// Installable web app (phase 4). Only when served over http(s): opened from disk or inside the
// claude.ai artifact there is no manifest, icon or service worker to load, so nothing is added and
// nothing is requested.
export function setupPwa(loc: Location = location, nav: Navigator = navigator): boolean {
  if (loc.protocol !== "https:" && loc.protocol !== "http:") return false;
  if (loc.hostname.endsWith("claude.ai") || loc.hostname.endsWith("claudeusercontent.com")) return false;
  const head = document.head;
  const add = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    head.appendChild(el);
  };
  add("link", { rel: "manifest", href: "manifest.webmanifest" });
  add("link", { rel: "icon", href: "icon.svg", type: "image/svg+xml" });
  add("link", { rel: "apple-touch-icon", href: "apple-touch-icon.png" });
  add("meta", { name: "theme-color", content: "#0f2433" });
  add("meta", { name: "apple-mobile-web-app-capable", content: "yes" });
  if ("serviceWorker" in nav) nav.serviceWorker.register("sw.js").catch(() => {});
  return true;
}
