import { describe, expect, it } from "vitest";
import { course } from "../../src/chart/geo.ts";
import {
  dirOf,
  distanceToLine,
  dividerMiles,
  lineAngle,
  protractorReading,
} from "../../src/chart/instruments.ts";
import { MARKS } from "../../src/chart/strait.ts";
import { toXY } from "../../src/chart/view.ts";

describe("chart instruments (geometry)", () => {
  it("reads directions north-up, clockwise, on screen axes (y down)", () => {
    expect(lineAngle([0, 0], [0, -1])).toBeCloseTo(0, 9);
    expect(lineAngle([0, 0], [1, 0])).toBeCloseTo(90, 9);
    expect(lineAngle([0, 0], [0, 1])).toBeCloseTo(180, 9);
    expect(lineAngle([0, 0], [-1, 0])).toBeCloseTo(270, 9);
    const [x, y] = dirOf(135);
    expect(lineAngle([0, 0], [x, y])).toBeCloseTo(135, 9);
  });

  it("measures on the chart what the geometry computes: the chart is conformal", () => {
    // A ruler laid from Tarifa to Carnero reads the true course between them.
    const a = MARKS.tarifa.pos;
    const b = MARKS.carnero.pos;
    expect(lineAngle(toXY(a), toXY(b))).toBeCloseTo(course(a, b).rv, 6);
    expect(dividerMiles(a, b)).toBeCloseTo(course(a, b).d, 9);
  });

  it("distance from a point to the ruler's edge", () => {
    expect(distanceToLine([5, 3], [0, 0], 90)).toBeCloseTo(3, 9);
    expect(distanceToLine([5, 0], [0, 0], 90)).toBeCloseTo(0, 9);
    expect(distanceToLine([3, 3], [0, 0], 45)).toBeCloseTo(Math.SQRT2 * 3, 9);
  });

  it("the protractor reads only with its centre on the edge, both senses, lowest first", () => {
    expect(protractorReading([0, 0], [10, 0], 90, 1)).toEqual([90, 270]);
    expect(protractorReading([0, 0.5], [10, 0], 90, 1)).toEqual([90, 270]);
    expect(protractorReading([0, 2], [10, 0], 90, 1)).toBeNull();
    expect(protractorReading([0, 0], [0, 0], 231, 1)).toEqual([51, 231]);
    expect(protractorReading([0, 0], [0, 0], 359.6, 1)).toEqual([0, 180]);
    expect(protractorReading([0, 0], [0, 0], 190, 1)).toEqual([10, 190]);
  });
});
