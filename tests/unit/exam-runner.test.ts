import { describe, expect, it } from "vitest";
import { blankState } from "../../src/app/state";
import { recordExam } from "../../src/exam/runner";
import { scoreAnswers, TOPICS } from "../../src/exam/spec";

const paper = (wrongCarta: number) =>
  scoreAnswers(
    TOPICS.flatMap((t) =>
      Array.from({ length: t.q }, (_, k) => ({ topic: t.id, ok: !(t.id === "carta" && k < wrongCarta) })),
    ),
  );

describe("recordExam", () => {
  it("adds a history entry with the per-topic correct counts", () => {
    const s = blankState();
    recordExam(s, paper(3), null, 1000);
    expect(s.hist).toHaveLength(1);
    expect(s.hist[0]).toMatchObject({ d: 1000, total: 42, pass: false, p: null });
    expect(s.hist[0]?.per).toMatchObject({ carta: 1, ripa: 10 });
    expect(s.papers).toEqual({});
  });

  it("keeps a real paper's best result, only touching the date when it isn't beaten", () => {
    const s = blankState();
    recordExam(s, paper(0), "2026-10", 1);
    recordExam(s, paper(3), "2026-10", 2);
    expect(s.papers["2026-10"]).toEqual({ best: 45, pass: true, d: 2 });
    recordExam(s, paper(0), "2025-04", 3);
    expect(Object.keys(s.papers)).toEqual(["2026-10", "2025-04"]);
  });

  it("caps the history at 60", () => {
    const s = blankState();
    for (let i = 0; i < 65; i++) recordExam(s, paper(0), null, i);
    expect(s.hist).toHaveLength(60);
    expect(s.hist[0]?.d).toBe(5);
  });
});
