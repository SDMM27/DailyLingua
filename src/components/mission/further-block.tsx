"use client";

import Link from "next/link";
import { type ReactNode, useState, useTransition } from "react";
import { saveMusicStyles } from "@/app/actions/music";
import { PILL_BUTTON_CLASS } from "@/components/ui/listen-button";
import { Eyebrow, LanguageTag } from "@/components/ui/primitives";
import { MUSIC_CATALOG } from "@/lib/content/music-catalog";
import { MUSIC_STYLE_LABELS } from "@/lib/domain/labels";
import { musicOfTheDay } from "@/lib/domain/music";
import type { DateKey, Language } from "@/lib/schemas/common";
import { MUSIC_STYLES, type MusicStyle } from "@/lib/schemas/music";
import { MusicCard } from "./music-card";

/**
 * « Pour aller plus loin »: more to do once the mission is over, counted in no activity. Folded
 * while the mission runs, open and highlighted once it is finished. Per language: more contents at
 * the learner's level (rendered by the page), the words still due, and the day's playlist.
 */
export function FurtherBlock({
  finished,
  languages,
  contents,
  reviewsLeft,
  musicStyles,
  today,
  persist,
}: {
  finished: boolean;
  languages: Language[];
  contents: Partial<Record<Language, ReactNode>>;
  reviewsLeft: Partial<Record<Language, number>>;
  musicStyles: MusicStyle[];
  today: DateKey;
  persist: boolean;
}) {
  const [styles, setStyles] = useState<MusicStyle[]>(musicStyles);
  const [editing, setEditing] = useState(musicStyles.length === 0);
  const [draft, setDraft] = useState<MusicStyle[]>(musicStyles);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const music = languages.map((language) => ({ language, day: musicOfTheDay(MUSIC_CATALOG, language, styles, today) }));
  const hasMusic = music.some((m) => m.day !== null);

  function toggleDraft(style: MusicStyle) {
    setDraft((d) => (d.includes(style) ? d.filter((s) => s !== style) : MUSIC_STYLES.filter((s) => s === style || d.includes(s))));
  }

  function save() {
    const previous = styles;
    const next = MUSIC_STYLES.filter((s) => draft.includes(s));
    setStyles(next);
    setEditing(false);
    setError(null);
    if (!persist) return;
    startTransition(async () => {
      const result = await saveMusicStyles(next);
      if (!result.ok) {
        setStyles(previous);
        setDraft(previous);
        setError(result.error);
      }
    });
  }

  return (
    <details
      open={finished}
      className={`group rounded-3xl border p-5 sm:p-6 ${finished ? "border-ink/20 bg-surface" : "border-line"}`}
    >
      <summary className="cursor-pointer list-none">
        {finished && <Eyebrow className="mb-1">Mission terminée</Eyebrow>}
        <span className="font-serif text-xl font-semibold tracking-tight">Pour aller plus loin</span>
        <span className="mt-1 block text-sm text-ink-soft">
          D’autres contenus de ton niveau, tes révisions et la musique du jour.
        </span>
      </summary>

      <div className="mt-5 space-y-8">
        {hasMusic && (
          <div className="space-y-3">
            {editing ? (
              <>
                <p className="text-sm text-ink-soft">Choisis tes styles de musique, pour toutes tes langues :</p>
                <div className="flex flex-wrap gap-2">
                  {MUSIC_STYLES.map((style) => (
                    <button
                      key={style}
                      type="button"
                      aria-pressed={draft.includes(style)}
                      onClick={() => toggleDraft(style)}
                      className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
                        draft.includes(style) ? "border-ink bg-ink text-paper" : "border-line text-ink-soft"
                      }`}
                    >
                      {MUSIC_STYLE_LABELS[style]}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={save} disabled={pending} className={PILL_BUTTON_CLASS}>
                  Enregistrer mes styles
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraft(styles);
                  setEditing(true);
                }}
                className={PILL_BUTTON_CLASS}
              >
                Changer mes styles
              </button>
            )}
            {error && (
              <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
                {error}
              </p>
            )}
          </div>
        )}

        {music.map(({ language, day }) => {
          const left = reviewsLeft[language] ?? 0;
          return (
            <section key={language} className="space-y-4">
              <LanguageTag language={language} />
              {contents[language]}
              {left > 0 && (
                <Link href="/vocabulaire" className="flex min-h-11 items-center text-sm font-medium underline underline-offset-4">
                  {left} mot{left > 1 ? "s" : ""} encore à revoir
                </Link>
              )}
              {day && <MusicCard language={language} day={day} />}
            </section>
          );
        })}
      </div>
    </details>
  );
}
