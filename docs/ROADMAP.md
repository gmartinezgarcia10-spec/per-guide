# Roadmap

Exam: **Sat 12 Dec 2026** (GVA Valencia). Status is updated at the end of every step, and each step is one PR.

## Phase 1: Foundations (plan: `docs/FOUNDATIONS.md`): complete

| Step | What | Status |
|---|---|---|
| F0 | Docs baseline: fix CLAUDE.md, EXAM-SPEC (checked against GVA), ROADMAP, record decisions | done (#1) |
| F1 | Tooling skeleton (Vite, TS, Biome, Vitest, Playwright Test, CI) + minimal guard/post-edit hooks + branch protection | done (#2) |
| F2 | Baseline snapshot of the current app + port the 12 Python tests to real assertions | done (#3) |
| F3 | Question bank → `content/questions/**` JSON, stable IDs, schema, validator | done (#4) |
| F4 | CSS + core (store, helpers, exam spec) → `src/`; rest of the script → `src/legacy/` modules (router stays in `app.js` until phase 2) | done (#5) |
| F5 | `src/legacy/chapters.js` → `src/chapters/tema-NN-<name>/` | done (#6) |
| F6 | `per2:` progress migration to stable IDs | done (#7) |
| F7 | Full `.claude/` setup: settings, hooks, rules, skills, agents, `.mcp.json`, statusline | done (#8) |
| F8 | ARCHITECTURE, CONTENT-GUIDE, ADRs, slim CLAUDE.md, move old files to `legacy/` | done |

## Phase 2: Learning core

Already in the app (found while splitting it): spaced repetition (1/3/7/14/30-day boxes and a mistakes queue), a pass-probability forecast (Bayesian per topic plus a 4,000-exam Monte Carlo, with "which topic helps most"), real sittings, weak-spot mocks.

| Step | What | Status |
|---|---|---|
| P1 | Exam logic as typed, tested modules: scoring (`spec.ts`), mock assembly (`assemble.ts`), spaced repetition (`learn/srs.ts`), exam date; `app.js` calls them | done (#10) |
| P2 | Pass forecast (`forecast()` in `app.js`) → typed module with seeded-random tests; use the spec's pass rule | done (#11) |
| P2b | Forecast model: weight recent answers over old ones (21-day half-life); count each question once by its latest result (decision 0006) | done |
| P3 | PNB result when a mock fails PER: temas 1–6 by the PNB rules (RD 875/2014 anexo II 3.4.d; decision 0007) | done |
| P4 | Fill the 39 empty explanations (`/content-audit` per topic) | done; open: confirm g-1091 (Estrecho current type) against the manual |
| A1 | Content audits by topic (`/content-audit`), all 11 temas: RIPA (#15, #19), balizamiento #17, carta #18, seguridad #20, teoría #22, nomenclatura #23, meteorología #24, emergencias #25, legislación #26, maniobra #27, amarre #28. gva-0160: scored by the official key, with a warning. Near-duplicates: reworded to the same fact, new angles get new ids. Open (unconfirmed, left as is, see #26): beach buoy shape, 500 TRB pilotage threshold, TRLPEMM art. 310 | done |
| P5 | Rewrite the quiz and exam views and the router from `app.js` as typed modules | todo |

## Chart trainer (tema 11.3–11.5), brought forward from phase 3

Interactive chart work on our own Strait chart (the area of carta 25-C), with the real instruments, validated against the GVA answers. Decision: `docs/decisions/0005-strait-chart-data.md`. Before 12 Dec: C0–C4. The rest comes after the sitting.

| Step | What | Status |
|---|---|---|
| C0 | Chart data (OSM lights and coastline), `src/chart/geo.ts`, validation against 36 real GVA questions | done |
| C1 | Chart view replacing the invented chart in 11.2: Mercator, 0,2′ scales, zoom and pan, live ruler, readable text at any zoom | done |
| C2 | Instruments: dividers, ruler, then the square protractor (pointed north); magnifier while dragging (`src/chart/instruments.ts`) | done |
| C3 | Exercises for the commonest types: pass X miles off, 2-bearing fix, transit → Ct (`exercises.ts`, modes in `practice.ts`) | done |
| C4 | 11.5 exam mode: 4 chained questions, timed, distractors from typical mistakes (`carta-exam.ts`, mode "Examen de carta") | done |
| C5+ | Missing marks (Alcázar, Ceuta, Tánger, peaks, depth contours), coordinates, DR, tides, current, GVA replay, paper mode, progress | after the sitting |

## Phase 3: Interactive training
| Drill | Where | Status |
|---|---|---|
| Lights and day shapes: "¿qué buque ves?" (night by aspect, day shapes) and the lights simulator | tema 6 | done (moved from the legacy app) |
| Sound signals: "¿qué señal oyes?", where the options are the four meanings of the signal's group (in sight, narrow channel, reduced visibility) | tema 6 | done |
| IALA A buoyage: "reconoce la marca", entering and leaving, light rhythms | tema 5 | done (moved from the legacy app) |

The chart trainer moved up, above.

## Phase 4: Product
PWA (installable when served over http(s): manifest, icons, network-first service worker; nothing is added when opened from disk or on claude.ai, `pwa.spec.ts`) + offline (fonts bundled and inlined: no network request at all, `offline.spec.ts`; third-party notices in `docs/THIRD-PARTY.md`) · progress sync outside claude.ai (today it uses the claude.ai artifact runtime) · Capacitor iOS build · App Store listing and privacy labels · **rights cleared** (blocks release).
