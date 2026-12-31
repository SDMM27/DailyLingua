"use client";

import { CheckIcon } from "@/components/icons";
import { TappableText, useWordLookup } from "@/components/vocabulary/word-lookup";
import type { Language } from "@/lib/schemas/common";
import type { ComprehensionQuestion } from "@/lib/schemas/mission";

/** One question alone on its screen. Once answered, only the chosen and the right answers stay: the feedback fits without scrolling. */
export function QuestionStep({
  language,
  question,
  chosen,
  onAnswer,
}: {
  language: Language;
  question: ComprehensionQuestion;
  chosen: number | undefined;
  onAnswer: (optionIndex: number) => void;
}) {
  const canLookUp = useWordLookup();
  const isAnswered = chosen !== undefined;
  return (
    <fieldset className="mt-auto space-y-3">
      <legend className="sr-only">Choisis une réponse</legend>
      {question.options.map((option, index) => {
        const isCorrect = index === question.answerIndex;
        const isChosen = index === chosen;
        if (isAnswered && !isCorrect && !isChosen) return null;
        const className = "flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-[17px] leading-snug";
        if (!isAnswered) {
          return (
            <button key={index} type="button" lang={language} onClick={() => onAnswer(index)} className={`${className} border-line bg-surface transition-transform active:scale-[0.98]`}>
              {option}
            </button>
          );
        }
        // Once answered, an option is no longer a button: its words can then be touched.
        return (
          <div key={index} lang={language} className={`${className} ${isCorrect ? "border-success bg-success-soft" : "border-danger bg-danger-soft"}`}>
            <span className="min-w-0 flex-1">
              <span lang="fr" className="sr-only">
                {isChosen ? "Ta réponse : " : "La bonne réponse : "}
              </span>
              {canLookUp ? <TappableText language={language} text={option} /> : option}
            </span>
            {isCorrect && <CheckIcon width={20} height={20} strokeWidth={3} className="shrink-0 text-success" />}
          </div>
        );
      })}
    </fieldset>
  );
}

/** What the answer was worth, above the button. The live region stays in place: only its text changes. */
export function QuestionFeedback({ question, chosen }: { question: ComprehensionQuestion; chosen: number | undefined }) {
  const right = chosen === question.answerIndex;
  return (
    <div role="status">
      {chosen !== undefined && (
        <div className={`mb-3 max-h-[30dvh] overflow-y-auto rounded-2xl px-4 py-3 ${right ? "bg-success-soft" : "bg-danger-soft"}`}>
          <p className={`font-bold ${right ? "text-success" : "text-danger"}`}>{right ? "Oui, c’est ça." : "Pas tout à fait."}</p>
          <p className="mt-0.5 text-[15px] leading-snug">{question.explanation}</p>
        </div>
      )}
    </div>
  );
}
