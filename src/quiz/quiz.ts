// The instant quiz (one question at a time, answer shown at once) and the launcher above it (10, 25,
// all, not seen, my mistakes, repeated in exams). Moved from src/legacy/app.js in P5 with the same
// markup; the app's state reaches it through `QuizContext`.
import type { LegacyQuestion } from "../content/schema.ts";
import { $, $$ } from "../core/dom.ts";
import type { Stat } from "../core/progress.ts";
import { esc } from "../core/util.ts";
import { LETTERS, prepare, questionHTML } from "./render.ts";

export interface QuizContext {
  /** The saved stats of a question, if it has been answered. */
  stat: (q: LegacyQuestion) => Stat | undefined;
  /** Save an answer. */
  record: (q: LegacyQuestion, ok: boolean) => void;
  shuffle: <T>(a: readonly T[]) => T[];
  /** "hace 3 días". */
  ago: (ts: number) => string;
  /** "Volverá en 3 días". */
  nextReview: (s: Stat | undefined) => string;
  /** The chips over a question. */
  meta: (q: LegacyQuestion) => string;
}

export type QuizDone = (percent: number, count: number) => void;

export function instantQuiz(
  ctx: QuizContext,
  el: HTMLElement,
  pool: readonly LegacyQuestion[],
  title: string,
  onDone?: QuizDone,
  n = 10,
): void {
  const items = ctx
    .shuffle(pool)
    .slice(0, Math.min(n, pool.length))
    .map((q) => prepare(q, ctx.shuffle));
  let i = 0;
  let score = 0;
  let answered = 0;
  if (!items.length) {
    el.innerHTML = `<p class="pass">No hay preguntas en este grupo. ¡Buen trabajo!</p>`;
    return;
  }
  const render = () => {
    if (i >= items.length) {
      const pc = Math.round((score / items.length) * 100);
      onDone?.(pc, items.length);
      el.innerHTML = `<div class="result"><div class="eyebrow">${esc(title)}</div><p style="font-size:24px;font-family:var(--display);font-weight:700;margin:4px 0">${score} / ${items.length} · ${pc} %</p><p class="${pc >= 70 ? "pass" : "fail"}">${pc >= 90 ? "Dominado." : pc >= 70 ? "Bien: estás en nivel de aprobado." : "Repasa el tema y vuelve a intentarlo."}</p><div class="row"><button class="btn" data-again>Otra tanda</button><a class="btn ghost" href="#progreso">Ver mi progreso</a></div></div>`;
      $("[data-again]", el)?.addEventListener("click", () => instantQuiz(ctx, el, pool, title, onDone, n));
      return;
    }
    const it = items[i];
    if (!it) return;
    const s = ctx.stat(it.q);
    el.innerHTML = `<div class="q"><div class="row" style="justify-content:space-between"><span class="eyebrow">Pregunta ${i + 1} de ${items.length}${s ? ` · vista ${s[0]}×${s[3] ? `, la última ${ctx.ago(s[3])}` : ""}` : " · nueva"}</span><span class="small muted">${score} aciertos</span></div>
      <div class="bar" style="width:${Math.round((i / items.length) * 100)}%;margin:6px 0 10px;opacity:.5"></div>
      ${ctx.meta(it.q)}<p class="qt">${questionHTML(it.q)}</p><div class="opts">${it.opts.map((o, k) => `<button class="opt" data-k="${k}"><span class="k">${LETTERS[k]}</span><span>${esc(o)}</span></button>`).join("")}</div><div class="expl" hidden></div>
      <div class="row" style="margin-top:10px"><button class="btn" data-next hidden>${i + 1 < items.length ? "Siguiente" : "Ver resultado"}</button><button class="btn ghost sm" data-stop>Terminar aquí</button></div></div>`;
    for (const b of $$<HTMLButtonElement>(".opt", el))
      b.addEventListener(
        "click",
        () => {
          const k = Number(b.dataset.k);
          const ok = k === it.ans;
          if (ok) score++;
          answered++;
          ctx.record(it.q, ok);
          for (const x of $$<HTMLButtonElement>(".opt", el)) {
            x.disabled = true;
            if (Number(x.dataset.k) === it.ans) x.classList.add("right");
          }
          if (!ok) b.classList.add("wrong");
          const ex = $(".expl", el);
          if (ex) {
            ex.hidden = false;
            ex.innerHTML = `${ok ? '<span class="pass">✓ Correcto.</span> ' : '<span class="fail">✗ No.</span> '}${esc(it.q[4] || "")}<br><span class="small muted">↻ ${ctx.nextReview(ctx.stat(it.q))}</span>`;
          }
          const nx = $<HTMLButtonElement>("[data-next]", el);
          if (nx) {
            nx.hidden = false;
            nx.focus();
          }
        },
        { once: true },
      );
    $("[data-next]", el)?.addEventListener("click", () => {
      i++;
      render();
    });
    $("[data-stop]", el)?.addEventListener("click", () => {
      if (!answered) {
        el.innerHTML = "";
        return;
      }
      items.length = answered;
      i = answered;
      render();
    });
  };
  render();
}

