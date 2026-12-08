# 0007: A failed PER mock exam also reports the PNB result

Date: 8 Dec 2026 · Status: accepted (P3)

## Context
RD 875/2014, anexo II, 3.4.d (consolidated text on boe.es, BOE-A-2014-10344): a candidate who fails the PER theory exam "pero sí lo hagan de acuerdo a las exigencias del patrón para navegación básica" has the PNB pass recognised. It counts for that Administración's later sittings or for the PNB licence, and it lasts up to two consecutive sittings. The rule doesn't say which questions of the PER paper count.

The PNB theory exam (anexo II, 2) has 27 questions, from temas 1–6. A pass needs at least 17 correct, at most 2 errors in balizamiento and at most 5 in RIPA. Its table gives nomenclatura 4, amarre y fondeo 2, seguridad 4, legislación 2, balizamiento 5 (at most 2 errors) and RIPA 10 (at most 5 errors), 27 in total. The PER table (anexo II, 3) asks the same counts from the same six temas.

## Decision
- The PNB result of a PER paper uses that paper's temas 1–6 and the PNB rules: at least 17 correct, balizamiento at least 3 and RIPA at least 5 (`scorePnb` and `PNB` in `src/exam/spec.ts`). Temas 7–11 don't count.
- `scoreAnswers` returns it as `pnb` for every exam. The result screen shows "Apto PNB" only when the PER fails and the PNB passes. It is worded as a simulation ("Habrías aprobado el PNB"). It says what the pass is worth under 3.4: the PNB licence, or later sitting only temas 7–11 (3.4.a), for up to two consecutive sittings. It also asks the student to confirm with their Administración.
- Nothing new is saved: the history keeps its shape (`per2:*` unchanged).

## Consequences
- Which questions count is our reading, not text from the RD. Temas 1–6 are the PNB syllabus with the same question counts, so no other reading fits. If GVA publishes a different criterion, only `scorePnb` changes.
- On real papers with voided questions, the PNB threshold stays at 17, as for the PER's 32.
