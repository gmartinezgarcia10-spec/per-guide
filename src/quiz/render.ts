// How a question is shown: its text (with the original figure, for real exam questions) and the chips
// above it (real exam sitting, "needs the chart", revised key). Moved from src/legacy/app.js in P5.
import type { LegacyQuestion } from "../content/schema.ts";
import { esc } from "../core/util.ts";

/** Option letters, A to D. */
export const LETTERS = "ABCD";

export const questionHTML = (q: LegacyQuestion): string =>
  esc(q[1]) + (q[5]?.img ? `<img class="qimg" src="${q[5].img}" alt="Figura de la pregunta original">` : "");

/** The chips over a question. `paperName` maps a sitting id to its name ("Octubre 2026"). */
export function questionMeta(q: LegacyQuestion, paperName: (id: string) => string, full = false): string {
  const m = q[5];
  if (!m) return full ? `<div class="qmeta"><span class="chip">Banco de la guía</span></div>` : "";
  const n = m.p.length;
  return `<div class="qmeta"><span class="chip real" title="${esc(m.p.map(paperName).join(", "))}">Examen real · ${n > 1 ? `salió ${n} veces` : esc(paperName(m.p[0] ?? ""))}</span>${q[0] === "carta" && !m.img ? '<span class="chip">necesitas la carta 25-C</span>' : ""}${m.d ? '<span class="chip warn">⚠ clave revisada</span>' : ""}</div>`;
}

/** A question ready to ask: its options in display order and the index of the right one. */
export type Asked = { q: LegacyQuestion; ord: number[]; opts: string[]; ans: number };

/** Real exam questions keep their option order (as on the paper); guide questions are shuffled. */
export function prepare(q: LegacyQuestion, shuffle: <T>(a: readonly T[]) => T[]): Asked {
  const base = [0, 1, 2, 3].slice(0, q[2].length);
  const ord = q[5] ? base : shuffle(base);
  return { q, ord, opts: ord.map((i) => q[2][i] as string), ans: ord.indexOf(q[3]) };
}
