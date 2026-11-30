"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState } from "react";
import { previousGoalXp, previousStreak, readSeen, writeSeen } from "@/lib/motion/seen";
import { prefersReducedMotion } from "@/lib/motion/use-count-up";

const RADIUS = 18;

/**
 * Top strip of Today (the path): a small goal ring with « Objectif du jour x / y », and the streak on the right (a
 * positive line when it is at zero). The ring fills from the value this device last saw to the current one, and the
 * streak digit ticks when it went up since; with the "reduced" celebrations setting both show their final state.
 */
export function DayStrip({ userId, day, xp, target, showValue, ring, streak, animate }: {
  userId: string;
  day: string;
  xp: number;
  target: number;
  showValue: boolean;
  /** The goal ring is on in the settings. */
  ring: boolean;
  /** The streak, or null when it is off in the settings. */
  streak: { current: number; mode: "daily" | "weekly" } | null;
  animate: boolean;
}) {
  const t = useTranslations("today");
  const format = useFormatter();
  const ratio = target > 0 ? Math.min(1, xp / target) : 0;
  const arc = useRef<SVGCircleElement>(null);
  const [tickFrom, setTickFrom] = useState<number | null>(null);
  const streakNow = streak?.current ?? 0;

  useLayoutEffect(() => {
    const goalKey = `${userId}.goal`;
    const streakKey = `${userId}.streak`;
    const motion = animate && !prefersReducedMotion();
    const seenXp = previousGoalXp(readSeen(goalKey), day);
    const seenStreak = previousStreak(readSeen(streakKey));
    let frame = 0;
    const circle = arc.current;
    if (motion && ring && circle && seenXp !== null && target > 0 && seenXp < xp) {
      // Back to where the ring was, without a transition, then let it run to the current value.
      circle.style.transition = "none";
      circle.style.strokeDashoffset = String(100 - Math.min(1, seenXp / target) * 100);
      circle.getBoundingClientRect();
      frame = requestAnimationFrame(() => {
        circle.style.transition = "stroke-dashoffset var(--motion-reward) var(--ease-out)";
        circle.style.strokeDashoffset = String(100 - ratio * 100);
      });
    }
    // Support for motion and the last values are known in the browser only, after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (motion && streak && seenStreak !== null && streak.current > seenStreak) setTickFrom(seenStreak);
    writeSeen(goalKey, { day, xp });
    if (streak) writeSeen(streakKey, streak.current);
    return () => cancelAnimationFrame(frame);
    // Once per visit: the values of this render are the ones to remember.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const streakUnit = t(streak?.mode === "weekly" ? "strip.weeks" : "strip.days", { count: streakNow });
  return (
    <div className="mt-5 flex items-center gap-3.5 border-b border-line pb-4">
      {ring && (
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={showValue ? target : 100}
          aria-valuenow={showValue ? Math.min(xp, target) : Math.round(ratio * 100)}
          aria-label={showValue ? t("goal.ariaLabel", { current: xp, target }) : t("goal.label")}
          className="size-[52px] shrink-0"
        >
          <svg viewBox="0 0 44 44" className="size-full -rotate-90 rtl:rotate-90" aria-hidden="true">
            <circle cx="22" cy="22" r={RADIUS} fill="none" strokeWidth="5" className="stroke-line" />
            <circle
              ref={arc} cx="22" cy="22" r={RADIUS} fill="none" strokeWidth="5" pathLength="100"
              strokeDasharray="100 130" strokeDashoffset={100 - ratio * 100}
              className="stroke-lang"
              opacity={ratio > 0 ? 1 : 0}
            />
          </svg>
        </div>
      )}
      <div className="min-w-0 flex-1" aria-hidden={ring ? true : undefined}>
        <span className="meta block">{t("goal.label")}</span>
        {showValue && <b className="block text-[15px] font-medium tabular-nums">{t("goal.progress", { current: format.number(xp), target: format.number(target) })}</b>}
      </div>
      {streak && (streakNow > 0 ? (
        <p className="text-end text-[13px] leading-snug text-muted">
          {t("strip.streak")}
          <b className="block font-display text-[22px] leading-snug font-semibold text-ink">
            <span className="relative inline-block h-[1.3em] min-w-[0.7em] overflow-hidden text-center align-bottom">
              {tickFrom !== null && <span aria-hidden="true" className="m-digit-out absolute inset-0">{tickFrom}</span>}
              <span className={tickFrom !== null ? "m-digit-in block" : "block"} style={tickFrom !== null ? { ["--d" as string]: "700ms" } : undefined}>{streakNow}</span>
            </span>{" "}{streakUnit}
          </b>
        </p>
      ) : (
        <p className="max-w-[15ch] text-end font-display text-[15px] leading-snug text-muted italic">{t("strip.streakStart")}</p>
      ))}
    </div>
  );
}
