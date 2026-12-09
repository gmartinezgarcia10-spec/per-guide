// Installable web app (phase 4). Only for the production build served over http(s) from a normal web
// host: opened from disk, inside the claude.ai artifact, in the native app (Capacitor bundles its own
// files) or on the dev server, nothing is added and no service worker is registered.
type Win = { Capacitor?: { isNativePlatform?: () => boolean } };

export function pwaAllowed(loc: Pick<Location, "protocol" | "hostname">, win: Win, prod: boolean): boolean {
  if (!prod) return false;
  if (loc.protocol !== "https:" && loc.protocol !== "http:") return false;
  const h = loc.hostname;
  const under = (d: string) => h === d || h.endsWith(`.${d}`);
  if (under("claude.ai") || under("claudeusercontent.com")) return false;
  if (win.Capacitor?.isNativePlatform?.()) return false;
  return true;
}

export function setupPwa(): boolean {
  if (!pwaAllowed(location, window as Win, import.meta.env.PROD)) return false;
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
  add("meta", { name: "mobile-web-app-capable", content: "yes" });
  add("meta", { name: "apple-mobile-web-app-capable", content: "yes" });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  return true;
}
