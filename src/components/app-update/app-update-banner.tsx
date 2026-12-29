"use client";

import { useEffect, useState } from "react";
import { APP_OUTDATED_EVENT, isOutdatedAppError } from "./call-action";

/**
 * Shown once the server refused an action of this page because a new version was deployed: nothing
 * can be saved until the page is reloaded. Also catches the actions called without `callAction`.
 */
export function AppUpdateBanner() {
  const [outdated, setOutdated] = useState(false);

  useEffect(() => {
    const show = () => setOutdated(true);
    const onRejection = (event: PromiseRejectionEvent) => {
      if (isOutdatedAppError(event.reason)) show();
    };
    window.addEventListener(APP_OUTDATED_EVENT, show);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener(APP_OUTDATED_EVENT, show);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  if (!outdated) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-3xl border border-line bg-surface px-4 py-3 shadow-lg md:bottom-6"
    >
      <p className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">Daily Lingua a été mise à jour</span>
        <span className="text-ink-soft">Recharge la page pour que ton travail soit enregistré.</span>
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="shrink-0 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper"
      >
        Recharger
      </button>
    </div>
  );
}
