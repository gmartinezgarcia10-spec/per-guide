import { describe, expect, it } from "vitest";
import {
  type AppState,
  blankState,
  LOG_MAX,
  loadState,
  mergeStates,
  recordAnswer,
} from "../../src/app/state";

const MAP = new Map([["nom:Old key text", "g-0001"]]);
const fakeStore =
  (data: Record<string, unknown>) =>
  <T>(k: string, d: T): T =>
    k in data ? (data[k] as T) : d;

describe("loadState", () => {
  it("starts blank with nothing saved", () => {
    expect(loadState(fakeStore({}), MAP)).toEqual({ state: blankState(), persisted: false });
  });

  it("folds in the pre-v3 split keys once and migrates their question keys", () => {
    const { state } = loadState(
      fakeStore({ stats: { "nom:Old key text": [3, 2] }, best: { nom: 80 }, checks: { 0: true } }),
      MAP,
    );
    expect(state.stats).toEqual({ "g-0001": [3, 2, true] });
    expect(state.best).toEqual({ nom: 80 });
    expect(state.checks).toEqual({ 0: true });
  });

  it("ignores the split keys once the state has been saved, and asks to persist an older version", () => {
    const saved = { v: 2, upd: 5, stats: { "nom:Old key text": [1, 1, true] } };
    const { state, persisted } = loadState(fakeStore({ state: saved, stats: { x: [9, 9] } }), MAP);
    expect(state.stats).toEqual({ "g-0001": [1, 1, true] });
    expect(state.v).toBe(3);
    expect(persisted).toBe(true);
    expect(loadState(fakeStore({ state: { ...state } }), MAP).persisted).toBe(false);
  });

  it("overlays the split keys on a state saved with upd 0, history included", () => {
    const hist = [{ d: 1, total: 33, pass: true, p: null, per: {} }];
    const { state } = loadState(fakeStore({ state: { v: 3, upd: 0, lastTema: 4 }, hist }), MAP);
    expect(state.hist).toEqual(hist);
    expect(state.lastTema).toBe(4);
  });

  it("keeps fields it doesn't know about", () => {
    expect(loadState(fakeStore({ state: { v: 3, upd: 1, future: 7 } }), MAP).state.future).toBe(7);
  });
});

describe("mergeStates (cloud sync, import)", () => {
  const a: Partial<AppState> = {
    upd: 10,
    stats: { "g-0001": [2, 1, false], "g-0002": [5, 5, true] },
    best: { nom: 50, ripa: 90 },
    hist: [{ d: 1, total: 30, pass: false, p: null, per: {} }],
    log: [
      [1, "g-0001", 0],
      [3, "g-0002", 1],
    ],
    papers: { "2026-10": { best: 30, pass: false, d: 1 } },
    cur: { title: "A", paper: null, ids: [], ts: 5 },
    lastTema: 3,
    checks: { a: true },
  };
  const b: Partial<AppState> = {
    upd: 20,
    stats: { "nom:Old key text": [4, 4, true], "g-0002": [1, 0, false] },
    best: { nom: 70 },
    hist: [
      { d: 1, total: 30, pass: false, p: null, per: {} },
      { d: 2, total: 40, pass: true, p: null, per: {} },
    ],
    log: [
      [1, "g-0001", 0],
      [2, "nom:Old key text", 1],
    ],
    papers: { "2026-10": { best: 35, pass: true, d: 2 } },
    cur: { title: "B", paper: null, ids: [], ts: 9 },
    lastTema: 7,
    checks: { b: true },
  };

  it("keeps, per question, the entry with more attempts (after migrating old keys)", () => {
    expect(mergeStates(a, b, MAP).stats).toEqual({ "g-0001": [4, 4, true], "g-0002": [5, 5, true] });
  });

  it("joins histories and logs without duplicates, in time order", () => {
    const m = mergeStates(a, b, MAP);
    expect(m.hist.map((h) => h.d)).toEqual([1, 2]);
    expect(m.log).toEqual([
      [1, "g-0001", 0],
      [2, "g-0001", 1],
      [3, "g-0002", 1],
    ]);
  });

  it("takes the best scores, the newest exam in progress and the newer copy's last tema", () => {
    const m = mergeStates(a, b, MAP);
    expect(m.best).toEqual({ nom: 70, ripa: 90 });
    expect(m.papers["2026-10"]).toEqual({ best: 35, pass: true, d: 2 });
    expect(m.cur?.title).toBe("B");
    expect(m.lastTema).toBe(7);
    expect(m.upd).toBe(20);
    expect(m.checks).toEqual({ a: true, b: true });
    expect(mergeStates(b, a, MAP).lastTema).toBe(7);
  });

  it("with equal upd keeps this copy's last tema; migrates an exam in progress from either side", () => {
    expect(mergeStates({ upd: 5, lastTema: 2 }, { upd: 5, lastTema: 9 }, MAP).lastTema).toBe(2);
    expect(mergeStates({ upd: 5, lastTema: null }, { upd: 1, lastTema: 9 }, MAP).lastTema).toBe(9);
    const cur = { title: "X", paper: null, ids: ["nom:Old key text"], ts: 1 };
    expect(mergeStates({}, { cur }, MAP).cur?.ids).toEqual(["g-0001"]);
  });

  it("is safe with empty or partial copies", () => {
    expect(mergeStates({}, {}, MAP)).toEqual(blankState());
    expect(mergeStates(a, {}, MAP).stats).toEqual(a.stats);
  });

  it("caps the merged history at 60 and the log at 300", () => {
    const many = (n: number, off: number): Partial<AppState> => ({
      hist: Array.from({ length: n }, (_, i) => ({ d: off + i, total: 0, pass: false, p: null, per: {} })),
      log: Array.from({ length: n * 5 }, (_, i) => [off + i, "g-0001", 1] as [number, string, 1]),
    });
    const m = mergeStates(many(50, 0), many(50, 1000), MAP);
    expect(m.hist).toHaveLength(60);
    expect(m.hist[0]?.d).toBe(40);
    expect(m.log).toHaveLength(LOG_MAX);
  });
});

describe("recordAnswer", () => {
  it("updates the question's stats and appends a capped log line", () => {
    const s = blankState();
    recordAnswer(s, "g-0001", true, 1000);
    expect(s.stats["g-0001"]?.slice(0, 3)).toEqual([1, 1, true]);
    expect(s.log).toEqual([[1000, "g-0001", 1]]);
    for (let i = 0; i < LOG_MAX + 5; i++) recordAnswer(s, "g-0002", false, 2000 + i);
    expect(s.log).toHaveLength(LOG_MAX);
    expect(s.log.at(-1)).toEqual([2000 + LOG_MAX + 4, "g-0002", 0]);
  });
});
