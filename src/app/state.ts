// The app's progress record (localStorage "per2:state", v3) and the pure operations on it: build a
// blank one, load it (folding in the pre-v3 split keys), merge two copies (cloud sync, file import)
// and record an answer. Moved from src/legacy/app.js in P5 with the same behaviour; the shape is
// unchanged (see .claude/rules/storage.md before touching it).

import { type LogEntry, migrateProgress, PROGRESS_VERSION, type Stat } from "../core/progress.ts";
import { review } from "../learn/srs.ts";

/** An exam in progress, saved so it can be resumed. */
export type CurrentExam = {
  title: string;
  paper: string | null;
  ids: string[];
  ts: number;
  [k: string]: unknown;
};

export type HistEntry = {
  d: number;
  total: number;
  pass: boolean;
  p: string | null;
  per: Record<string, number>;
};
export type PaperBest = { best: number; pass: boolean; d: number };

export interface AppState {
  v: number;
  /** Per question id: [attempts, correct, lastOk, lastTs, box, dueTs]. */
  stats: Record<string, Stat>;
  /** Legacy per-topic best scores. */
  best: Record<string, number>;
  /** Finished mock exams, oldest first, at most 60. */
  hist: HistEntry[];
  /** Practicals checklist. */
  checks: Record<string, boolean>;
  /** Best result per real sitting. */
  papers: Record<string, PaperBest>;
  /** Answers, oldest first, at most 300. */
  log: LogEntry[];
  cur: CurrentExam | null;
  lastTema: number | null;
  /** Last change, ms. */
  upd: number;
  /** Fields from other versions are kept as they are. */
  [k: string]: unknown;
}

export const HIST_MAX = 60;
export const LOG_MAX = 300;

export const blankState = (): AppState => ({
  v: PROGRESS_VERSION,
  stats: {},
  best: {},
  hist: [],
  checks: {},
  papers: {},
  log: [],
  cur: null,
  lastTema: null,
  upd: 0,
});

type Get = <T>(k: string, d: T) => T;

/**
 * The saved state, with the pre-v3 split keys (per2:stats/best/hist/checks) folded in once if it was
 * never saved, then migrated to id keys. `persisted` is true when the stored copy was an older
 * version and should be written back.
 */
export function loadState(get: Get, map: Map<string, string>): { state: AppState; persisted: boolean } {
  const raw = get<Partial<AppState> | null>("state", null);
  let s: AppState = Object.assign(blankState(), raw ?? {});
  if (!s.upd) {
    const st = get<Record<string, [number, number]> | null>("stats", null);
    const b = get<Record<string, number> | null>("best", null);
    const h = get<HistEntry[] | null>("hist", null);
    const c = get<Record<string, boolean> | null>("checks", null);
    if (st)
      for (const k of Object.keys(st)) s.stats[k] = [st[k]?.[0] ?? 0, st[k]?.[1] ?? 0, (st[k]?.[1] ?? 0) > 0];
    if (b) s.best = b;
    if (h) s.hist = h;
    if (c) s.checks = c;
  }
  s = migrateProgress(s, map);
  return { state: s, persisted: !!raw && raw.v !== s.v };
}

/**
 * Merge two copies of the state (this device and the cloud, or an imported file). Per question the
 * entry with more attempts wins; histories and logs are joined without duplicates; the newest exam in
 * progress wins.
 */
export function mergeStates(
  a0: Partial<AppState>,
  b0: Partial<AppState>,
  map: Map<string, string>,
): AppState {
  const a = migrateProgress(a0 as AppState, map);
  const b = migrateProgress(b0 as AppState, map);
  const o = blankState();
  o.stats = { ...a.stats };
  for (const [k, v] of Object.entries(b.stats ?? {})) {
    const x = o.stats[k];
    if (!x || v[0] > x[0]) o.stats[k] = v;
  }
  o.best = { ...a.best };
  for (const [k, v] of Object.entries(b.best ?? {})) o.best[k] = Math.max(o.best[k] || 0, v);
  const seen = new Set<number>();
  o.hist = [...(a.hist ?? []), ...(b.hist ?? [])]
    .filter((h) => {
      if (seen.has(h.d)) return false;
      seen.add(h.d);
      return true;
    })
    .sort((x, y) => x.d - y.d)
    .slice(-HIST_MAX);
  o.checks = { ...(a.checks ?? {}), ...(b.checks ?? {}) };
  const lg = new Set<string>();
  o.log = [...(a.log ?? []), ...(b.log ?? [])]
    .filter((x) => {
      const k = `${x[0]}${x[1]}`;
      if (lg.has(k)) return false;
      lg.add(k);
      return true;
    })
    .sort((x, y) => x[0] - y[0])
    .slice(-LOG_MAX);
  o.cur = [a.cur, b.cur].filter((c): c is CurrentExam => !!c).sort((x, y) => y.ts - x.ts)[0] ?? null;
  o.lastTema =
    (b.upd || 0) > (a.upd || 0) ? b.lastTema || a.lastTema || null : a.lastTema || b.lastTema || null;
  o.papers = { ...(a.papers ?? {}) };
  for (const [k, v] of Object.entries(b.papers ?? {})) {
    const x = o.papers[k];
    if (!x || v.best > x.best) o.papers[k] = v;
  }
  o.upd = Math.max(a.upd || 0, b.upd || 0);
  return o;
}

/** Record an answer to question `key`: spaced-repetition update and a log line (capped). Mutates. */
export function recordAnswer(s: AppState, key: string, ok: boolean, now: number): void {
  s.stats[key] = review(s.stats[key], ok, now);
  s.log = s.log || [];
  s.log.push([now, key, ok ? 1 : 0]);
  if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
}
