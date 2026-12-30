"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { savePreferences } from "@/app/actions/preferences";
import { skipPlacementTest } from "@/app/actions/placement";
import { ArrowRightIcon, PlusIcon } from "@/components/icons";
import { accentVars } from "@/components/ui/language-style";
import { MarketScene } from "@/components/voyage/scenes";
import { Eyebrow, Spinner } from "@/components/ui/primitives";
import { ALPHABET_SCRIPT_NAMES } from "@/lib/domain/alphabet";
import { topicLabel } from "@/lib/domain/labels";
import { DEFAULT_LANGUAGE_TASTES } from "@/lib/domain/default-preferences";
import { languageInfo, nameWithArticle } from "@/lib/domain/languages";
import { ALL_WEEKDAYS } from "@/lib/domain/schedule";
import type { AlphabetScript } from "@/lib/schemas/alphabet";
import { CEFR_LEVELS, type CefrLevel, type Language } from "@/lib/schemas/common";
import { TOPICS, preferencesSchema, type Topic } from "@/lib/schemas/preferences";

const MAX_LANGUAGES = 4;
/** Languages shown first, when they are available. */
const POPULAR_LANGUAGES: readonly Language[] = ["en", "es", "it", "de", "ru"];
const MINUTE_CHOICES = [
  { minutes: 10, hint: "Un petit rendez-vous" },
  { minutes: 20, hint: "Le bon équilibre" },
  { minutes: 30, hint: "Pour avancer plus vite" },
] as const;
const DEFAULT_MINUTES = 20;

/** The answers of the level question: the level they declare, and whether the placement test is skipped. */
const LEVEL_CHOICES: readonly { level: CefrLevel; title: string; hint: string }[] = [
  { level: "A1", title: "Je n’y connais rien", hint: "On commence par les bases" },
  { level: "A2", title: "Je connais quelques bases", hint: "Quelques mots, des phrases simples" },
  { level: "B1", title: "Je me débrouille", hint: "Je comprends l’essentiel" },
  { level: "B2", title: "Je suis à l’aise", hint: "Je lis et je comprends sans trop de mal" },
];

/** Where a language starts once the level is known: its alphabet if it has one to learn, else its first unit. */
export interface OnboardingStart {
  script?: AlphabetScript;
  unit?: { id: string; number: number };
  /** Titles of the first units, to show where the path leads. */
  preview?: string[];
}

interface Entry {
  language: Language;
  level: CefrLevel;
  minutes: number;
}

type Step = "language" | "level" | "topics" | "time" | "done";

const subscribeNever = () => () => {};
/** The time zone of this device; null on the server, where it is unknown. */
const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const nextLevel = (level: CefrLevel): CefrLevel => CEFR_LEVELS[Math.min(CEFR_LEVELS.indexOf(level) + 1, CEFR_LEVELS.length - 1)];

/** Lowercase without accents, so that « allemand » finds « Allemand » and « espanol » finds « Español ». */
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const primaryButton =
  "flex w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3.5 text-[15px] font-semibold text-paper transition-transform active:scale-[0.98] disabled:opacity-40";
const quietButton = "flex min-h-11 w-full items-center justify-center text-sm font-medium text-muted hover:text-ink";

function optionClass(selected: boolean): string {
  return `flex min-h-16 w-full items-center gap-3 rounded-2xl border bg-surface px-4 py-3 text-start transition-colors ${
    selected ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink-soft"
  }`;
}

/** « le russe » → « Le russe », at the start of a sentence. */
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * First-run screen of a new account: one question per screen (language, level, daily time), repeated
 * for each added language, then the first step. Everything else keeps its default (changeable in the
 * settings). `languages` are the ones that can be added; `starts` tells, per language, where a
 * beginner starts. `persist` is false in the demo, where nothing can be saved.
 */
