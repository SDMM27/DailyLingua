"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";
import type { NextAction, SessionState } from "@/lib/today/next-action";
import type { TodayPathModel } from "@/lib/today/path-model";

/** What the session of the day looks like from here (the packet loads on the client). */
export interface PathSession {
  state: SessionState;
  reviews: number;
  hasText: boolean;
  minutes: number | null;
  textTitle: string | null;
  /** Step number the session resumes at. */
  resumeStep: number | null;
}

interface Station {
  key: string;
  title: string;
  sub?: string;
  href?: string;
}

/** A station of the path: a dot on the vertical line, the current one large and filled. */
function StationItem({ station, current, label }: { station: Station; current: boolean; label?: string }) {
  return (
    <li aria-current={current ? "step" : undefined} className={`relative pb-7 last:pb-0 ${current ? "" : "opacity-55"}`}>
      <i
        aria-hidden="true"
        className={`absolute -start-[34px] top-[3px] grid size-6 place-items-center rounded-full border-2 ${current ? "border-lang bg-lang" : "border-border-strong bg-bg"}`}
      >
        {current && <span className="size-2.5 rounded-full bg-bg" />}
      </i>
      {current && label && <span className="meta block break-words text-lang">{label}</span>}
      {station.href && !current
        ? <Link href={station.href} className="block min-h-11 py-0.5"><StationText station={station} current={false} /></Link>
        : <StationText station={station} current={current} />}
    </li>
  );
}

function StationText({ station, current }: { station: Station; current: boolean }) {
  return (
    <>
      <span className={`block break-words font-display ${current ? "mt-1 mb-1.5 text-[31px] leading-[1.1]" : "text-xl leading-tight"}`}>{station.title}</span>
      {station.sub && <span className="block text-[15px] text-muted">{station.sub}</span>}
    </>
  );
}

/**
 * The path of today: the station the learner is on, large, with the stations after it faded, then the one primary
 * action (`actionButton`), its honest duration and, when the data says what comes next, one line about it. Everything
 * else lives under « Plus » (see `PathMore`).
 */
export function TodayPath({ model, languageName, session, action, actionButton, online, onRetry }: {
  model: TodayPathModel;
  languageName: string;
  session: PathSession;
  action: NextAction;
  /** The primary action, shown under the stations. */
  actionButton: ReactNode;
  online: boolean;
  onRetry(): void;
}) {
  const t = useTranslations("today");
  const tSession = useTranslations("dailySession");
  const assessment = useTranslations("assessment");
  const warmup = useTranslations("warmup");

  const unitStation: Station = { key: "unit", title: model.unitTitle, href: model.unitHref };

  let current: Station | null = null;
  let duration: string | null = null;
  switch (action.kind) {
    case "lesson":
      current = { key: "unit", title: model.unitTitle, sub: t("path.lessonOf", { number: action.number, total: 3 }) };
      duration = t("path.lessonMeta", { minutes: model.lessonMinutes });
      break;
    case "bilan":
      current = { key: "unit", title: t("path.bilan"), sub: model.unitTitle };
      duration = model.bilan ? assessment("questions", { count: model.bilan.questions }) : null;
      break;
    case "review":
      current = { key: "session", title: tSession("reviewOnly"), sub: model.unitTitle };
      duration = t("path.reviewMeta", { count: action.cards });
      break;
    case "session":
      current = { key: "session", title: tSession("title"), sub: session.textTitle ?? undefined };
      duration = session.minutes === null ? null : t("session.duration", { count: session.minutes });
      break;
    case "warmup":
      current = { key: "warmup", title: warmup("title", { count: model.warmup?.count ?? 0 }), sub: model.warmup?.unitTitle };
      break;
    case "loading":
      current = { key: "unit", title: model.unitTitle };
      break;
    case "none":
      current = { key: "session", title: tSession("title"), sub: tSession(online ? "loadError" : "offlineMissing") };
      break;
    case "done":
      break;
  }

  // The stations after the current one: the unit itself when something else leads, then the next units.
  const unitLeads = action.kind === "lesson" || action.kind === "bilan" || action.kind === "loading";
  const following: Station[] = [
    ...(!unitLeads && !model.bilan ? [unitStation] : []),
    ...model.upcoming.map((unit): Station => ({ key: `unit-${unit.id}`, title: unit.title })),
  ].slice(0, 2);
  const next = following[0];

  // On a wide screen the line and its button form one centred column, instead of hugging the left edge.
  return (
    <div className="min-[1024px]:mx-auto min-[1024px]:max-w-md">
      {(current || following.length > 0) && (
        <ol aria-label={t("path.label")} className="relative mt-8 ms-3.5 ps-[34px] before:absolute before:start-[11px] before:top-3.5 before:bottom-5 before:w-0.5 before:bg-[repeating-linear-gradient(var(--sd-line)_0_5px,transparent_5px_10px)] before:content-['']">
          {current && <StationItem station={current} current label={t("path.station", { language: languageName })} />}
          {following.map((station) => <StationItem key={station.key} station={station} current={false} />)}
        </ol>
      )}
      {/* Centred like the captions under it: from 640 px the action button no longer fills the width. */}
      <div className="mt-6 text-center">
        {action.kind === "none" && online && session.state === "unavailable"
          ? <button type="button" onClick={onRetry} className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-muted px-5 font-semibold">{tSession("retry")}</button>
          : actionButton}
        {duration && <p className="mt-2.5 text-center text-sm text-muted">{duration}</p>}
        {current && next && <p className="mt-4 text-center font-display text-[15px] leading-snug text-muted italic">{t("path.next", { title: next.title })}</p>}
      </div>
    </div>
  );
}
