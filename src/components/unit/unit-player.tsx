"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { recordUnitStep, submitUnitTest } from "@/app/actions/units";
import { callAction } from "@/components/app-update/call-action";
import { EpisodePlayer, type EpisodeScore } from "@/components/episode/episode-player";
import { Settling } from "@/components/episode/settling";
import { Stage } from "@/components/episode/stage";
import { ArrowLeftIcon, CloseIcon } from "@/components/icons";
import { accentVars } from "@/components/ui/language-style";
import { CafeScene, UnitScene } from "@/components/voyage/scenes";
import { firstOpenStep, flatSteps, segmentLine, stepItems, stepValidated, unitStarted, type UnitAttempt } from "@/lib/domain/units";
import { languageInfo } from "@/lib/domain/languages";
import { unbroken, type Episode } from "@/lib/episodes";
import type { Gloss, SituationUnit, Unit, UnitItem, UnitProgress, UnitStep } from "@/lib/schemas/unit";
import { ExerciseRunner } from "./exercise-runner";
import { ClipButton, PRIMARY_BUTTON, SECONDARY_BUTTON, useClip } from "./item-view";
import { PinyinContext, PinyinLine } from "./pinyin-context";
import { Celebration } from "./celebration";
import { pathHref } from "@/components/mission/quest-frame";

const STEP_LABELS: Record<UnitStep, string> = {
  dialogue: "Dialogue",
  key_phrases: "Phrases clés",
  grammar: "Grammaire",
  exercises: "Exercices",
  conversation: "Conversation",
  test: "Test final",
};

/** Key phrases recalled at the end of a lesson. */
const PHRASES_PER_LESSON = 3;

type TestResult = { score: number; total: number; passed: boolean; missed: string[]; wordsAdded: number };

/** A unit a bilan draws questions from, to point at it when they are missed. */
export type BilanSource = { id: string; number: number; title: string };

