"use client";

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { addWord } from "@/app/actions/vocabulary";
import { callAction } from "@/components/app-update/call-action";
import { CheckIcon } from "@/components/icons";
import { ListenButton } from "@/components/ui/listen-button";
import { Spinner } from "@/components/ui/primitives";
import { languageInfo } from "@/lib/domain/languages";
import { splitWords } from "@/lib/domain/text-words";
import type { Language } from "@/lib/schemas/common";
import {
  VOCABULARY_IMPORT_LIMITS,
  VOCABULARY_TRANSLATION_LIMITS,
  wordLookupResultSchema,
  type LookUpWordInput,
  type WordLookupResult,
} from "@/lib/schemas/vocabulary";

/** A little more than the server's two attempts. */
const LOOKUP_TIMEOUT_MS = 28_000;

interface OpenWord extends LookUpWordInput {
  key: string;
}

interface Lookups {
  openWord: (input: LookUpWordInput, from: HTMLElement) => void;
}

const WordLookupContext = createContext<Lookups | null>(null);

async function fetchLookup(input: LookUpWordInput): Promise<WordLookupResult> {
  try {
    const response = await fetch("/api/word-lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
    });
    if (!response.ok) return { status: "unavailable" };
    // A session that ended answers with the sign-in page, which is not JSON.
    return wordLookupResultSchema.parse(await response.json());
  } catch {
    return { status: "unavailable" };
  }
}

/**
 * Makes the words of every `TappableText` below it open a panel with their meaning, from which they
 * can be added to the vocabulary. `enabled` is false in the demo, where the texts stay plain.
 */
export function WordLookupProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [open, setOpen] = useState<OpenWord | null>(null);
  const [results, setResults] = useState<Readonly<Record<string, WordLookupResult>>>({});
  /** Translation each word was added with, which may not be the suggested one. */
  const [saved, setSaved] = useState<Readonly<Record<string, string>>>({});
  /** Words asked for or answered: each costs one of the day's translations. */
  const asked = useRef(new Set<string>());
  const origin = useRef<HTMLElement | null>(null);

  const value = useMemo<Lookups>(
    () => ({
      openWord(input, from) {
        const key = `${input.language}:${input.word}:${input.sentence}`;
        origin.current = from;
        setOpen({ ...input, key });
        if (asked.current.has(key)) return;
        asked.current.add(key);
        setResults((all) => Object.fromEntries(Object.entries(all).filter(([other]) => other !== key)));
        void fetchLookup(input).then((result) => {
          // A failure is not kept: touching the word again asks again.
          if (result.status === "unavailable") asked.current.delete(key);
          setResults((all) => ({ ...all, [key]: result }));
        });
      },
    }),
    [],
  );

  function close() {
    setOpen(null);
    origin.current?.focus({ preventScroll: true });
  }

  if (!enabled) return children;
  const result = open ? results[open.key] : undefined;
  return (
    <WordLookupContext value={value}>
      {children}
      {open && (
        <WordPanel
          key={open.key}
          word={open}
          result={result}
          savedTranslation={saved[open.key]}
          onSaved={(translation) => setSaved((all) => ({ ...all, [open.key]: translation }))}
          onClose={close}
        />
      )}
    </WordLookupContext>
  );
}

/** True where the words of a text can be touched. */
export function useWordLookup(): boolean {
  return useContext(WordLookupContext) !== null;
}

const neverChanges = () => () => {};

/**
 * A text in the studied language whose words can be touched; the plain text outside a
 * `WordLookupProvider`. One tab stop per text: the arrow keys go from word to word.
 */
export function TappableText({ language, text }: { language: Language; text: string }) {
  const lookups = useContext(WordLookupContext);
  // The server and the browser may not cut Chinese or Japanese alike: the words come after hydration.
  const hydrated = useSyncExternalStore(neverChanges, () => true, () => false);
  if (!lookups || !hydrated) return text;
  return <TappableWords language={language} text={text} onOpen={lookups.openWord} />;
}

function TappableWords({ language, text, onOpen }: { language: Language; text: string; onOpen: Lookups["openWord"] }) {
  const parts = useMemo(() => splitWords(language, text), [language, text]);
  const container = useRef<HTMLSpanElement>(null);
  const [current, setCurrent] = useState(() => parts.findIndex((part) => part.sentence !== undefined));

  function handleKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.currentTarget.click();
      return;
    }
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const forward = languageInfo(language).dir === "rtl" ? -step : step;
    const words = [...(container.current?.querySelectorAll<HTMLElement>("[role=button]") ?? [])];
    words[words.indexOf(event.currentTarget) + forward]?.focus();
  }

  return (
    <span ref={container}>
      {parts.map((part, i) =>
        part.sentence === undefined ? (
          part.text
        ) : (
          // Not a <button>: it would be an inline block, and the punctuation could go to the next line alone.
          <span
            key={i}
            role="button"
            tabIndex={i === current ? 0 : -1}
            onFocus={() => setCurrent(i)}
            onKeyDown={handleKeyDown}
            onClick={(event) => onOpen({ language, word: part.text, sentence: part.sentence! }, event.currentTarget)}
            className="cursor-pointer rounded-sm transition-colors hover:bg-line/60 active:bg-line"
          >
            {part.text}
          </span>
        ),
      )}
    </span>
  );
}

