import { describe, expect, it } from "vitest";
import type { TopicId } from "../../src/exam/spec";
import {
  daysToExam,
  EXAM,
  EXAM_DATE,
  PNB,
  scoreAnswers,
  scoreExam,
  scorePnb,
  TOPICS,
} from "../../src/exam/spec";

const blueprint = (wrong: Partial<Record<TopicId, number>> = {}) =>
  TOPICS.flatMap((t) =>
    Array.from({ length: t.q }, (_, i) => ({ topic: t.id, ok: i >= (wrong[t.id] ?? 0) })),
  );

describe("scoreAnswers", () => {
  it("tallies correct and asked per topic", () => {
    const r = scoreAnswers(blueprint({ ripa: 2, carta: 1 }));
    expect(r.total).toBe(42);
    expect(r.asked).toBe(45);
    expect(r.perTopic.ripa).toEqual({ correct: 8, asked: 10 });
    expect(r.perTopic.carta).toEqual({ correct: 3, asked: 4 });
    expect(r.pass).toBe(true);
  });

  it("fails on a topic minimum even with 44 correct", () => {
    const r = scoreAnswers(blueprint({ carta: 3 }));
    expect(r).toMatchObject({ total: 42, pass: false, failedMinimums: ["carta"] });
  });

  it("scores real papers whose topic counts differ from the blueprint, and voided questions", () => {
    // e.g. a sitting with 6 nomenclatura questions and one voided RIPA question (44 asked)
    const items = [
      ...Array.from({ length: 6 }, () => ({ topic: "nom" as const, ok: true })),
      ...blueprint().filter((x) => x.topic !== "nom"),
    ];
    const ripa = items.findIndex((x) => x.topic === "ripa");
    items.splice(ripa, 1);
    const r = scoreAnswers(items);
    expect(r.asked).toBe(46);
    expect(r.perTopic.nom).toEqual({ correct: 6, asked: 6 });
    expect(r.perTopic.ripa).toEqual({ correct: 9, asked: 9 });
    expect(r.pass).toBe(true);
  });

  it("passes when every minimum is met exactly (carta 2/4, RIPA 5/10, balizamiento 3/5)", () => {
    const r = scoreAnswers(blueprint({ carta: 2, ripa: 5, baliz: 2 }));
    expect(r).toMatchObject({ total: 36, pass: true, failedMinimums: [] });
    expect(scoreAnswers(blueprint({ carta: 3 })).failedMinimums).toEqual(["carta"]);
  });

  it("counts unanswered questions as wrong", () => {
    const items = blueprint().map((x, i) => (i < 14 ? { ...x, ok: false } : x));
    expect(scoreAnswers(items)).toMatchObject({ total: 31, pass: false });
  });

  it("reports every topic, including ones with no questions", () => {
    expect(Object.keys(scoreAnswers([]).perTopic)).toEqual(TOPICS.map((t) => t.id));
    expect(scoreAnswers([])).toMatchObject({ total: 0, asked: 0, pass: false });
  });
});

describe("scoreExam (by topic counts)", () => {
  it("accepts more correct answers in a topic than the blueprint has (real papers)", () => {
    const all = Object.fromEntries(TOPICS.map((t) => [t.id, t.q]));
    expect(scoreExam({ ...all, nom: 6 }).total).toBe(47);
  });
});

