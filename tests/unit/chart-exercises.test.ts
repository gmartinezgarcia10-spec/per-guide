import { describe, expect, it } from "vitest";
import { distanceToCoast, onLand } from "../../src/chart/coast";
import {
  dirName,
  passOffExercise,
  randomWaterPos,
  trackAtSea,
  transitCtExercise,
  twoBearings,
} from "../../src/chart/exercises";
import { abeam, angleDiff, course, destination, n360, passOff } from "../../src/chart/geo";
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

describe("randomWaterPos", () => {
  it("is always at sea and clear of the coast", () => {
    const rand = seeded(1);
    for (let i = 0; i < 200; i++) {
      const p = randomWaterPos(rand);
      expect(onLand(p)).toBe(false);
      expect(distanceToCoast(p)).toBeGreaterThanOrEqual(1.5);
    }
  });
});

describe("twoBearings", () => {
  it("gives a solvable, consistent exercise every time", () => {
    const rand = seeded(7);
    for (let i = 0; i < 200; i++) {
      const ex = twoBearings(rand);
      expect(onLand(ex.ship)).toBe(false);
      expect(ex.ct).toBe(ex.dm + ex.dev);
      for (const k of [0, 1] as const) {
        const m = MARKS[ex.marks[k]].pos;
        // The stated Dv is the true bearing from the answer, to well under a degree.
        expect(Math.abs(angleDiff(course(ex.ship, m).rv, ex.dv[k]))).toBeLessThan(0.01);
        expect(n360(ex.da[k] + ex.ct)).toBe(ex.dv[k]);
        expect(Number.isInteger(ex.da[k])).toBe(true);
        const d = course(ex.ship, m).d;
        expect(d).toBeGreaterThan(1);
        expect(d).toBeLessThan(16);
      }
      const cut = Math.abs(angleDiff(ex.dv[0], ex.dv[1]));
      expect(cut).toBeGreaterThanOrEqual(35);
      expect(cut).toBeLessThanOrEqual(145);
    }
  });

  it("is deterministic for a seed", () => {
    expect(twoBearings(seeded(3))).toEqual(twoBearings(seeded(3)));
  });
});

describe("passOffExercise (pasar a X millas)", () => {
  it("starts where it says, passes exactly r miles off, at sea, on the only seaward side", () => {
    const rand = seeded(11);
    const pairs = new Set<string>();
    for (let i = 0; i < 120; i++) {
      const e = passOffExercise(rand);
      pairs.add(`${e.from}-${e.target}`);
      const from = MARKS[e.from].pos;
      const target = MARKS[e.target].pos;
      // The start is d miles from the light on the stated true bearing.
      expect(course(from, e.start).d).toBeCloseTo(e.d, 6);
      expect(Math.abs(angleDiff(course(from, e.start).rv, e.dir))).toBeLessThan(0.01);
      expect(e.dir % 90).toBe(0);
      // West declination, as everywhere in the Strait; |Ct| ≥ 3 so a sign slip can't pass at ±2°.
      expect(e.dm).toBeLessThan(0);
      expect(Math.abs(e.ct)).toBeGreaterThanOrEqual(3);
      // The course is tangent to the r-mile circle: closest approach r miles, at the abeam point.
      expect(course(e.abeam, target).d).toBeCloseTo(e.r, 2);
      expect(Math.abs(angleDiff(course(e.start, e.abeam).rv, e.rv))).toBeLessThan(0.01);
      expect(trackAtSea(e.start, e.abeam)).toBe(true);
      // The other tangent would cut the coast, so the side is never in doubt.
      const other = passOff(e.start, target, e.r)[e.side === "port" ? "starboard" : "port"];
      expect(trackAtSea(e.start, abeam(e.start, other, target))).toBe(false);
      expect(e.ct).toBe(e.dm + e.dev);
      expect(Math.abs(angleDiff(n360(e.ra + e.ct), e.rv))).toBeLessThanOrEqual(0.5);
    }
    expect(pairs.size).toBeGreaterThan(20);
    // ~2 s: generous timeout for loaded CI machines.
  }, 30_000);
});

describe("transitCtExercise (Ct por enfilación)", () => {
  it("puts the ship on the transit, seaward of the near light, with a consistent Ct", () => {
    const rand = seeded(13);
    for (let i = 0; i < 120; i++) {
      const e = transitCtExercise(rand);
      const near = MARKS[e.near].pos;
      const far = MARKS[e.far].pos;
      // In line: the near light and the far one bear the same from the ship.
      expect(Math.abs(angleDiff(course(e.ship, near).rv, course(e.ship, far).rv))).toBeLessThan(0.05);
      expect(course(e.ship, near).d).toBeCloseTo(e.d, 6);
      expect(course(e.ship, near).d).toBeLessThan(course(e.ship, far).d);
      expect(onLand(e.ship)).toBe(false);
      // What the student measures between the two lights is the Dv; Ct = Dv − Da within rounding.
      expect(Math.abs(angleDiff(course(near, far).rv, e.dv))).toBeLessThan(0.05);
      expect(Math.abs(angleDiff(e.dv, n360(e.da + e.ct)))).toBeLessThanOrEqual(0.5);
      expect(Math.abs(e.ct)).toBeGreaterThanOrEqual(3);
      expect(course(near, far).d).toBeLessThanOrEqual(12);
    }
  });
});

describe("dirName", () => {
  it("names the eight true directions", () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315].map(dirName)).toEqual([
      "norte",
      "nordeste",
      "este",
      "sudeste",
      "sur",
      "sudoeste",
      "oeste",
      "noroeste",
    ]);
    expect(trackAtSea(destination(MARKS.tarifa.pos, 180, 3), destination(MARKS.tarifa.pos, 180, 6))).toBe(
      true,
    );
  });
});
