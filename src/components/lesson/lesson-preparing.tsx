"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { CustomLessonStep } from "@/lib/schemas/custom-lesson";

const POLL_MS = 4000;
const LABELS: Record<CustomLessonStep, string> = {
  sources: "Je cherche des sources fiables",
  writing: "J’écris ton histoire",
  checking: "Je vérifie les faits et la langue",
  illustrating: "Je choisis les images",
};

/** Shown while the server writes the lesson; asks for the page again until it is there. */
export function LessonPreparing({ step, subject }: { step: CustomLessonStep; subject: string }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [router]);

  return (
    <div className="flex min-h-[65dvh] flex-col items-center justify-center text-center">
      <svg
        viewBox="0 0 320 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        aria-hidden="true"
        className="lesson-drawing w-full max-w-sm text-ink-soft"
      >
        <circle cx="70" cy="55" r="22" />
        <path d="M95 150l30-48 20 10 24-42 26 30 18-8 30 58" />
        <path d="M10 150q37-8 75 0t75 0 75 0 75 0" />
        <path d="M40 172q30-8 60 0t60 0 60 0 60 0" />
      </svg>
      <h1 className="mt-8 max-w-full font-serif text-3xl leading-tight wrap-anywhere font-semibold text-balance">{subject}</h1>
      <p role="status" className="mt-4 text-[17px] text-ink-soft">
        {LABELS[step]}
      </p>
      <p className="mt-10 max-w-xs text-sm leading-relaxed text-muted">
        Compte une à trois minutes. Tu peux quitter cette page : ton dossier t’attendra dans « Leçon sur mesure ».
      </p>
    </div>
  );
}
