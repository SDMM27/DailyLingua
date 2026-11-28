"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

export interface GridLetter {
  /** The lower-case letter: unique in an alphabet. */
  key: string;
  upper: string;
  lower: string;
  /** How the letter is shown on its own, when it cannot be written alone. */
  shown: string;
  name: string;
  /** Letter-by-letter reading in Latin characters. */
  latin: string;
  soundFr: string;
  example: { word: string; translation: string };
  seen: boolean;
}

/**
 * The letters of an alphabet: 5 columns on a phone, 8 from 1024 px. A seen letter is an accent tile, an unseen one a dashed
 * tile with « ? ». Each tile is named for a screen reader (letter, reading, seen or not); tapping one opens a sheet with
 * the letter, its sound and an example word, and focus goes back to the tile when the sheet closes.
 */
export function LetterGrid({ letters, language }: { letters: readonly GridLetter[]; language: string }) {
  const t = useTranslations("alphabet");
  const titleId = useId();
  const [open, setOpen] = useState<GridLetter | null>(null);
  const tiles = useRef(new Map<string, HTMLButtonElement>());
  const returnTo = useRef<string | null>(null);

  // The sheet restores focus itself, but a tapped button is not always focused (Safari): the tile is focused explicitly.
  useEffect(() => {
    if (open === null && returnTo.current !== null) {
      tiles.current.get(returnTo.current)?.focus();
      returnTo.current = null;
    }
  }, [open]);

  return (
    <>
      <ul aria-label={t("gridLabel")} className="grid grid-cols-5 gap-2 lg:grid-cols-8">
        {letters.map((letter) => (
          <li key={letter.key}>
            <button
              type="button"
              ref={(element) => {
                if (element) tiles.current.set(letter.key, element);
                else tiles.current.delete(letter.key);
              }}
              aria-label={t(letter.seen ? "letterSeen" : "letterNew", { letter: letter.upper, sound: letter.latin })}
              onClick={() => {
                returnTo.current = letter.key;
                setOpen(letter);
              }}
              className={`flex aspect-square min-h-11 w-full items-center justify-center rounded-xl border text-2xl font-semibold ${letter.seen ? "border-lang bg-lang-soft text-ink" : "border-2 border-dashed border-line text-muted"}`}
            >
              <span aria-hidden="true" lang={letter.seen ? language : undefined}>{letter.seen ? letter.shown : "?"}</span>
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <Sheet labelledBy={titleId} onClose={() => setOpen(null)}>
          <h2 id={titleId} data-sheet-title tabIndex={-1} lang={language} className="sd-display mb-4 text-6xl outline-none">
            {open.shown}
            {open.lower !== open.upper && open.shown === open.upper && <span className="ms-3 text-muted">{open.lower}</span>}
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="meta">{t("sheet.name")}</dt>
              <dd lang={language}>{open.name}</dd>
            </div>
            <div>
              <dt className="meta">{t("sheet.sound")}</dt>
              <dd>
                <span className="font-semibold">{open.latin}</span>
                <span className="block text-muted">{open.soundFr}</span>
              </dd>
            </div>
            <div>
              <dt className="meta">{t("sheet.example")}</dt>
              <dd>
                <span lang={language} className="font-semibold">{open.example.word}</span>
                <span className="block text-muted">{open.example.translation}</span>
              </dd>
            </div>
          </dl>
          <div className="mt-5">
            <Button variant="secondary" className="w-full" onClick={() => setOpen(null)}>{t("sheet.close")}</Button>
          </div>
        </Sheet>
      )}
    </>
  );
}