describe("PNB from a PER paper (RD 875/2014 annex II.3.4.d, decision 0007)", () => {
  const full = () => Object.fromEntries(TOPICS.map((t) => [t.id, t.q])) as Record<string, number>;

  it("counts only temas 1–6: the PNB syllabus, 27 questions", () => {
    expect(PNB.topics).toEqual(["nom", "amarre", "seg", "leg", "baliz", "ripa"]);
    expect(TOPICS.filter((t) => PNB.topics.includes(t.id)).reduce((a, t) => a + t.q, 0)).toBe(PNB.questions);
    // Temas 7–11 don't count, however they went.
    expect(scorePnb({ ...full(), man: 0, emerg: 0, meteo: 0, teoria: 0, carta: 0 })).toEqual({
      pass: true,
      total: 27,
      failedMinimums: [],
    });
  });

  it("needs 17 correct", () => {
    // 10 errors (27 − 10 = 17) pass; one more fails. Errors kept out of the minimum topics.
    expect(scorePnb({ ...full(), nom: 0, amarre: 0, seg: 0 })).toMatchObject({ pass: true, total: 17 });
    expect(scorePnb({ ...full(), nom: 0, amarre: 0, seg: 0, leg: 1 })).toMatchObject({
      pass: false,
      total: 16,
    });
  });

  it("keeps the balizamiento (3) and RIPA (5) minimums", () => {
    expect(scorePnb({ ...full(), baliz: 2 })).toMatchObject({ pass: false, failedMinimums: ["baliz"] });
    expect(scorePnb({ ...full(), ripa: 4 })).toMatchObject({ pass: false, failedMinimums: ["ripa"] });
    expect(scorePnb({ ...full(), baliz: 3, ripa: 5 }).pass).toBe(true);
  });

  it("is part of every scored exam: a PER failed on carta can still be apto PNB", () => {
    const items = TOPICS.flatMap((t) =>
      Array.from({ length: t.q }, (_, k) => ({ topic: t.id, ok: t.id !== "carta" || k === 0 })),
    );
    const r = scoreAnswers(items);
    expect(r).toMatchObject({ pass: false, total: 42, failedMinimums: ["carta"] });
    expect(r.pnb).toEqual({ pass: true, total: 27, failedMinimums: [] });
  });

  it("a PER failed on the total alone can still be apto PNB; one failed on RIPA is neither", () => {
    const paper = (ok: (t: string, k: number) => boolean) =>
      scoreAnswers(
        TOPICS.flatMap((t) => Array.from({ length: t.q }, (_, k) => ({ topic: t.id, ok: ok(t.id, k) }))),
      );
    // Temas 7–11 all wrong except the carta minimum: 27 + 2 = 29 < 32.
    const total = paper(
      (t, k) => !["man", "emerg", "meteo", "teoria", "carta"].includes(t) || (t === "carta" && k < 2),
    );
    expect(total).toMatchObject({ pass: false, total: 29, failedMinimums: [] });
    expect(total.pnb.pass).toBe(true);
    // RIPA 4 of 10 fails both.
    const ripa = paper((t, k) => t !== "ripa" || k < 4);
    expect(ripa.pass).toBe(false);
    expect(ripa.pnb).toMatchObject({ pass: false, failedMinimums: ["ripa"] });
  });

  it("voided questions in temas 1–6 don't lower the 17 threshold (as the PER keeps 32)", () => {
    // A real paper with 3 voided questions in nomenclatura: 24 asked in temas 1–6.
    const items = TOPICS.flatMap((t) =>
      Array.from({ length: t.id === "nom" ? 1 : t.q }, (_, k) => ({
        topic: t.id,
        ok: !(t.id === "seg" && k < 4) && !(t.id === "leg"),
      })),
    );
    // 1 + 2 + 0 + 0 + 5 + 10 = 18 correct of 24 asked: passes; one RIPA fewer would be 17, still passes.
    expect(scoreAnswers(items).pnb).toMatchObject({ pass: true, total: 18 });
  });
});

describe("exam date", () => {
  it("is Saturday 12 Dec 2026", () => {
    expect(EXAM_DATE).toEqual({ y: 2026, m: 12, d: 12 });
    expect(EXAM.passCorrect).toBe(32);
  });

  it("counts whole local days like the plan view", () => {
    expect(daysToExam(new Date(2026, 10, 20, 10))).toBe(22);
    expect(daysToExam(new Date(2026, 10, 20, 23, 59))).toBe(22);
    expect(daysToExam(new Date(2026, 11, 11, 8))).toBe(1);
    expect(daysToExam(new Date(2026, 11, 12, 18))).toBe(0);
    expect(daysToExam(new Date(2026, 11, 13))).toBe(-1);
  });
});
