# Lot 3 — Oral enregistré, transcrit et corrigé — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On spoken days the learner records themself, the speech is transcribed by AssemblyAI (EU) and the transcript goes through the existing correction, so spoken mistakes are found and corrected.

**Architecture:** A client recorder (`MediaRecorder`) inside the existing `ProductionTask` (mode `spoken`). The audio is posted to a Node route handler that checks the session, consent and daily cap, streams it to AssemblyAI's EU endpoint, deletes the transcript there, logs the duration and returns the text. Nothing audio is stored by the app. The transcript becomes the production body (read-only, « Réenregistrer » to redo) and the existing `requestWritingFeedback` reviews it, told that it is a speech transcript.

**Tech Stack:** Next.js 16 route handler (Node runtime), MediaRecorder, Supabase Postgres + RLS + pgTAP, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-mission-quatre-competences-design.md` (Lot 3, provider decided 2026-12-17)

## Global Constraints

- Audio is never stored by the app (no bucket, no table, no log of content); AssemblyAI transcript deleted right after reading (`DELETE /v2/transcript/{id}`).
- Only `https://api.eu.assemblyai.com`. `ASSEMBLYAI_API_KEY` from env only, never sent to the client, never logged.
- Explicit consent before the first recording, stored on the profile; withdrawable in preferences.
- Caps: recording length by level (A1–A2 60 s, B1 120 s, B2+ 180 s); upload ≤ 4 MB; 6 transcriptions per user and day (learner's `today`).
- Fallback to the current « écrire puis dire » when: no `MediaRecorder`/microphone, consent refused, cap reached, provider error.
- The transcript is sent to correction as typed by the provider: the learner cannot edit it (only re-record).
- UI text in French, mobile first (390 px, buttons ≥ 44 px), no hard-coded language.
- Privacy policy (`/confidentialite`) updated: AssemblyAI as processor, EU, purpose, no audio kept, transcript kept as the production text.
- Additive migrations, applied alone on the hosted DB at delivery with the user's go-ahead (history out of sync, see lot 1).

## Review Focus

1. A request for another user's session, an old session, or a non-spoken session is refused before any provider call.
2. The cap is checked and the log row written server-side; a client cannot exceed it by calling the route directly.
3. iOS Safari records `audio/mp4`, Chrome `audio/webm`: the route accepts both and nothing else.
4. A provider timeout or error leaves no orphan transcript at AssemblyAI (delete in `finally` when an id exists) and shows the fallback.
5. Leaving the page while recording stops the microphone (tracks stopped, object URLs revoked).

---

### Task 1: Speech schema, consent and usage log (migration)

**Files:** Create `supabase/migrations/20261218000100_speech.sql`, `supabase/tests/database/speech.test.sql`, `src/lib/schemas/speech.ts`. Modify `src/lib/supabase/database.types.ts`, `src/lib/data/repository.ts`, `src/lib/data/supabase-repository.ts`, `src/lib/schemas/preferences.ts`, `src/app/actions/speech.ts` (+ test).

**Produces:**
- `profiles.speech_consent_at timestamptz null` (column grant update to `authenticated`).
- `public.speech_transcriptions(id uuid pk, user_id uuid fk auth.users on delete cascade, session_id uuid fk mission_sessions on delete set null, used_on date not null, seconds integer not null check (seconds between 0 and 600), created_at timestamptz default now())`, RLS: owner select + insert own rows; no update/delete.
- `SPEECH_LIMITS = { maxBytes: 4_000_000, perDay: 6, maxSeconds: { A1: 60, A2: 60, B1: 120, B2: 180, C1: 180, C2: 180 } }`, `SPEECH_MIME_TYPES = ["audio/mp4", "audio/webm", "audio/ogg"]`.
- `Preferences.speechConsent: boolean` (from `speech_consent_at is not null`, default false).
- Repository: `setSpeechConsent(consent: boolean)`, `countTranscriptionsOn(date)`, `logTranscription({ sessionId, usedOn, seconds })`. Action `setSpeechConsent(input: unknown)`.

- [ ] Failing tests: pgTAP (default null consent; owner sets consent; insert own log row; cannot read or insert another user's rows; seconds > 600 refused); action test (boolean only, demo refused).
- [ ] Implement, run `npx vitest run src/app/actions/speech.test.ts src/lib/data`, typecheck.
- [ ] Commit « Oral : accord, plafond et journal des transcriptions (migration) ».

### Task 2: AssemblyAI client

**Files:** Create `src/lib/speech/assemblyai.ts`, `src/lib/speech/assemblyai.test.ts`.

**Produces:** `transcribe(audio: Blob, language: Language, deps: { apiKey: string; fetch?: typeof fetch; pollMs?: number; timeoutMs?: number }): Promise<{ text: string; seconds: number }>` — `POST /v2/upload` (raw bytes) → `POST /v2/transcript` `{ audio_url, language_code, disfluencies: true, punctuate: true }` → poll `GET /v2/transcript/{id}` until `completed` | `error` → `DELETE /v2/transcript/{id}` in `finally`. Throws `SpeechUnavailableError` on error/timeout (default 45 s). Language mapping by registry code (`zh` → `zh`, others as is; verify each of the 19 against AssemblyAI's list at implementation and record unsupported ones in `SPEECH_UNSUPPORTED_LANGUAGES`, which fall back to « écrire puis dire »).

- [ ] Failing tests with a fake `fetch`: happy path calls the EU host in order and returns `text` + rounded `audio_duration`; `status: "error"` throws and still deletes; timeout throws and deletes; the key is only in the `authorization` header.
- [ ] Implement, tests pass. Commit « Oral : client de transcription AssemblyAI (UE) ».

### Task 3: Transcription route

**Files:** Create `src/app/api/transcribe/route.ts`, `src/app/api/transcribe/handler.ts` (+ `handler.test.ts`), following `src/app/api/health` (pure handler + thin route).

**Produces:** `POST /api/transcribe` multipart `{ audio: File, sessionId: string }` → `200 { text }` | `4xx/5xx { error }` (French message). Order: signed-in user → consent → session is the user's, mode `spoken`, date today or yesterday → language supported → MIME in `SPEECH_MIME_TYPES` and size ≤ `maxBytes` → `countTranscriptionsOn(today) < perDay` → `transcribe` → `logTranscription` (also logged on provider failure with `seconds: 0`, so failures count) → text. `export const runtime = "nodejs"`, `maxDuration = 60`.

- [ ] Failing handler tests for each refusal (no provider call), the cap, both MIME types, success.
- [ ] Implement; check route conventions in `node_modules/next/dist/docs/` (route handlers, `request.formData()`). Commit « Oral : route de transcription ».

### Task 4: Recorder in the production task

**Files:** Create `src/components/mission/voice-recorder.tsx` (+ test), `src/components/mission/speech-consent.tsx`. Modify `src/components/mission/production-task.tsx` (+ test), `src/components/mission/mission-view.tsx`.

**Produces:** `VoiceRecorder({ maxSeconds, onRecorded(blob: Blob) })`: states idle → recording (timer, auto-stop at `maxSeconds`) → recorded (local playback, « Réenregistrer », « Envoyer »); picks the first supported MIME (`MediaRecorder.isTypeSupported`); stops tracks and revokes URLs on unmount. In `ProductionTask` (mode `spoken`, persist, recorder supported, language supported): « Parler » tab next to « Écrire puis dire »; first use shows `SpeechConsent` (what is sent, to whom, that audio is not kept; « J'accepte » / « Plutôt écrire »); after « Envoyer » posts to `/api/transcribe`, fills the production body with the transcript (read-only, label « Ce que tu as dit »), saves it, then the existing « Demander une correction » works. Errors show the message and keep « Écrire puis dire » available.

- [ ] Failing tests (jsdom, `MediaRecorder` and `getUserMedia` faked): consent shown once and saved; no consent → no `getUserMedia`; auto-stop at max; unmount stops tracks; transcript fills the read-only body; route error shows the fallback; no recorder support → only « Écrire puis dire ».
- [ ] Implement. Commit « Oral : enregistrement dans la production du jour ».

### Task 5: Correction told it is speech

**Files:** Modify `src/lib/generation/writing-feedback-prompt.ts`, `src/lib/generation/writing-feedback-service.ts`, `src/app/actions/mission.ts`, `src/lib/schemas/writing-feedback.ts` (+ tests).

**Produces:** `requestWritingFeedback` input gains `fromSpeech?: boolean`, passed to the prompt: « the text is an automatic transcript of the learner's speech: ignore punctuation, capitalisation and hesitation markers; correct grammar, vocabulary and word choice as spoken » (bump `PROMPT_VERSION`).

- [ ] Failing prompt test, implement, commit « Oral : la correction sait que le texte est une transcription ».

### Task 6: Consent withdrawal and privacy policy

**Files:** Modify `src/components/preferences/preferences-form.tsx` (+ test) — a « Production orale enregistrée » toggle calling `setSpeechConsent`; `src/app/confidentialite/page.tsx` — AssemblyAI (EU), purpose, no audio kept, transcript kept as production text, withdrawal.

- [ ] Test the toggle; update the page; commit « Oral : retrait de l'accord et politique de confidentialité ».

### Task 7: Verification and delivery (Sensitive)

- [ ] Full checks; review (Opus) and tester; PR to `dev` with the human gate.
- [ ] Before merge: the user adds `ASSEMBLYAI_API_KEY` in Vercel (Preview and Production) and tests on their iPhone on the preview deployment, saying a few Russian sentences with deliberate mistakes; we check the transcript keeps them.
- [ ] At delivery: apply `20261218000100_speech.sql` alone on the hosted DB with the user's go-ahead, then promote.
