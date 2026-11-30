"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { NextAction, SessionState } from "@/lib/today/next-action";
import type { TodayPathModel } from "@/lib/today/path-model";

type Status = "done" | "current" | "todo";

interface Stop {
  key: string;
  status: Status;
  /** Short text inside the node: a number, or a mark. */
  mark: string;
  title: string;
  meta?: string;
  href?: string;
  /** What shows under the stop, e.g. a retry button. */
  extra?: ReactNode;
}

const NODE = "relative z-10 grid size-12 shrink-0 place-items-center rounded-full border-[3px] font-semibold";
const NODE_CLASS: Record<Status, string> = {
  done: "border-success bg-success text-bg",
  current: "border-lang bg-lang text-on-lang shadow-[0_0_0_6px_var(--lang-soft)]",
  todo: "border-border-strong bg-bg text-muted",
};

/**
 * The path of today: the lessons of the unit and the stops of the session, one `<ol>`. The stop `nextAction` points at
 * is the current one and carries the action of the day (`actionButton`); the rest of the day is done or still to come.
 */
export function TodayPath({ model, language, session, action, actionButton, online, busy, onRetry, onStart }: {
  model: TodayPathModel;
  language: string;
  session: {
    state: SessionState;
    reviews: number;
    hasText: boolean;
    minutes: number | null;
    textTitle: string | null;
    /** Step number the session resumes at. */
    resumeStep: number | null;
  };
  action: NextAction;
  /** The primary action, shown under the current stop. */
  actionButton: ReactNode;
  online: boolean;
  /** The session is opening, or there is no event store to open it with. */
  busy: boolean;
  onRetry(): void;
  /** Opens the session (the stop offers it quietly when the lesson comes first). */
  onStart(): void;
}) {
  const t = useTranslations("today");
  const tSession = useTranslations("dailySession");
  const assessment = useTranslations("assessment");
  const warmup = useTranslations("warmup");
  const done = action.kind === "done";

  const lessons: Stop[] = model.bilan
    ? [{
      key: "bilan",
      status: action.kind === "bilan" ? "current" : "todo",
      mark: "★",
      title: t("path.bilan"),
      meta: assessment("questions", { count: model.bilan.questions }),
      href: model.unitHref,
    }]
    : model.lessons.map(({ number, status }) => {
      const here = action.kind === "lesson" && status === "current";
      const shown: Status = status === "current" ? (here ? "current" : "todo") : status;
      return {
        key: `lesson-${number}`,
        status: shown,
        mark: shown === "done" ? "✓" : String(number),
        title: t("path.lesson", { number }),
        meta: shown === "done" ? t("path.lessonDone")
          : status === "current" ? (done ? t("path.optional") : t("path.lessonMeta", { minutes: model.lessonMinutes }))
            : undefined,
        href: status === "current" ? model.unitHref : undefined,
      };
    });

  // A session with only reviews is the "reviews" stop and leads the path; otherwise it is the session of the day.
  const reviewOnly = !session.hasText;
  const sessionCurrent = action.kind === "review" || action.kind === "session";
  const sessionStatus: Status = session.state === "finished" ? "done" : sessionCurrent ? "current" : "todo";
  // The session stays reachable while a lesson comes first: its stop has a quiet button, the current stop keeps the one primary action.
  let sessionButton: string | null = null;
  if (session.state === "finished") sessionButton = tSession("reopen");
  else if ((session.state === "ready" || session.state === "resume") && !sessionCurrent) {
    sessionButton = session.state === "resume" && session.resumeStep !== null ? t("session.resume", { current: session.resumeStep, total: 6 })
      : reviewOnly ? t("path.reviewAction", { count: session.reviews }) : t("session.start");
  }
  const retry = session.state === "unavailable" && online
    ? <Button variant="secondary" className="mt-2" onClick={onRetry}>{tSession("retry")}</Button>
    : sessionButton
      ? <Button variant="secondary" className="mt-2" disabled={busy} onClick={onStart}>{sessionButton}</Button>
      : undefined;
  const textTitle = !reviewOnly && session.textTitle
    ? <span className="block text-sm text-muted" lang={language} dir="auto">{session.textTitle}</span>
    : null;
  let sessionMeta: string | undefined;
  if (session.state === "empty") sessionMeta = t("path.sessionLocked");
  else if (session.state === "unavailable") sessionMeta = tSession(online ? "loadError" : "offlineMissing");
  else if (session.state === "finished") sessionMeta = t("path.lessonDone");
  else if (session.state === "ready" || session.state === "resume") {
    sessionMeta = reviewOnly ? t("path.reviewMeta", { count: session.reviews }) : t("session.duration", { count: session.minutes ?? 0 });
  }
  // No stop for a session that is still loading (the lessons never wait for it).
  const sessionStop: Stop[] = session.state === "loading" ? [] : [{
    key: "session",
    status: sessionStatus,
    mark: sessionStatus === "done" ? "✓" : reviewOnly && session.reviews > 0 ? String(session.reviews) : "✎",
    title: reviewOnly ? tSession("reviewOnly") : tSession("title"),
    meta: sessionMeta,
    extra: <>{textTitle}{retry}</>,
  }];
  const reviewsFirst = reviewOnly && session.reviews > 0 && (session.state === "ready" || session.state === "resume");

  const warmupStop: Stop[] = model.warmup ? [{
    key: "warmup",
    status: action.kind === "warmup" ? "current" : "todo",
    mark: "↺",
    title: warmup("title", { count: model.warmup.count }),
    meta: model.warmup.unitTitle,
    href: model.warmup.href,
  }] : [];

  const upcoming: Stop[] = model.upcoming.map((unit) => ({ key: `unit-${unit.id}`, status: "todo", mark: "•", title: unit.title }));
  const stops = [...(reviewsFirst ? sessionStop : []), ...lessons, ...(reviewsFirst ? [] : sessionStop), ...warmupStop, ...upcoming];

  return (
    <ol aria-label={t("path.label")} className="mt-6">
      {stops.map((stop, index) => {
        const current = stop.status === "current";
        const body = (
          <>
            <span className={`block break-words ${current ? "sd-display text-2xl leading-tight" : "font-semibold"} ${stop.status === "todo" && !stop.href ? "text-muted" : ""}`}>{stop.title}</span>
            {stop.meta && <span className="mt-0.5 block text-sm text-muted">{stop.meta}</span>}
          </>
        );
        return (
          <li
            key={stop.key}
            aria-current={current ? "step" : undefined}
            className={`relative flex items-center gap-4 py-3.5 before:absolute before:start-6 before:-top-3.5 before:bottom-1/2 before:-translate-x-1/2 rtl:before:translate-x-1/2 ${index === 0 ? "before:hidden" : stop.status === "todo" ? "before:w-0 before:border-s-[3px] before:border-dashed before:border-border-strong" : "before:w-[3px] before:bg-success"}`}
          >
            <span aria-hidden="true" className={`${NODE} ${NODE_CLASS[stop.status]}`}>{stop.mark}</span>
            <div className="min-w-0 flex-1">
              {stop.href && stop.status === "todo"
                ? <Link href={stop.href} className="block min-h-11 py-0.5">{body}</Link>
                : <div>{body}</div>}
              {stop.extra}
              {current && actionButton}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
