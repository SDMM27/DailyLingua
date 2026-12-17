# Lot 2 — « Pour aller plus loin » et musique — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Under the mission, a « Pour aller plus loin » block with more contents at the learner's level, the reviews still due, and a daily music playlist per language built from a verified in-house catalogue.

**Architecture:** Pure music domain (styles, catalogue schema, deterministic daily pick) in `src/lib/schemas` / `src/lib/domain`; catalogue as JSON per language in `src/lib/content/music/`, filled by a curation script using the YouTube Data API and checked by a key-less oEmbed script. Styles live in a new `profiles.music_styles` column written by its own server action (the `save_preferences` RPC is not touched). The mission page renders the block's contents server-side and passes them to `MissionView`, which shows the block discreetly before completion and prominently after.

**Tech Stack:** Next.js 16 (App Router, server actions), TypeScript, Zod, Vitest + Testing Library, Supabase Postgres + pgTAP, tsx scripts.

**Spec:** `docs/superpowers/specs/2026-12-16-mission-quatre-competences-design.md` (Lot 2, decided 2026-12-17)

## Global Constraints

- `src/lib/domain` and `src/lib/schemas` import nothing from Next.js/React.
- No hard-coded language: languages come from `src/lib/domain/languages.ts`; colours via `languageStyle()`.
- UI text in French; code comments in English; commits and PR in French.
- Nothing is requested from YouTube before the learner taps play (no thumbnail, no iframe).
- No lyrics, no CEFR level on songs; YouTube only.
- Never a video id in the catalogue that the curation script did not resolve and verify.
- `YOUTUBE_API_KEY` is read from `.env.local` only, never committed, never printed.
- Additive migration; existing rows get `music_styles = '{}'`.
- Mobile first: check at 390 px, inputs ≥ 16 px, no horizontal scroll.
- Before finishing: `npm run typecheck`, `npx eslint src scripts`, `npx vitest run`, `npm run build`.

## Review Focus

1. Day boundary: the playlist changes with the learner's mission date (`today` in their time zone), never with UTC midnight.
2. A chosen style with no song in a language falls back to another chosen style, then to any style of that language; a language with no catalogue shows no music card at all (no empty card).
3. Demo mode (`persist=false`): picking styles works in local state and never calls the server action.
4. A failed save of styles reverts the selection and shows an error, as the other mission actions do.
5. The playlist passed to the player holds at most 10 videos and the first is the « chanson du jour ».

---

### Task 1: Music domain

**Files:**
- Create: `src/lib/schemas/music.ts`, `src/lib/domain/music.ts`, `src/lib/domain/music.test.ts`
- Modify: `src/lib/content/youtube.ts` (+ `youtube.test.ts`), `src/lib/domain/labels.ts`

**Interfaces:**
- Produces:
  - `MUSIC_STYLES = ["pop", "rock", "rap", "electro", "acoustique"] as const`, `musicStyleSchema`, `type MusicStyle`
  - `musicTrackSchema = z.object({ language: languageSchema, style: musicStyleSchema, artist: z.string().min(1), title: z.string().min(1), videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/), channel: z.string().min(1) })`, `type MusicTrack`
  - `PLAYLIST_SIZE = 10`
  - `musicOfTheDay(tracks: readonly MusicTrack[], language: Language, styles: readonly MusicStyle[], date: DateKey): { style: MusicStyle; tracks: MusicTrack[] } | null`
  - `youtubePlaylistEmbedUrl(ids: readonly string[], language: Language): string`
  - `MUSIC_STYLE_LABELS: Record<MusicStyle, string>` = Pop, Rock, Rap / hip-hop, Électro, Acoustique / folk

- [ ] **Step 1: Failing tests** in `music.test.ts`:
  - same `(language, styles, date)` → same result; another date can change the style or order;
  - only tracks of that language; first chosen style present for the day is used;
  - chosen styles all absent for the language → a style the language has; no tracks for the language → `null`;
  - empty `styles` → treated as all styles;
  - at most `PLAYLIST_SIZE` tracks, no duplicate `videoId`.
  - `youtube.test.ts`: `youtubePlaylistEmbedUrl(["a","b","c"], "ru")` starts with `https://www.youtube-nocookie.com/embed/a?` and has `playlist=b,c` plus the params of `youtubeEmbedUrl`.
