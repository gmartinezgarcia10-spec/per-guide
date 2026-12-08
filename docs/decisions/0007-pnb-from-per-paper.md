# 0007: A failed PER mock exam also reports the PNB result

Date: 8 Dec 2026 · Status: accepted (P3)

## Context
RD 875/2014, anexo II, 3.4.d (consolidated text on boe.es, BOE-A-2014-10344): a candidate who fails the PER theory exam "pero sí lo hagan de acuerdo a las exigencias del patrón para navegación básica" has the PNB pass recognised. It counts for that Administración's later sittings or for the PNB licence, and it lasts up to two consecutive sittings. The rule doesn't say which questions of the PER paper count.

The PNB theory exam (anexo II, 2) has 27 questions, from temas 1–6. A pass needs at least 17 correct, at most 2 errors in balizamiento and at most 5 in RIPA. The PER paper asks exactly the same number of questions from those six temas: 4 + 2 + 4 + 2 + 5 + 10 = 27.

## Decision
- The PNB result of a PER paper uses that paper's temas 1–6 and the PNB rules: at least 17 correct, balizamiento at least 3 and RIPA at least 5 (`scorePnb` and `PNB` in `src/exam/spec.ts`). Temas 7–11 don't count.
- `scoreAnswers` returns it as `pnb` for every exam. The result screen shows "Apto PNB" only when the PER fails and the PNB passes. It explains what that is worth: the PNB licence, or sitting only temas 7–11 (anexo II, 3.4.a) in the next two sittings.
- Nothing new is saved: the history keeps its shape (`per2:*` unchanged).

## Consequences
- Which questions count is our reading, not text from the RD. Temas 1–6 are the PNB syllabus with the same question counts, so no other reading fits. If GVA publishes a different criterion, only `scorePnb` changes.
- On real papers with voided questions, the PNB threshold stays at 17, as for the PER's 32.
