"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, type ReactNode, useState } from "react";
import { completePlacementTest, declareBeginner } from "@/app/actions/placement";
import { ArrowRightIcon } from "@/components/icons";
import { languageStyle } from "@/components/ui/language-style";
import { Card, Eyebrow, LanguageTag } from "@/components/ui/primitives";
import { ALPHABET_SCRIPT_NAMES } from "@/lib/domain/alphabet";
import { CEFR_LEVEL_LABELS, PLACEMENT_CONFIDENCE_LABELS } from "@/lib/domain/labels";
import { languageInfo, nameWithArticle } from "@/lib/domain/languages";
import { nextPlacementStep, pickPlacementItem, shufflePlacementItems } from "@/lib/domain/placement";
import type { AlphabetScript } from "@/lib/schemas/alphabet";
import { CEFR_LEVELS, type CefrLevel, type Language } from "@/lib/schemas/common";
import {
  PLACEMENT_GAP,
  PLACEMENT_MAX_ITEMS,
  type PlacementAnswer,
  type PlacementItem,
} from "@/lib/schemas/placement";

type Phase = "intro" | "questions" | "result" | "next";

/** The prompt of a grammar or vocabulary question, its gap drawn as a visible blank. */
function Prompt({ text }: { text: string }) {
  const parts = text.split(PLACEMENT_GAP);
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {part}
          {index < parts.length - 1 && (
            <span
              role="img"
              aria-label="blanc à compléter"
              className="mx-1 inline-block w-14 border-b-2 border-ink align-baseline"
            />
          )}
        </Fragment>
      ))}
    </>
  );
}

/**
 * The adaptive placement test of one language: intro, one question at a time, then the result,
 * which the learner can correct before saving. The engine (`nextPlacementStep`) runs here, but
 * the server replays the answers against the bank and computes the estimate itself. `persist`
 * is false in the demo, where nothing can be saved.
 */
