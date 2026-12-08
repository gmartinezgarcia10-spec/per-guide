import { expect, test } from "./fixtures";

// Tema 6: "¿qué señal oyes?" quiz over the RIPA sound signals. Runs at 390 and 1280 px.

test("the sound quiz offers the four meanings of the signal's group and marks the answer", async ({
  page,
  open,
}) => {
  await open("tema/6");
  const box = page.locator("#sq");
  await box.scrollIntoViewIfNeeded();
  await expect(box.locator("#sqCtx")).toContainText("Oyes esta señal");
  await expect(box.locator(".opt")).toHaveCount(4);
  // Blasts stay hidden until asked for or answered.
  await expect(box.locator("#sqPat")).toBeEmpty();
  await box.locator("#sqShow").click();
  await expect(box.locator("#sqPat")).toHaveText(/[•▬]/);

  await box.locator(".opt").first().click();
  await expect(box.locator(".opt.right")).toHaveCount(1);
  await expect(box.locator(".opt:disabled")).toHaveCount(4);
  await expect(box.locator("#sqFb")).toContainText(/✓ Correcto\.|✗ No\./);
  await expect(box.locator("#sqSc")).toHaveText(/^[01] de 1$/);

  await box.locator("#sqNext").click();
  await expect(box.locator(".opt:disabled")).toHaveCount(0);
  await expect(box.locator("#sqFb")).toBeEmpty();
  // Playing with no audio context available must not throw.
  await box.locator("#sqPlay").click();
});

test("options always come from the signal's own context; one long blast means different things", async ({
  page,
  open,
}) => {
  await open("tema/6");
  const box = page.locator("#sq");
  const seen = new Map<string, Set<string>>();
  for (let i = 0; i < 40; i++) {
    const ctx = (await box.locator("#sqCtx").innerText()).split(" Oyes")[0] ?? "";
    const opts = await box.locator(".opt").allInnerTexts();
    expect(new Set(opts).size).toBe(4);
    const all = seen.get(ctx) ?? new Set<string>();
    for (const o of opts) all.add(o);
    seen.set(ctx, all);
    await box.locator("#sqNext").click();
  }
  const canal = seen.get("En un canal angosto o paso estrecho.") ?? new Set();
  const niebla = seen.get("Con visibilidad reducida (niebla, chubascos…).") ?? new Set();
  expect(canal.size).toBe(4);
  expect(canal).toContain("Me acerco a un recodo");
  expect(niebla.size).toBeLessThanOrEqual(5);
  // In fog the same single long blast is a power-driven vessel making way (rule 35a).
  expect([...canal]).not.toContain("Buque de propulsión mecánica con arrancada");
  for (const o of niebla) expect([...canal]).not.toContain(o);
});
