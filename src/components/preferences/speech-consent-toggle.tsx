"use client";

import { useState, useTransition } from "react";
import { setSpeechConsent } from "@/app/actions/speech";

/** Consent to send the voice for transcription, saved at once (it is not part of the preferences form). */
export function SpeechConsentToggle({ initial }: { initial: boolean }) {
  const [consent, setConsent] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    setConsent(next);
    setError(null);
    startTransition(async () => {
      const result = await setSpeechConsent(next);
      if (!result.ok) {
        setConsent(!next);
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex min-h-11 items-start gap-3">
      <input
        id="speech-consent"
        type="checkbox"
        checked={consent}
        disabled={pending}
        onChange={(e) => change(e.target.checked)}
        aria-describedby="speech-consent-hint"
        className="mt-0.5 size-6 shrink-0 accent-[var(--ink)]"
      />
      <div>
        <label htmlFor="speech-consent" className="block font-semibold">
          M’enregistrer pour la production orale
        </label>
        <p id="speech-consent-hint" className="text-sm text-ink-soft">
          Ta voix est envoyée à AssemblyAI (serveurs dans l’Union européenne) pour être transcrite, puis supprimée ;
          seul le texte est gardé. Décoche pour retirer ton accord.
        </p>
        {error && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