export interface LauncherContext extends QuizContext {
  /** The questions of the chosen source (all, real exams, guide). */
  pool: () => readonly LegacyQuestion[];
  /** Draws the source selector into `el`; `onChange` runs when it changes. */
  srcBar: (el: HTMLElement, onChange: () => void) => void;
}

/** Quiz modes over a topic (or every topic, with `topicId` empty). */
export function quizLauncher(
  ctx: LauncherContext,
  el: HTMLElement,
  topicId: string,
  title: string,
  onDone?: QuizDone,
): void {
  const pool = () => ctx.pool().filter((q) => !topicId || q[0] === topicId);
  const rep2 = () => pool().filter((q) => q[5] && q[5].p.length > 1);
  const wrong = () =>
    pool().filter((q) => {
      const s = ctx.stat(q);
      return s && !s[2];
    });
  const fresh = () => pool().filter((q) => !ctx.stat(q));
  el.innerHTML = `<div class="row" data-sb style="margin-bottom:8px"></div><div class="row" data-btns style="margin-bottom:10px"></div><div data-q></div>`;
  const bar = $("[data-btns]", el);
  const box = $("[data-q]", el);
  const sb = $("[data-sb]", el);
  if (!bar || !box || !sb) return;
  let active = "";
  const draw = () => {
    const P = pool();
    const W = wrong();
    const N = fresh();
    const RP = rep2();
    const modes: [string, string, number][] = [
      ["10", "10 preguntas", P.length],
      ["25", "25 preguntas", P.length],
      ["all", `Todas (${P.length})`, P.length],
      ["new", `No vistas (${N.length})`, N.length],
      ["wrong", `Mis fallos (${W.length})`, W.length],
      ["rep", `Repetidas en exámenes (${RP.length})`, RP.length],
    ];
    bar.innerHTML = modes
      .map(
        (b) =>
          `<button class="btn ${active === b[0] ? "" : "ghost"}" data-m="${b[0]}" ${b[2] ? "" : "disabled"}>${b[1]}</button>`,
      )
      .join("");
    for (const b of $$<HTMLButtonElement>("[data-m]", bar))
      b.addEventListener("click", () => start(b.dataset.m ?? "10"));
  };
  const start = (m: string) => {
    active = m;
    draw();
    const set = m === "new" ? fresh() : m === "wrong" ? wrong() : m === "rep" ? rep2() : pool();
    const n = m === "10" ? 10 : m === "25" ? 25 : set.length;
    instantQuiz(
      ctx,
      box,
      set,
      title,
      (pc, cnt) => {
        onDone?.(pc, cnt);
        draw();
      },
      n,
    );
  };
  ctx.srcBar(sb, () => start("10"));
  draw();
  start("10");
}
