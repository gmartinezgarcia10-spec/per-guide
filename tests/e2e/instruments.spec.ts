import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// Tema 11.2 (C2): the chart instruments on the Strait chart. Runs at 390 and 1280 px.

const BOX = "#chPractice";
const OUT = "#chToolOut";
const SHOTS = process.env.PER_SHOTS;

async function center(l: Locator): Promise<{ x: number; y: number }> {
  const b = await l.boundingBox();
  if (!b) throw new Error("not visible");
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

async function drag(page: Page, handle: Locator, dx: number, dy: number, during?: () => Promise<void>) {
  const c = await center(handle);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x + dx, c.y + dy, { steps: 6 });
  await during?.();
  await page.mouse.up();
}

const tool = (page: Page, t: string) => page.locator(`${BOX} .ch-instr [data-t=${t}]`);
const handle = (page: Page, h: string) => page.locator(`${BOX} .ch-tools [data-h=${h}]`).last();

test.beforeEach(async ({ open, page }) => {
  await open("tema/11");
  await page.locator(`${BOX} .ch-wrap svg`).scrollIntoViewIfNeeded();
});

test("the dividers open by dragging a tip, move by the head and show a loupe while dragged", async ({
  page,
}) => {
  await tool(page, "div").click();
  await expect(tool(page, "div")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(OUT)).toContainText("escala lateral");
  await page.locator("#chReadings").check();
  const before = await page.locator(OUT).innerText();
  const viewBox = await page.locator(`${BOX} .ch-svg`).getAttribute("viewBox");

  await drag(page, handle(page, "tipB"), 40, 0, async () => {
    await expect(page.locator(`${BOX} .ch-loupe`)).toBeVisible();
  });
  await expect(page.locator(`${BOX} .ch-loupe`)).toBeHidden();
  const after = await page.locator(OUT).innerText();
  expect(after).toMatch(/Compás abierto \d+,\d mn/);
  expect(after).not.toBe(before);
  // Dragging an instrument doesn't pan the chart.
  expect(await page.locator(`${BOX} .ch-svg`).getAttribute("viewBox")).toBe(viewBox);

  // Carrying it by the head keeps the opening (east–west: north or south the Mercator scale changes).
  await drag(page, handle(page, "div"), -30, 0);
  await expect(page.locator(OUT)).toHaveText(after);
  if (SHOTS)
    await page.locator(BOX).screenshot({ path: `${SHOTS}/dividers-${page.viewportSize()?.width}.png` });
});

test("the ruler turns by its end and moves without turning; the protractor reads it at its centre", async ({
  page,
}) => {
  await tool(page, "ruler").click();
  await page.locator("#chReadings").check();
  await expect(page.locator(OUT)).toContainText("Regla: 060° / 240°");

  // Keyboard: the end turns the ruler by a degree, Shift by ten.
  await handle(page, "rot1").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(OUT)).toContainText("Regla: 061° / 241°");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(page.locator(OUT)).toContainText("Regla: 051° / 231°");

  // Moving it by the body keeps the direction.
  await drag(page, handle(page, "ruler"), 20, 30);
  await expect(page.locator(OUT)).toContainText("Regla: 051° / 231°");

  // Pencil a line along the edge, then erase it.
  await page.locator("#chPencil").click();
  await expect(page.locator(`${BOX} .ch-pencil`)).toHaveCount(1);
  await page.locator("#chErase").click();
  await expect(page.locator(`${BOX} .ch-pencil`)).toHaveCount(0);

  await tool(page, "prot").click();
  await expect(page.locator(OUT)).toContainText("Pon el centro del transportador sobre el canto");
  // Put the protractor's centre on the ruler's edge (the edge runs through the ruler's anchor,
  // drawn as the .ch-edge line): drag from its centre to the edge's midpoint.
  const edge = await page.locator(`${BOX} .ch-edge`).boundingBox();
  if (!edge) throw new Error("no edge");
  const target = { x: edge.x + edge.width / 2, y: edge.y + edge.height / 2 };
  const prot = await center(page.locator(`${BOX} .ch-prot`));
  await drag(page, handle(page, "prot"), target.x - prot.x, target.y - prot.y);
  await expect(page.locator(OUT)).toContainText("Transportador: 051° o 231°");
  if (SHOTS) await page.locator(BOX).screenshot({ path: `${SHOTS}/ruler-${page.viewportSize()?.width}.png` });

  // Turning a tool off removes it.
  await tool(page, "ruler").click();
  await expect(page.locator(`${BOX} .ch-edge`)).toHaveCount(0);
  await expect(page.locator("#chPencil")).toBeDisabled();
});

test("instruments keep their place on the chart when zooming", async ({ page }) => {
  await tool(page, "div").click();
  await page.locator("#chReadings").check();
  const before = await page.locator(OUT).innerText();
  await page.locator(`${BOX} [data-z=in]`).click();
  await expect(page.locator(OUT)).toHaveText(before);
  await expect(handle(page, "tipA")).toHaveCount(1);
});

test("grabbing a ruler end doesn't jump the angle", async ({ page }) => {
  await tool(page, "ruler").click();
  await page.locator("#chReadings").check();
  await expect(page.locator(OUT)).toContainText("Regla: 060°");
  await drag(page, handle(page, "rot1"), 0, 1);
  await expect(page.locator(OUT)).toContainText(/Regla: 0(59|60|61)°/);
});

test("keyboard focus stays on a handle while it moves", async ({ page }) => {
  await tool(page, "div").click();
  await handle(page, "tipA").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  expect(await page.evaluate(() => document.activeElement?.getAttribute("data-h"))).toBe("tipA");
});

test("taps on the protractor's body still reach the chart; the toolbar fits the screen", async ({ page }) => {
  await tool(page, "prot").click();
  const box = await page.locator(`${BOX} .ch-prot`).boundingBox();
  if (!box) throw new Error("no protractor");
  // Inside the square, away from the centre knob.
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.5);
  await expect(page.locator("#chPanel")).toContainText("l 3");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