- [ ] **Step 2:** `npx vitest run src/lib/domain/music.test.ts src/lib/content/youtube.test.ts` → FAIL (missing modules).
- [ ] **Step 3: Implement.** Seeded shuffle from a string hash of `` `${language}:${date}` `` (reuse an existing seeded helper if the codebase has one, otherwise a small FNV-1a + mulberry32 in `music.ts`). Style of the day = seeded pick among the chosen styles the language has.
- [ ] **Step 4:** same command → PASS.
- [ ] **Step 5: Commit** « Musique : styles, catalogue et playlist du jour (domaine) ».

### Task 2: Catalogue, curation and check scripts

**Files:**
- Create: `src/lib/content/music-catalog.ts`, `src/lib/content/music-catalog.test.ts`, `src/lib/content/music/` (one `<lang>.json` per covered language, start empty `[]` for none), `src/lib/content/music-resolve.ts`, `src/lib/content/music-resolve.test.ts`, `scripts/music-resolve.mts`, `scripts/music-check.mts`, `scripts/music-candidates/README.md`
- Modify: `package.json` (scripts `music:resolve`, `music:check`)

**Interfaces:**
- Consumes: `musicTrackSchema`, `MUSIC_STYLES` (Task 1).
- Produces:
  - `MUSIC_CATALOG: readonly MusicTrack[]` (parsed from every `music/*.json` with `musicTrackSchema.array()`)
  - `pickOfficialVideo(results: { videoId: string; channelTitle: string; title: string }[], artist: string): { videoId: string; channel: string } | null` — first result whose channel (case- and accent-insensitive) equals the artist, or `<artist> - Topic`, or contains `VEVO` and the artist; else `null`.

- [ ] **Step 1: Failing tests.** `music-catalog.test.ts`: every entry parses, `videoId` unique, language is in the registry. `music-resolve.test.ts`: artist channel wins over a fan upload listed first; `- Topic` accepted; `ArtistVEVO` accepted; unrelated channels → `null`; accents/case ignored (`Земфира` vs `земфира`).
- [ ] **Step 2:** `npx vitest run src/lib/content/music-catalog.test.ts src/lib/content/music-resolve.test.ts` → FAIL.
- [ ] **Step 3: Implement.**
  - `music-resolve.mts --language ru`: reads `scripts/music-candidates/<lang>.json` (`[{ style, artist, title }]`), skips songs already in the catalogue, for each calls `search.list` (`part=snippet`, `type=video`, `videoCategoryId=10`, `maxResults=5`, `q="<artist> <title>"`), applies `pickOfficialVideo`, then `videos.list?part=status` and keeps only `status.embeddable`; appends verified tracks to `src/lib/content/music/<lang>.json`; prints a table of kept / rejected with the reason; stops cleanly on `quotaExceeded`. Fails fast if `YOUTUBE_API_KEY` is missing.
  - `music-check.mts`: for each catalogue track, `GET https://www.youtube.com/oembed?url=<watch url>&format=json`; 200 = ok, 401 = no longer embeddable, 404 = removed; exits 1 if any is not ok.
- [ ] **Step 4:** tests PASS; `npm run music:check` → 0 tracks, exit 0.
- [ ] **Step 5: Commit** « Musique : catalogue vérifié et scripts de curation ».

### Task 3: Music styles saved on the profile

**Files:**
- Create: `supabase/migrations/20261217000100_music_styles.sql`, `supabase/tests/database/music_styles.test.sql`, `src/app/actions/music.ts`, `src/app/actions/music.test.ts`
- Modify: `src/lib/schemas/preferences.ts`, `src/lib/data/repository.ts` (interface + demo repo), `src/lib/data/supabase-repository.ts`

**Interfaces:**
- Consumes: `musicStyleSchema`.
- Produces: `Preferences.musicStyles: MusicStyle[]` (`.default([])`); `Repository.saveMusicStyles(styles: MusicStyle[]): Promise<void>` (demo: read-only error like `savePreferences`); server action `saveMusicStyles(styles: unknown): Promise<{ ok: true } | { ok: false; error: string }>`.

- [ ] **Step 1: Failing tests.**
  - pgTAP: column exists with default `'{}'`; `update … set music_styles = '{jazz}'` throws `23514`; an authenticated user updates their own `music_styles`; `save_preferences` leaves `music_styles` unchanged.
  - `music.test.ts` (action, repository mocked like `preferences.test.ts`): valid list saved; unknown style or duplicates → `ok:false` without calling the repository.
  - `supabase-repository.preferences.test.ts`: `music_styles` mapped to `musicStyles`; missing → `[]`.
