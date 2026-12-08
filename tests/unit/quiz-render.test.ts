import { describe, expect, it } from "vitest";
import type { LegacyQuestion } from "../../src/content/schema";
import { prepare, questionHTML, questionMeta } from "../../src/quiz/render";

const guide: LegacyQuestion = ["nom", "¿Qué es <babor>?", ["Izquierda", "Derecha", "Proa", "Popa"], 0, "x"];
const real: LegacyQuestion = [
  "carta",
  "Situación",
  ["a", "b", "c", "d"],
  2,
  "y",
  { i: 5, p: ["2026-10", "2025-04"], d: 1 },
];
const name = (id: string) => ({ "2026-10": "Octubre 2026", "2025-04": "Abril 2025" })[id] ?? id;
const reverse = <T>(a: readonly T[]) => [...a].reverse();

describe("question rendering", () => {
  it("escapes the text and adds the figure of a real question", () => {
    expect(questionHTML(guide)).toBe("¿Qué es &lt;babor&gt;?");
    const withImg: LegacyQuestion = ["carta", "Q", ["a"], 0, "", { i: 1, p: ["2026-10"], img: "data:x" }];
    expect(questionHTML(withImg)).toContain('<img class="qimg" src="data:x"');
  });

  it("labels real questions with their sittings, the chart and a revised key", () => {
    expect(questionMeta(guide, name)).toBe("");
    expect(questionMeta(guide, name, true)).toContain("Banco de la guía");
    const m = questionMeta(real, name);
    expect(m).toContain("salió 2 veces");
    expect(m).toContain('title="Octubre 2026, Abril 2025"');
    expect(m).toContain("necesitas la carta 25-C");
    expect(m).toContain("clave revisada");
  });

  it("keeps a real paper's option order and shuffles guide questions, tracking the right answer", () => {
    expect(prepare(real, reverse)).toMatchObject({ ord: [0, 1, 2, 3], ans: 2 });
    const p = prepare(guide, reverse);
    expect(p.ord).toEqual([3, 2, 1, 0]);
    expect(p.opts[p.ans]).toBe("Izquierda");
  });
});
