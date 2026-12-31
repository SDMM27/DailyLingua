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
import { Spinner } from "@/components/ui/primitives";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { QuestNotice } from "./quest-notice";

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

/**
 * Shown instead of the quest while it is not written. With contents to choose from, the learner picks
 * one per language first; otherwise the server is asked right away. Writing the mission can take
 * several seconds, then the page reloads. The server is idempotent, so asking again is safe.
 */
export function MissionPreparing({
  language,
  proposals = [],
  pickMissing,
  autoStart = false,
}: {
  /** The language of the quest being opened. */
  language: Language;
  proposals?: ContentProposal[];
  /** The content picked in the reading list cannot be used. */
  pickMissing?: boolean;
  /** The learner chose on the path: write the mission on the first contents without asking again. */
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
          return setState({ kind: "failed", message: "Ta quête n’a pas pu être préparée." });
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
    setState({ kind: "failed", message: "Ta quête n’a pas pu être préparée." });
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

  if (state.kind === "signup-required") return <TrialOverCard language={language} />;
  if (state.kind === "choosing") {
    return (
      <ContentChoice
        proposals={proposals}
        language={language}
        pickMissing={pickMissing}
        onPrepare={(picked) => {
          choices.current = picked;
          void run();
        }}
      />
    );
  }
  if (state.kind === "rest-day") return <RestDayCard language={language} />;

  if (state.kind === "working") {
    return (
      <QuestNotice
        language={language}
        title={
          <span className="flex items-center justify-center gap-3">
            <Spinner className="text-ink-soft" />
            Ta quête se prépare…
          </span>
        }
      >
        Les exercices s’écrivent. Ça prend quelques secondes.
      </QuestNotice>
    );
  }
  if (state.kind === "no-content") {
    return (
      <QuestNotice
        language={language}
        title="Pas encore de contenu récent dans tes langues."
        action={
          <Link href="/lire" className={ACCENT_BUTTON}>
            Explorer en attendant
          </Link>
        }
      >
        Reviens un peu plus tard.
      </QuestNotice>
    );
  }
  // A full load where the proposals must be read again.
  const [title, label, onClick] = {
    failed: [state.kind === "failed" ? state.message : "", "Réessayer", () => void run()] as const,
    "choice-unavailable": ["Un contenu choisi n’est plus disponible.", "Choisir un autre contenu", () => window.location.reload()] as const,
    "pick-not-loaded": ["Le contenu que tu as choisi n’a pas pu être chargé.", "Réessayer", () => window.location.reload()] as const,
  }[state.kind];
  return (
    <QuestNotice
      language={language}
      title={title}
      action={
        <>
          <button type="button" className={ACCENT_BUTTON} onClick={onClick}>
            {label}
          </button>
          {state.kind === "pick-not-loaded" && (
            <Link href={`/mission?langue=${language}`} className="flex min-h-12 items-center justify-center text-sm font-semibold text-ink-soft underline underline-offset-4">
              Continuer sans ce contenu
            </Link>
          )}
        </>
      }
    />
  );
}
