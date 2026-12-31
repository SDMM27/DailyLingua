"use client";

import { useRef, useState } from "react";
import type { ActionResult } from "@/app/actions/result";
import { languageInfo } from "@/lib/domain/languages";
import { Spinner } from "@/components/ui/primitives";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { FIELD, Fold, QUIET_LINK, SELECT } from "@/components/voyage/notebook";
import type { Language } from "@/lib/schemas/common";
import {
  VOCABULARY_TRANSLATION_LIMITS,
  newVocabularyInputSchema,
  type NewVocabularyInput,
  type TranslateVocabularyInput,
  type VocabularyList,
  type VocabularyTranslationResult,
} from "@/lib/schemas/vocabulary";

type FieldErrors = Partial<Record<keyof NewVocabularyInput, string>>;

/** Fields kept in the fold: it opens when one of them has something to say. */
const OPTIONAL: (keyof NewVocabularyInput)[] = ["definition", "example", "sourceName", "listId"];

export function AddWordForm({
  languages,
  lists,
  canTranslate,
  isGuest,
  onAdd,
  onTranslate,
  initialLanguage,
  initialTerm = "",
}: {
  languages: Language[];
  /** The language the learner is in. */
  initialLanguage: Language;
  /** A word searched for and not found. */
  initialTerm?: string;
  /** The user's lists; only those of the chosen language are offered. */
  lists: VocabularyList[];
  /** The automatic translation is on for this server. */
  canTranslate: boolean;
  isGuest: boolean;
  /** Resolves to an error message to show in the form, or null when the word was added. */
  onAdd: (input: NewVocabularyInput) => Promise<string | null>;
  onTranslate: (input: TranslateVocabularyInput) => Promise<ActionResult<VocabularyTranslationResult>>;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [term, setTerm] = useState(initialTerm);
  const [translation, setTranslation] = useState("");
  const [example, setExample] = useState("");
  const [more, setMore] = useState(false);
  const autoTranslate = canTranslate && !isGuest;
  /** The word last sent to the model, so leaving the field again does not ask twice. */
  const [askedFor, setAskedFor] = useState<string | null>(null);
  const inFlight = useRef(false);
  /** Filled in by the model and not edited since: to be checked by the user. */
  const [suggestion, setSuggestion] = useState<"suggested" | "uncertain" | null>(null);
  const [translating, setTranslating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const languageLists = lists.filter((list) => list.language === language);

  async function translate() {
    const word = term.trim();
    // A blur then a click on the button would otherwise ask twice (and spend the quota twice).
    if (word === "" || inFlight.current) return;
    inFlight.current = true;
    setAskedFor(`${language}:${word}`);
    setTranslating(true);
    setNotice(null);
    const result = await onTranslate({ language, terms: [word] }).finally(() => {
      inFlight.current = false;
    });
    setTranslating(false);
    if (!result.ok) return setNotice(result.error);

    switch (result.data.status) {
      case "ready": {
        const found = result.data.translations[0];
        if (!found) return setNotice("Pas de suggestion pour ce mot : tape la traduction toi-même.");
        setTranslation(found.translation);
        setSuggestion(found.uncertain ? "uncertain" : "suggested");
        if (found.example) {
          setExample((current) => (current.trim() === "" ? found.example! : current));
          setMore(true); // to be checked too
        }
        setErrors((current) => ({ ...current, translation: undefined }));
        return;
      }
      case "limit":
        return setNotice(
          `Tu as atteint la limite de ${VOCABULARY_TRANSLATION_LIMITS.termsPerDay} traductions automatiques pour aujourd’hui. Tape la traduction toi-même ou reviens demain.`,
        );
      case "guest":
        return setNotice("La traduction automatique est réservée aux comptes complets.");
      default:
        return setNotice("La traduction automatique est indisponible pour le moment. Tape la traduction toi-même.");
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget; // not available after the first await
    const data = new FormData(form);
    const optional = (key: string) => {
      const value = String(data.get(key) ?? "").trim();
      return value === "" ? undefined : value;
    };
    const result = newVocabularyInputSchema.safeParse({
      language: data.get("language"),
      term: data.get("term"),
      translation: data.get("translation"),
      definition: optional("definition"),
      example: optional("example"),
      sourceName: optional("sourceName"),
      listId: optional("listId"),
    });
    if (!result.success) {
      const fieldErrors: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof NewVocabularyInput;
        fieldErrors[key] ??= issue.message;
      }
      setErrors(fieldErrors);
      if (OPTIONAL.some((key) => fieldErrors[key])) setMore(true);
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    const error = await onAdd(result.data);
    setPending(false);
    if (error) setFormError(error);
    else {
      form.reset();
      setTerm("");
      setTranslation("");
      setExample("");
      setAskedFor(null);
      setSuggestion(null);
      setNotice(null);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="flex gap-2" role="radiogroup" aria-label="Langue">
        {languages.map((lang) => (
          <label key={lang} className="flex-1">
            <input
              type="radio"
              name="language"
              value={lang}
              checked={language === lang}
              onChange={() => setLanguage(lang)}
              className="peer sr-only"
            />
            <span className="cursor-pointer flex min-h-11 items-center justify-center rounded-full border border-line bg-surface px-2 text-center text-[15px] text-ink-soft transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:ring-2 peer-focus-visible:ring-ink">
              {languageInfo(lang).nameFr}
            </span>
          </label>
        ))}
      </div>
      <Field label="Mot ou expression" error={errors.term}>
        <input
          name="term"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          onBlur={() => {
            // Leaving the word with no translation yet: suggest one, with an example, right away.
            const word = term.trim();
            if (autoTranslate && word !== "" && translation.trim() === "" && !translating && askedFor !== `${language}:${word}`) {
              void translate();
            }
          }}
          autoComplete="off"
          autoCapitalize="none"
          className={FIELD}
        />
      </Field>
      <Field label="Traduction" error={errors.translation}>
        <input
          name="translation"
          value={translation}
          onChange={(event) => {
            setTranslation(event.target.value);
            setSuggestion(null);
          }}
          autoComplete="off"
          className={FIELD}
        />
      </Field>
      {suggestion && (
        <p className="-mt-1 text-xs font-medium text-ink-soft">
          à vérifier{suggestion === "uncertain" && " · incertain"}
        </p>
      )}
      {canTranslate && !isGuest && (
        <button
          type="button"
          onClick={translate}
          disabled={translating || term.trim() === ""}
          className={`${QUIET_LINK} disabled:opacity-50`}
        >
          {translating && <Spinner className="mr-2" />}
          {translating ? "Traduction en cours…" : "Traduire et ajouter un exemple"}
        </button>
      )}
      {notice && (
        <p role="status" className="rounded-2xl bg-surface-sunk px-4 py-3 text-sm text-ink-soft">
          {notice}
        </p>
      )}
      <Fold summary="Définition, exemple, source, liste" open={more} onToggle={setMore}>
        <div className="space-y-4">
      <Field label="Définition (facultatif)" error={errors.definition}>
        <input name="definition" autoComplete="off" className={FIELD} />
      </Field>
      <Field label="Exemple (facultatif)" error={errors.example}>
        <textarea
          name="example"
          rows={2}
          value={example}
          onChange={(event) => setExample(event.target.value)}
          className={FIELD}
        />
      </Field>
      <Field label="Source (facultatif)" error={errors.sourceName}>
        <input name="sourceName" autoComplete="off" placeholder="ex. Meduza, Il Post…" className={FIELD} />
      </Field>
      {languageLists.length > 0 && (
        <Field label="Liste (facultatif)" error={errors.listId}>
          <select key={language} name="listId" defaultValue="" className={SELECT}>
            <option value="">Aucune liste</option>
            {languageLists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
        </Field>
      )}
        </div>
      </Fold>
      {formError && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {formError}
        </p>
      )}
      <button type="submit" disabled={pending} className={ACCENT_BUTTON}>
        Ajouter à mes mots
      </button>
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">{label}</span>
        {children}
      </label>
      {error && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
