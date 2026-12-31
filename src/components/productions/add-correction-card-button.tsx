"use client";

import { useState } from "react";
import { addCorrectionCard } from "@/app/actions/correction-cards";
import { CheckIcon } from "@/components/icons";
import { OUTLINE_BUTTON } from "@/components/voyage/notebook";

/** Keeps one correction as a review card ("Mes erreurs"). */
export function AddCorrectionCardButton({
  sessionId,
  correctionIndex,
  added,
  onAdded,
}: {
  sessionId: string;
  correctionIndex: number;
  added: boolean;
  onAdded: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (added) {
    return (
      <p role="status" className="flex min-h-14 items-center justify-center gap-2 font-semibold text-success">
        <CheckIcon width={20} height={20} />
        Gardée dans tes erreurs à revoir
      </p>
    );
  }

  const add = async () => {
    setPending(true);
    const result = await addCorrectionCard({ sessionId, correctionIndex });
    setPending(false);
    if (result.ok) onAdded();
    else setError(result.error);
  };

  return (
    <div>
      <button type="button" onClick={add} disabled={pending} className={OUTLINE_BUTTON}>
        Garder pour réviser
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
