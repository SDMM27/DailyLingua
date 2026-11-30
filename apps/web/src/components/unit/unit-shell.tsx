"use client";

import { useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import { useCountUp } from "@/lib/motion/use-count-up";
import { Icon } from "./icons";

export interface UnitBarProps {
  /** Labels of the steps (six for a situation unit). */
  steps: string[];
  /** 1-based position of the current step. */
  position: number;
  /** Progress inside the current step, 0 to 1. */
  stepProgress: number;
  /** XP of the unit, estimated; hidden when null (XP hidden in the settings). */
  xp: number | null;
  offline: boolean;
  /** The name shown for the current position, when it is not `steps[position - 1]` (the workshop: several screens per item). */
  label?: string;
  /** Where the learner is inside the step (« Réplique 5 sur 11 »), under the bar. */
  subLabel?: string | null;
  /** Counters count up (the "full" celebrations setting); otherwise they show the value at once. */
  animate?: boolean;
}

/** The XP of the unit as a readable pill, counting up when it grows. The spoken value is the labelled estimate. */
function XpPill({ xp, animate }: { xp: number; animate: boolean }) {
  const t = useTranslations("unit");
  const shown = useCountUp(xp, { animate, duration: 400 });
  return (
    <span role="img" className="inline-flex items-center rounded-full bg-xp-soft px-2.5 py-1.5 font-mono text-[15px] leading-none font-medium text-xp" aria-label={t("xpEstimate", { xp })}>
      <span aria-hidden="true">{t("xpPill", { xp: shown })}</span>
    </span>
  );
}

/**
 * The frame of every screen of a unit: a thin bar (close, the name of the step with its number, the XP pill or the offline
 * mark), one segment of progress per step (the current one fills as the learner moves through it), a scrolling zone and
 * an action footer. Full screen, without the tab bar. `bar` is absent on the entry and result screens, which show only
 * the close button (or nothing).
 */
export function UnitShell({ style, bar, onClose, closeLabel, children }: {
  style?: CSSProperties;
  bar?: UnitBarProps;
  onClose?(): void;
  closeLabel?: string;
  /** A `ShellBody` and, usually, a `ShellFooter`. */
  children: ReactNode;
}) {
  const t = useTranslations("unit");
  const session = useTranslations("dailySession");
  const total = bar?.steps.length ?? 0;
  const name = bar ? (bar.label ?? bar.steps[bar.position - 1] ?? "") : "";
  const stepFill = bar ? Math.min(1, Math.max(0, bar.stepProgress)) : 0;
  return (
    <section data-unit style={style} className="fixed inset-0 z-20 bg-bg text-ink">
      <div className="mx-auto flex h-full w-full max-w-md flex-col">
        <header className="ps-2 pe-4 pt-[env(safe-area-inset-top)]">
          <div className="flex min-h-11 items-center gap-2">
            {onClose && (
              <button type="button" aria-label={closeLabel ?? t("pause")} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full">
                <Icon name="close" />
              </button>
            )}
            {bar && (
              <>
                <span aria-hidden="true" className="meta min-w-0 flex-1 truncate">{t("stepLabel", { name, position: bar.position, total })}</span>
                <div className="shrink-0 text-end">
                  {bar.offline ? (
                    <span className="meta" role="status">{session("offline")}</span>
                  ) : bar.xp !== null ? (
                    <XpPill xp={bar.xp} animate={bar.animate ?? false} />
                  ) : null}
                </div>
              </>
            )}
          </div>
          {bar && (
            <div
              className="px-3 pt-1 pb-0.5"
              role="progressbar"
              aria-label={name}
              aria-valuemin={1}
              aria-valuemax={total}
              aria-valuenow={bar.position}
              aria-valuetext={t("progress", { position: bar.position, total, name })}
            >
              <div aria-hidden="true" className="flex gap-1">
                {bar.steps.map((step, index) => {
                  const done = index + 1 < bar.position;
                  const here = index + 1 === bar.position;
                  return (
                    <span key={index} className="relative h-[5px] flex-1 overflow-hidden rounded-[3px] bg-line">
                      {(done || here) && (
                        <i
                          className="motion-fill absolute inset-0 origin-left rtl:origin-right rounded-[3px] bg-accent transition-transform duration-[var(--motion-base)] ease-[var(--ease-out)]"
                          style={{ transform: `scaleX(${done ? 1 : stepFill})` }}
                        />
                      )}
                    </span>
                  );
                })}
              </div>
              {bar.subLabel && <p aria-hidden="true" className="meta mt-2">{bar.subLabel}</p>}
            </div>
          )}
        </header>
        {children}
      </div>
    </section>
  );
}

/** The scrolling zone of a screen of a unit. */
export function ShellBody({ children }: { children: ReactNode }) {
  return <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-6">{children}</div>;
}

/** The action footer, clear of the home indicator. `relative`: a panel may float above it. */
export function ShellFooter({ children, className = "px-5 pt-3" }: { children: ReactNode; className?: string }) {
  return <footer className={`relative border-t border-line bg-surface pb-[calc(0.75rem+env(safe-area-inset-bottom))] ${className}`}>{children}</footer>;
}
