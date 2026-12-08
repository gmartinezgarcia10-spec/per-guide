import { describe, expect, it } from "vitest";
import { cartaExam } from "../../src/chart/carta-exam";
import { onLand } from "../../src/chart/coast";
import { abeam, course, fmtLat, fmtLon } from "../../src/chart/geo";
import { MARKS } from "../../src/chart/strait";

// mulberry32, as in the e2e fixtures.
const seeded = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Generating an exam is ~50–100 ms; these loops need more than Vitest's 5 s on a loaded machine.
const SLOW = 30_000;

describe("cartaExam (11.5: four chained questions)", () => {
  it(
    "always gives four questions with four distinct options, one right, every distractor explained",
    () => {
      const rand = seeded(21);
      const answers = new Set<number>();
      for (let i = 0; i < 60; i++) {
        const ex = cartaExam(rand);
        expect(ex.questions.map((q) => q.kind)).toEqual(["fix", "course", "time", "transit"]);
        for (const q of ex.questions) {
          expect(q.options).toHaveLength(4);
          expect(new Set(q.options).size).toBe(4);
          expect(q.answer).toBeGreaterThanOrEqual(0);
          q.mistakes.forEach((m, k) => {
            if (k === q.answer) expect(m).toBe("");
            else expect(m.length).toBeGreaterThan(10);
          });
          answers.add(q.answer);
        }
      }
      // Shuffled: the right option isn't always in the same place.
      expect(answers.size).toBe(4);
    },
    SLOW,
  );

  it(
    "chains the questions: the course starts at the fix and the time is to the abeam point",
    () => {
      const rand = seeded(5);
      for (let i = 0; i < 40; i++) {
        const ex = cartaExam(rand);
        expect(onLand(ex.ship)).toBe(false);
        const t = MARKS[ex.target].pos;
        // Closest approach r miles off the target, reached on a course from the fix.
        expect(course(ex.abeamAt, t).d).toBeCloseTo(ex.r, 2);
        const rv = course(ex.ship, ex.abeamAt).rv;
        expect(course(abeam(ex.ship, rv, t), ex.abeamAt).d).toBeLessThan(0.01);
        // The fix question's right option is the fix.
        const fix = ex.questions[0];
        expect(fix?.options[fix.answer]).toBe(`l ${fmtLat(ex.ship.lat)} · L ${fmtLon(ex.ship.lon)}`);
        expect(fix?.solution).toContain("se cortan en");
      }
    },
    SLOW,
  );

  it(
    "desvío options are a realistic size and far enough apart for paper plotting",
    () => {
      const rand = seeded(9);
      for (let i = 0; i < 60; i++) {
        const q = cartaExam(rand).questions[3];
        if (!q) throw new Error("no transit question");
        const vals = q.options.map((o) => Number(o.replace("−", "-").replace("°", "")));
        expect(Math.abs(vals[q.answer] ?? 0)).toBeLessThanOrEqual(6);
        expect(Math.abs(vals[q.answer] ?? 0)).toBeGreaterThanOrEqual(2);
        for (let a = 0; a < 4; a++)
          for (let b = a + 1; b < 4; b++)
            expect(Math.abs((vals[a] ?? 0) - (vals[b] ?? 0))).toBeGreaterThanOrEqual(3);
      }
    },
    SLOW,
  );

  it("uses the exam's notation: westerly dm as NW, HRB as four digits", () => {
    const ex = cartaExam(seeded(3));
    expect(ex.questions[0]?.stem).toMatch(/dm = \d° NW/);
    expect(ex.questions[2]?.options.every((o) => /^HRB \d{4}$/.test(o))).toBe(true);
  });
});
