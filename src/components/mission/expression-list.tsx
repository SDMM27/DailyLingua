"use client";

import { CheckIcon, PlusIcon } from "@/components/icons";
import { TappableText } from "@/components/vocabulary/word-lookup";
import type { Language } from "@/lib/schemas/common";
import type { Expression } from "@/lib/schemas/mission";

export function ExpressionList({
  language,
  expressions,
  saved,
  onSave,
}: {
  language: Language;
  expressions: Expression[];
  saved: ReadonlySet<string>;
  /** Adds the expression to the vocabulary. A saved expression stays there: it is managed in "Mots". */
  onSave: (expressionId: string) => void;
}) {
  return (
    <ul className="divide-y divide-line">
      {expressions.map((e) => {
        const isSaved = saved.has(e.id);
        return (
          <li key={e.id} className="flex gap-3 pt-4 pb-1.5 first:pt-0">
            <div className="min-w-0 flex-1">
              <p lang={language} className="font-serif text-xl leading-snug font-semibold">
                {e.text}
              </p>
              <p className="text-[15px] text-ink-soft">{e.translation}</p>
              <details>
                <summary className="flex min-h-11 cursor-pointer items-center text-sm text-ink-soft underline underline-offset-4">
                  Voir un exemple<span className="sr-only"> avec « {e.text} »</span>
                </summary>
                <p lang={language} className="font-serif-italic text-[15px] text-ink-soft italic">
                  <TappableText language={language} text={e.example} />
                </p>
                {e.note && <p className="mt-1 text-sm text-muted">{e.note}</p>}
              </details>
            </div>
            <button
              type="button"
              onClick={() => onSave(e.id)}
              disabled={isSaved}
              aria-label={isSaved ? `« ${e.text} » est dans tes mots` : `Ajouter « ${e.text} » aux mots`}
              className={`grid size-11 shrink-0 place-items-center rounded-full border transition-colors disabled:cursor-default ${
                isSaved ? "border-ink bg-ink text-paper" : "border-line text-ink-soft hover:border-ink-soft"
              }`}
            >
              {isSaved ? <CheckIcon width={16} height={16} /> : <PlusIcon width={16} height={16} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
