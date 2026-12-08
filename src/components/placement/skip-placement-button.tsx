"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { skipPlacementTest } from "@/app/actions/placement";
import { ArrowRightIcon } from "@/components/icons";
import type { Language } from "@/lib/schemas/common";
import { Spinner } from "@/components/ui/primitives";

/**
 * The level page's way on while some languages are still untested: records that the learner passes
 * on their test (levels unchanged), then opens the day's mission.
 */
export function SkipPlacementButton({ languages, persist }: { languages: Language[]; persist: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function skip() {
    setPending(true);
    setError(null);
    for (const language of languages) {
      const outcome = await skipPlacementTest({ language });
      if (!outcome.ok) {
        setError(outcome.error);
        setPending(false);
        return;
      }
    }
    // Stay on "pending" while the mission loads.
    router.push("/");
    router.refresh();
  }

  // In the demo nothing can be saved: the server action would refuse anyway, so the mission is just a link.
  if (!persist) return null;
  return (
    <>
      <button
        type="button"
        onClick={skip}
        disabled={pending}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3.5 text-[15px] font-semibold text-paper transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        {pending && <Spinner className="mr-2" />}
        {pending ? "Enregistrement…" : "Plus tard, voir ma mission"}
        {!pending && <ArrowRightIcon width={16} height={16} />}
      </button>
      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}
