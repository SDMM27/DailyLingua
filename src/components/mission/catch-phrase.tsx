"use client";

import { useId, useRef, useState, type RefObject } from "react";
import { addWord, translateWords } from "@/app/actions/vocabulary";
import { callAction } from "@/components/app-update/call-action";
import { clockTime } from "@/lib/domain/video-session";
import type { Language } from "@/lib/schemas/common";
import { VOCABULARY_TRANSLATION_LIMITS } from "@/lib/schemas/vocabulary";
import type { WatchPlayerHandle } from "./watch-player";

export interface CaughtPhrase {
  text: string;
  translation: string;
  /** Moment of the video, null when it was watched outside the app. */
  at: number | null;
}

const INPUT = "mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-base focus:border-ink-soft focus:outline-none";
/** Seconds replayed before the moment a phrase was caught: it was said just before the tap. */
const REPLAY_BEFORE = 4;

const NOTICES = {
  guest: "La traduction automatique est réservée aux comptes complets. Écris ta traduction.",
  limit: "Tu as utilisé les traductions automatiques du jour. Écris ta traduction.",
  unavailable: "La traduction n’est pas arrivée. Écris-la toi-même.",
} as const;

/** « J’ai entendu quelque chose »: pauses the video, writes down what was heard and keeps it in the vocabulary. */
export function CatchPhrase({
  player,
  language,
  sourceName,
  caught,
  wanted,
  persist,
  onCaught,
}: {
  player: RefObject<WatchPlayerHandle | null>;
  language: Language;
  sourceName: string;
  caught: readonly CaughtPhrase[];
  /** Phrases the level asks for. */
  wanted: number;
  persist: boolean;
  onCaught: (phrase: CaughtPhrase) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [translation, setTranslation] = useState("");
  const [busy, setBusy] = useState<"translate" | "save" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function start() {
    setAt(player.current?.time() ?? null);
    player.current?.pause();
    setNotice(null);
    setOpen(true);
    requestAnimationFrame(() => input.current?.focus());
  }

  async function translate() {
    setBusy("translate");
    setNotice(null);
    const term = text.trim();
    const result = await callAction(() => translateWords({ language, terms: [term] }));
    setBusy(null);
    if (!result.ok) return setNotice(result.error);
    if (result.data.status !== "ready") return setNotice(NOTICES[result.data.status]);
    const [found] = result.data.translations;
    if (!found) return setNotice(NOTICES.unavailable);
    setTranslation(found.translation);
    if (found.uncertain) setNotice("À vérifier : la phrase est peut-être mal écrite. Réécoute-la.");
  }

  async function save() {
    const phrase = { text: text.trim(), translation: translation.trim(), at };
    if (persist) {
      setBusy("save");
      const moment = at === null ? "" : `, ${clockTime(at)}`;
      const result = await callAction(() =>
        addWord({ language, term: phrase.text, translation: phrase.translation, sourceName: `${sourceName.slice(0, 100)}${moment}` }),
      );
      setBusy(null);
      if (!result.ok) return setNotice(result.error);
    }
    onCaught(phrase);
    setText("");
    setTranslation("");
    setNotice(null);
    setOpen(false);
  }

  return (
    <section aria-label="Phrases attrapées" className="space-y-3">
      {open ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (busy === null && text.trim() && translation.trim()) void save();
          }}
          className="space-y-3 rounded-3xl bg-surface-sunk p-4"
        >
          <div>
            <label htmlFor={`${id}-text`} className="text-sm font-semibold">
              Qu’as-tu entendu ?
            </label>
            <input
              ref={input}
              id={`${id}-text`}
              lang={language}
              dir="auto"
              value={text}
              readOnly={busy !== null}
              maxLength={VOCABULARY_TRANSLATION_LIMITS.term}
              autoComplete="off"
              autoCapitalize="none"
              onChange={(event) => setText(event.target.value)}
              className={INPUT}
            />
            {at !== null && (
              <button
                type="button"
                onClick={() => player.current?.playFrom(at - REPLAY_BEFORE)}
                className="min-h-11 text-sm text-ink-soft underline underline-offset-4"
              >
                Réécouter ce passage ({clockTime(at)})
              </button>
            )}
          </div>
          <div>
            <label htmlFor={`${id}-translation`} className="text-sm font-semibold">
              Ce que ça veut dire
            </label>
            <input id={`${id}-translation`} value={translation} readOnly={busy !== null} maxLength={200} autoComplete="off" onChange={(event) => setTranslation(event.target.value)} className={INPUT} />
            {persist && (
              <button
                type="button"
                onClick={() => void translate()}
                disabled={busy !== null || !text.trim()}
                className="min-h-11 text-sm text-ink-soft underline underline-offset-4 disabled:opacity-40"
              >
                {busy === "translate" ? "Traduction…" : "Traduire pour moi"}
              </button>
            )}
          </div>
          {notice && (
            <p role="status" className="text-sm">
              {notice}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy !== null || !text.trim() || !translation.trim()}
              className="min-h-12 flex-1 rounded-2xl bg-ink px-4 font-semibold text-paper disabled:opacity-40"
            >
              {busy === "save" ? "J’enregistre…" : "Garder"}
            </button>
            <button type="button" onClick={() => setOpen(false)} disabled={busy !== null} className="disabled:opacity-40 min-h-12 rounded-2xl px-4 font-semibold text-ink-soft">
              Annuler
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={start} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-[var(--accent)] px-4 text-left font-semibold">
          J’ai attrapé une phrase !
          <span className="shrink-0 text-sm text-ink-soft">
            {caught.length} / {wanted}
          </span>
        </button>
      )}
      <ul className="space-y-2">
        {caught.map((phrase, i) => (
          <li key={i} className="voyage-pop flex items-center justify-between gap-3 rounded-2xl bg-surface-sunk px-4 py-2.5">
            <span className="min-w-0">
              <span lang={language} dir="auto" className="block font-serif text-[17px] font-semibold break-words">
                {phrase.text}
              </span>
              <span className="block text-sm break-words text-ink-soft">{phrase.translation}</span>
            </span>
            {phrase.at !== null && (
              <button
                type="button"
                onClick={() => player.current?.playFrom(phrase.at! - REPLAY_BEFORE)}
                aria-label={`Réécouter : ${phrase.text}`}
                className="min-h-11 min-w-11 shrink-0 text-sm font-semibold underline underline-offset-4"
              >
                {clockTime(phrase.at)}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
