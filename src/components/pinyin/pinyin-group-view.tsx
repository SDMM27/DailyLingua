"use client";

import Link from "next/link";
import { DraftBadge } from "@/components/ui/draft-badge";
import { languageStyle } from "@/components/ui/language-style";
import { Card, Eyebrow, LanguageTag } from "@/components/ui/primitives";
import { pinyinAudioPath, syllableLabel } from "@/lib/domain/pinyin";
import type { AlphabetCard } from "@/lib/schemas/alphabet";
import type { DateKey, Language } from "@/lib/schemas/common";
import type { PinyinExercise, PinyinNote } from "@/lib/schemas/pinyin";
import { PinyinPractice } from "./pinyin-practice";
import { SyllableButton } from "./pinyin-exercise";

/** One group of pinyin: its sounds to hear, the group's tip, then a button that runs the generated exercises. */
export function PinyinGroupView({
  group,
  exercises,
  language,
  card,
  today,
  persist,
  draft,
  position,
  next,
}: {
  group: { id: string; title: string; summary: string; notes: PinyinNote[]; tip?: string };
  exercises: PinyinExercise[];
  language: Language;
  card?: AlphabetCard;
  today: DateKey;
  persist: boolean;
  /** The course has not been reviewed by a native speaker yet. */
  draft: boolean;
  /** The group's place in the course. */
  position: { number: number; count: number };
  /** Where to go once the group is passed. */
  next: { href: string; label: string };
}) {
  const style = languageStyle(language);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/pinyin?langue=${language}`} className="min-h-11 content-center text-sm font-medium text-muted hover:text-ink">
          ← Pinyin
        </Link>
        <div className="flex items-center gap-2">
          <LanguageTag language={language} />
          {draft && <DraftBadge />}
        </div>
      </div>

      <header>
        <Eyebrow className="mb-2">
          Pinyin et tons · groupe {position.number} sur {position.count}
        </Eyebrow>
        <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance sm:text-4xl">{group.title}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{group.summary}</p>
      </header>

      <ul aria-label="Les sons du groupe" className="space-y-3">
        {group.notes.map((note) => (
          <li key={note.sound}>
            <article className="rounded-2xl border border-line bg-surface px-4 py-4">
              <h2 className={`font-serif text-3xl leading-none font-semibold ${style.text}`}>{note.sound}</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{note.fr}</p>
              {note.examples.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                  {note.examples.map((id) => (
                    <SyllableButton key={id} path={pinyinAudioPath(language, id)} label={syllableLabel(id)} />
                  ))}
                </div>
              )}
            </article>
          </li>
        ))}
      </ul>

      {group.tip && (
        <Card className={`${style.softBg} border-transparent`}>
          <Eyebrow>À retenir</Eyebrow>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{group.tip}</p>
        </Card>
      )}

      {/* Remounted per group: the exercise state belongs to it. */}
      <PinyinPractice key={group.id} groupId={group.id} exercises={exercises} language={language} card={card} today={today} persist={persist} next={next} />
    </div>
  );
}
