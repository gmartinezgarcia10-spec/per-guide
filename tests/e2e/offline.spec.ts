import { expect, test } from "./fixtures";

// Phase 4: the single file works offline. No request leaves the device, and the bundled fonts load.

test("opens without any network request and uses the bundled fonts", async ({ page, open }) => {
  const external: string[] = [];
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith("file:") && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u);
  });
  await open("tema/11");
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [
    document.fonts.check('16px "Public Sans"'),
    document.fonts.check('700 16px "Barlow Condensed"'),
    document.fonts.check('16px "JetBrains Mono"'),
  ]);
  expect(loaded).toEqual([true, true, true]);
  const families = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")),
  );
  expect(new Set(families)).toEqual(new Set(["Barlow Condensed", "Public Sans", "JetBrains Mono"]));
  expect(external).toEqual([]);
});
