import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { extname, join, resolve } from "node:path";
import { expect, test } from "./fixtures";

// Phase 4: served over http(s) the app is installable (manifest, icons) and opens offline through its
// service worker. Opened from disk (every other test) none of this is added. Chromium only.

const DIST = resolve("dist");
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};
let server: Server;
let base = "";

test.beforeAll(async () => {
  server = createServer(async (req, res) => {
    const path = (req.url ?? "/").split("?")[0] ?? "/";
    const file = join(DIST, path === "/" ? "index.html" : path);
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}/`;
});
test.afterAll(() => new Promise<void>((ok) => server.close(() => ok())));

test("served over http it is installable and opens offline", async ({ page, context }) => {
  await page.goto(`${base}#plan`);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "manifest.webmanifest");
  const manifest = await (await page.request.get(`${base}manifest.webmanifest`)).json();
  expect(manifest).toMatchObject({ short_name: "PER", lang: "es", display: "standalone" });
  for (const icon of manifest.icons) expect((await page.request.get(`${base}${icon.src}`)).ok()).toBe(true);
  expect((await page.request.get(`${base}apple-touch-icon.png`)).ok()).toBe(true);

  // The service worker takes over and caches the app.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#countdown")).toHaveText("22");
  await page.goto(`${base}#tema/6`);
  await expect(page.locator("main")).toContainText("Reglamento");
  await context.setOffline(false);
});

test("opened from disk it adds no manifest and registers no service worker", async ({ page, open }) => {
  await open("plan");
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
  expect(await page.evaluate(() => navigator.serviceWorker?.controller ?? null)).toBeNull();
});