export function OnboardingWizard({
  languages,
  starts,
  persist,
  initialLanguage,
}: {
  languages: readonly Language[];
  starts: Partial<Record<Language, OnboardingStart>>;
  persist: boolean;
  /** Already chosen on the public page: the first question is then the level. */
  initialLanguage?: Language;
}) {
  const router = useRouter();
  const timeZone = useSyncExternalStore(subscribeNever, deviceTimeZone, () => null);
  const [step, setStep] = useState<Step>(initialLanguage ? "level" : "language");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [language, setLanguage] = useState<Language | null>(initialLanguage ?? null);
  // Asked once: the tastes of a person do not change with the language.
  const [topics, setTopics] = useState<Topic[]>([]);
  const [level, setLevel] = useState<CefrLevel | null>(null);
  const [minutes, setMinutes] = useState(DEFAULT_MINUTES);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  const taken = new Set(entries.map((e) => e.language));
  const available = languages
    .filter((code) => !taken.has(code))
    .sort((a, b) => languageInfo(a).nameFr.localeCompare(languageInfo(b).nameFr, "fr"));
  const popular = POPULAR_LANGUAGES.filter((code) => available.includes(code));
  const searching = query.trim() !== "";
  const shown = searching
    ? available.filter((code) => {
        const info = languageInfo(code);
        return fold(`${info.nameFr} ${info.nativeName}`).includes(fold(query.trim()));
      })
    : expanded || popular.length === 0
      ? available
      : popular;

  const name = (code: Language) => languageInfo(code).nameFr.toLowerCase();
  const segments = entries.length === 0 ? (["language", "level", "topics", "time"] as const) : (["language", "level", "time"] as const);

  function back() {
    setMessage(null);
    if (step === "time") setStep(entries.length === 0 ? "topics" : "level");
    else if (step === "topics") setStep("level");
    else if (step === "level") setStep("language");
    else if (step === "language" && entries.length > 0) {
      // Back to the time question of the last added language, with its answers.
      const last = entries[entries.length - 1];
      setEntries(entries.slice(0, -1));
      setLanguage(last.language);
      setLevel(last.level);
      setMinutes(last.minutes);
      setStep("time");
    }
  }

  function addAnother() {
    if (!language || !level) return;
    setEntries([...entries, { language, level, minutes }]);
    setLanguage(null);
    setLevel(null);
    setMinutes(DEFAULT_MINUTES);
    setQuery("");
    setExpanded(false);
    setStep("language");
  }

  async function finish() {
    if (!language || !level) return;
    const all = [...entries, { language, level, minutes }];
    const result = preferencesSchema.safeParse({
      goals: all.map((e) => ({
        language: e.language,
        level: e.level,
        targetLevel: nextLevel(e.level),
        focus: "",
        purpose: "general",
        weight: e.minutes,
        days: [...ALL_WEEKDAYS],
        topics: topics.length > 0 ? topics : DEFAULT_LANGUAGE_TASTES.topics,
        contentTypes: DEFAULT_LANGUAGE_TASTES.contentTypes,
      })),
      dailyMinutes: Math.min(120, all.reduce((sum, e) => sum + e.minutes, 0)),
      difficulty: "matched",
      generationTime: "07:00",
      timeZone: timeZone ?? "UTC",
      showStreak: true,
    });
    if (!result.success) {
      setMessage({ kind: "error", text: [...new Set(result.error.issues.map((i) => i.message))].join(" ") });
      return;
    }
    if (!persist) {
      setMessage({ kind: "info", text: "Mode démonstration : rien n’est enregistré." });
      return;
    }
    setPending(true);
    setMessage(null);
    const saved = await savePreferences(result.data);
    if (!saved.ok) {
      setMessage({ kind: "error", text: saved.error });
      setPending(false);
      return;
    }
    // A true beginner needs no test: it is recorded as not needed, the level stays A1.
    const beginners = all.filter((e) => e.level === "A1");
    for (const beginner of beginners) {
      const skipped = await skipPlacementTest({ language: beginner.language });
      if (!skipped.ok) {
        setMessage({ kind: "error", text: skipped.error });
        setPending(false);
        return;
      }
    }
    const needsTest = all.find((e) => e.level !== "A1");
    if (needsTest) {
      // Stay on "pending" while the test page loads.
      router.replace(`/niveau/${needsTest.language}?bienvenue=1`);
      return;
    }
    setEntries(all);
    setPending(false);
    setStep("done");
  }

  if (step === "done") {
    const first = entries[0].language;
    const start = starts[first];
    const action = start?.script
      ? {
          label: `Apprendre à lire ${ALPHABET_SCRIPT_NAMES[start.script]}`,
          href: `/alphabet?langue=${first}`,
          text: `${capitalize(nameWithArticle(first))} s’écrit avec ${ALPHABET_SCRIPT_NAMES[start.script]} : tu commences par apprendre à le lire, quelques minutes par jour. Ensuite, le parcours débutant prend le relais, unité par unité.`,
        }
      : start?.unit
        ? {
            label: `Commencer l’unité ${start.unit.number}`,
            href: `/parcours/${first}/${start.unit.id}`,
            text: "Le parcours débutant avance unité par unité : des mots, des phrases et un quiz. Une unité prend environ 30 minutes.",
          }
        : {
            label: "Voir ma mission du jour",
            href: "/",
            text: "Ta mission du jour est réglée sur ton niveau : des contenus et des exercices à ta mesure.",
          };
    const preview = start?.preview ?? [];
    return (
      <div className="voyage" style={accentVars(first)}>
        <div className="-mx-4 -mt-6 mb-6 overflow-hidden sm:mx-0 sm:mt-0 sm:rounded-3xl">
          <MarketScene />
        </div>
        <Eyebrow className="mb-2">C’est prêt</Eyebrow>
        <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight">
          {preview.length > 0 ? "Tes premières étapes" : "Et maintenant ?"}
        </h1>
        {preview.length > 0 && (
          <ol className="mt-5 space-y-3">
            {preview.map((title, index) => (
              <li key={title} className="flex items-center gap-4">
                <span className="grid h-12 w-10 shrink-0 place-items-center rounded-t-full rounded-b-lg bg-tint font-serif text-lg font-semibold" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="font-serif text-lg font-semibold">{title}</span>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-5 text-[15px] leading-relaxed text-ink-soft">{action.text}</p>
        <div className="mt-6 space-y-3">
          <Link href={action.href} className={primaryButton}>
            {action.label}
            <ArrowRightIcon width={16} height={16} />
          </Link>
          <Link href="/" className={quietButton}>
            Aller à l’accueil
          </Link>
        </div>
      </div>
    );
  }

  const canGoBack = step !== "language" || entries.length > 0;
  const stepIndex = (segments as readonly Step[]).indexOf(step);

  return (
    <div>
      <div className="mb-6">
        <div className="flex min-h-11 items-center">
          {canGoBack && (
            <button
              type="button"
              onClick={back}
              disabled={pending}
              className="-ms-2 min-h-11 px-2 text-sm font-medium text-ink-soft hover:text-ink disabled:opacity-60"
            >
              ← Retour
            </button>
          )}
        </div>
        <div
          role="progressbar"
          aria-label="Progression"
          aria-valuemin={1}
          aria-valuemax={segments.length}
          aria-valuenow={stepIndex + 1}
          className="mt-2 flex gap-1.5"
        >
          {segments.map((s, index) => (
            <span key={s} className={`h-1 flex-1 rounded-full ${index <= stepIndex ? "bg-ink" : "bg-line"}`} />
          ))}
        </div>
      </div>

      {step === "language" && (
        <section>
          <Eyebrow className="mb-2">Bienvenue</Eyebrow>
          <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance">
            Quelle langue veux-tu apprendre ?
          </h1>
          <input
            type="search"
            aria-label="Chercher une langue"
            placeholder="Chercher une langue"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mt-5 mb-4 min-h-12 w-full rounded-2xl border border-line bg-surface px-4 text-base focus:border-ink-soft focus:outline-none"
          />
          {!searching && popular.length > 0 && !expanded && <Eyebrow className="mb-3">Les plus choisies</Eyebrow>}
          <ul className="space-y-2.5">
            {shown.map((code) => {
              const info = languageInfo(code);
              return (
                <li key={code}>
                  <button
                    type="button"
                    aria-pressed={language === code}
                    onClick={() => setLanguage(code)}
                    className={optionClass(language === code)}
                  >
                    <span className="font-semibold">{info.nameFr}</span>
                    <span lang={info.code} dir={info.dir} className="text-sm text-muted">
                      {info.nativeName}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {searching && shown.length === 0 && <p className="text-sm text-muted">Aucune langue ne correspond.</p>}
          {!searching && !expanded && popular.length > 0 && available.length > popular.length && (
            <button type="button" onClick={() => setExpanded(true)} className={`${quietButton} mt-2 underline underline-offset-4`}>
              Voir les {available.length} langues
            </button>
          )}
          <div className="mt-6">
            <button type="button" disabled={!language} onClick={() => setStep("level")} className={primaryButton}>
              Continuer
            </button>
          </div>
        </section>
      )}

      {step === "level" && language && (
        <section>
          <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance">
            Où en es-tu en {name(language)} ?
          </h1>
          <p className="mt-3 mb-5 text-[15px] text-ink-soft">Pas de mauvaise réponse, tu pourras changer plus tard.</p>
          <ul className="space-y-2.5">
            {LEVEL_CHOICES.map((choice) => (
              <li key={choice.level}>
                <button
                  type="button"
                  aria-pressed={level === choice.level}
                  onClick={() => setLevel(choice.level)}
                  className={optionClass(level === choice.level)}
                >
                  <span>
                    <span className="block font-semibold">{choice.title}</span>
                    <span className="mt-0.5 block text-[13px] text-muted">{choice.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <button type="button" disabled={!level} onClick={() => setStep(entries.length === 0 ? "topics" : "time")} className={primaryButton}>
              Continuer
            </button>
          </div>
        </section>
      )}

      {step === "topics" && (
        <section>
          <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance">Qu’est-ce qui te passionne ?</h1>
          <p className="mt-3 mb-5 text-[15px] text-ink-soft">Tes lectures partiront de là. Choisis-en autant que tu veux.</p>
          <div role="group" aria-label="Sujets" className="grid grid-cols-2 gap-2.5">
            {TOPICS.map((topic) => {
              const chosen = topics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => setTopics(chosen ? topics.filter((t) => t !== topic) : [...topics, topic])}
                  className={`min-h-14 rounded-2xl border px-4 text-start font-semibold ${chosen ? "border-ink bg-ink text-paper" : "border-line bg-surface"}`}
                >
                  {topicLabel(topic)}
                </button>
              );
            })}
          </div>
          <div className="mt-6">
            <button type="button" onClick={() => setStep("time")} className={primaryButton}>
              Continuer
            </button>
          </div>
        </section>
      )}

      {step === "time" && language && (
        <section>
          <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance">
            Combien de temps par jour ?
          </h1>
          <p className="mt-3 mb-5 text-[15px] text-ink-soft">
            Pour {nameWithArticle(language)}. Mieux vaut peu, mais tous les jours.
          </p>
          <ul className="space-y-2.5">
            {MINUTE_CHOICES.map((choice) => (
              <li key={choice.minutes}>
                <button
                  type="button"
                  aria-pressed={minutes === choice.minutes}
                  onClick={() => setMinutes(choice.minutes)}
                  className={optionClass(minutes === choice.minutes)}
                >
                  <span>
                    <span className="block font-semibold">{choice.minutes} minutes</span>
                    <span className="mt-0.5 block text-[13px] text-muted">{choice.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {entries.length > 0 && (
            <p className="mt-5 text-sm text-ink-soft">
              Déjà ajoutées : {entries.map((e) => languageInfo(e.language).nameFr).join(", ")}.
            </p>
          )}
          {entries.length + 1 < MAX_LANGUAGES && languages.length > entries.length + 1 && (
            <button
              type="button"
              onClick={addAnother}
              disabled={pending}
              className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 text-sm font-semibold text-ink hover:underline disabled:opacity-60"
            >
              <PlusIcon width={14} height={14} />
              Ajouter une autre langue
            </button>
          )}
          <div className="mt-4 space-y-3">
            <button type="button" onClick={finish} disabled={pending} className={primaryButton}>
              {pending && <Spinner />}
              {pending ? "Enregistrement…" : "Terminer"}
            </button>
            <div aria-live="polite">
              {message && (
                <p
                  role={message.kind === "error" ? "alert" : "status"}
                  className={
                    message.kind === "error"
                      ? "rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger"
                      : "rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-muted"
                  }
                >
                  {message.text}
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
