"use client";

import { useTranslations } from "next-intl";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ReminderOptIn, type ReminderOffer } from "@/components/reminder/reminder-optin";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Icon } from "./icons";
import { useCountUp } from "@/lib/motion/use-count-up";
import type { DayFacts } from "./unit-extras";
import { ShellBody, ShellFooter } from "./unit-shell";

const RADIUS = 40;

/** The score in a circle, with a tick outside it at the pass mark. Written value in the middle; the arc only repeats it. */
export function ScoreRing({ correct, total, passMark, passed, animate }: { correct: number; total: number; passMark: number; passed: boolean; animate: boolean }) {
  const t = useTranslations("unitResult");
  const [shown, setShown] = useState(animate ? 0 : correct);
  useEffect(() => {
    if (!animate) return;
    const frame = requestAnimationFrame(() => setShown(correct));
    return () => cancelAnimationFrame(frame);
  }, [animate, correct]);
  const angle = (-90 + (passMark / total) * 360) * (Math.PI / 180);
  const point = (radius: number) => `${(50 + radius * Math.cos(angle)).toFixed(2)} ${(50 + radius * Math.sin(angle)).toFixed(2)}`;
  return (
    <div role="img" aria-label={t("scoreA11y", { correct, total, passMark })} className="relative size-[156px]">
      <svg viewBox="0 0 100 100" className="block size-full" aria-hidden="true">
        <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="7" className="stroke-surface-2" />
        <circle
          cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="7" strokeLinecap="round" pathLength="100"
          strokeDasharray={`${(shown / total) * 100} 100`}
          transform="rotate(-90 50 50)"
          className={`${passed ? "stroke-success" : "stroke-accent"} transition-[stroke-dasharray] duration-[600ms] ease-out motion-reduce:transition-none`}
        />
        <path d={`M${point(44)}L${point(50)}`} strokeWidth="2.2" strokeLinecap="round" className="stroke-ink" />
      </svg>
      <p aria-hidden="true" className="absolute inset-0 grid place-content-center text-center leading-tight">
        <b className="font-display text-[34px] font-bold tracking-tight">{t("score", { correct, total })}</b>
        <span className="mt-1 font-mono text-xs tracking-wide text-muted">{t("passMark", { passMark }).toUpperCase()}</span>
      </p>
    </div>
  );
}

/**
 * The reward of a passed unit, played on the path: the station fills (spring) and the line to the next one is drawn.
 * `animate` off (the "reduced" setting) renders the final state; the system's reduced-motion setting drops the movement
 * through the `motion-fill` class.
 */
function ValidatedStation({ animate, hasNext }: { animate: boolean; hasNext: boolean }) {
  const [go, setGo] = useState(!animate);
  useEffect(() => {
    if (!animate) return;
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setGo(true)); });
    return () => cancelAnimationFrame(frame);
  }, [animate]);
  return (
    <svg viewBox="0 0 342 56" aria-hidden="true" className="mt-0.5 mb-3.5 block h-14 w-full overflow-visible">
      {hasNext && (
        <>
          <line x1="29" y1="28" x2="313" y2="28" strokeWidth="2" strokeDasharray="5 5" className="stroke-line" />
          <line
            x1="29" y1="28" x2="313" y2="28" pathLength="100" strokeWidth="2.5" strokeDasharray="100 130" strokeDashoffset={go ? 0 : 100}
            className="motion-fill stroke-accent transition-[stroke-dashoffset] duration-[600ms] ease-[var(--ease-out)] delay-[400ms]"
          />
          <circle cx="313" cy="28" r="11" strokeWidth="2" className="fill-bg stroke-border-strong" />
        </>
      )}
      <circle cx="29" cy="28" r="11" strokeWidth="2" className="fill-bg stroke-accent" />
      <circle
        cx="29" cy="28" r="11" className="motion-fill fill-accent transition-transform duration-[var(--motion-slow)] ease-[var(--ease-spring)]"
        style={{ transformOrigin: "29px 28px", transform: go ? "scale(1)" : "scale(0)" }}
      />
    </svg>
  );
}

/** The facts of the day after a passed unit: the XP (an estimate, counted up), the goal and the streak, only what is known. */
function Facts({ xpTest, xpVisible, animate, day, gain }: { xpTest: number | null; xpVisible: boolean; animate: boolean; day: DayFacts | null; gain: number }) {
  const t = useTranslations("unitResult");
  const shown = useCountUp(xpTest ?? 0, { animate, duration: 400, from: 0, delay: 1100 });
  const facts: ReactNode[] = [];
  if (xpTest !== null) facts.push(<b key="xp" className="font-mono text-[15px] font-medium text-xp" aria-label={t("factsXp", { xp: xpTest })}><span aria-hidden="true">{t("factsXp", { xp: shown })}</span></b>);
  if (day?.target != null) {
    const after = day.xp + gain;
    if (after >= day.target) facts.push(<span key="goal">{t("goalReached")}</span>);
    else if (xpVisible) facts.push(<span key="goal">{t("goalProgress", { current: after, target: day.target })}</span>);
  }
  if (day?.streak && day.streak.current > 0) facts.push(<span key="streak">{t(day.streak.mode === "weekly" ? "streakWeeks" : "streakDays", { count: day.streak.current })}</span>);
  if (facts.length === 0) return null;
  return (
    <p className={`${animate ? "m-reveal" : "m-fade"} mt-4 flex flex-wrap items-baseline gap-x-2.5 text-sm text-muted`} style={animate ? { ["--d" as string]: "1100ms" } : undefined}>
      {facts.map((fact, index) => (
        <Fragment key={index}>
          {index > 0 && <span aria-hidden="true" className="opacity-50">·</span>}
          {fact}
        </Fragment>
      ))}
    </p>
  );
}

