# Lot 1 — Mission en blocs, à la mesure du niveau, avec le quiz tapé — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A language session fills its daily minutes with real work: a typed vocabulary quiz first, then content, comprehension and a production whose length depends on the learner's level.

**Architecture:** Pure planning stays in `src/lib/generation/plan-activities.ts` (gains the level and the number of due words). A new activity kind `recall` (additive migration) carries the quiz; its word count is derived from its planned minutes, so no new stored field. The mission screen renders the quiz with the existing review card from `/vocabulaire`, restricted to typed modes toward the studied language.

**Tech Stack:** Next.js (read `node_modules/next/dist/docs/` before touching pages), TypeScript, Zod, Supabase (Postgres), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-mission-quatre-competences-design.md` (section 4, Lot 1, and section 6).

## Global Constraints

- Mobile first: test at phone width; inputs ≥ 16px (`text-base`).
- `src/lib/domain` and `src/lib/schemas` import nothing from Next.js/React.
- Pages read data only through `getRepository()`; pages depending on "today" call `await connection()` first.
- No language hard-coded: registry `src/lib/domain/languages.ts`.
- UI text in French; code comments in English (as in the codebase); commit messages in French (as in `git log`).
- Quiz: typed answers only, never `flip`, never `translate`; no choices, no hints.
- Existing missions (without `recall`, with `speaking`) display and complete as before; today's generated mission is not regenerated.
- Before finishing: `npm run check` and `npm run build`.
- Delivery: the migration makes this lot **Sensitive** (data migration): reviewer on Opus, tester, human approval before merge.

## Review Focus

1. A learner with no word being learned in the language: no quiz block, its time goes to the other blocks (Task 2 test `no recall block without due words`).
2. Words reviewed on `/vocabulaire` between generation and opening: the quiz takes what is still due and completes when none is left, including zero (Task 5 test `completes at once when nothing is due`).
3. No local voice for the language: `listen` never chosen, quiz still typed (Task 3 test `typedOnly without voice`).
4. Small budget (10 min) at B2: plan still fits, quiz dropped before comprehension and production (Task 2 test `small budget drops recall before comprehension`).
5. Large budget (60 min) at A1: production length stays at the A1 cap, not 400 words (Task 1 test `A1 length is capped`).

---

### Task 1: Production length and caps by level

**Files:**
- Modify: `src/lib/generation/plan-activities.ts`
- Modify: `src/lib/generation/generate-mission.ts` (`buildSessionRequest`, `planSession`)
- Modify: `src/lib/generation/replace-session.ts:175`
- Modify: `src/lib/generation/prompt.ts:116`
- Test: `src/lib/generation/plan-activities.test.ts`, `src/lib/generation/generate-mission.test.ts`

**Interfaces:**
- Produces: `productionTargetLength(mode: GeneratedProductionMode, minutes: number, level: CefrLevel): string`
- Produces: `productionCap(mode: GeneratedProductionMode, level: CefrLevel): number` (minutes)
- Produces: `PlanInput.level: CefrLevel` (the production level)
- Produces: `planSession(session: ValidatedSession, minutes: number, options: { level: CefrLevel; dueWords: number }): PlannedSession` (`dueWords` used in Task 2; pass `0` until then)

Values (design calls, to justify in the PR with CEFR written-production descriptors):

| Level | Words/min (writing) | Min words | Writing cap (min) | Spoken cap (min) |
|---|---|---|---|---|
| A1 | 5 | 20 | 8 | 6 |
| A2 | 7 | 40 | 10 | 8 |
| B1 | 9 | 80 | 15 | 10 |
| B2 | 11 | 150 | 20 | 12 |
| C1 | 12 | 200 | 25 | 15 |
| C2 | 13 | 250 | 25 | 15 |

Length = `low = roundTo5(max(minWords, writingMinutes × rate))`, `high = max(low + 10, roundTo5(low × 1.3))`; spoken keeps `SPOKEN_WRITING_SHARE` on the minutes and halves `minWords`. Format unchanged: `"150–195 mots"`.

- [ ] **Step 1: Write failing tests** in `plan-activities.test.ts`:
  - `productionTargetLength("writing", 14, "B2")` → `"155–200 mots"` (14×11=154 → 155; 155×1.3=201.5 → 200).
  - `productionTargetLength("writing", 3, "B2")` → starts with `"150–"` (floor applies).
  - `A1 length is capped`: `planActivities({ …, level: "A1", minutes: 60, productionMode: "writing" })` gives the writing activity `estimatedMinutes <= 8`, and its length ≤ `"40–"`-range (`productionTargetLength("writing", 8, "A1")` → `"40–50 mots"`).
  - `productionCap("spoken", "B2")` → `12`.
  - Update existing expectations that relied on the level-free rate.
- [ ] **Step 2: Run** `npx vitest run src/lib/generation/plan-activities.test.ts` — Expected: FAIL (signature).
- [ ] **Step 3: Implement** the table as a `Record<CefrLevel, …>` constant, replace `MAX_WRITING_MINUTES` / `MAX_SPOKEN_MINUTES` by `productionCap`, add `level` to `PlanInput`.
- [ ] **Step 4: Thread the level.** `buildSessionRequest` passes `level: o.goal.productionLevel ?? o.goal.level` to its estimate; `planSession` takes `{ level, dueWords }`; callers in `generate-mission.ts:466` and `replace-session.ts:175` pass `request.sessions[index].productionLevel ?? request.sessions[index].level`; `prompt.ts:116` passes the session's production level. Bump `PROMPT_VERSION` to `"2026-12-16.1"`.
- [ ] **Step 5: Run** `npx vitest run src/lib/generation` — Expected: PASS.
- [ ] **Step 6: Commit** `Mission : longueur et durée de la production selon le niveau`.

### Task 2: `recall` activity kind and quiz block planning

**Files:**
- Create: `supabase/migrations/20261216000100_activity_kind_recall.sql`
- Modify: `src/lib/schemas/mission.ts:40` (`ACTIVITY_KINDS` + `"recall"`)
- Modify: `src/lib/domain/labels.ts:21` (`recall: "Quiz de vocabulaire"`)
- Modify: `src/lib/generation/plan-activities.ts`
- Test: `src/lib/generation/plan-activities.test.ts`, `src/lib/schemas/mission.test.ts` (if present, else the plan test)

**Interfaces:**
- Consumes: `PlanInput.level` (Task 1)
- Produces: `PlanInput.dueWords: number`
- Produces: `RECALL_WORDS_PER_MINUTE = 2`, `RECALL_MAX_MINUTES = 10`, `recallTarget(minutes: number): number` (= `minutes × RECALL_WORDS_PER_MINUTE`)
- Produces: activity `{ kind: "recall", title: "Quiz de vocabulaire", estimatedMinutes }` placed **first** in the list when present.

Migration: drop and re-create the `mission_activities` kind check with `'recall'` added (constraint defined in `supabase/migrations/20261013000300_missions.sql:70`; check later migrations for a rename); additive only, no data change.

Builder call allowed by the spec (section 4, "Pas assez de mots dus"): no fallback to past missions' expressions. With no due word the block is not planned and its time goes to the other blocks; a second source of words is left for later if the quiz turns out too often empty. Follow the header-comment style of recent migrations.

Planning rules: the recall block exists only if `dueWords > 0`; weight 2, cap `min(RECALL_MAX_MINUTES, ceil(dueWords / RECALL_WORDS_PER_MINUTE))`; it shares the exercise time with the others through `fill`. When time is short, drop order becomes: `vocabulary` (expressions), then `recall`, then `comprehension`.

- [ ] **Step 1: Write failing tests:**
  - `no recall block without due words`: `dueWords: 0` → no `recall` activity.
  - `recall comes first`: `dueWords: 12`, 30 min, B2 → `activities[0].kind === "recall"`, `estimatedMinutes <= 6`.
  - `small budget drops recall before comprehension`: 10 min, B2, `dueWords: 20`, article 3 min, 3 questions, 0 expressions → kinds contain `comprehension` and `writing`, not `recall`.
  - `recallTarget(5)` → `10`.
  - `activityKindSchema.parse("recall")` succeeds; `"speaking"` still parses.
- [ ] **Step 2: Run** `npx vitest run src/lib/generation/plan-activities.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** kind, label, migration and planning rules. Place the recall block before the consume activity in the returned list.
- [ ] **Step 4: Run** `npx vitest run src/lib` and `npx supabase db reset` (local only) — Expected: PASS, migration applies.
- [ ] **Step 5: Commit** `Mission : bloc « Quiz de vocabulaire » (type d'activité recall)`.

