"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GuestTrialForm } from "@/components/auth/guest-trial-form";
import { CloseIcon } from "@/components/icons";
import { accentVars } from "@/components/ui/language-style";
import { Celebration } from "@/components/unit/celebration";
import { ExerciseRunner } from "@/components/unit/exercise-runner";
import { ClipButton } from "@/components/unit/item-view";
import { CafeScene } from "@/components/voyage/scenes";
import { FIRST_PHRASE_LANGUAGES, firstPhrase } from "@/lib/domain/first-phrases";
import { GUEST_TRIAL_DAYS } from "@/lib/domain/guest-trial";
import { LANGUAGE_CODES, languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";

/** The legal link, in the colours of the screen it closes. */
function PrivacyLink() {
  return (
    <p className="text-center text-sm">
      <Link href="/confidentialite" className="inline-flex min-h-11 items-center underline underline-offset-4 opacity-80">
        Politique de confidentialité
      </Link>
    </p>
  );
}

const ALL_LANGUAGES = [...LANGUAGE_CODES].sort((a, b) => languageInfo(a).nameFr.localeCompare(languageInfo(b).nameFr, "fr"));

/**
 * The public page: choose a language, build a first real sentence, and only then the free trial or an
 * account. Nothing is saved before that.
 */
export function FirstContact({ supabaseUrl, supabaseKey, turnstileSiteKey }: { supabaseUrl: string; supabaseKey: string; turnstileSiteKey?: string }) {
  const [screen, setScreen] = useState<"welcome" | "try" | "start">("welcome");
  const [tried, setTried] = useState(false);
  const [language, setLanguage] = useState<Language>(FIRST_PHRASE_LANGUAGES[0]!);
  const [expanded, setExpanded] = useState(false);
  const phrase = firstPhrase(language);
  const name = languageInfo(language).nameFr.toLowerCase();

  // Each screen is a history entry: the phone's back gesture returns to the previous one.
  useEffect(() => {
    const back = (event: PopStateEvent) => setScreen((event.state as { screen?: typeof screen } | null)?.screen ?? "welcome");
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  function show(next: typeof screen) {
    window.history.pushState({ screen: next }, "");
    setScreen(next);
    window.scrollTo(0, 0);
  }

  if (screen === "try") {
    return (
      <div className="voyage mx-auto max-w-xl" style={accentVars(phrase.language)}>
        <div className="relative -mx-4 -mt-6 overflow-hidden sm:mx-0 sm:mt-0 sm:rounded-t-3xl">
          <CafeScene height={230} />
          <button
            type="button"
            aria-label="Revenir au début"
            onClick={() => window.history.back()}
            className="absolute top-3 left-3 grid size-11 place-items-center rounded-full bg-paper"
          >
            <CloseIcon width={24} height={24} />
          </button>
        </div>
        <div className="relative -mt-8 mb-6 flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-md">
          {phrase.line.audio && <ClipButton path={phrase.line.audio} label="Écouter la phrase" />}
          <p>
            <span lang={phrase.language} className="block font-serif text-xl leading-snug">
              {phrase.line.text}
            </span>
            <span className="text-sm text-ink-soft">{phrase.line.translation}</span>
          </p>
        </div>
        {phrase.language !== language && (
          <p className="mb-4 text-sm text-ink-soft">
            Cette première scène est en {languageInfo(phrase.language).nameFr.toLowerCase()}. Ensuite, on passe à ta langue : {name}.
          </p>
        )}
        <h1 className="sr-only">Ta première phrase</h1>
        <ExerciseRunner
          key={phrase.language}
          single
          items={[phrase.item]}
          language={phrase.language}
          onDone={() => {
            setTried(true);
            show("start");
          }}
        />
      </div>
    );
  }

  if (screen === "start") {
    return (
      <div className="voyage mx-auto max-w-xl space-y-6" style={accentVars(language)}>
        {tried ? (
          <>
            <Celebration eyebrow="C’est fait" title="Ta première commande !" streak={null} />
            <div className="flex items-center gap-3">
              {phrase.answerAudio && <ClipButton path={phrase.answerAudio} label="Écouter ta phrase" />}
              <p lang={phrase.language} className="font-serif text-xl">
                {phrase.item.answer}
              </p>
            </div>
          </>
        ) : (
          <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight">Commence avec tes bases en {name}</h1>
        )}
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold">On continue ?</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">
              {GUEST_TRIAL_DAYS} jours d’essai, sans e-mail. Ensuite, un compte gratuit garde ta progression.
            </p>
          </div>
          <GuestTrialForm supabaseUrl={supabaseUrl} supabaseKey={supabaseKey} turnstileSiteKey={turnstileSiteKey} language={language} />
          <Link href="/connexion" className="flex min-h-12 items-center justify-center font-semibold underline underline-offset-4">
            Créer un compte ou me connecter
          </Link>
          <PrivacyLink />
        </section>
      </div>
    );
  }

  return (
    <div className="voyage mx-auto max-w-xl" style={accentVars(language)}>
      {/* On a phone the colour fills the whole screen, down to the home indicator: the negative margin takes
          back the room `main` keeps for the tab bar, which is hidden here. */}
      <section className="-mx-4 -mt-6 -mb-[calc(6rem+env(safe-area-inset-bottom))] flex min-h-dvh flex-col overflow-hidden bg-flood text-on-flood sm:mx-0 sm:my-0 sm:min-h-0 sm:rounded-3xl">
        <div className="flex items-center justify-between pt-2 pr-3 pl-5">
          <span className="font-serif text-lg font-semibold">Daily Lingua</span>
          <Link href="/connexion" className="inline-flex min-h-11 items-center px-2 text-[15px] font-semibold underline underline-offset-4">
            J’ai déjà un compte
          </Link>
        </div>
        <div className="px-5 pt-2 pb-4">
          <h1 className="font-serif text-4xl leading-[1.1] font-semibold tracking-tight text-balance">Apprends avec ce que tu aimes.</h1>
          <p className="mt-2 text-[17px]">Des scènes de la vraie vie, quelques minutes par jour.</p>
          <div role="group" aria-label="Langue à apprendre" className="mt-4 flex flex-wrap gap-2">
            {(expanded ? ALL_LANGUAGES : FIRST_PHRASE_LANGUAGES).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={language === code}
                onClick={() => setLanguage(code)}
                className={`min-h-11 rounded-full border-[1.5px] px-4 text-[15px] font-semibold ${
                  language === code ? "border-on-flood bg-on-flood text-[#4c2718]" : "border-on-flood/50"
                }`}
              >
                {languageInfo(code).nameFr}
              </button>
            ))}
            {!expanded && (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="min-h-11 rounded-full border-[1.5px] border-dashed border-on-flood/50 px-4 text-[15px] font-semibold"
              >
                + {ALL_LANGUAGES.length - FIRST_PHRASE_LANGUAGES.length} langues
              </button>
            )}
          </div>
        </div>
        <div className="mt-auto">
          <CafeScene height={170} />
        </div>
        <div className="space-y-1 px-5 pt-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => show("try")}
            className="min-h-14 w-full rounded-2xl bg-on-flood px-5 text-[17px] font-bold text-[#4c2718] transition-transform active:scale-[0.98]"
          >
            Essayer en une minute
          </button>
          <button
            type="button"
            onClick={() => {
              setTried(false);
              show("start");
            }}
            className="min-h-12 w-full font-semibold underline underline-offset-4"
          >
            J’ai déjà des bases
          </button>
          <PrivacyLink />
        </div>
      </section>
    </div>
  );
}
