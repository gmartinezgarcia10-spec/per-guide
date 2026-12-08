// Exercise generators on the Strait chart. Pure: they take the random source, so tests can seed it.
import { distanceToCoast, onLand } from "./coast.ts";
import {
  abeam,
  angleDiff,
  bearingLine,
  course,
  destination,
  intersectLines,
  n360,
  type Pos,
  passOff,
} from "./geo.ts";
import { MARKS, type MarkId } from "./strait.ts";

export type Rand = () => number;
const int = (rand: Rand, a: number, b: number) => a + Math.floor(rand() * (b - a + 1));

/** Open water a candidate can be in: inside the practice area, clear of the coast. */
const AREA = { s: 35 * 60 + 45, n: 36 * 60 + 12, w: -(6 * 60 + 10), e: -(5 * 60 + 15) };
export function randomWaterPos(rand: Rand, clearance = 1.5): Pos {
  for (let i = 0; i < 1000; i++) {
    const p = { lat: AREA.s + rand() * (AREA.n - AREA.s), lon: AREA.w + rand() * (AREA.e - AREA.w) };
    if (!onLand(p) && distanceToCoast(p) >= clearance) return p;
  }
  throw new Error("randomWaterPos: no water found");
}

export type TwoBearings = {
  /** The answer: where the two true bearings cross. */
  ship: Pos;
  marks: [MarkId, MarkId];
  /** True bearings (Dv) of each mark, whole degrees. */
  dv: [number, number];
  /** Compass bearings (Da) as read, whole degrees: Da = Dv − Ct. */
  da: [number, number];
  /** Declination (dm) and deviation (Δ), whole degrees, east +. Ct = dm + Δ. */
  dm: number;
  dev: number;
  ct: number;
};

/** "Situación por dos demoras de aguja simultáneas": two lights in range with a good angle of cut. */
export function twoBearings(rand: Rand): TwoBearings {
  const ids = Object.keys(MARKS) as MarkId[];
  for (let i = 0; i < 500; i++) {
    const guess = randomWaterPos(rand);
    const near = ids.filter((id) => {
      const d = course(guess, MARKS[id].pos).d;
      return d >= 2 && d <= 14;
    });
    const pairs: [MarkId, MarkId][] = [];
    for (const a of near)
      for (const b of near) {
        if (a >= b) continue;
        const cut = Math.abs(angleDiff(course(guess, MARKS[a].pos).rv, course(guess, MARKS[b].pos).rv));
        if (cut >= 40 && cut <= 140) pairs.push([a, b]);
      }
    const pair = pairs[int(rand, 0, pairs.length - 1)];
    if (!pair) continue;
    const dv = pair.map((id) => n360(Math.round(course(guess, MARKS[id].pos).rv))) as [number, number];
    const ship = intersectLines(
      bearingLine(MARKS[pair[0]].pos, dv[0]),
      bearingLine(MARKS[pair[1]].pos, dv[1]),
    );
    if (!ship || onLand(ship) || distanceToCoast(ship) < 1) continue;
    // West declination, as in the Strait; |Ct| ≥ 3 so forgetting it moves the fix visibly.
    const dm = int(rand, -5, -1);
    const dev = int(rand, -5, 5);
    const ct = dm + dev;
    if (Math.abs(ct) < 3) continue;
    return { ship, marks: pair, dv, da: dv.map((d) => n360(d - ct)) as [number, number], dm, dev, ct };
  }
  throw new Error("twoBearings: no exercise found");
}

const DIRS = ["norte", "nordeste", "este", "sudeste", "sur", "sudoeste", "oeste", "noroeste"] as const;
/** "sur" etc. for a multiple of 45° (lower case, as in "al sur verdadero"). */
export const dirName = (deg: number): string => DIRS[Math.round(n360(deg) / 45) % 8] as string;

/** True when the straight track from `a` to `b` stays at sea, `clear` miles off the coast. */
export function trackAtSea(a: Pos, b: Pos, clear = 0.3): boolean {
  const { d } = course(a, b);
  const n = Math.max(2, Math.ceil(d / 0.25));
  for (let i = 0; i <= n; i++) {
    const p = { lat: a.lat + ((b.lat - a.lat) * i) / n, lon: a.lon + ((b.lon - a.lon) * i) / n };
    if (onLand(p) || distanceToCoast(p) < clear) return false;
  }
  return true;
}