### Task 3: Typed-only review mode

**Files:**
- Modify: `src/lib/domain/review-modes.ts:79`
- Test: `src/lib/domain/review-modes.test.ts`

**Interfaces:**
- Produces: `chooseReviewMode(item, today, { canListen, fixed?, typedOnly?: boolean }): ReviewMode` — with `typedOnly`, eligible modes are `produce | listen | cloze` whatever the box (filtered by `canListen` and cloze availability, same `mot:jour` seed), fallback `produce`; `fixed` is ignored.

- [ ] **Step 1: Write failing tests:** box 0 item with `typedOnly` → never `flip`/`translate` (check over several dates); `typedOnly without voice`: `canListen: false`, no cloze → `"produce"`.
- [ ] **Step 2: Run** `npx vitest run src/lib/domain/review-modes.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same — Expected: PASS.
- [ ] **Step 5: Commit** `Révision : mode tapé seul (sans carte ni traduction vers le français)`.

### Task 4: Count due words at generation

**Files:**
- Modify: `src/lib/generation/generate-mission.ts:45` (`MissionStore`), `:466`
- Modify: `src/lib/generation/replace-session.ts:175`
- Modify: `src/lib/generation/supabase-store.ts` (and the mock store used by tests/demo)
- Test: `src/lib/generation/generate-mission.test.ts`

**Interfaces:**
- Consumes: `planSession(…, { level, dueWords })` (Task 1), `dueToday` (`src/lib/domain/spaced-repetition.ts`)
- Produces: `MissionStore.countDueWords?(userId: string, language: Language, date: DateKey): Promise<number>` — optional; missing → `0`.

Supabase implementation: read the user's `learning` words of that language and the lists, then `dueToday(items, date, lists).length` (same rule as `/vocabulaire`, paused lists excluded). Reuse the repository's existing row mappers.

- [ ] **Step 1: Write failing test:** a fake store returning 8 for `ru` → the planned `ru` session has a `recall` activity; a store without `countDueWords` → no `recall`.
- [ ] **Step 2: Run** `npx vitest run src/lib/generation/generate-mission.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** and pass `dueWords` in both callers.
- [ ] **Step 4: Run** `npx vitest run src/lib/generation` — Expected: PASS.
- [ ] **Step 5: Commit** `Mission : nombre de mots dus pris en compte à la génération`.