/** A beginner path unit from its entry screen to its result (ported from the rewrite's `UnitFlow`). */
export function UnitPlayer({
  unit,
  episode = null,
  number,
  progress,
  persist,
  sources = [],
  pronunciation = {},
  pinyin,
  streak = null,
}: {
  unit: Unit;
  /** The first lesson told as a played scene, when the unit has one. */
  episode?: Episode | null;
  /** Shown as « unité N » (`unitNumber`). */
  number: number;
  progress: UnitProgress | null;
  persist: boolean;
  /** For a bilan: the units its questions come from. */
  sources?: BilanSource[];
  /** How a dialogue line or key phrase sounds in French-friendly Latin letters, by its text. */
  pronunciation?: Record<string, string>;
  /** A language written with characters: `pronunciation` is then pinyin (switch « Pinyin », shown from the start or not). */
  pinyin?: { shownByDefault: boolean };
  /** Days in a row once today is counted; null when the learner hides it or nothing is saved. */
  streak?: number | null;
}) {
  const bilan = unit.kind === "assessment";
  const steps = useMemo(() => flatSteps(unit), [unit]);
  const [screen, setScreen] = useState<"intro" | "episode" | "step" | "lesson" | "result">("intro");
  const [index, setIndex] = useState(() => firstOpenStep(unit, progress));
  const [phase, setPhase] = useState<"info" | "items">("info");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);
  const [testRun, setTestRun] = useState(0);
  // The « Prononciation » (or « Pinyin ») switch is shared by the dialogue and, for pinyin, the exercises.
  const [spoken, setSpoken] = useState(pinyin ? pinyin.shownByDefault : Object.keys(pronunciation).length > 0);
  const [pending, startTransition] = useTransition();
  const attempts = useRef<UnitAttempt[]>([]);
  // Steps validated once: playing them again, below their threshold, takes nothing back.
  const validatedOnce = useRef(new Set(Object.keys(progress?.steps ?? {})));
  /** Set while the end of the episode is shown. */
  const [episodeScore, setEpisodeScore] = useState<EpisodeScore | null>(null);
  // Steps played below their threshold: they are not recorded and will come back.
  const [toRedo, setToRedo] = useState<ReadonlySet<string>>(new Set());
  const current = steps[index]!;
  const items = stepItems(unit, current.lesson, current.step);
  // The episode stands for the whole first lesson.
  const inEpisode = episode !== null && current.lesson === "l1";

  // Every step is its own screen: it starts at the top.
  // (Braces: recent browsers return a promise from scrollTo, which React would take for a clean-up.)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, index, phase]);

  function goTo(next: number) {
    setIndex(next);
    setPhase("info");
    attempts.current = [];
  }

  /** The previous screen of the lesson; the presentation of the unit before the first one. */
  function goBack() {
    attempts.current = [];
    if (phase === "items" && hasInfo(current.step)) return setPhase("info");
    const previous = steps[index - 1];
    if (!previous || previous.lesson !== current.lesson) return setScreen("intro");
    goTo(index - 1);
  }

  function completeEpisode(score: EpisodeScore) {
    setEpisodeScore(score);
    // Replayed later on, it leaves the learner where they were.
    if (inEpisode) goTo(steps.findIndex((step) => step.lesson !== "l1"));
    setScreen("lesson");
    if (persist) saveEpisode();
  }

  function saveEpisode() {
    // One after the other: each save reads the progress, then writes it.
    startTransition(async () => {
      for (const { lesson, step } of steps) {
        if (lesson !== "l1") break;
        const saved = await callAction(() => recordUnitStep({ unitId: unit.id, lesson, step }));
        if (!saved.ok) return setSaveError(`Ta leçon n’est pas enregistrée : ${saved.error}`);
      }
      setSaveError(null);
    });
  }

  function completeStep() {
    const validated = current.step === "test" || stepValidated(unit, current.lesson, current.step, attempts.current);
    if (validated) validatedOnce.current.add(current.key);
    const kept = validatedOnce.current.has(current.key);
    setToRedo((keys) => {
      const next = new Set(keys);
      if (kept) next.delete(current.key);
      else next.add(current.key);
      return next;
    });
    if (current.step !== "test" && persist && validated) {
      const { lesson, step } = current;
      recordUnitStep({ unitId: unit.id, lesson, step }).then((saved) => setSaveError(saved.ok ? null : saved.error));
    }
    const next = steps[index + 1];
    if (!next) return;
    goTo(index + 1);
    // A lesson is a session: it ends on what was learned, and the learner may stop there.
    if (next.lesson !== current.lesson) setScreen("lesson");
  }

  function finishTest(answers: { itemId: string; answer: string }[]) {
    startTransition(async () => {
      if (!persist) {
        setSaveError("Mode démonstration : le test n’est pas enregistré.");
        return;
      }
      const saved = await submitUnitTest({ unitId: unit.id, answers });
      if (!saved.ok) {
        setSaveError(saved.error);
        return;
      }
      const { score, total, passed, missed, wordsAdded } = saved.data;
      setResult({ score, total, passed, missed, wordsAdded });
      setScreen("result");
    });
  }

  if (episode && screen === "episode" && unit.kind === "situation") {
    return <EpisodePlayer unit={unit} episode={episode} onLeave={() => setScreen("intro")} onDone={completeEpisode} />;
  }

  if (screen === "intro") {
    return (
      <div className="voyage space-y-7" style={accentVars(unit.language)}>
        <div className="relative -mx-4 -mt-6 overflow-hidden sm:mx-0 sm:mt-0 sm:rounded-3xl">
          {episode ? (
            <div className="relative h-56">
              <Stage episode={episode} position={0} mood="calm" />
            </div>
          ) : (
            <UnitScene unitId={unit.id} number={number} />
          )}
          <div className="absolute top-3 left-3 rounded-full bg-paper">
            <Close />
          </div>
        </div>
        <header>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{bilan ? "Parcours · fin du niveau A1" : `Parcours · unité ${number}`}</p>
          <h1 className="mt-2 font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight">{episode?.title ?? unit.title.fr}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{episode?.hook ?? unit.situation.fr}</p>
        </header>
        <section aria-labelledby="can-do" className="space-y-2">
          <h2 id="can-do" className="font-semibold">{bilan ? "Ce bilan vérifie que :" : "À la fin, tu pourras :"}</h2>
          <ul className="space-y-1.5 text-[15px]">
            {unit.canDo.map((entry) => (
              <li key={entry.id} className="flex gap-2">
                <span aria-hidden="true">✓</span>
                {entry.text.fr}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            {inEpisode ? `Un épisode de ${episode.beats.length} questions, puis deux leçons.` : `Environ ${unit.minutes} minutes, `}
            {inEpisode ? "" : bilan ? "10 questions. Tu peux le repasser autant que tu veux." : "en trois leçons."}
          </p>
        </section>
        <div className="space-y-3">
          <button type="button" className={PRIMARY_BUTTON} onClick={() => setScreen(inEpisode ? "episode" : "step")}>
            {inEpisode ? "Jouer l’épisode" : bilan ? (progress?.passedAt ? "Repasser le bilan" : "Commencer le bilan") : unitStarted(unit, progress) ? "Reprendre" : "Commencer"}
          </button>
          {episode && !inEpisode && (
            <button type="button" className={SECONDARY_BUTTON} onClick={() => setScreen("episode")}>
              Rejouer l’épisode
            </button>
          )}
          {!bilan && (
          <button
            type="button"
            className={SECONDARY_BUTTON}
            onClick={() => {
              goTo(steps.findIndex((step) => step.step === "test"));
              setScreen("step");
            }}
          >
            Je connais déjà : passer le test
          </button>
          )}
        </div>
      </div>
    );
  }

  if (screen === "lesson" && !bilan) {
    // `index` is already on the first step of the next lesson.
    const played = episode && episodeScore ? { episode, score: episodeScore } : null;
    const finished = played ? 1 : Number(current.lesson.slice(1)) - 1;
    const phrases = unit.keyPhrases.slice((finished - 1) * PHRASES_PER_LESSON, finished * PHRASES_PER_LESSON);
    return (
      <Settling className="voyage space-y-6" style={accentVars(unit.language)}>
        {played ? (
          <Celebration
            eyebrow={`${played.score.first} sur ${played.score.total} du premier coup`}
            title={played.episode.ending}
            streak={streak}
            picture={
              <div className="relative -mx-5 h-60">
                <Stage episode={played.episode} position={1} mood="happy" cast={played.episode.beats.at(-1)!.cast} />
              </div>
            }
          />
        ) : (
          <Celebration eyebrow={unit.title.fr} title={`Leçon ${finished} terminée !`} streak={streak} />
        )}
        {played && <p className="text-center text-[17px] text-balance">{played.episode.next}</p>}
        {saveError && (
          <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm">
            {saveError}
          </p>
        )}
        {saveError && played && (
          <button type="button" className={SECONDARY_BUTTON} disabled={pending} onClick={saveEpisode}>
            {pending ? "Enregistrement…" : "Réessayer d’enregistrer"}
          </button>
        )}
        {steps.some((step) => step.lesson === `l${finished}` && toRedo.has(step.key)) && (
          <p className="rounded-2xl bg-tint px-4 py-3 text-sm">
            Une étape t’a résisté. Tu la retrouveras en reprenant l’unité.
          </p>
        )}
        <section>
          <h2 className="font-serif text-xl font-semibold">À garder en tête</h2>
          <ul className="mt-1">
            {phrases.map((phrase) => (
              <li key={phrase.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                <span className="min-w-0 flex-1">
                  <span lang={unit.language} className="block font-serif text-[17px]">
                    {phrase.text}
                  </span>
                  <span className="block text-sm text-ink-soft">{phrase.translation.fr}</span>
                </span>
                <ClipButton path={phrase.audio} label={`Écouter : ${phrase.text}`} />
              </li>
            ))}
          </ul>
        </section>
        {played && (
          <details className="rounded-3xl border border-line bg-surface p-5">
            <summary className="min-h-7 cursor-pointer font-semibold">Relire la scène, mot à mot</summary>
            <div className="mt-4">
              <DialogueView
                heading="h2"
                unit={unit}
                pronunciation={pronunciation}
                spoken={spoken}
                onSpokenChange={setSpoken}
                label={pinyin ? "Pinyin" : "Prononciation"}
              />
            </div>
          </details>
        )}
        <div className="space-y-3">
          <button
            type="button"
            className={PRIMARY_BUTTON}
            onClick={() => {
              setEpisodeScore(null);
              setScreen("step");
            }}
          >
            Leçon suivante
          </button>
          <Link href="/" className={SECONDARY_BUTTON}>
            M’arrêter là pour aujourd’hui
          </Link>
        </div>
      </Settling>
    );
  }

  if (screen === "result" && result) {
    return (
      <div className="voyage space-y-6" style={accentVars(unit.language)}>
        {result.passed ? (
          <Celebration eyebrow={unit.title.fr} title={bilan ? "Niveau A1 confirmé !" : "Unité réussie !"} streak={streak} />
        ) : (
          <>
            <p className="text-sm font-semibold text-ink-soft">{unit.title.fr}</p>
            <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight">{bilan ? "Pas encore" : "Presque !"}</h1>
          </>
        )}
        <p className="text-lg">
          {result.score} / {result.total} {bilan ? "au bilan" : "au test"} {result.passed ? "" : `(il en faut 8 pour ${bilan ? "confirmer le niveau" : "valider"})`}
        </p>
        {!bilan && result.passed && (
          <section className="space-y-2">
            <h2 className="font-serif text-xl font-semibold">Ce que tu sais faire maintenant</h2>
            <ul className="space-y-1.5 text-[17px]">
              {unit.canDo.map((entry) => (
                <li key={entry.id} className="flex gap-2">
                  <span aria-hidden="true">✓</span>
                  {entry.text.fr}
                </li>
              ))}
            </ul>
          </section>
        )}
        {bilan && result.passed && (
          <p className="rounded-3xl border border-line bg-surface p-5 text-[15px]">
            Tu as terminé le parcours débutant. Tes quêtes te proposent maintenant de vrais contenus dans la langue.
          </p>
        )}
        {bilan && !result.passed && missedSources(result.missed, unit, sources).length > 0 && (
          <section className="space-y-2">
            <h2 className="font-semibold">Les unités à revoir</h2>
            <ul className="space-y-2">
              {missedSources(result.missed, unit, sources).map((source) => (
                <li key={source.id}>
                  <Link
                    href={`/parcours/${unit.language}/${source.id}`}
                    className="flex min-h-11 items-center rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] font-medium"
                  >
                    Unité {source.number} · {source.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {result.passed && result.wordsAdded > 0 && (
          <p className="rounded-3xl border border-line bg-surface p-5 text-[15px]">
            {result.wordsAdded} mots de l’unité sont entrés dans <Link href="/vocabulaire" className="font-semibold underline">Mes mots</Link> : tu les
            reverras dans tes révisions.
          </p>
        )}
        {result.missed.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-semibold">À revoir</h2>
            <ul className="space-y-1.5 text-[15px]">
              {result.missed.map((id) => {
                const item = unit.items.find((entry) => entry.id === id);
                return item ? <MissedLine key={id} item={item} language={unit.language} /> : null;
              })}
            </ul>
          </section>
        )}
        <div className="space-y-3">
          {!result.passed && (
            <button
              type="button"
              className={PRIMARY_BUTTON}
              onClick={() => {
                setTestRun((run) => run + 1);
                setScreen("step");
              }}
            >
              {bilan ? "Repasser le bilan" : "Repasser le test"}
            </button>
          )}
          <Link href={pathHref(unit.language, result.passed)} className={result.passed ? PRIMARY_BUTTON : SECONDARY_BUTTON}>
            {result.passed ? "Continuer mon chemin" : "Revenir au chemin"}
          </Link>
          {result.passed && <ShareButton text={shareText(unit)} />}
        </div>
      </div>
    );
  }

  const isTest = current.step === "test";
  const lessonSteps = steps.filter((step) => step.lesson === current.lesson);
  return (
    <div className="voyage space-y-6" style={accentVars(unit.language)}>
      <div>
        <div className="-mx-2 flex items-center gap-2">
          {/* The answers of a test are not given back: only the cross leaves it. */}
          {isTest ? (
            <span className="size-11 shrink-0" />
          ) : (
            <button type="button" aria-label="Étape précédente" onClick={goBack} className="grid size-11 shrink-0 place-items-center">
              <ArrowLeftIcon width={22} height={22} />
            </button>
          )}
          <LessonProgress total={lessonSteps.length} position={lessonSteps.indexOf(current)} />
          <Close />
        </div>
        <p className="mt-1 text-sm text-ink-soft">{bilan ? "Bilan A1" : `Leçon ${current.lesson.slice(1)} · ${STEP_LABELS[current.step]}`}</p>
      </div>
      {saveError && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm">
          {saveError}
        </p>
      )}

      {hasInfo(current.step) && phase === "info" ? (
        <>
          {current.step === "dialogue" && unit.id.endsWith("-cafe") && (
            <div className="-mx-4 overflow-hidden sm:mx-0 sm:rounded-3xl">
              <CafeScene height={170} />
            </div>
          )}
          {current.step === "dialogue" && !bilan && <DialogueView
              unit={unit}
              pronunciation={pronunciation}
              spoken={spoken}
              onSpokenChange={setSpoken}
              label={pinyin ? "Pinyin" : "Prononciation"}
            />}
          {current.step === "key_phrases" && !bilan && <KeyPhrases unit={unit} pronunciation={pinyin && !spoken ? {} : pronunciation} />}
          {current.step === "grammar" && !bilan && unit.grammar && (
            <section className="space-y-3">
              <h1 className="font-serif text-2xl font-semibold">Le point de grammaire</h1>
              <ul className="space-y-3 text-[15px] leading-relaxed">
                {unit.grammar.summary.fr.split("\n").map((line) => (
                  <li key={line} className="rounded-2xl border border-line bg-surface p-4">
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {current.step === "conversation" && !bilan && (
            <section className="space-y-2">
              <h1 className="font-serif text-2xl font-semibold">À toi de parler</h1>
              <p className="text-[15px] text-ink-soft">
                Tu joues {unit.dialogue.speakers.find((speaker) => speaker.id !== unit.dialogue.speakers[0]!.id)?.name}. Choisis ce que tu dis à chaque
                tour.
              </p>
            </section>
          )}
          <div className="sticky bottom-0 z-10 -mx-4 bg-paper/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button type="button" className={PRIMARY_BUTTON} onClick={() => (items.length > 0 ? setPhase("items") : completeStep())}>
              Continuer
            </button>
          </div>
        </>
      ) : (
        <>
          {isTest && (
            <div className="space-y-1">
              <h1 className="font-serif text-2xl font-semibold">{bilan ? "Bilan A1" : "Test final"}</h1>
              <p className="text-sm text-muted">
                10 questions, sans correction en cours de route. 8 bonnes réponses pour {bilan ? "confirmer ton niveau A1" : "valider l’unité"}.
              </p>
            </div>
          )}
          <PinyinContext.Provider value={pinyin ? { map: pronunciation, shown: spoken } : null}>
            {pinyin && (
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={spoken} onChange={(event) => setSpoken(event.target.checked)} className="size-5" />
                Pinyin
              </label>
            )}
            <ExerciseRunner
              key={`${current.key}:${testRun}`}
              items={items}
              language={unit.language}
              testMode={isTest}
              context={current.step === "conversation" && !bilan ? (item) => <ConversationContext unit={unit} item={item} /> : undefined}
              onAttempt={(attempt) => attempts.current.push(attempt)}
              onDone={completeStep}
              onSubmitTest={finishTest}
            />
          </PinyinContext.Provider>
          {pending && <p role="status" className="text-sm text-muted">Correction en cours…</p>}
        </>
      )}
    </div>
  );
}

/** Steps that present something before their exercises. */
const hasInfo = (step: UnitStep) => step !== "exercises" && step !== "test";

/** The units a bilan's missed questions come from, in path order. */
function missedSources(missed: readonly string[], unit: Unit, sources: readonly BilanSource[]): BilanSource[] {
  if (unit.kind !== "assessment") return [];
  const ids = new Set(missed.map((id) => unit.drawnFrom[id]));
  return sources.filter((source) => ids.has(source.id));
}

/** Leaves the lesson; every validated step is already saved. */
function Close() {
  return (
    <Link href="/" aria-label="Quitter la leçon" className="grid size-11 shrink-0 place-items-center rounded-full">
      <CloseIcon width={24} height={24} />
    </Link>
  );
}

/** One segment per step of the lesson: short enough to see the end of it. */
function LessonProgress({ total, position }: { total: number; position: number }) {
  return (
    <div role="progressbar" aria-label={`Étape ${position + 1} sur ${total}`} aria-valuemin={1} aria-valuemax={total} aria-valuenow={position + 1} className="flex flex-1 gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= position ? "bg-[var(--accent)]" : "bg-line"}`} />
      ))}
    </div>
  );
}

const shareText = (unit: Unit) => `Je viens de terminer « ${unit.title.fr} » en ${languageInfo(unit.language).nameFr.toLowerCase()} avec Daily Lingua.`;

const never = () => () => {};

/** Opens the phone's share sheet; absent where the browser has none. */
function ShareButton({ text }: { text: string }) {
  const available = useSyncExternalStore(never, () => typeof navigator.share === "function", () => false);
  if (!available) return null;
  return (
    // Closing the share sheet rejects the promise: nothing to report.
    <button type="button" className={SECONDARY_BUTTON} onClick={() => void navigator.share({ text }).catch(() => {})}>
      Partager ma réussite
    </button>
  );
}

function MissedLine({ item, language }: { item: UnitItem; language: string }) {
  const text = item.kind === "match" ? null : item.kind === "order" ? item.answer : item.kind === "cloze" ? `${item.before}${item.accept[0]}${item.after}` : null;
  return (
    <li className="rounded-2xl border border-line bg-surface p-3">
      {text && (
        <span lang={language} className="block font-semibold">
          {text}
        </span>
      )}
      <span className="text-sm text-ink-soft">{item.explain.fr}</span>
    </li>
  );
}

/** The dialogue line by line: each line plays, its words open their gloss; pronunciation and translation are switches. */
function DialogueView({
  heading: Heading = "h1",
  unit,
  pronunciation,
  spoken,
  onSpokenChange,
  label,
}: {
  heading?: "h1" | "h2";
  unit: SituationUnit;
  pronunciation: Record<string, string>;
  spoken: boolean;
  onSpokenChange(value: boolean): void;
  label: string;
}) {
  const [shown, setShown] = useState(1);
  const [translation, setTranslation] = useState(false);
  const canPronounce = Object.keys(pronunciation).length > 0;
  const [gloss, setGloss] = useState<Gloss | null>(null);
  const clip = useClip();
  const lines = unit.dialogue.lines;
  const speakers = new Map(unit.dialogue.speakers.map((speaker) => [speaker.id, speaker.name]));
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Heading className="font-serif text-2xl font-semibold" lang={unit.language}>
          {unit.dialogue.title}
        </Heading>
        <div className="flex flex-wrap justify-end gap-x-4">
          {canPronounce && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={spoken} onChange={(event) => onSpokenChange(event.target.checked)} className="size-5" />
              {label}
            </label>
          )}
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={translation} onChange={(event) => setTranslation(event.target.checked)} className="size-5" />
            Traduction
          </label>
        </div>
      </div>
      <p className="text-sm text-muted">Touche un mot souligné pour voir ce qu’il veut dire.</p>
      <ol className="space-y-3">
        {lines.slice(0, shown).map((line, position) => (
          <li key={line.id} className={`flex gap-3 ${position % 2 === 1 ? "flex-row-reverse text-end" : ""}`}>
            <div className="min-w-0 flex-1 rounded-2xl border border-line bg-surface p-3">
              <p className="text-xs font-semibold text-muted">{speakers.get(line.speaker)}</p>
              <p className="text-[17px] leading-relaxed" lang={unit.language}>
                {segmentLine(line.text, unit.dialogue.glosses).map((segment, i) =>
                  segment.gloss ? (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setGloss(segment.gloss!)}
                      className="underline decoration-dotted decoration-1 underline-offset-4"
                    >
                      {segment.text}
                    </button>
                  ) : (
                    <span key={i}>{segment.text}</span>
                  ),
                )}
              </p>
              {spoken && pronunciation[line.text] && <p className="mt-1 text-sm italic text-muted">{pronunciation[line.text]}</p>}
              {translation && <p className="mt-1 text-sm text-ink-soft">{unbroken(line.translation.fr)}</p>}
            </div>
            <button
              type="button"
              aria-label={`Écouter : ${line.text}`}
              disabled={!line.audio}
              onClick={() => line.audio && clip.play(line.audio)}
              className="grid size-11 shrink-0 place-items-center self-center rounded-full border border-line text-ink-soft"
            >
              ▶
            </button>
          </li>
        ))}
      </ol>
      {gloss && (
        <div role="dialog" aria-label={`Le mot ${gloss.form}`} className="sticky bottom-24 rounded-3xl border border-line bg-paper p-4 shadow-lg">
          <p className="font-semibold" lang={unit.language}>
            {gloss.form} {gloss.lemma !== gloss.form && <span className="text-sm font-normal text-muted">({gloss.lemma})</span>}
          </p>
          <p className="text-[15px]">{gloss.meaning.fr}</p>
          {gloss.note && <p className="mt-1 text-sm text-ink-soft">{gloss.note.fr}</p>}
          <button type="button" className="mt-2 min-h-11 text-sm font-semibold underline" onClick={() => setGloss(null)}>
            Fermer
          </button>
        </div>
      )}
      {shown < lines.length && (
        <button
          type="button"
          className={SECONDARY_BUTTON}
          onClick={() => {
            const next = lines[shown]!;
            if (next.audio) clip.play(next.audio);
            setShown(shown + 1);
          }}
        >
          Réplique suivante ({shown}/{lines.length})
        </button>
      )}
      {shown >= lines.length && unit.dialogue.audio && (
        <div className="flex items-center gap-3 text-sm">
          <ClipButton path={unit.dialogue.audio} label="Écouter tout le dialogue" /> Écouter tout le dialogue
        </div>
      )}
    </section>
  );
}

function KeyPhrases({ unit, pronunciation }: { unit: SituationUnit; pronunciation: Record<string, string> }) {
  return (
    <section className="space-y-3">
      <h1 className="font-serif text-2xl font-semibold">Phrases clés</h1>
      <ul className="space-y-2.5">
        {unit.keyPhrases.map((phrase) => (
          <li key={phrase.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
            <ClipButton path={phrase.audio} label={`Écouter : ${phrase.text}`} />
            <span className="min-w-0">
              <span className="block text-[17px] font-semibold" lang={unit.language}>
                {phrase.text}
              </span>
              {pronunciation[phrase.text] && <span className="block text-sm italic text-muted">{pronunciation[phrase.text]}</span>}
              <span className="text-sm text-ink-soft">{phrase.translation.fr}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The turns of the conversation up to the one the learner answers. */
function ConversationContext({ unit, item }: { unit: SituationUnit; item: UnitItem }) {
  const turns = unit.conversation.turns;
  const until = turns.findIndex((turn) => turn.itemId === item.id);
  const speakers = new Map(unit.dialogue.speakers.map((speaker) => [speaker.id, speaker.name]));
  return (
    <ol className="space-y-2">
      {turns.slice(0, Math.max(0, until)).map((turn) => (
        <li key={turn.id} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-3">
          <ClipButton path={turn.audio} label={`Écouter : ${turn.text}`} />
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-muted">{speakers.get(turn.speaker)}</span>
            <span lang={unit.language} className="text-[16px]">
              {turn.text}
            </span>
            <PinyinLine text={turn.text} />
          </span>
        </li>
      ))}
    </ol>
  );
}
