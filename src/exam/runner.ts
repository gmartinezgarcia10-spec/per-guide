// Sitting a whole exam (a mock or a real GVA paper): navigator, 90-minute clock, resume after a
// reload, hand-in, result with topic minimums and the PNB line, review of mistakes. Moved from
// src/legacy/app.js in P5 with the same markup and the same saved shape (S.cur, S.hist, S.papers).
import type { AppState, CurrentExam, HistEntry } from "../app/state.ts";
import type { LegacyQuestion } from "../content/schema.ts";
import { $, $$ } from "../core/dom.ts";
import { esc } from "../core/util.ts";
import { type Asked, LETTERS } from "../quiz/render.ts";
import { EXAM, PNB, type ScoredExam, scoreAnswers, TOPICS, type TopicId } from "./spec.ts";

export type ExamOptions = {
  title: string;
  /** Real sitting id, for a real paper. */
  paper?: string | null;
  timed: boolean;
  /** Questions of a real paper voided by GVA (no answer in the key). */
  voided?: number;
  /** A saved exam in progress to pick up. */
  resume?: CurrentExam & { ord: number[][]; ans: (number | null)[]; i: number; left: number };
};

export interface RunnerContext {
  /** The live state: cloud sync can replace the object, so always read it through this. */
  state: () => AppState;
  save: () => void;
  record: (q: LegacyQuestion, ok: boolean) => void;
  key: (q: LegacyQuestion) => string;
  prepare: (q: LegacyQuestion) => Asked;
  meta: (q: LegacyQuestion) => string;
  html: (q: LegacyQuestion) => string;
  /** "Repetir este examen" / "Otro simulacro". */
  again: (o: ExamOptions) => void;
  /** After a real paper is finished: redraw the list of sittings. */
  onPaperDone: () => void;
}

const TBY = Object.fromEntries(TOPICS.map((t) => [t.id, t])) as Record<TopicId, (typeof TOPICS)[number]>;
const HIST_MAX = 60;

/**
 * Save a finished exam: the history entry (capped at 60) and, for a real paper, its best result.
 * Pure apart from mutating `s`.
 */
export function recordExam(s: AppState, sc: ScoredExam, paper: string | null, now: number): void {
  const per = Object.fromEntries(TOPICS.map((t) => [t.id, sc.perTopic[t.id].correct]));
  const entry: HistEntry = { d: now, total: sc.total, pass: sc.pass, p: paper, per };
  s.hist.push(entry);
  if (s.hist.length > HIST_MAX) s.hist.shift();
  if (paper) {
    s.papers = s.papers || {};
    const x = s.papers[paper];
    if (!x || sc.total > x.best) s.papers[paper] = { best: sc.total, pass: sc.pass, d: now };
    else x.d = now;
  }
}

let timer: ReturnType<typeof setInterval> | undefined;
/** Stop the exam clock (another activity takes over the exam area). */
export const stopExamClock = (): void => clearInterval(timer);

