"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import type { NextAction } from "@/lib/today/next-action";

/**
 * The one action of Today, fixed above the tab bar (or at the foot of the column from 1024 px, clear of the side bar).
 * The label follows `nextAction`; the session actions are disabled while it opens or when the device cannot sync.
 */
export function TodayAction({ action, resumeStep, busy, onStart }: {
  action: NextAction;
  /** Step number the session resumes at. */
  resumeStep: number | null;
  /** The session is opening, or there is no event store to open it with. */
  busy: boolean;
  onStart(): void;
}) {
  const t = useTranslations("today");
  const common = useTranslations("common");
  const assessment = useTranslations("assessment");
  const warmup = useTranslations("warmup");

  let primary = true;
  let label: string;
  let href: string | null = null;
  let start = false;
  switch (action.kind) {
    case "none": return null;
    case "review":
      start = true;
      label = action.resume && resumeStep !== null ? t("session.resume", { current: resumeStep, total: 6 }) : t("path.reviewAction", { count: action.cards });
      break;
    case "session":
      start = true;
      label = action.resume && resumeStep !== null ? t("session.resume", { current: resumeStep, total: 6 }) : t("session.start");
      break;
    case "lesson":
      href = action.href;
      label = action.started ? t("unit.continue", { lesson: action.number }) : t("unit.start");
      break;
    case "bilan":
      href = action.href;
      label = assessment("start");
      break;
    case "warmup":
      href = action.href;
      label = warmup("start");
      break;
    case "loading":
      label = common("loading");
      break;
    case "done":
      if (!action.further) return null;
      primary = false;
      href = action.further.href;
      label = action.further.number === null ? assessment("start") : t("path.further", { number: action.further.number });
      break;
  }

  const className = `${buttonClass(primary ? "primary" : "secondary")} min-h-14 w-full ${primary ? "" : "bg-surface"}`;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-10 bg-gradient-to-t from-bg from-65% to-transparent pt-6 lg:bottom-0 lg:start-56 lg:pb-[env(safe-area-inset-bottom)]">
      <div className="pointer-events-auto mx-auto max-w-md px-5 pb-3 lg:max-w-2xl lg:px-8">
        <div aria-live="polite">
          {href ? (
            <Link href={href} className={className}>{label}</Link>
          ) : (
            <button type="button" className={className} disabled={action.kind === "loading" || (start && busy)} onClick={onStart}>{label}</button>
          )}
        </div>
      </div>
    </div>
  );
}