export interface MissedPhrase {
  text: string;
  /** The explanation shown under it, in the learner's language. */
  note: string | null;
}

/** The end of the test: passed, or not yet. The score is local; the server confirms it when the events are delivered. */
export function UnitResult({ language, locale, unitTitle, unitNumber, passed, correct, total, passMark, canDo, xpTest, xpKept, missed, hasNext, animate, xpVisible, day, gain, reminder, onNext, onBack, onRetake }: {
  language: string;
  locale: "fr" | "en";
  unitTitle: string;
  /** The station number on the map, when the unit page knows it. */
  unitNumber: number | null;
  passed: boolean;
  correct: number;
  total: number;
  passMark: number;
  canDo: string[];
  /** XP the test would earn (estimate), or null (XP hidden, or already earned). */
  xpTest: number | null;
  /** XP already won in this unit (estimate); 0 when the test was taken directly. */
  xpKept: number;
  missed: MissedPhrase[];
  hasNext: boolean;
  animate: boolean;
  xpVisible: boolean;
  /** The goal and streak before this visit, and the XP this visit is worth (an estimate): the facts line. */
  day: DayFacts | null;
  gain: number;
  reminder: ReminderOffer | null;
  onNext(): void;
  onBack(): void;
  onRetake(): void;
}) {
  const t = useTranslations("unitResult");
  const actions = useTranslations("common.actions");
  const [sheet, setSheet] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const reveal = animate ? "m-reveal" : "m-fade";
  const delay = (ms: number) => (animate ? { ["--d" as string]: `${ms}ms` } : undefined);
  return (
    <>
      <ShellBody>
        {passed ? (
          <div className="pt-2">
            <ValidatedStation animate={animate} hasNext={hasNext} />
            <h1 tabIndex={-1} ref={heading} className={`${reveal} font-display text-[38px] leading-[1.05] tracking-tight`} style={delay(100)}>{t("passed")}</h1>
            <p className={`${reveal} meta mt-1`} style={delay(100)}>{unitNumber === null ? t("unitLineBare", { title: unitTitle }) : t("unitLine", { number: unitNumber, title: unitTitle })}</p>
            <section aria-label={t("canDo", { title: unitTitle })} className={`${reveal} mt-[18px]`} style={delay(1000)}>
              <ul>
                {canDo.map((text) => (
                  <li key={text} className="border-t border-line py-[11px] font-display text-[19px] leading-snug" lang={locale}>{text}</li>
                ))}
              </ul>
            </section>
            <Facts xpTest={xpTest} xpVisible={xpVisible} animate={animate} day={day} gain={gain} />
            {xpTest !== null && <p className="mt-1 text-xs text-muted">{t("xpEstimate")}</p>}
            <div className={`${reveal} mt-4`} style={delay(1200)}><ReminderOptIn offer={reminder} /></div>
          </div>
        ) : (
          <div className="flex flex-col gap-8 pt-2">
            <div className="grid justify-items-center gap-3.5 text-center">
              <ScoreRing correct={correct} total={total} passMark={passMark} passed={false} animate={animate} />
              <h1 tabIndex={-1} ref={heading} className="font-display text-[30px] leading-tight font-bold tracking-tight">{t("notYet")}</h1>
              <p className="max-w-[30ch] text-sm text-muted">
                {t("missing", { count: passMark - correct })} {t("missedBack", { count: missed.length })}
                {xpKept > 0 ? t("xpKept", { xp: xpKept }) : t("end")}
              </p>
            </div>
            {missed.length > 0 && (
              <button type="button" onClick={() => setSheet(true)} className="flex min-h-14 w-full items-center gap-3 border-y border-line text-start font-semibold">
                <Icon name="repeat" className="size-5 text-muted" />
                <span className="flex-1">{t("seeMissed", { count: missed.length })}</span>
                <Icon name="chevron" className="size-[18px] text-muted" />
              </button>
            )}
          </div>
        )}
      </ShellBody>
      <ShellFooter>
        {passed ? <Button onClick={hasNext ? onNext : onBack}>{t("continue")}</Button> : <Button onClick={onBack}>{t("back")}</Button>}
        <p className="mt-1.5 flex justify-center">
          {passed ? (hasNext && (
            <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center px-1 font-semibold text-accent-strong underline underline-offset-4">{t("back")}</button>
          )) : (
            <button type="button" onClick={onRetake} className="inline-flex min-h-11 items-center px-1 font-semibold text-accent-strong underline underline-offset-4">{t("retake")}</button>
          )}
        </p>
      </ShellFooter>
      {sheet && (
        <BottomSheet labelledBy="missed-title" onClose={() => setSheet(false)}>
          <div className="flex items-center justify-between gap-3">
            <h2 id="missed-title" data-sheet-title tabIndex={-1} className="font-display text-[22px] leading-tight font-bold">{t("seeMissed", { count: missed.length })}</h2>
            <button type="button" aria-label={actions("close")} onClick={() => setSheet(false)} className="grid size-11 place-items-center rounded-full"><Icon name="close" /></button>
          </div>
          <ul className="mt-3 grid max-h-[55dvh] gap-4 overflow-y-auto">
            {missed.map((phrase) => (
              <li key={phrase.text}>
                <p className="whitespace-pre-line font-display text-[19px] leading-snug" lang={language} dir="auto">{phrase.text}</p>
                {phrase.note && <p className="text-sm text-muted" lang={locale}>{phrase.note}</p>}
              </li>
            ))}
          </ul>
        </BottomSheet>
      )}
    </>
  );
}