export function PlacementTest({
  language,
  items,
  startLevel,
  persist,
  alphabet,
  assessmentAvailable = false,
  beginnerUnit,
  nextLanguage,
}: {
  language: Language;
  /** The questions of the language; shuffled once per test, the engine picks which to ask. */
  items: PlacementItem[];
  /** The declared level: the test starts there. */
  startLevel: CefrLevel;
  persist: boolean;
  /** Set when the language has an alphabet the learner has not completed: the intro points to it. */
  alphabet?: { script: AlphabetScript };
  /** A full assessment (a dossier per skill) can be taken for this language: the result proposes it. */
  assessmentAvailable?: boolean;
  /** The unit the beginner path resumes at, for a learner who keeps A1 (none once the path is done). */
  beginnerUnit?: { id: string; number: number; title: string; started: boolean };
  /** Another language of the learner with no test yet: the next step after saving is to test it. */
  nextLanguage?: Language;
}) {
  const router = useRouter();
  const info = languageInfo(language);
  const [phase, setPhase] = useState<Phase>("intro");
  // The order is drawn when a test starts (never during render), so a retest asks other questions.
  const [order, setOrder] = useState<PlacementItem[]>(items);
  const [answers, setAnswers] = useState<PlacementAnswer[]>([]);
  const [chosen, setChosen] = useState<CefrLevel | null>(null);
  // The level the current test started at, frozen: saving refreshes the page, whose `startLevel` then
  // becomes the saved level, and the answers given must still be replayed from where they began.
  const [testStart, setTestStart] = useState<CefrLevel>(startLevel);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The level just saved (by the test, or « jamais appris »): what the "next" phase shows.
  const [savedLevel, setSavedLevel] = useState<CefrLevel>(startLevel);

  const responses = answers.flatMap((a) => {
    const item = items.find((i) => i.id === a.itemId);
    return item ? [{ level: item.level, correct: a.choice === item.answer }] : [];
  });
  const step = phase === "intro" ? null : nextPlacementStep(testStart, responses);
  const current =
    step?.kind === "ask" ? pickPlacementItem(order, step.level, new Set(answers.map((a) => a.itemId))) : null;
  const result = step?.kind === "done" ? step : null;

  function answer(choice: number | null) {
    if (!current) return;
    const next = [...answers, { itemId: current.id, choice }];
    setAnswers(next);
    if (nextPlacementStep(testStart, [...responses, { level: current.level, correct: choice === current.answer }]).kind === "done") {
      setPhase("result");
    }
  }

  function start() {
    setOrder(shufflePlacementItems(items));
    setTestStart(startLevel);
    setPhase("questions");
  }

  function restart() {
    setOrder(items);
    setAnswers([]);
    setChosen(null);
    setError(null);
    setPhase("intro");
  }

  /** Saves the level, then shows what comes next, or goes on to the full assessment. */
  async function save(next: "levels" | "assessment" = "levels") {
    if (!result) return;
    setSaving(true);
    setError(null);
    const outcome = await completePlacementTest({
      language,
      startLevel: testStart,
      answers,
      chosenLevel: chosen ?? result.estimate,
    });
    if (!outcome.ok) {
      setError(outcome.error);
      setSaving(false);
      return;
    }
    if (next === "assessment") {
      // Stay on "saving" while the assessment loads.
      router.push(`/niveau/${language}/bilan`);
      router.refresh();
      return;
    }
    setSaving(false);
    setSavedLevel(chosen ?? result.estimate);
    setPhase("next");
    router.refresh(); // the level is now saved: the pages behind (home, level list) read it again
  }

  /** « Je n’ai jamais appris cette langue »: A1 and no test, then what comes next. */
  async function neverLearned() {
    setSaving(true);
    setError(null);
    const outcome = await declareBeginner({ language });
    if (!outcome.ok) {
      setError(outcome.error);
      setSaving(false);
      return;
    }
    setSaving(false);
    setSavedLevel("A1");
    setPhase("next");
    router.refresh();
  }

  const header = (
    <div className="mb-6 flex items-center justify-between gap-3">
      <LanguageTag language={language} />
      {phase === "questions" && (
        <Link href="/niveau" className="min-h-11 content-center text-sm font-medium text-muted hover:text-ink">
          Arrêter
        </Link>
      )}
    </div>
  );

  if (phase === "intro") {
    return (
      <div>
        {header}
        <Card>
          <Eyebrow>Comment ça marche</Eyebrow>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
            Un test adaptatif de {info.nameFr.toLowerCase()} : jusqu’à {PLACEMENT_MAX_ITEMS} questions, une dizaine de minutes. Le niveau des
            questions change selon tes réponses, il n’y a rien à préparer.
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            Si tu ne sais pas, choisis « Je ne sais pas » plutôt que de deviner : cette réponse compte comme
            fausse, mais elle donne une estimation plus juste qu’un coup de chance.
          </p>
        </Card>
        {persist && (
          <Card className="mt-4 bg-surface-sunk">
            <p className="text-[15px] leading-relaxed text-ink-soft">
              Tu n’as jamais appris {nameWithArticle(language)} ? Inutile de passer le test : on commence au niveau A1.
            </p>
            <button
              type="button"
              onClick={neverLearned}
              disabled={saving}
              className="mt-3 flex min-h-11 w-full items-center justify-center rounded-2xl border border-line bg-surface px-5 text-[15px] font-semibold text-ink hover:border-ink-soft disabled:opacity-60"
            >
              Je n’ai jamais appris {nameWithArticle(language)}
            </button>
            {error && (
              <p role="alert" className="mt-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
                {error}
              </p>
            )}
          </Card>
        )}
        {alphabet && (
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Tu ne lis pas encore {ALPHABET_SCRIPT_NAMES[alphabet.script]} ?{" "}
            <Link href={`/alphabet?langue=${language}`} className="font-medium text-ink underline underline-offset-2">
              Commence par l’alphabet.
            </Link>{" "}
            Tu le lis déjà ?{" "}
            <Link href={`/alphabet/${language}/test`} className="font-medium text-ink underline underline-offset-2">
              Vérifie-le en 10 mots.
            </Link>
          </p>
        )}
        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={start}
            className="w-full rounded-2xl bg-ink px-5 py-3.5 text-[15px] font-semibold text-paper transition-transform active:scale-[0.98]"
          >
            Commencer
          </button>
          <Link
            href="/niveau"
            className="flex min-h-11 items-center justify-center text-sm font-medium text-muted hover:text-ink"
          >
            Passer le test
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "next") {
    return (
      <PlacementNextStep
        header={header}
        language={language}
        level={savedLevel}
        alphabet={alphabet}
        beginnerUnit={beginnerUnit}
        nextLanguage={nextLanguage}
      />
    );
  }

  if (phase === "result" && result) {
    const level = chosen ?? result.estimate;
    const confidence = PLACEMENT_CONFIDENCE_LABELS[result.confidence];
    return (
      <div>
        {header}
        <Card>
          <Eyebrow>Niveau estimé</Eyebrow>
          <p className={`mt-2 font-serif text-6xl font-semibold ${languageStyle(language).text}`}>{result.estimate}</p>
          <p className="mt-3 font-semibold">{CEFR_LEVEL_LABELS[result.estimate]}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">{confidence.hint}</p>
        </Card>
        <Card className="mt-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">Niveau à retenir</span>
            <select
              value={level}
              onChange={(e) => setChosen(e.target.value as CefrLevel)}
              className="w-full appearance-none rounded-xl border border-line bg-surface px-3.5 py-2.5 text-base font-semibold focus:border-ink-soft focus:outline-none"
            >
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-2 text-xs text-muted">
            Niveau déclaré actuellement : {testStart}. Tu peux garder l’estimation ou choisir un autre niveau.
          </p>
        </Card>
        <div className="mt-6 space-y-3">
          {/* A pure beginner is not sent to a 20-minute assessment of the four skills. */}
          {persist && assessmentAvailable && level !== "A1" ? (
            <>
              <p className="text-sm leading-relaxed text-ink-soft">
                Pour aller plus loin, le bilan complet mesure chaque compétence (lire, écouter, écrire, parler) : compte 20 à 25
                minutes. Ton niveau est enregistré dans les deux cas.
              </p>
              <button
                type="button"
                onClick={() => save("assessment")}
                disabled={saving}
                className="w-full rounded-2xl bg-ink px-5 py-3.5 text-[15px] font-semibold text-paper transition-transform active:scale-[0.98] disabled:opacity-60"
              >
                {saving ? "Enregistrement…" : "Faire mon bilan complet"}
              </button>
              <button
                type="button"
                onClick={() => save()}
                disabled={saving}
                className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-line px-5 text-[15px] font-semibold text-ink-soft hover:text-ink disabled:opacity-60"
              >
                Plus tard
              </button>
            </>
          ) : persist ? (
            <button
              type="button"
              onClick={() => save()}
              disabled={saving}
              className="w-full rounded-2xl bg-ink px-5 py-3.5 text-[15px] font-semibold text-paper transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {saving ? "Enregistrement…" : "Enregistrer ce niveau"}
            </button>
          ) : (
            <p className="rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-muted">
              Mode démonstration : rien n’est enregistré.
            </p>
          )}
          <div aria-live="polite">
            {error && (
              <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
                {error}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={restart}
            disabled={saving}
            className="flex min-h-11 w-full items-center justify-center text-sm font-medium text-muted hover:text-ink disabled:opacity-60"
          >
            Recommencer
          </button>
        </div>
      </div>
    );
  }

  if (!current) {
    // The bank has no question left at the level asked: cannot happen with a valid bank.
    return (
      <div>
        {header}
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          Ce test n’est pas disponible pour le moment.
        </p>
      </div>
    );
  }

  return (
    <div>
      {header}
      <div className="mb-3">
        <Eyebrow>
          Question {answers.length + 1} sur {PLACEMENT_MAX_ITEMS} max
        </Eyebrow>
        <div
          role="progressbar"
          aria-label="Progression du test"
          aria-valuemin={0}
          aria-valuemax={PLACEMENT_MAX_ITEMS}
          aria-valuenow={answers.length}
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-sunk"
        >
          <div
            className="h-full rounded-full bg-ink transition-[width]"
            style={{ width: `${(answers.length / PLACEMENT_MAX_ITEMS) * 100}%` }}
          />
        </div>
      </div>
      <Card>
        {current.context && (
          <p
            lang={info.code}
            dir={info.dir}
            className="mb-4 rounded-2xl bg-surface-sunk px-4 py-3 text-[15px] leading-relaxed"
          >
            {current.context}
          </p>
        )}
        <p lang={info.code} dir={info.dir} className="font-serif text-xl leading-snug font-medium">
          <Prompt text={current.prompt} />
        </p>
      </Card>
      <div key={current.id} className="mt-4 space-y-2.5">
        {current.options.map((option, index) => (
          <button
            key={index}
            type="button"
            lang={info.code}
            dir={info.dir}
            onClick={() => answer(index)}
            className="min-h-11 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-start text-[15px] leading-snug transition-colors hover:border-ink-soft"
          >
            {option}
          </button>
        ))}
        <button
          type="button"
          onClick={() => answer(null)}
          className="flex min-h-11 w-full items-center justify-center gap-1 rounded-2xl px-4 py-3 text-sm font-medium text-muted hover:text-ink"
        >
          Je ne sais pas
          <ArrowRightIcon width={14} height={14} />
        </button>
      </div>
    </div>
  );
}

/** Where the learner goes once the level is saved: the next language to test, else the first step at that level. */
function PlacementNextStep({
  header,
  language,
  level,
  alphabet,
  beginnerUnit,
  nextLanguage,
}: {
  header: ReactNode;
  language: Language;
  level: CefrLevel;
  alphabet?: { script: AlphabetScript };
  beginnerUnit?: { id: string; number: number; title: string; started: boolean };
  nextLanguage?: Language;
}) {
  const step =
    level === "A1" && alphabet
      ? {
          text: `Le ${languageInfo(language).nameFr.toLowerCase()} s’écrit avec ${ALPHABET_SCRIPT_NAMES[alphabet.script]} : tu commences par apprendre à le lire, quelques minutes par jour. Ensuite, le parcours débutant prend le relais, unité par unité.`,
          label: `Apprendre à lire ${ALPHABET_SCRIPT_NAMES[alphabet.script]}`,
          href: `/alphabet?langue=${language}`,
        }
      : level === "A1" && beginnerUnit
        ? {
            text: `Ton parcours débutant ${beginnerUnit.started ? "reprend" : "commence"} à l’unité ${beginnerUnit.number} : ${beginnerUnit.title}. Une unité par jour, c’est ta mission.`,
            label: `${beginnerUnit.started ? "Continuer" : "Commencer"} l’unité ${beginnerUnit.number}`,
            href: `/parcours/${language}/${beginnerUnit.id}`,
          }
        : {
            text: "Ta mission du jour est réglée sur ce niveau : des contenus et des exercices à ta mesure.",
            label: "Voir ma mission du jour",
            href: "/",
          };
  const primary = nextLanguage
    ? { label: `Tester mon ${languageInfo(nextLanguage).nameFr.toLowerCase()}`, href: `/niveau/${nextLanguage}` }
    : step;
  const secondary = nextLanguage ? { label: `Plus tard : ${step.label.charAt(0).toLowerCase()}${step.label.slice(1)}`, href: step.href } : { label: "Voir mes niveaux", href: "/niveau" };
  return (
    <div>
      {header}
      <Card>
        <Eyebrow>Niveau enregistré</Eyebrow>
        <p className={`mt-2 font-serif text-6xl font-semibold ${languageStyle(language).text}`}>{level}</p>
        <h2 className="mt-5 font-serif text-2xl font-semibold">Et maintenant ?</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{step.text}</p>
        {nextLanguage && (
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            Avant ça, il reste à régler ton niveau en {languageInfo(nextLanguage).nameFr.toLowerCase()}.
          </p>
        )}
      </Card>
      <div className="mt-6 space-y-3">
        <Link
          href={primary.href}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3.5 text-[15px] font-semibold text-paper transition-transform active:scale-[0.98]"
        >
          {primary.label}
          <ArrowRightIcon width={16} height={16} />
        </Link>
        <Link
          href={secondary.href}
          className="flex min-h-11 items-center justify-center text-sm font-medium text-muted hover:text-ink"
        >
          {secondary.label}
        </Link>
      </div>
    </div>
  );
}
