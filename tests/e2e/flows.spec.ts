import { expect, test } from "./fixtures";

const VIEW = "main > section[data-view]:not([hidden])";

test("plan counts down to Saturday 12 Dec 2026", async ({ page, open }) => {
  await open("plan"); // clock fixed at 20 Nov 2026
  await expect(page.locator("#countdown")).toHaveText("22");
});

test("answering a chapter question gives feedback and saves progress", async ({ page, open }) => {
  await open("tema/1/preguntas");
  const quiz = page.locator(`${VIEW} .q`).first();
  await expect(quiz.locator(".eyebrow").first()).toContainText("Pregunta 1 de");
  await quiz.locator("button.opt").first().click();

  await expect(quiz.locator("button.opt.right")).toHaveCount(1);
  await expect(quiz.locator("button.opt:not([disabled])")).toHaveCount(0);
  await expect(quiz.locator(".expl")).toContainText(/✓|✗/);

  const state = await page.evaluate(() => JSON.parse(localStorage.getItem("per2:state") ?? "null"));
  expect(state?.v).toBe(3);
  expect(Object.keys(state.stats)).toHaveLength(1);
  // Progress is keyed by permanent question id (F6).
  expect(Object.keys(state.stats)[0]).toMatch(/^(g|gva)-\d{4}$/);

  await quiz.locator("[data-next]").click();
  await expect(page.locator(`${VIEW} .q .eyebrow`).first()).toContainText("Pregunta 2 de");
});

test("the quiz records an answer once, stops early with a result, and starts another round", async ({
  page,
  open,
}) => {
  await open("tema/1/preguntas");
  const box = page.locator(`${VIEW} [data-q]`).first();
  const log = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("per2:state") ?? "{}").log?.length ?? 0);
  // A second click on an answered question changes nothing.
  await box.locator("button.opt").first().click();
  await box.locator("button.opt").nth(1).click({ force: true });
  expect(await log()).toBe(1);
  await box.locator("[data-next]").click();
  await box.locator("button.opt").first().click();
  // "Terminar aquí" after two answers: the result counts those two.
  await box.locator("[data-stop]").click();
  await expect(box.locator(".result")).toContainText(/\d \/ 2 · \d+ %/);
  await box.locator("[data-again]").click();
  await expect(box.locator(".q .eyebrow").first()).toContainText("Pregunta 1 de 10");
  // Stopping before answering anything just clears the quiz.
  await box.locator("[data-stop]").click();
  await expect(box).toBeEmpty();
});

test("quiz modes with nothing to show are disabled", async ({ page, open }) => {
  await open("tema/1/preguntas");
  const bar = page.locator(`${VIEW} [data-btns]`).first();
  await expect(bar.locator('[data-m="wrong"]')).toBeDisabled();
  await expect(bar.locator('[data-m="wrong"]')).toHaveText("Mis fallos (0)");
  await expect(bar.locator('[data-m="10"]')).toBeEnabled();
});

test("a real GVA sitting opens as a timed 45-question exam", async ({ page, open }) => {
  await open("test");
  await page.locator(`${VIEW} button`, { hasText: "Octubre 2026" }).first().click();
  await expect(page.locator("#mkT")).toHaveText("90:00");
  await expect(page.locator(VIEW)).toContainText("45");
});

test("progress survives a reload", async ({ page, open }) => {
  await open("tema/2/preguntas");
  await page.locator(`${VIEW} .q button.opt`).first().click();
  await open("progreso");
  await expect(page.locator(VIEW)).not.toContainText("Preguntas que no he visto (2075)");
  await expect(page.locator(VIEW)).toContainText("Preguntas que no he visto (2074)");
});