- [ ] **Step 2:** `npx vitest run src/app/actions/music.test.ts src/lib/data/supabase-repository.preferences.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Migration: `add column music_styles text[] not null default '{}'`, check `music_styles <@ array['pop','rock','rap','electro','acoustique']::text[]`, `grant update (music_styles) on public.profiles to authenticated` (the owner-update policy already exists). Repository: `update({ music_styles }).eq("id", userId)`. Action: Zod `z.array(musicStyleSchema).max(5).refine(unique)`, `revalidatePath("/mission")`.
- [ ] **Step 4:** tests PASS (pgTAP runs in CI: no local Docker).
- [ ] **Step 5: Commit** « Musique : styles enregistrés sur le profil (migration) ».

### Task 4: Music card and « Pour aller plus loin » block

**Files:**
- Create: `src/components/mission/music-card.tsx`, `src/components/mission/further-block.tsx`, `src/components/mission/further-block.test.tsx`
- Modify: `src/components/reading/youtube-player.tsx` (optional `playlist?: string[]`), `src/components/mission/mission-view.tsx`

**Interfaces:**
- Consumes: `musicOfTheDay`, `MUSIC_CATALOG`, `youtubePlaylistEmbedUrl`, `MUSIC_STYLE_LABELS`, `saveMusicStyles`.
- Produces:
  - `FurtherBlock({ finished, languages, contents, reviewsLeft, musicStyles, today, persist })` where `contents: Partial<Record<Language, ReactNode>>`, `reviewsLeft: Partial<Record<Language, number>>`.
  - `MissionView` gains props `furtherContents`, `reviewsLeft`, `musicStyles` (all optional; absent = no block).

- [ ] **Step 1: Failing tests** (`// @vitest-environment jsdom`, `afterEach(cleanup)`, action mocked):
  - not finished → a closed disclosure « Pour aller plus loin »; finished → open, with « Mission terminée » eyebrow;
  - per language: the contents node, « N mots encore à revoir » linking to `/vocabulaire` (hidden at 0), the music card;
  - no styles saved → style chips; choosing and saving calls `saveMusicStyles` once; on `ok:false` the chips revert and an alert shows; `persist=false` never calls it;
  - styles saved → artist and title of the first track as « Chanson du jour », a play button, **no iframe** before the click; after the click the iframe `src` has `playlist=` with the other ids;
  - language without catalogue → no music card.
- [ ] **Step 2:** `npx vitest run src/components/mission/further-block.test.tsx` → FAIL.
- [ ] **Step 3: Implement.** Styles state is lifted in `FurtherBlock` (one list for every language). « Changer mes styles » reopens the chips. Rendered in `MissionView` after the sessions, receiving its `finished`.
- [ ] **Step 4:** PASS, plus `npx vitest run src/components/mission` still green.
- [ ] **Step 5: Commit** « Mission : bloc Pour aller plus loin avec la musique du jour ».

### Task 5: Mission page wiring

**Files:**
- Modify: `src/app/mission/page.tsx`, `src/lib/data/mock/` only if the demo needs a catalogue language.

- [ ] **Step 1:** Load vocabulary for every mission (not only with a quiz). Per session language: `reviewsLeft = max(0, due - recallTarget of that session's recall activity (0 if none))`; `contents` = `repo.listContents([language], 4, { levels: wantedLevels(goal.level, preferences.difficulty) })` minus the mission's own content ids, first 3, rendered as `<ContentItem>` server-side; pass `preferences.musicStyles` and `today`.
- [ ] **Step 2:** `npm run typecheck` and `npx vitest run src/app src/components/mission` → PASS.
- [ ] **Step 3: Commit** « Mission : données du bloc Pour aller plus loin ».

### Task 6: Starting catalogue (needs the user's `YOUTUBE_API_KEY`)

- [ ] **Step 1:** Write `scripts/music-candidates/<lang>.json` for the user's languages first (Russian first): 5 styles × ~8 well-known songs by artists singing in that language, original language only.
- [ ] **Step 2:** `npm run music:resolve -- --language <lang>` per language; read the rejected list; replace rejected candidates once.
- [ ] **Step 3:** `npm run music:check` → exit 0; `npx vitest run src/lib/content/music-catalog.test.ts` → PASS.
- [ ] **Step 4: Commit** « Musique : catalogue de départ (<langues>) ».

### Task 7: Verification and delivery (Sensitive: migration)

- [ ] Full checks (Global Constraints), diff re-read, delivery via `livraison` at Sensitive level; at deploy time the migration is applied alone on the hosted DB with the user's go-ahead (`supabase db query --linked -f …`, then `supabase migration repair --status applied 20261217000100`).