export function runExam(ctx: RunnerContext, qs: LegacyQuestion[], o: ExamOptions): void {
  const rb = $("#resumeBox");
  if (rb) rb.hidden = true;
  const R0 = o.resume;
  const items: Asked[] = R0
    ? qs.map((q, k) => {
        const ord = R0.ord[k] ?? [];
        return { q, ord, opts: ord.map((x) => q[2][x] as string), ans: ord.indexOf(q[3]) };
      })
    : qs.map(ctx.prepare);
  const N = items.length;
  const ans: (number | null)[] = R0 ? R0.ans.slice() : new Array(N).fill(null);
  let i = R0 ? R0.i : 0;
  let left = R0 ? R0.left : 90 * 60;
  const area = $("#mockArea");
  if (!area) return;
  const timed = o.timed;
  const persist = () => {
    ctx.state().cur = {
      title: o.title,
      paper: o.paper || null,
      timed,
      voided: o.voided || 0,
      ids: items.map((it) => ctx.key(it.q)),
      ord: items.map((it) => it.ord),
      ans: ans.slice(),
      i,
      left,
      ts: Date.now(),
    };
    ctx.save();
  };
  persist();
  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  clearInterval(timer);
  if (timed)
    timer = setInterval(() => {
      left--;
      if (left % 15 === 0 && ctx.state().cur) persist();
      const e = $("#mkT");
      if (e) e.textContent = fmt(left);
      if (left <= 0) {
        clearInterval(timer);
        finish();
      }
    }, 1000);

  const render = () => {
    const it = items[i];
    if (!it) return;
    const t = TBY[it.q[0] as TopicId];
    area.innerHTML = `<div class="panel stack" style="gap:10px"><div class="row" style="justify-content:space-between"><span class="eyebrow">${esc(o.title)} · Pregunta ${i + 1} de ${N} · Tema ${t.n}, ${esc(t.name)}</span>${timed ? `<span class="timer" id="mkT">${fmt(left)}</span>` : ""}</div>
      <div class="qnav">${items.map((_, k) => `<button data-go="${k}" class="${ans[k] != null ? "ans" : ""} ${k === i ? "cur" : ""}" aria-label="Pregunta ${k + 1}">${k + 1}</button>`).join("")}</div></div>
      <div class="q">${ctx.meta(it.q)}<p class="qt">${ctx.html(it.q)}</p><div class="opts">${it.opts.map((o2, k) => `<button class="opt ${ans[i] === k ? "sel" : ""}" data-k="${k}"><span class="k">${LETTERS[k]}</span><span>${esc(o2)}</span></button>`).join("")}</div>
      <div class="row" style="margin-top:12px;justify-content:space-between"><div class="row"><button class="btn ghost" data-prev ${i ? "" : "disabled"}>← Anterior</button><button class="btn ghost" data-nx ${i < N - 1 ? "" : "disabled"}>Siguiente →</button></div><button class="btn" data-end>Entregar examen (${ans.filter((a) => a != null).length}/${N})</button></div></div>`;
    for (const b of $$<HTMLButtonElement>(".opt", area))
      b.addEventListener("click", () => {
        ans[i] = Number(b.dataset.k);
        if (i < N - 1) i++;
        persist();
        render();
      });
    for (const b of $$<HTMLButtonElement>("[data-go]", area))
      b.addEventListener("click", () => {
        i = Number(b.dataset.go);
        persist();
        render();
      });
    $("[data-prev]", area)?.addEventListener("click", () => {
      i--;
      render();
    });
    $("[data-nx]", area)?.addEventListener("click", () => {
      i++;
      render();
    });
    $("[data-end]", area)?.addEventListener("click", () => {
      const blank = ans.filter((a) => a == null).length;
      if (blank && !area.querySelector("[data-confirm]")) {
        const c = document.createElement("p");
        c.className = "note";
        c.setAttribute("data-confirm", "");
        c.innerHTML = `<b>Te quedan ${blank} sin responder.</b> No restan, pero tampoco suman. <button class="btn sm" id="reallyEnd">Entregar igualmente</button>`;
        area.appendChild(c);
        $("#reallyEnd")?.addEventListener("click", finish);
        return;
      }
      finish();
    });
  };

  const finish = () => {
    clearInterval(timer);
    const S = ctx.state();
    S.cur = null;
    const PASS = EXAM.passCorrect;
    items.forEach((it, k) => {
      if (ans[k] != null) ctx.record(it.q, ans[k] === it.ans);
    });
    const sc = scoreAnswers(items.map((it, k) => ({ topic: it.q[0] as TopicId, ok: ans[k] === it.ans })));
    const total = sc.total;
    const pass = sc.pass;
    const fails = TOPICS.filter((t) => sc.failedMinimums.includes(t.id));
    recordExam(ctx.state(), sc, o.paper || null, Date.now());
    ctx.save();
    if (o.paper) ctx.onPaperDone();
    area.innerHTML = `<div class="result stack" style="gap:10px"><div class="eyebrow">Resultado · ${esc(o.title)}</div><p style="font-size:30px;font-family:var(--display);font-weight:700;margin:0">${total} / ${N} · <span class="${pass ? "pass" : "fail"}">${pass ? "APTO" : "NO APTO"}</span></p>
      <p>${pass ? `Has superado los ${PASS} aciertos y los tres mínimos.` : total < PASS ? `Necesitas ${PASS} aciertos; te faltan ${PASS - total}.` : ""} ${fails.length ? `No llegas al mínimo en: ${fails.map((t) => `<b>${t.name}</b>`).join(", ")}.` : ""}${o.voided ? ` <span class="small muted">(${o.voided} pregunta${o.voided > 1 ? "s" : ""} sin respuesta en la plantilla, anulada${o.voided > 1 ? "s" : ""}.)</span>` : ""}</p>
      ${!pass && sc.pnb.pass ? `<p class="pnb"><b class="pass">Habrías aprobado el PNB</b> (${sc.pnb.total} aciertos en los temas 1–6; el PNB pide ${PNB.passCorrect} y los mismos mínimos de balizamiento y RIPA). <span class="small muted">Según el RD 875/2014 (anexo II, 3.4), ese aprobado se reconoce para pedir el título de PNB o, durante un máximo de dos convocatorias consecutivas, para examinarte después solo de los temas 7–11. Confírmalo con tu Administración.</span></p>` : ""}
      <div class="blk">${TOPICS.map((t) => {
        const { correct: a, asked: b } = sc.perTopic[t.id];
        const bad = t.min && a < t.min;
        return `<span>${t.n}. ${t.name}${t.min ? ` <span class="chip min">mín ${t.min}</span>` : ""}</span><span class="${bad ? "fail" : a === b ? "pass" : ""}">${a}/${b}</span><span class="bar" style="width:${b ? Math.round((a / b) * 80) : 0}px;align-self:center;${bad ? "background:var(--bad)" : ""}"></span>`;
      }).join("")}</div>
      <div class="row"><button class="btn" id="again">${o.paper ? "Repetir este examen" : "Otro simulacro"}</button><button class="btn ghost" id="rev">Revisar mis fallos</button><a class="btn ghost" href="#progreso">Ver mi progreso</a></div><div id="review" class="stack"></div></div>`;
    $("#again")?.addEventListener("click", () => ctx.again(o));
    $("#rev")?.addEventListener("click", () => {
      const rev = $("#review");
      if (!rev) return;
      rev.innerHTML =
        items
          .map((it, k) => {
            if (ans[k] === it.ans) return "";
            const t = TBY[it.q[0] as TopicId];
            const a = ans[k];
            return `<div class="q"><div class="eyebrow">Pregunta ${k + 1} · ${esc(t.name)}</div>${ctx.meta(it.q)}<p class="qt">${ctx.html(it.q)}</p><p class="small">${a == null ? "Sin responder" : `Tu respuesta: <span class="fail">${esc(it.opts[a])}</span>`}<br>Correcta: <span class="pass">${esc(it.opts[it.ans])}</span></p><p class="expl">${esc(it.q[4] || "")}</p><a class="small" href="#tema/${t.n}">Repasar el tema ${t.n} →</a></div>`;
          })
          .join("") || "<p class='pass'>Ningún fallo.</p>";
    });
    area.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  render();
  area.scrollIntoView({ block: "start" });
}