const NOTICES = {
  guest: "La traduction automatique est réservée aux comptes complets. Tu peux taper la traduction toi-même.",
  limit: `Tu as atteint la limite de ${VOCABULARY_TRANSLATION_LIMITS.termsPerDay} traductions automatiques pour aujourd’hui. Tape la traduction toi-même.`,
  unavailable: "La traduction n’est pas arrivée. Tape-la toi-même, ou touche à nouveau le mot.",
} as const;

const inputClass =
  "mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 placeholder:text-muted focus:border-ink-soft focus:outline-none";

function WordPanel({
  word,
  result,
  savedTranslation,
  onSaved,
  onClose,
}: {
  word: OpenWord;
  result: WordLookupResult | undefined;
  savedTranslation: string | undefined;
  onSaved: (translation: string) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const term = result?.status === "ready" ? result.lookup.term : word.word;

  useEffect(() => panel.current?.focus({ preventScroll: true }), []);

  return (
    // Above the tab bar of phones; the empty sides let touches through.
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 px-4 md:bottom-6">
      <div
        ref={panel}
        role="dialog"
        aria-label={`Le mot ${word.word}`}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault(); // closes the panel only, not the quest behind it
          onClose();
        }}
        className="pointer-events-auto mx-auto max-h-[70dvh] max-w-md overflow-y-auto rounded-3xl border border-line bg-paper p-5 shadow-lg focus:outline-none"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p lang={word.language} dir={languageInfo(word.language).dir} className="font-serif text-xl font-semibold break-words">
              {term}
            </p>
            {term !== word.word && (
              <p className="text-[13px] text-muted">
                dans le texte : <span lang={word.language}>{word.word}</span>
              </p>
            )}
          </div>
          <ListenButton text={term} language={word.language} />
          <button type="button" onClick={onClose} aria-label="Fermer" className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center text-xl text-muted">
            ×
          </button>
        </div>
        {result ? (
          <WordForm word={word} result={result} savedTranslation={savedTranslation} onSaved={onSaved} />
        ) : (
          <p role="status" className="mt-4 flex items-center gap-2 text-sm text-ink-soft">
            <Spinner /> Je cherche ce mot…
          </p>
        )}
      </div>
    </div>
  );
}

function WordForm({
  word,
  result,
  savedTranslation,
  onSaved,
}: {
  word: OpenWord;
  result: WordLookupResult;
  savedTranslation: string | undefined;
  onSaved: (translation: string) => void;
}) {
  const id = useId();
  const lookup = result.status === "ready" ? result.lookup : null;
  const [term, setTerm] = useState(lookup?.term ?? word.word);
  const saved = savedTranslation !== undefined || (result.status === "ready" && result.saved);
  const [translation, setTranslation] = useState(savedTranslation ?? lookup?.translation ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setPending(true);
    setError(null);
    const example = lookup?.example ?? word.sentence;
    const added = await callAction(() => addWord({ language: word.language, term, translation, example }));
    setPending(false);
    if (added.ok) onSaved(translation.trim());
    else setError(added.error);
  }

  return (
    <form
      className="mt-4 space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      {result.status !== "ready" && !saved && <p className="text-[13px] leading-relaxed text-ink-soft">{NOTICES[result.status]}</p>}
      {!lookup && !saved && (
        <div>
          <label htmlFor={`${id}-term`} className="text-xs font-medium text-muted">
            Mot à retenir
          </label>
          <input
            id={`${id}-term`}
            lang={word.language}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            maxLength={VOCABULARY_IMPORT_LIMITS.term}
            className={inputClass}
          />
        </div>
      )}
      {saved ? (
        <p className="text-[17px] break-words">{translation}</p>
      ) : (
        <div>
          <label htmlFor={`${id}-translation`} className="text-xs font-medium text-muted">
            {lookup?.uncertain ? "Traduction (à vérifier, l’IA n’est pas sûre)" : "Traduction"}
          </label>
          <input
            id={`${id}-translation`}
            value={translation}
            onChange={(event) => setTranslation(event.target.value)}
            maxLength={VOCABULARY_IMPORT_LIMITS.translation}
            className={inputClass}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {saved ? (
        <p role="status" className="flex min-h-11 items-center gap-2 text-sm font-semibold text-success">
          <CheckIcon width={16} height={16} /> Dans tes mots
        </p>
      ) : (
        <button
          type="submit"
          disabled={pending || term.trim() === "" || translation.trim() === ""}
          className="w-full rounded-full bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity disabled:opacity-40"
        >
          {pending ? "Ajout…" : "Ajouter à mes mots"}
        </button>
      )}
    </form>
  );
}
