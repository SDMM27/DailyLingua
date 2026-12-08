"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { recordUnitStep, submitUnitTest } from "@/app/actions/units";
import { ProgressBar } from "@/components/ui/primitives";
import { firstOpenStep, flatSteps, segmentLine, stepItems, stepValidated, unitStarted, type UnitAttempt } from "@/lib/domain/units";
import type { Gloss, SituationUnit, Unit, UnitItem, UnitProgress, UnitStep } from "@/lib/schemas/unit";
import { ExerciseRunner } from "./exercise-runner";
import { ClipButton, PRIMARY_BUTTON, SECONDARY_BUTTON, useClip } from "./item-view";
import { PinyinContext, PinyinLine } from "./pinyin-context";

const STEP_LABELS: Record<UnitStep, string> = {
  dialogue: "Dialogue",
  key_phrases: "Phrases clés",
  grammar: "Grammaire",
  exercises: "Exercices",
  conversation: "Conversation",
  test: "Test final",
};

type TestResult = { score: number; total: number; passed: boolean; missed: string[]; wordsAdded: number };

/** A unit a bilan draws questions from, to point at it when they are missed. */
export type BilanSource = { id: string; number: number; title: string };

/** A beginner path unit from its entry screen to its result (ported from the rewrite's `UnitFlow`). */
export function UnitPlayer({
  unit,
  number,
  progress,
  persist,
  sources = [],
  pronunciation = {},
  pinyin,
}: {
  unit: Unit;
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
}) {
  const bilan = unit.kind === "assessment";
  const steps = useMemo(() => flatSteps(unit), [unit]);
  const [screen, setScreen] = useState<"intro" | "step" | "result">("intro");
  const [index, setIndex] = useState(() => firstOpenStep(unit, progress));
  const [phase, setPhase] = useState<"info" | "items">("info");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);
  const [testRun, setTestRun] = useState(0);
  // The « Prononciation » (or « Pinyin ») switch is shared by the dialogue and, for pinyin, the exercises.
  const [spoken, setSpoken] = useState(pinyin ? pinyin.shownByDefault : Object.keys(pronunciation).length > 0);
  const [pending, startTransition] = useTransition();
  const attempts = useRef<UnitAttempt[]>([]);
  const current = steps[index]!;
  const items = stepItems(unit, current.lesson, current.step);

  function goTo(next: number) {
    setIndex(next);
    setPhase("info");
    attempts.current = [];
  }

  function completeStep() {
    if (current.step !== "test" && persist && stepValidated(unit, current.lesson, current.step, attempts.current)) {
      const { lesson, step } = current;
      recordUnitStep({ unitId: unit.id, lesson, step }).then((saved) => setSaveError(saved.ok ? null : saved.error));
    }
    if (index + 1 < steps.length) goTo(index + 1);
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

  if (screen === "intro") {
    return (
      <div className="space-y-7">
        <Back />
        <header>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{bilan ? "Parcours · fin du niveau A1" : `Parcours · unité ${number}`}</p>
          <h1 className="mt-2 font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight">{unit.title.fr}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{unit.situation.fr}</p>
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
            Environ {unit.minutes} minutes, {bilan ? "10 questions. Tu peux le repasser autant que tu veux." : "en trois leçons."}
          </p>
        </section>
        <div className="space-y-3">
          <button type="button" className={PRIMARY_BUTTON} onClick={() => setScreen("step")}>
            {bilan ? (progress?.passedAt ? "Repasser le bilan" : "Commencer le bilan") : unitStarted(unit, progress) ? "Reprendre" : "Commencer"}
          </button>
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

  if (screen === "result" && result) {
    return (
      <div className="space-y-6">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{unit.title.fr}</p>
        <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight">
          {bilan ? (result.passed ? "Niveau A1 confirmé !" : "Pas encore") : result.passed ? "Unité réussie !" : "Presque !"}
        </h1>
        <p className="text-lg">
          {result.score} / {result.total} {bilan ? "au bilan" : "au test"} {result.passed ? "" : `(il en faut 8 pour ${bilan ? "confirmer le niveau" : "valider"})`}
        </p>
        {bilan && result.passed && (
          <p className="rounded-3xl border border-line bg-surface p-5 text-[15px]">
            Tu as terminé le parcours débutant. Tes missions te proposent maintenant de vrais contenus dans la langue.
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
          <Link href="/" className={result.passed ? PRIMARY_BUTTON : SECONDARY_BUTTON}>
            Retour à l’accueil
          </Link>
        </div>
      </div>
    );
  }

  const isTest = current.step === "test";
  const hasInfo = ["dialogue", "key_phrases", "grammar", "conversation"].includes(current.step);
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Back />
          <span className="text-xs text-muted">
            {bilan ? "Bilan A1" : `Leçon ${current.lesson.slice(1)} · ${STEP_LABELS[current.step]}`}
          </span>
        </div>
        <ProgressBar value={index / steps.length} label={`Étape ${index + 1} sur ${steps.length}`} />
      </div>
      {saveError && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm">
          {saveError}
        </p>
      )}

      {hasInfo && phase === "info" ? (
        <>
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
          <button type="button" className={PRIMARY_BUTTON} onClick={() => (items.length > 0 ? setPhase("items") : completeStep())}>
            Continuer
          </button>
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

/** The units a bilan's missed questions come from, in path order. */
function missedSources(missed: readonly string[], unit: Unit, sources: readonly BilanSource[]): BilanSource[] {
  if (unit.kind !== "assessment") return [];
  const ids = new Set(missed.map((id) => unit.drawnFrom[id]));
  return sources.filter((source) => ids.has(source.id));
}

function Back() {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-ink-soft">
      ← Accueil
    </Link>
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
  unit,
  pronunciation,
  spoken,
  onSpokenChange,
  label,
}: {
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
        <h1 className="font-serif text-2xl font-semibold" lang={unit.language}>
          {unit.dialogue.title}
        </h1>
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
              {translation && <p className="mt-1 text-sm text-ink-soft">{line.translation.fr}</p>}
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
