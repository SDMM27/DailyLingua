"use client";

import type { LegacyCorrection } from "@dailylingua/data";
import { WRITING_CRITERIA, type StoredWritingFeedback } from "@dailylingua/schemas";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { segmentText } from "@/lib/history";

type Side = "mine" | "corrected";

/**
 * A text and its latest AI correction. On a phone a `Mon texte | Corrigé` toggle (`aria-pressed`, « Corrigé » first)
 * shows one version at a time; from `lg` both are side by side. The corrections are `<del>` and `<ins>`, so the
 * strikethrough and the underline carry the meaning, not the colour. Below, « Pourquoi » lists the remarks.
 */
export function ProductionView({ text, language, explanationLanguage, stored, legacy = null }: {
  text: string;
  language: string;
  explanationLanguage?: string;
  stored: StoredWritingFeedback | null;
  /** A correction written by the old app, shown as is when there is no current one. */
  legacy?: LegacyCorrection | null;
}) {
  const t = useTranslations("production");
  const x = useTranslations("writingFeedback");
  const [side, setSide] = useState<Side>("corrected");
  const feedback = stored?.feedback;
  const segments = segmentText(text, feedback?.corrections ?? []);
  const sides: Side[] = ["mine", "corrected"];
  const pane = (which: Side) => `${side === which ? "block" : "hidden"} lg:block`;

  return (
    <div className="space-y-6">
      {feedback && (
        <div role="group" aria-label={t("toggleLabel")} className="inline-flex rounded-xl border border-line bg-surface p-1 lg:hidden">
          {sides.map((which) => (
            <button
              key={which}
              type="button"
              aria-pressed={side === which}
              onClick={() => setSide(which)}
              className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold ${side === which ? "bg-accent text-accent-ink" : "text-muted"}`}
            >
              {t(which)}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="production-mine" className={`${feedback ? pane("mine") : "block"} rounded-card border border-line bg-surface p-4`}>
          <h2 id="production-mine" className="meta">{t("mine")}</h2>
          <p className="mt-2 whitespace-pre-wrap break-words" lang={language} dir="auto">
            {segments.map((segment, index) => segment.kind === "text"
              ? <span key={index}>{segment.text}</span>
              : <del key={index}>{segment.original}</del>)}
          </p>
        </section>
        {feedback ? (
          <section aria-labelledby="production-corrected" className={`${pane("corrected")} rounded-card border border-line bg-surface p-4`}>
            <h2 id="production-corrected" className="meta">{t("corrected")}</h2>
            <p className="mt-2 whitespace-pre-wrap break-words" lang={language} dir="auto">
              {segments.map((segment, index) => segment.kind === "text"
                ? <span key={index}>{segment.text}</span>
                : <ins key={index} className="font-bold underline">{segment.corrected}</ins>)}
            </p>
          </section>
        ) : (
          legacy ? null : <p className="text-muted" role="status">{t("noCorrection")}</p>
        )}
      </div>

      {!feedback && legacy && <LegacyView legacy={legacy} language={language} />}

      {feedback && (
        <>
          <p lang={explanationLanguage} dir="auto">
            <span className="meta">{t("strength")}</span>
            <span className="mt-1 block">{feedback.strength}</span>
          </p>
          {feedback.corrections.length > 0 && (
            <section aria-labelledby="production-why" className="space-y-3">
              <h2 id="production-why" className="sd-display text-2xl">{t("why")}</h2>
              <ul className="space-y-3">
                {feedback.corrections.map((correction, index) => (
                  <li key={index} className="space-y-1 break-words rounded-card border border-line bg-surface p-4">
                    <p dir="auto" lang={language}><del>{correction.original}</del> → <ins className="font-bold underline">{correction.corrected}</ins></p>
                    <p className="text-muted" lang={explanationLanguage} dir="auto">{correction.explanation}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="production-native" className="space-y-2">
            <h2 id="production-native" className="meta">{t("native")}</h2>
            <p className="whitespace-pre-wrap break-words" lang={language} dir="auto">{feedback.nativeVersion}</p>
          </section>
          <section aria-labelledby="production-scores" className="space-y-2">
            <h2 id="production-scores" className="meta">{t("scores")}</h2>
            <dl className="space-y-2">
              {WRITING_CRITERIA.map((criterion) => (
                <div key={criterion}>
                  <dt className="font-medium">{x(`scores.${criterion}`)} · {feedback.scores[criterion].score}/5</dt>
                  <dd className="break-words text-muted" lang={explanationLanguage} dir="auto">{feedback.scores[criterion].comment}</dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      )}
    </div>
  );
}

/** The correction of the old app: whatever it holds, as text nodes (corrected text, remarks, scores). */
function LegacyView({ legacy, language }: { legacy: LegacyCorrection; language: string }) {
  const t = useTranslations("production");
  const x = useTranslations("writingFeedback");
  // The old app used the same four criteria: translated when known, the raw name otherwise.
  const criterionLabel = (criterion: string) =>
    (WRITING_CRITERIA as readonly string[]).includes(criterion) ? x(`scores.${criterion}` as never) : criterion;
  return (
    <section aria-labelledby="production-legacy" className="space-y-4">
      <h2 id="production-legacy" className="sd-display text-2xl">{t("legacyTitle")}</h2>
      {legacy.nativeVersion && (
        <div className="rounded-card border border-line bg-surface p-4">
          <h3 className="meta">{t("legacyCorrected")}</h3>
          <p className="mt-2 whitespace-pre-wrap break-words" lang={language} dir="auto">{legacy.nativeVersion}</p>
        </div>
      )}
      {legacy.strength && <p className="break-words" dir="auto">{legacy.strength}</p>}
      {legacy.remarks.length > 0 && (
        <ul className="space-y-3">
          {legacy.remarks.map((remark, index) => (
            <li key={index} className="space-y-1 break-words rounded-card border border-line bg-surface p-4">
              {(remark.original || remark.corrected) && (
                <p dir="auto" lang={language}>
                  {remark.original && <del>{remark.original}</del>}
                  {remark.original && remark.corrected && " → "}
                  {remark.corrected && <ins className="font-bold underline">{remark.corrected}</ins>}
                </p>
              )}
              {remark.explanation && <p className="text-muted" dir="auto">{remark.explanation}</p>}
            </li>
          ))}
        </ul>
      )}
      {legacy.scores.length > 0 && (
        <dl className="space-y-2">
          {legacy.scores.map((score) => (
            <div key={score.criterion}>
              <dt className="font-medium">{criterionLabel(score.criterion)} · {score.score}/5</dt>
              {score.comment && <dd className="break-words text-muted" dir="auto">{score.comment}</dd>}
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