export type PassOff = {
  /** Start: `d` miles from mark `from`, due N, E, S or W of it (the exam's "al S/v del faro"). */
  from: MarkId;
  dir: number;
  d: number;
  start: Pos;
  /** Pass `r` miles off mark `target`, leaving it to `side`. */
  target: MarkId;
  r: number;
  side: "port" | "starboard";
  /** The answer: true course (exact), and the compass course to steer, whole degrees. */
  rv: number;
  ra: number;
  dm: number;
  dev: number;
  ct: number;
  /** Where the target is abeam: the closest approach, `r` miles off. */
  abeam: Pos;
};

/**
 * "Das rumbo para pasar a r millas del faro…": start placed off one light, the course tangent to the
 * r-mile circle round another. Only exercises where exactly one tangent keeps the track at sea, so
 * the side to leave the light on is never in doubt.
 */
export function passOffExercise(rand: Rand): PassOff {
  const ids = Object.keys(MARKS) as MarkId[];
  for (let i = 0; i < 2000; i++) {
    const from = ids[int(rand, 0, ids.length - 1)] as MarkId;
    const target = ids[int(rand, 0, ids.length - 1)] as MarkId;
    if (from === target) continue;
    const dir = int(rand, 0, 3) * 90;
    const d = int(rand, 6, 16) / 2;
    const start = destination(MARKS[from].pos, dir, d);
    if (onLand(start) || distanceToCoast(start) < 1) continue;
    const r = int(rand, 4, 10) / 2;
    const toTarget = course(start, MARKS[target].pos).d;
    if (toTarget < r + 3 || toTarget > 22) continue;
    const ok = (["port", "starboard"] as const).filter((side) => {
      const rv = passOff(start, MARKS[target].pos, r)[side];
      return trackAtSea(start, abeam(start, rv, MARKS[target].pos));
    });
    if (ok.length !== 1) continue;
    const side = ok[0] as "port" | "starboard";
    const rv = passOff(start, MARKS[target].pos, r)[side];
    // In the Strait the declination is always west; |Ct| ≥ 3 so a sign slip falls outside ±2°.
    const dm = int(rand, -5, -1);
    const dev = int(rand, -5, 5);
    const ct = dm + dev;
    if (Math.abs(ct) < 3) continue;
    return {
      from,
      dir,
      d,
      start,
      target,
      r,
      side,
      rv,
      ra: Math.round(n360(rv - ct)) % 360,
      dm,
      dev,
      ct,
      abeam: abeam(start, rv, MARKS[target].pos),
    };
  }
  throw new Error("passOffExercise: no exercise found");
}

export type TransitCt = {
  /** Ship on the transit of `near` and `far` (one behind the other), `d` miles from `near`. */
  near: MarkId;
  far: MarkId;
  d: number;
  ship: Pos;
  /** True bearing of the transit (exact, as measured on the chart) and the compass bearing read. */
  dv: number;
  da: number;
  /** The answer: total correction, Ct = Dv − Da, whole degrees. */
  ct: number;
};

/** "Estando en la enfilación de… se toma Da…: ¿Ct?" Two lights in line, seen from the sea. */
export function transitCtExercise(rand: Rand): TransitCt {
  const ids = Object.keys(MARKS) as MarkId[];
  for (let i = 0; i < 2000; i++) {
    const near = ids[int(rand, 0, ids.length - 1)] as MarkId;
    const far = ids[int(rand, 0, ids.length - 1)] as MarkId;
    if (near === far) continue;
    const line = course(MARKS[near].pos, MARKS[far].pos);
    // Lights far apart make a sharp transit; too far and it's not a practical one.
    if (line.d < 3 || line.d > 12) continue;
    const d = int(rand, 6, 20) / 2;
    const ship = destination(MARKS[near].pos, n360(line.rv + 180), d);
    if (
      onLand(ship) ||
      distanceToCoast(ship) < 1 ||
      !trackAtSea(ship, destination(MARKS[near].pos, n360(line.rv + 180), 0.5), 0)
    )
      continue;
    const dv = course(ship, MARKS[near].pos).rv;
    const ct = int(rand, -8, 8);
    // |Ct| ≥ 3: with ±1 a forgotten or flipped sign would still count as right.
    if (Math.abs(ct) < 3) continue;
    return { near, far, d, ship, dv, da: Math.round(n360(dv - ct)) % 360, ct };
  }
  throw new Error("transitCtExercise: no exercise found");
}
