// Tema 11.2 (C2): the chart instruments, used as on paper. The dividers (compás de puntas) take a
// distance and carry it to the latitude scale; the ruler moves without turning, so it carries a
// direction across the chart; the square protractor stays pointed north and reads the direction of
// the ruler where it crosses its graduated edge. A loupe magnifies whatever is being dragged.
// Positions are kept as chart positions, so the instruments stay put when the chart is zoomed;
// their handles keep the same size on screen. One chart per page: the markup uses fixed ids.
import { $, $$ } from "../core/dom.ts";
import { course, n360, type Pos } from "./geo.ts";
import { type Chart, toPos, toXY } from "./view.ts";

type XY = [number, number];
const RAD = Math.PI / 180;
const f1 = (n: number) => n.toFixed(1);
const d3 = (x: number) => `${String(Math.round(n360(x)) % 360).padStart(3, "0")}°`;

/** True direction of the line from `a` to `b` on the chart (north up, conformal: angles are true). */
export const lineAngle = (a: XY, b: XY): number => n360(Math.atan2(b[0] - a[0], a[1] - b[1]) / RAD);
/** Unit vector, in chart units (y down), of a true direction. */
export const dirOf = (angle: number): XY => [Math.sin(angle * RAD), -Math.cos(angle * RAD)];
/** Distance from `p` to the line through `at` with direction `angle`, in chart units. */
export function distanceToLine(p: XY, at: XY, angle: number): number {
  const [dx, dy] = dirOf(angle);
  return Math.abs((p[0] - at[0]) * dy - (p[1] - at[1]) * dx);
}
/**
 * What the protractor reads: the two opposite directions of the ruler's edge, whole degrees, when
 * the edge passes through the protractor's centre (within `tol` chart units); otherwise null.
 */
export function protractorReading(
  center: XY,
  edgeAt: XY,
  angle: number,
  tol: number,
): [number, number] | null {
  if (distanceToLine(center, edgeAt, angle) > tol) return null;
  const a = Math.round(n360(angle)) % 360;
  return a < 180 ? [a, a + 180] : [a - 180, a];
}
/** Miles between the dividers' tips: what the latitude scale reads (1′ of latitude = 1 mile). */
export const dividerMiles = (a: Pos, b: Pos): number => course(a, b).d;

type Tool = "div" | "ruler" | "prot";
type State = {
  div: { a: Pos; b: Pos } | null;
  ruler: { at: Pos; angle: number } | null;
  prot: { at: Pos } | null;
  lines: { at: Pos; angle: number }[];
};

/** Sizes on screen, in pixels. */
const RULER_HALF = 170;
const RULER_W = 30;
const PROT = 150;
const LOUPE = 128;
const LOUPE_ZOOM = 3;

export function instrumentsHTML(): string {
  const t = (id: Tool, label: string) =>
    `<button type="button" class="btn sm ghost" data-t="${id}" aria-pressed="false">${label}</button>`;
  return `<div class="ch-instr" role="group" aria-label="Instrumentos de carta">${t("div", "Compás")}${t("ruler", "Regla")}${t("prot", "Transportador")}<button type="button" class="btn sm ghost" id="chPencil" disabled>Trazar por la regla</button><button type="button" class="btn sm ghost" id="chErase" disabled>Borrar trazos</button><label class="small ch-read"><input type="checkbox" id="chReadings"> Ver lecturas</label></div>
<div id="chToolOut" class="small" aria-live="polite"></div>`;
}

