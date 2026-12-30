"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { prepareTodayMission } from "@/app/actions/mission";
import { TrialOverCard } from "@/components/auth/trial-over-card";
import { RestDayCard } from "@/components/mission/rest-day-card";
import { ContentChoice } from "@/components/mission/content-choice";
import type { ContentProposal } from "@/lib/generation/generate-mission";
import type { Language } from "@/lib/schemas/common";
import { Card, Eyebrow, Spinner } from "@/components/ui/primitives";

/** Another request is writing the mission: ask again after this delay, at most this many times. */
const POLL_DELAY_MS = 4000;
const MAX_POLLS = 15;

type State =
  | { kind: "choosing" }
  | { kind: "working" }
  | { kind: "failed"; message: string }
  | { kind: "no-content" }
  | { kind: "choice-unavailable" }
  | { kind: "pick-not-loaded" }
  | { kind: "rest-day" }
  | { kind: "signup-required" };

const BUTTON =
  "mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper";

/**
 * Shown instead of the mission while there is none. With contents to choose from, the learner picks
 * one per language first; otherwise the server is asked right away. Writing the mission can take
 * several seconds, then the page reloads. The server is idempotent, so asking again is safe.
 */
export function MissionPreparing({
  proposals = [],
  pickMissing,
  autoStart = false,
}: {
  proposals?: ContentProposal[];
  /** The content picked in the reading list cannot be used. */
  pickMissing?: boolean;
  /** The learner chose on the home page: write the mission on the first contents without asking again. */
  autoStart?: boolean;
}) {
  const router = useRouter();
  const direct = autoStart && proposals.length > 0 && !pickMissing;
  const choosing = proposals.length > 0 && !direct;
  // A picked content that cannot be shown: never write the mission on another one without asking.
  const pickNotLoaded = !choosing && pickMissing === true;
  const [state, setState] = useState<State>({ kind: choosing ? "choosing" : pickNotLoaded ? "pick-not-loaded" : "working" });
  const started = useRef(false);
  const cancelled = useRef(false);
  // Kept for « Réessayer », so a retry writes the mission on the same contents.
  const choices = useRef<Partial<Record<Language, string>> | undefined>(
    direct ? Object.fromEntries(proposals.map((p) => [p.language, p.options[0].id])) : undefined,
  );

  const run = useCallback(async () => {
    setState({ kind: "working" });
    for (let poll = 0; poll <= MAX_POLLS; poll++) {
      const result = await prepareTodayMission(choices.current ? { choices: choices.current } : {});
      if (cancelled.current) return;
      if (!result.ok) return setState({ kind: "failed", message: result.error });
      switch (result.data.status) {
        case "ready":
          // The action already refreshed the page; this is only a safety net.
          return router.refresh();
        case "failed":
          return setState({ kind: "failed", message: "La mission n’a pas pu être préparée." });
        case "no-content":
          return setState({ kind: "no-content" });
        case "choice-unavailable":
          return setState({ kind: "choice-unavailable" });
        case "rest-day":
          return setState({ kind: "rest-day" });
        case "signup-required":
          return setState({ kind: "signup-required" });
        case "pending":
          await new Promise((resolve) => setTimeout(resolve, POLL_DELAY_MS));
          if (cancelled.current) return;
      }
    }
    setState({ kind: "failed", message: "La mission n’a pas pu être préparée." });
  }, [router]);

  useEffect(() => {
    cancelled.current = false;
    // Effects run twice in development (StrictMode): ask the server only once. When the learner
    // chooses first, the server is asked from the button instead.
    if (!started.current && !choosing && !pickNotLoaded) {
      started.current = true;
      void run();
    }
    return () => {
      cancelled.current = true;
    };
  }, [run, choosing, pickNotLoaded]);

  if (state.kind === "signup-required") return <TrialOverCard />;
  if (state.kind === "choosing") {
    return (
      <ContentChoice
        proposals={proposals}
        pickMissing={pickMissing}
        onPrepare={(picked) => {
          choices.current = picked;
          void run();
        }}
      />
    );
  }
  if (state.kind === "rest-day") return <RestDayCard homeLink />;

  return (
    <Card>
      <Eyebrow>Mission du jour</Eyebrow>
      <div role="status" aria-live="polite">
        {state.kind === "working" && (
          <>
            <p className="mt-2 flex items-center gap-3 font-serif text-lg">
              <Spinner className="text-ink-soft" />
              Préparation de ta mission…
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              On choisit un contenu récent dans chacune de tes langues et on rédige les exercices. Ça prend
              quelques secondes.
            </p>
          </>
        )}
        {state.kind === "failed" && <p className="mt-2 font-serif text-lg">{state.message}</p>}
        {state.kind === "choice-unavailable" && (
          <p className="mt-2 font-serif text-lg">Un contenu choisi n’est plus disponible.</p>
        )}
        {state.kind === "pick-not-loaded" && (
          <p className="mt-2 font-serif text-lg">Le contenu que tu as choisi n’a pas pu être chargé.</p>
        )}
        {state.kind === "no-content" && (
          <p className="mt-2 font-serif text-lg">
            Pas encore de contenu récent dans tes langues. Reviens un peu plus tard.
          </p>
        )}
      </div>
      {state.kind === "failed" && (
        <button type="button" className={BUTTON} onClick={() => void run()}>
          Réessayer
        </button>
      )}
      {state.kind === "choice-unavailable" && (
        // A full load, so that the proposals are read again.
        <button type="button" className={BUTTON} onClick={() => window.location.reload()}>
          Choisir un autre contenu
        </button>
      )}
      {state.kind === "pick-not-loaded" && (
        <div className="flex flex-wrap items-center gap-x-5">
          <button type="button" className={BUTTON} onClick={() => window.location.reload()}>
            Réessayer
          </button>
          <Link href="/mission" className="mt-4 inline-flex min-h-11 items-center text-sm underline underline-offset-4">
            Continuer sans ce contenu
          </Link>
        </div>
      )}
      {state.kind === "no-content" && (
        <Link href="/lire" className={BUTTON}>
          Voir les lectures
        </Link>
      )}
    </Card>
  );
}
