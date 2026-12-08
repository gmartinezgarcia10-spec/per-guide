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

test("each context group has exactly the right four meanings", async ({ page, open }) => {
  await open("tema/6");
  const box = page.locator("#sq");
  const seen = new Map<string, Set<string>>();
  for (let i = 0; i < 25; i++) {
    const ctx = (await box.locator("#sqCtx").innerText()).split(" Oyes")[0] ?? "";
    const opts = await box.locator(".opt").allInnerTexts();
    const prev = seen.get(ctx);
    if (prev) expect(new Set(opts)).toEqual(prev);
    else seen.set(ctx, new Set(opts));
    await box.locator("#sqNext").click();
  }
  expect([...(seen.get("En un canal angosto o paso estrecho.") ?? [])]).toContain(
    "Conforme, puede alcanzarme",
  );
});
