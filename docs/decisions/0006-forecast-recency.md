# 0006: Pass forecast counts each question once, weighted by recency

Date: 7 Dec 2026 · Status: accepted (P2b)

## Context
The pass forecast (`src/learn/forecast.ts`, decision recorded in P2) fed every attempt into each topic's Beta distribution. Two effects made it optimistic:
- Repeating one easy question 50 times added 50 correct answers, as if 50 different questions had been mastered.
- An answer from two months ago counted the same as one from today, so early mistakes and early lucky streaks never faded.

Both change the number students see, so the change was agreed first. Gerardo chose both on 7 Dec 2026.

## Decision
- Each answered question adds **one** observation to its topic: its **latest** result. This is the same rule the app uses for "dominada".
- That observation is weighted by the age of the last answer: `0.5 ^ (age_days / 21)`, a 21-day half-life. A stat with no timestamp (saved before the timestamp was recorded) counts as one half-life old.
- The Beta prior (3, 2) and the simulation are unchanged. The forecast is still shown from 40 answered questions, now counted as distinct questions (`answeredCount`).
- The saved progress shape is unchanged: everything comes from the existing `Stat` fields `[attempts, correct, lastOk, lastTs]`. No migration is needed.

## Consequences
- The forecast drops for students who drilled a few questions, and it drifts as their answers age. That is intended.
- Topics with many answered questions still get a tight estimate, because each distinct question counts.
- The golden forecast values in `tests/unit/forecast.test.ts` are unaffected: they call `forecast()` with fixed accuracies.
- The half-life is a constant (`HALF_LIFE_DAYS`). Changing it changes the numbers students see, so treat it like this decision.