export function initInstruments(box: HTMLElement, chart: Chart): { redraw: () => void } {
  const g = $<SVGGElement>(".ch-tools", box);
  const loupe = $(".ch-loupe", box);
  const out = $("#chToolOut", box);
  const readings = $<HTMLInputElement>("#chReadings", box);
  const pencil = $<HTMLButtonElement>("#chPencil", box);
  const erase = $<HTMLButtonElement>("#chErase", box);
  if (!g || !loupe || !out || !readings || !pencil || !erase) return { redraw: () => {} };
  const layer: SVGGElement = g;
  const lens: HTMLElement = loupe;
  const outEl: HTMLElement = out;
  const readOn: HTMLInputElement = readings;
  const pencilBtn: HTMLButtonElement = pencil;
  const st: State = { div: null, ruler: null, prot: null, lines: [] };

  const xy = (p: Pos): XY => toXY(p);
  const centre = (): Pos => {
    const v = chart.view();
    return toPos(v.x + v.w / 2, v.y + v.h / 2);
  };

  /** Instrument sizes in pixels, capped to a share of the chart's width so they fit on a phone. */
  const px = (n: number, share: number) => Math.min(n, share * (chart.svg.clientWidth || 1000));

  /** An invisible 44 px touch target around a handle. */
  const hit = (at: XY, u: number) =>
    `<circle cx="${f1(at[0])}" cy="${f1(at[1])}" r="${f1(22 * u)}" class="ch-hit"/>`;

  function draw() {
    const u = chart.unit();
    let s = "";
    for (const l of st.lines) {
      const [x, y] = xy(l.at);
      const [dx, dy] = dirOf(l.angle);
      const L = 4000;
      s += `<line x1="${f1(x - dx * L)}" y1="${f1(y - dy * L)}" x2="${f1(x + dx * L)}" y2="${f1(y + dy * L)}" class="ch-pencil" clip-path="url(#chClip)"/>`;
    }
    if (st.ruler) {
      const [x, y] = xy(st.ruler.at);
      const [dx, dy] = dirOf(st.ruler.angle);
      // The band lies to the right of the edge (looking along the ruler's direction).
      const [nx, ny] = [-dy, dx];
      const L = px(RULER_HALF, 0.42) * u;
      const W = px(RULER_W, 0.08) * u;
      const p = (k: number, w: number) => `${f1(x + dx * k + nx * w)},${f1(y + dy * k + ny * w)}`;
      const hp = (k: number): XY => [x + dx * k + nx * (W / 2), y + dy * k + ny * (W / 2)];
      const knob = (name: string, at: XY, label: string, cls: string) =>
        `<g data-h="${name}" tabindex="0" role="button" aria-label="${label}" class="ch-h">${hit(at, u)}<circle cx="${f1(at[0])}" cy="${f1(at[1])}" r="${f1(13 * u)}" class="${cls}"/></g>`;
      s += `<polygon points="${p(-L, 0)} ${p(L, 0)} ${p(L, W)} ${p(-L, W)}" class="ch-rule"/><line x1="${f1(x - dx * L)}" y1="${f1(y - dy * L)}" x2="${f1(x + dx * L)}" y2="${f1(y + dy * L)}" class="ch-edge"/>`;
      s += knob(
        "ruler",
        hp(0),
        "Regla: arrastra o usa las flechas para desplazarla sin girarla",
        "ch-knob move",
      );
      s += knob("rot1", hp(L - 16 * u), "Regla: gira con las flechas izquierda y derecha", "ch-knob");
      s += knob(
        "rot2",
        hp(-L + 16 * u),
        "Regla, otro extremo: gira con las flechas izquierda y derecha",
        "ch-knob",
      );
    }
    if (st.prot) {
      const [cx, cy] = xy(st.prot.at);
      const h = (px(PROT, 0.42) / 2) * u;
      s += `<g data-h="prot" tabindex="0" role="button" aria-label="Transportador: arrastra o usa las flechas para moverlo" class="ch-h"><rect x="${f1(cx - h)}" y="${f1(cy - h)}" width="${f1(2 * h)}" height="${f1(2 * h)}" class="ch-prot"/>`;
      for (let a = 0; a < 360; a += 5) {
        const [dx, dy] = dirOf(a);
        const t = h / Math.max(Math.abs(dx), Math.abs(dy));
        const len = (a % 30 === 0 ? 12 : a % 10 === 0 ? 8 : 4) * u;
        s += `<line x1="${f1(cx + dx * t)}" y1="${f1(cy + dy * t)}" x2="${f1(cx + dx * (t - len))}" y2="${f1(cy + dy * (t - len))}" class="ch-ptick"/>`;
        if (a % 30 === 0) {
          const r = t - 21 * u;
          s += `<text x="${f1(cx + dx * r)}" y="${f1(cy + dy * r + 3 * u)}" font-size="${f1(9 * u)}" text-anchor="middle" class="ch-ptext">${String(a).padStart(3, "0")}</text>`;
        }
      }
      const c = 6 * u;
      s += `<line x1="${f1(cx - c)}" y1="${f1(cy)}" x2="${f1(cx + c)}" y2="${f1(cy)}" class="ch-ptick"/><line x1="${f1(cx)}" y1="${f1(cy - c)}" x2="${f1(cx)}" y2="${f1(cy + c)}" class="ch-ptick"/><circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(10 * u)}" class="ch-knob centre"/>${hit([cx, cy], u)}</g>`;
    }
    if (st.div) {
      const a = xy(st.div.a);
      const b = xy(st.div.b);
      const hinge = hingeOf(a, b, u);
      s += `<g data-h="div" tabindex="0" role="button" aria-label="Compás: arrastra la cabeza para llevarlo sin cambiar la abertura" class="ch-h"><line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(hinge[0])}" y2="${f1(hinge[1])}" class="ch-leg"/><line x1="${f1(b[0])}" y1="${f1(b[1])}" x2="${f1(hinge[0])}" y2="${f1(hinge[1])}" class="ch-leg"/><circle cx="${f1(hinge[0])}" cy="${f1(hinge[1])}" r="${f1(12 * u)}" class="ch-knob move"/>${hit(hinge, u)}</g>`;
      for (const [k, p] of [
        ["tipA", a],
        ["tipB", b],
      ] as const)
        s += `<g data-h="${k}" tabindex="0" role="button" aria-label="Punta del compás: arrastra o usa las flechas" class="ch-h">${hit(p, u)}<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(14 * u)}" class="ch-tipring"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(1.8 * u)}" class="ch-tip"/></g>`;
    }
    const focused = (document.activeElement as Element | null)?.closest?.("[data-h]")?.getAttribute("data-h");
    layer.innerHTML = s;
    if (focused) $<SVGGElement>(`[data-h="${focused}"][tabindex]`, layer)?.focus({ preventScroll: true });
    // The readout is a live region: don't rewrite it on every pointer move, only when a drag ends.
    if (!drag) report();
  }

  /** The dividers' head: above the middle of the tips, far enough out to make two clear legs. */
  function hingeOf(a: XY, b: XY, u: number): XY {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const up = Math.max(len * 0.45, 46 * u);
    // Perpendicular to the tips, on the upper side.
    let [nx, ny] = len > 1e-6 ? [(a[1] - b[1]) / len, (b[0] - a[0]) / len] : [0, -1];
    if (ny > 0) [nx, ny] = [-nx, -ny];
    return [mx + nx * up, my + ny * up];
  }

  function report() {
    const on = readOn.checked;
    const parts: string[] = [];
    if (st.div) {
      const d = dividerMiles(st.div.a, st.div.b);
      parts.push(
        on
          ? `Compás abierto <b>${d.toFixed(1).replace(".", ",")} mn</b>.`
          : "Compás: abre las puntas sobre lo que quieras medir y llévalo, sin cerrarlo, a la escala lateral.",
      );
    }
    if (st.ruler) parts.push(on ? `Regla: <b>${d3(st.ruler.angle)} / ${d3(st.ruler.angle + 180)}</b>.` : "");
    if (st.prot && st.ruler) {
      const r = protractorReading(xy(st.prot.at), xy(st.ruler.at), st.ruler.angle, 4 * chart.unit());
      if (!r) parts.push("Pon el centro del transportador sobre el canto de la regla para leer el rumbo.");
      else if (on)
        parts.push(
          `Transportador: <b>${d3(r[0])}</b> o <b>${d3(r[1])}</b>, según el sentido en que navegues.`,
        );
      else parts.push("Centro sobre la regla: lee el rumbo donde el canto corta el borde graduado.");
    } else if (st.prot)
      parts.push("Transportador: siempre orientado al norte. Coloca su centro sobre la línea a medir.");
    const html = parts.filter(Boolean).join(" ");
    if (outEl.innerHTML !== html) outEl.innerHTML = html;
  }

  // ---- Dragging: the tools group holds the capture, since redraws replace the handles. ----
  let drag: { h: string; id: number; last: XY } | null = null;
  const point = (e: PointerEvent) => chart.toChart(e.clientX, e.clientY);
  /** Where the loupe should look while dragging `h`. */
  const focusOf = (h: string, p: XY): XY => {
    if (h === "tipA" && st.div) return xy(st.div.a);
    if (h === "tipB" && st.div) return xy(st.div.b);
    if (h === "prot" && st.prot) return xy(st.prot.at);
    return p;
  };
  function move(h: string, p: XY, last: XY) {
    const dx = p[0] - last[0];
    const dy = p[1] - last[1];
    const shift = (q: Pos): Pos => {
      const [x, y] = xy(q);
      return toPos(x + dx, y + dy);
    };
    if (h === "tipA" && st.div) st.div.a = shift(st.div.a);
    else if (h === "tipB" && st.div) st.div.b = shift(st.div.b);
    else if (h === "div" && st.div) st.div = { a: shift(st.div.a), b: shift(st.div.b) };
    else if (h === "prot" && st.prot) st.prot.at = shift(st.prot.at);
    else if (h === "ruler" && st.ruler) st.ruler.at = shift(st.ruler.at);
    else if ((h === "rot1" || h === "rot2") && st.ruler) {
      // Turn by how much the pointer turned about the anchor, so grabbing a knob doesn't jump.
      const at = xy(st.ruler.at);
      st.ruler.angle = n360(st.ruler.angle + lineAngle(at, p) - lineAngle(at, last));
    }
  }
  function showLoupe(at: XY, client: [number, number]) {
    const u = chart.unit();
    const w = (LOUPE * u) / LOUPE_ZOOM;
    const stage = lens.parentElement?.getBoundingClientRect();
    // In the corner away from the finger.
    const left = stage ? client[0] - stage.left < stage.width / 2 : false;
    lens.classList.toggle("right", left);
    if (!lens.firstElementChild) lens.innerHTML = `<svg><use href="#chContent"/><use href="#chTools"/></svg>`;
    const svg = lens.firstElementChild as SVGSVGElement;
    svg.setAttribute("viewBox", `${f1(at[0] - w / 2)} ${f1(at[1] - w / 2)} ${f1(w)} ${f1(w)}`);
    svg.style.setProperty("--u", (u / LOUPE_ZOOM).toFixed(3));
    lens.hidden = false;
  }
  layer.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const h = (e.target as Element).closest("[data-h]")?.getAttribute("data-h");
    if (!h) return;
    e.stopPropagation();
    if (drag) return;
    e.preventDefault();
    layer.setPointerCapture(e.pointerId);
    const p = point(e);
    drag = { h, id: e.pointerId, last: p };
    showLoupe(focusOf(h, p), [e.clientX, e.clientY]);
  });
  layer.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = point(e);
    move(drag.h, p, drag.last);
    drag.last = p;
    draw();
    showLoupe(focusOf(drag.h, p), [e.clientX, e.clientY]);
  });
  const end = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    lens.hidden = true;
    report();
  };
  // While an instrument is held, a second finger on the chart must not pan it under the instrument.
  chart.svg.addEventListener(
    "pointerdown",
    (e) => {
      if (drag) e.stopImmediatePropagation();
    },
    true,
  );
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"] as const)
    layer.addEventListener(ev, end);
  // At full view the chart lets a vertical drag scroll the page: not when it starts on an instrument.
  layer.addEventListener(
    "touchstart",
    (e) => {
      if ((e.target as Element).closest("[data-h]") && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  // Keyboard: arrows move the focused handle by a few pixels (Shift: more); the ruler's ends turn it.
  layer.addEventListener("keydown", (e) => {
    const h = (e.target as Element).closest("[data-h]")?.getAttribute("data-h");
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    // Enter on a handle would otherwise mark the chart's centre.
    if (h && e.key === "Enter") e.stopPropagation();
    if (!h || !k) return;
    e.preventDefault();
    e.stopPropagation();
    const big = e.shiftKey ? 10 : 1;
    if ((h === "rot1" || h === "rot2") && st.ruler) {
      if (k[0]) st.ruler.angle = n360(st.ruler.angle + (k[0] as number) * big);
    } else {
      const step = 2 * big * chart.unit();
      move(h, [(k[0] as number) * step, (k[1] as number) * step], [0, 0]);
    }
    draw();
  });

  function toggle(t: Tool, on: boolean) {
    const c = xy(centre());
    const u = chart.unit();
    if (t === "div")
      st.div = on ? { a: toPos(c[0] - 40 * u, c[1] + 30 * u), b: toPos(c[0] + 40 * u, c[1] + 30 * u) } : null;
    if (t === "ruler") st.ruler = on ? { at: toPos(c[0], c[1] - 50 * u), angle: 60 } : null;
    if (t === "prot") st.prot = on ? { at: toPos(c[0] + 50 * u, c[1] - 10 * u) } : null;
    pencilBtn.disabled = !st.ruler;
    draw();
  }
  for (const b of $$<HTMLButtonElement>(".ch-instr [data-t]", box))
    b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("ghost", !on);
      toggle(b.dataset.t as Tool, on);
    });
  pencil.addEventListener("click", () => {
    if (!st.ruler) return;
    st.lines.push({ ...st.ruler });
    erase.disabled = false;
    draw();
  });
  erase.addEventListener("click", () => {
    st.lines = [];
    erase.disabled = true;
    draw();
  });
  readings.addEventListener("change", report);
  draw();
  return { redraw: draw };
}
