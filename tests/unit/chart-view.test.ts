import { describe, expect, it } from "vitest";
import { mercY } from "../../src/chart/geo.ts";
import { SIZE, toPos, toXY, WINDOW } from "../../src/chart/view.ts";

const M = (SIZE.w - (WINDOW.e - WINDOW.w) * 10) / 2;

describe("Strait chart projection (view)", () => {
  it("puts the window corners on the inner border", () => {
    expect(toXY({ lat: WINDOW.n, lon: WINDOW.w })).toEqual([M, M]);
    const [x, y] = toXY({ lat: WINDOW.s, lon: WINDOW.e });
    expect(x).toBeCloseTo(SIZE.w - M, 6);
    expect(y).toBeCloseTo(SIZE.h - M, 6);
  });

  it("round-trips positions across the window", () => {
    for (let lat = WINDOW.s; lat <= WINDOW.n; lat += 3.7) {
      for (let lon = WINDOW.w; lon <= WINDOW.e; lon += 4.3) {
        const p = toPos(...toXY({ lat, lon }));
        expect(p.lat).toBeCloseTo(lat, 6);
        expect(p.lon).toBeCloseTo(lon, 6);
      }
    }
  });

  it("is Mercator: a minute of latitude grows by sec φ, a minute of longitude doesn't", () => {
    const dy = (lat: number) => toXY({ lat, lon: WINDOW.w })[1] - toXY({ lat: lat + 1, lon: WINDOW.w })[1];
    const dx = toXY({ lat: WINDOW.s, lon: WINDOW.w + 1 })[0] - toXY({ lat: WINDOW.s, lon: WINDOW.w })[0];
    const sec = (lat: number) => 1 / Math.cos((lat / 60) * (Math.PI / 180));
    expect(dx).toBeCloseTo(10, 6);
    expect(dy(WINDOW.s) / dx).toBeCloseTo(sec(WINDOW.s + 0.5), 3);
    expect(dy(WINDOW.n - 1) / dx).toBeCloseTo(sec(WINDOW.n - 0.5), 3);
    expect(dy(WINDOW.n - 1)).toBeGreaterThan(dy(WINDOW.s));
    expect(mercY(WINDOW.n) - mercY(WINDOW.s)).toBeGreaterThan(WINDOW.n - WINDOW.s);
  });
});
