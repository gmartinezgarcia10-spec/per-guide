// Tema 11 (C4): a timed carta exam like the real one: four multiple-choice questions on the Strait
// chart, chained the way GVA chains them (fix → course → time), plus a transit. The distractors are
// the answers a typical mistake gives, so a wrong choice can say which mistake it was. Pure: it takes
// the random source, so tests can seed it.
import { distanceToCoast, onLand } from "./coast.ts";
import { type Rand, trackAtSea, transitCtExercise, twoBearings } from "./exercises.ts";
import {
  abeam,
  bearingLine,
  course,
  fmtLat,
  fmtLon,
  hhmm,
  intersectLines,
  n360,
  type Pos,
  passOff,
  runMinutes,
} from "./geo.ts";
import { MARKS, type MarkId } from "./strait.ts";

const int = (rand: Rand, a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const d3 = (x: number) => `${String(Math.round(n360(x)) % 360).padStart(3, "0")}°`;
const signed = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x)}°`;
/** Corrections in the exam's notation: "3° NW" (negative), "2° NE" (positive). */
const nwne = (x: number) => (x === 0 ? "0°" : `${Math.abs(x)}° ${x > 0 ? "NE" : "NW"}`);
const nm = (d: number) => d.toFixed(1).replace(".", ",");
/** Miles as the exam writes them: "5 millas", "2,5 millas". */
const mi = (d: number) => (Number.isInteger(d) ? String(d) : nm(d));
const posText = (p: Pos) => `l ${fmtLat(p.lat)} · L ${fmtLon(p.lon)}`;
/** Signed difference a − b in degrees, in (−180, 180]. */
const diff = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;

/** One option: what it shows, and for a distractor the mistake that gives it. */
type Option<T> = { value: T; mistake?: string };

export type ExamQuestion = {
  kind: "fix" | "course" | "time" | "transit";
  stem: string;
  options: string[];
  answer: number;
  /** For each option, the mistake that leads to it (empty for the right one). */
  mistakes: string[];
  solution: string;
};

export type CartaExam = {
  questions: ExamQuestion[];
  /** What the solution draws on the chart. */
  ship: Pos;
  marks: [MarkId, MarkId];
  dv: [number, number];
  target: MarkId;
  r: number;
  abeamAt: Pos;
  transit: { near: MarkId; far: MarkId; ship: Pos };
};

/**
 * Keep options that differ from the ones already kept by at least `gap` (by `dist`), fill up to four
 * with `pad`, shuffle, and return the question parts.
 */
function finish<T>(
  rand: Rand,
  right: T,
  wrong: Option<T>[],
  dist: (a: T, b: T) => number,
  gap: number,
  pad: (k: number) => Option<T> | null,
  show: (v: T) => string,
): { options: string[]; answer: number; mistakes: string[] } {
  const kept: Option<T>[] = [{ value: right }];
  const ok = (o: Option<T>) => kept.every((k) => dist(k.value, o.value) >= gap);
  for (const o of wrong) if (kept.length < 4 && ok(o)) kept.push(o);
  for (let k = 1; kept.length < 4 && k < 50; k++) {
    const o = pad(k);
    if (o && ok(o)) kept.push(o);
  }
  // Fisher–Yates with the exam's random source.
  for (let i = kept.length - 1; i > 0; i--) {
    const j = int(rand, 0, i);
    [kept[i], kept[j]] = [kept[j] as Option<T>, kept[i] as Option<T>];
  }
  return {
    options: kept.map((o) => show(o.value)),
    answer: kept.findIndex((o) => o.mistake === undefined),
    mistakes: kept.map((o) => o.mistake ?? ""),
  };
}

const miles = (a: Pos, b: Pos) => course(a, b).d;
const fixFrom = (m: [Pos, Pos], dv: [number, number]): Pos | null =>
  intersectLines(bearingLine(m[0], dv[0]), bearingLine(m[1], dv[1]));
const atSea = (p: Pos | null): p is Pos => !!p && !onLand(p) && distanceToCoast(p) >= 0.5;

export function cartaExam(rand: Rand): CartaExam {
  for (let attempt = 0; attempt < 200; attempt++) {
    // ---- 1. Fix by two simultaneous compass bearings ----
    const tb = twoBearings(rand);
    const m: [Pos, Pos] = [MARKS[tb.marks[0]].pos, MARKS[tb.marks[1]].pos];
    const [na, nb] = tb.marks.map((id) => MARKS[id].name) as [string, string];
    const fixWrong: Option<Pos>[] = [];
    const noCt = fixFrom(m, tb.da);
    if (atSea(noCt))
      fixWrong.push({
        value: noCt,
        mistake: "Trazaste las demoras de aguja sin corregirlas (Dv = Da, sin la Ct).",
      });
    const flip = fixFrom(m, [n360(tb.da[0] - tb.ct), n360(tb.da[1] - tb.ct)]);
    if (atSea(flip))
      fixWrong.push({
        value: flip,
        mistake: "Restaste la Ct en vez de sumarla: de aguja a verdadera es Dv = Da + Ct.",
      });
    const h0 = int(rand, 8 * 12, 17 * 12) * 5;
    const q1 = finish<Pos>(
      rand,
      tb.ship,
      fixWrong,
      miles,
      1.2,
      (k) => {
        const value = {
          lat: tb.ship.lat + (k % 2 ? 1 : -1) * (1.5 + k * 0.4),
          lon: tb.ship.lon + (k % 3 ? 2 : -2),
        };
        // A decoy ashore would be ruled out at a glance.
        return atSea(value)
          ? {
              value,
              mistake:
                "Situación mal leída: la latitud se lee en la escala lateral y la longitud en la superior o inferior.",
            }
          : null;
      },
      posText,
    );

    // ---- 2. From the fix, compass course to pass r miles off a light ----
    const ids = (Object.keys(MARKS) as MarkId[]).filter((id) => !tb.marks.includes(id));
    let course2: { target: MarkId; r: number; side: "port" | "starboard"; rv: number; other: number } | null =
      null;
    for (let i = 0; i < 60 && !course2; i++) {
      const target = ids[int(rand, 0, ids.length - 1)] as MarkId;
      const r = int(rand, 4, 10) / 2;
      const to = miles(tb.ship, MARKS[target].pos);
      if (to < r + 3 || to > 20) continue;
      const sides = (["port", "starboard"] as const).filter((s) =>
        trackAtSea(tb.ship, abeam(tb.ship, passOff(tb.ship, MARKS[target].pos, r)[s], MARKS[target].pos)),
      );
      if (sides.length !== 1) continue;
      const side = sides[0] as "port" | "starboard";
      const t = passOff(tb.ship, MARKS[target].pos, r);
      course2 = { target, r, side, rv: t[side], other: t[side === "port" ? "starboard" : "port"] };
    }
    if (!course2) continue;
    const { target, r, side, rv } = course2;
    const nt = MARKS[target].name;
    // A new desvío for the new course, different from the old one, and |Ct| ≥ 3 (sign slips show).
    let dev2 = int(rand, -5, 5);
    for (let i = 0; i < 20 && (dev2 === tb.dev || Math.abs(tb.dm + dev2) < 3); i++) dev2 = int(rand, -5, 5);
    if (dev2 === tb.dev || Math.abs(tb.dm + dev2) < 3) continue;
    const ct2 = tb.dm + dev2;
    const ra = Math.round(n360(rv - ct2)) % 360;
    const q2 = finish<number>(
      rand,
      ra,
      [
        {
          value: Math.round(n360(rv + ct2)) % 360,
          mistake: "Sumaste la Ct: de verdadero a aguja se resta, Ra = Rv − Ct.",
        },
        {
          value: Math.round(n360(course2.other - ct2)) % 360,
          mistake:
            "Es la otra tangente: el faro queda por la otra banda y el rumbo pasa por tierra o pegado a la costa.",
        },
        {
          value: Math.round(n360(rv - (tb.dm + tb.dev))) % 360,
          mistake:
            "Usaste el desvío de las demoras (el del rumbo que llevabas): el desvío cambia con el rumbo.",
        },
      ],
      (a, b) => Math.abs(diff(a, b)),
      3,
      (k) => ({
        value: Math.round(n360(ra + (k % 2 ? 1 : -1) * (4 + k))) % 360,
        mistake: "Rumbo mal medido con el transportador.",
      }),
      d3,
    );

    // ---- 3. Time when the light is abeam ----
    const at = abeam(tb.ship, rv, MARKS[target].pos);
    const run = miles(tb.ship, at);
    if (run < 2) continue;
    const v = int(rand, 5, 12);
    const t = runMinutes(run, v);
    const hours = run / v;
    // Decimal hours read as hours and minutes: 1,5 h taken as 1 h 50 min.
    const decimalSlip = Math.floor(hours) * 60 + Math.round((hours - Math.floor(hours)) * 100);
    // Distance taken on the longitude scale, whose minutes are shorter by cos φ.
    const lonScale = runMinutes(run / Math.cos(((tb.ship.lat + at.lat) / 120) * (Math.PI / 180)), v);
    const q3 = finish<number>(
      rand,
      h0 + t,
      [
        {
          value: h0 + lonScale,
          mistake:
            "Mediste la distancia en la escala de longitudes: las millas se miden siempre en la lateral.",
        },
        {
          value: h0 + decimalSlip,
          mistake: "Leíste las horas decimales como minutos (1,5 h no son 1 h 50 min, sino 1 h 30 min).",
        },
        {
          value: h0 + runMinutes(miles(tb.ship, MARKS[target].pos), v),
          mistake:
            "Mediste la distancia hasta el faro, no hasta el punto del través (el pie de la perpendicular desde el faro a tu rumbo).",
        },
      ],
      (a, b) => Math.abs(Math.round(a) - Math.round(b)),
      4,
      (k) => ({
        value: h0 + t + (k % 2 ? 1 : -1) * (6 + 2 * k),
        mistake: "Distancia mal medida con el compás.",
      }),
      (x) => `HRB ${hhmm(x).replace(":", "")}`,
    );

    // ---- 4. Deviation from a transit ----
    const tr = transitCtExercise(rand);
    const exact = diff(tr.dv, tr.da);
    const ctT = Math.round(exact);
    const dev4 = ctT - tb.dm;
    // A realistic desvío, and options far enough apart for paper plotting (±1° on the Dv).
    if (Math.abs(dev4) < 2 || Math.abs(dev4) > 6 || Math.abs(tb.dm) < 2) continue;
    const q4 = finish<number>(
      rand,
      dev4,
      [
        { value: ctT, mistake: "Esa es la Ct: el desvío es Δ = Ct − dm." },
        { value: -ctT - tb.dm, mistake: "Signo cambiado: Ct = Dv − Da, no Da − Dv." },
        { value: ctT + tb.dm, mistake: "Sumaste la dm: Δ = Ct − dm." },
      ],
      (a, b) => Math.abs(a - b),
      3,
      (k) => ({ value: dev4 + (k % 2 ? 1 : -1) * (3 + k), mistake: "Dv de la enfilación mal medida." }),
      signed,
    );

    const [nn, nf] = [MARKS[tr.near].name, MARKS[tr.far].name];
    const questions: ExamQuestion[] = [
      {
        kind: "fix",
        stem: `A HRB ${hhmm(h0).replace(":", "")} se toman a la vez Da = ${d3(tb.da[0])} del faro de ${na} y Da = ${d3(tb.da[1])} del faro de ${nb}. dm = ${nwne(tb.dm)}, desvío = ${nwne(tb.dev)}. ¿Situación?`,
        ...q1,
        solution: `Ct = ${signed(tb.dm)} ${signed(tb.dev)} = ${signed(tb.ct)}. Dv = Da + Ct: ${na} ${d3(tb.dv[0])}, ${nb} ${d3(tb.dv[1])}. Desde cada faro se traza la demora opuesta (Dv ± 180°), hacia el mar; las dos líneas se cortan en ${posText(tb.ship)}.`,
      },
      {
        kind: "course",
        stem: `En ese momento, desde esa situación, das rumbo para pasar a ${mi(r)} millas del faro de ${nt}. Desvío al nuevo rumbo: ${nwne(dev2)}. ¿Ra?`,
        ...q2,
        solution: `Círculo de ${mi(r)} millas con centro en ${nt} y tangente desde la situación, dejando el faro por ${side === "port" ? "babor" : "estribor"}: Rv = ${d3(rv)}. Ct = ${signed(tb.dm)} ${signed(dev2)} = ${signed(ct2)}. Ra = Rv − Ct = ${d3(ra)}.`,
      },
      {
        kind: "time",
        stem: `Sales a HRB ${hhmm(h0).replace(":", "")} con Vb ${v} nudos. ¿A qué hora tendrás el faro de ${nt} por el través?`,
        ...q3,
        solution: `Por el través (marcación 90°): el punto del rumbo más cercano al faro, a ${mi(r)} millas. Distancia hasta él, en la escala lateral: ${nm(run)} millas. t = ${nm(run)} / ${v} h × 60 = ${Math.round(t)} min. HRB ${hhmm(h0).replace(":", "")} + ${Math.round(t)} min = HRB ${hhmm(h0 + t).replace(":", "")}.`,
      },
      {
        kind: "transit",
        stem: `Más tarde, en la enfilación de los faros de ${nn} y ${nf}, tomas la demora de aguja de la enfilación: Da = ${d3(tr.da)}. Con la misma dm, ${nwne(tb.dm)}, ¿cuál es el desvío al rumbo que llevas?`,
        ...q4,
        solution: `Dv de la enfilación, de ${nn} hacia ${nf}: ${d3(tr.dv)}. Ct = Dv − Da = ${signed(ctT)}. Δ = Ct − dm = ${signed(ctT)} − (${signed(tb.dm)}) = ${signed(dev4)}.`,
      },
    ];
    return {
      questions,
      ship: tb.ship,
      marks: tb.marks,
      dv: tb.dv,
      target,
      r,
      abeamAt: at,
      transit: { near: tr.near, far: tr.far, ship: tr.ship },
    };
  }
  throw new Error("cartaExam: no exam found");
}