### Task 5: Quiz block on the mission screen

**Files:**
- Modify: `src/components/vocabulary/review-session.tsx:118` (export `ReviewCard`, add `typedOnly` prop passed to `chooseReviewMode`)
- Create: `src/components/mission/recall-quiz.tsx`
- Modify: `src/components/mission/mission-view.tsx` (render the quiz for a `recall` activity)
- Modify: `src/app/mission/page.tsx` (load due words through `getRepository()`)
- Test: `src/components/mission/recall-quiz.test.tsx`, `src/components/mission/mission-view.test.tsx`

**Interfaces:**
- Consumes: `recallTarget` (Task 2), `chooseReviewMode({ typedOnly })` (Task 3), server actions `reviewWord` (`src/app/actions/vocabulary.ts:25`) and `setActivityDone`.
- Produces: `RecallQuiz({ words: VocabularyItem[], target: number, today: DateKey, done: boolean, onReviewed(item, grade, mode): Promise<void>, onComplete(): void })`.

Behaviour (spec section 6, decisions 1, 2, 4):
- Queue = the first `target` due words of the session's language (most overdue first), fixed when the block opens.
- One typed attempt per word is a real review (`reviewWord` with its mode). A word graded "À revoir" is shown again once at the end, as practice only: no second `reviewWord` call.
- When every word of the first pass has an answer, `onComplete` ticks the `recall` activity. With no due word at opening, the block says « Aucun mot à revoir pour l'instant » and ticks itself.
- Once done, the block shows « Quiz terminé : N mots revus » and stays done.
- `mission/page.tsx` passes, per language, `dueToday(listVocabulary(), today, listVocabularyLists())` filtered by language.

- [ ] **Step 1: Write failing tests** (`recall-quiz.test.tsx`): renders a text input and no option buttons; typing the right word then validating calls `onReviewed` with a typed mode; after `target` answers `onComplete` is called once; a wrong word reappears at the end without a second `onReviewed`; `completes at once when nothing is due` (`words: []` → `onComplete` called, message shown). In `mission-view.test.tsx`: an old mission without `recall` renders as before.
- [ ] **Step 2: Run** `npx vitest run src/components/mission` — Expected: FAIL.
- [ ] **Step 3: Implement** the component, the mission-view branch and the page data.
- [ ] **Step 4: Run** `npx vitest run src/components` — Expected: PASS.
- [ ] **Step 5: Commit** `Mission : quiz de vocabulaire tapé dans la séance`.

### Task 6: Demanding instruction from B2

**Files:**
- Modify: `src/lib/generation/prompt.ts`, `src/lib/generation/template-generator.ts`
- Test: `src/lib/generation/prompt.test.ts`, `src/lib/generation/template-generator.test.ts`

**Interfaces:**
- Consumes: production level in the session request (Task 1).

From B2 (production level B2, C1, C2), the prompt asks for a task that makes the learner argue, nuance and react to the content (give and defend an opinion, compare, propose), not a summary. Template fallback at B2+: « En <langue>, donne ton avis argumenté sur « <titre> » : ce qui te convainc, ce qui te gêne, et ce que tu proposerais. » (spoken variant ends with « puis dis-le à voix haute »). Below B2, unchanged.

- [ ] **Step 1: Write failing tests:** prompt for a B2 session contains the argue/nuance instruction; A2 does not; template at B2 starts with « En » and contains « avis argumenté ».
- [ ] **Step 2: Run** `npx vitest run src/lib/generation` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same, plus `npm run feedback:eval` if it covers prompts offline — Expected: PASS.
- [ ] **Step 5: Commit** `Mission : consigne de production exigeante à partir de B2`.

### Task 7: Whole-lot verification

- [ ] **Step 1:** `npm run check` and `npm run build` — Expected: no error.
- [ ] **Step 2:** Local app (demo or local Supabase) at 390 px: a B2 Russian mission of 30 min shows the quiz first, the article, the questions, and a writing task of about 150 words; quiz accepts typed answers only; ticking completes the mission.
- [ ] **Step 3:** Update `docs/plans/product-features.md` with a dated "Lot 1" status line pointing to the spec.
- [ ] **Step 4: Commit** `Docs : état du lot 1 (mission en blocs)`, then deliver with the `livraison` skill at the Sensitive level.
