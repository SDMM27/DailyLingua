"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { GENERIC_ERROR, readDevice, turnOnDevice } from "./device";

const DISMISS_KEY = "dl-reminder-dismissed";

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Asks once, on a device that can receive notifications and has none, whether the user wants them.
 * The browser's own question only comes after a tap on « Activer »: a refusal there is final.
 * Not shown once refused or answered; the preferences always keep the setting.
 */
export function ReminderBanner({ publicKey, endpoints }: { publicKey: string; endpoints: string[] }) {
  const [state, setState] = useState<"hidden" | "asking" | "done">("hidden");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    readDevice(endpoints)
      .then((device) => {
        if (!active || device !== "off" || Notification.permission === "denied" || wasDismissed()) return;
        setState((current) => (current === "hidden" ? "asking" : current));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [endpoints]);

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
    setState("hidden");
  }

  function accept() {
    setError(null);
    startTransition(async () => {
      const failure = await turnOnDevice(publicKey).catch(() => GENERIC_ERROR);
      setError(failure);
      if (!failure) setState("done");
    });
  }

  if (state === "hidden") return null;

  return (
    <section aria-label="Rappels" className="rounded-3xl border border-line bg-surface px-5 py-4">
      {state === "done" ? (
        <p role="status" className="text-sm leading-relaxed">
          C’est activé : un rappel par jour, tant qu’il te reste quelque chose à faire.{" "}
          <Link href="/preferences" className="font-semibold underline">
            Choisir l’heure, ou un rappel par langue
          </Link>
        </p>
      ) : (
        <>
          <p className="font-semibold">Veux-tu un rappel pour ta session du jour ?</p>
          <p className="mt-1 text-sm text-ink-soft">
            Une notification par jour, seulement s’il te reste quelque chose à faire. Tu peux changer d’avis dans les
            réglages.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={accept}
              disabled={pending}
              className="min-h-11 rounded-full bg-ink px-5 text-sm font-semibold text-paper disabled:opacity-60"
            >
              {pending ? "Activation…" : "Activer"}
            </button>
            <button
              type="button"
              onClick={dismiss}
              disabled={pending}
              className="min-h-11 rounded-full border border-line px-5 text-sm font-semibold text-ink-soft hover:bg-surface-sunk disabled:opacity-60"
            >
              Non merci
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-xs text-danger">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
