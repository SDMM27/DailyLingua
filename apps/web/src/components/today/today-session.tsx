"use client";

import { learningDay } from "@dailylingua/core";
import type { SessionPacket } from "@dailylingua/schemas";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { useEventSync } from "@/components/pwa/event-sync-provider";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import type { LocalSessionProgress } from "@/lib/offline/indexeddb-queue";
import { useOnlineStatus } from "@/lib/offline/online-status";
import { sessionScreens, stepNumber } from "@/lib/session-packet/session-flow";
import { nextAction, type SessionState } from "@/lib/today/next-action";
import type { TodayPathModel } from "@/lib/today/path-model";
import { languageStyle } from "@/lib/units/language-style";
import { SessionPanel } from "./session-panel";
import { SessionPrefetch } from "./session-prefetch";
import { TodayAction } from "./today-action";
import { TodayPath } from "./today-path";
import { WritingFeedback } from "./writing-feedback";

/** A row of « Pour aller plus loin »: a title, one line saying what it is, a chevron. */
const MORE_ROW = "flex min-h-16 w-full items-center gap-3 border-b border-line py-3 text-start";
function MoreRow({ title, hint }: { title: string; hint: string }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </span>
      <span aria-hidden="true" className="text-xl text-muted transition-transform group-open:rotate-90 rtl:-scale-x-100">›</span>
    </>
  );
}

export function TodaySession({ language, timeZone, languageName, children, goal, goalMet = false, detail, quests, path, oralLink, unitCard, oralCard, roleplayAvailable, accentTolerance, animateSummary, prepareText }: {
  language: string;
  timeZone: string;
  languageName: string;
  children: ReactNode;
  goal: ReactNode;
  /** The daily goal is reached: the lesson of the path is then optional. */
  goalMet?: boolean;
  detail: ReactNode;
  /** The quests of the day, a row of « Pour aller plus loin » that unfolds. */
  quests?: ReactNode;
  /** The path of today (a learner on the beginner path); without it the screen is the session of the day alone. */
  path?: TodayPathModel | null;
  /** « À voix haute » as a row of « Pour aller plus loin ». */
  oralLink?: boolean;
  /** Without a path: the warm-up card, under the session. */
  unitCard?: ReactNode;
  /** Without a path: « À voix haute », under the session, when the language has sentences to say. */
  oralCard?: ReactNode;
  roleplayAvailable?: boolean;
  accentTolerance: "strict" | "lenient";
  animateSummary: boolean;
  prepareText: boolean;
}) {
  const t = useTranslations("dailySession");
  const today = useTranslations("today");
  const common = useTranslations("common");
  const reader = useTranslations("reader");
  const roleplay = useTranslations("roleplay");
  const questsText = useTranslations("quests");
  const locale = useLocale();
  const sync = useEventSync();
  const router = useRouter();
  const online = useOnlineStatus();
  const [packet, setPacket] = useState<SessionPacket | null>(null);
  const [cached, setCached] = useState(false);
  const [progress, setProgress] = useState<LocalSessionProgress | null>(null);
  const [active, setActive] = useState<{ packet: SessionPacket; progress: LocalSessionProgress } | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [starting, setStarting] = useState(false);
  const startLock = useRef(false);
  const lastProgressRequest = useRef(0);

  const receive = useCallback((next: SessionPacket, ready: boolean) => {
    const request = ++lastProgressRequest.current;
    setPacket(next);
    setCached(ready);
    setUnavailable(false);
    void sync?.readProgress(next.session.id).then((saved) => {
      if (request === lastProgressRequest.current) setProgress(saved ?? null);
    }).catch(() => undefined);
  }, [sync]);

  const missing = useCallback(() => {
    ++lastProgressRequest.current;
    setPacket(null);
    setCached(false);
    setProgress(null);
    setUnavailable(true);
  }, []);

  async function begin() {
    if (!packet || !sync || startLock.current) return;
    if (learningDay(new Date(), packet.timeZone) !== packet.session.day) {
      missing();
      setRetry((value) => value + 1);
      return;
    }
    startLock.current = true;
    setStarting(true);
    setSaveError(false);
    try {
      let saved = await sync.readProgress(packet.session.id);
      if (!saved) {
        const sessionId = packet.session.id;
        const first = sessionScreens(packet)[0]!;
        const next: LocalSessionProgress = {
          position: packet.session.status === "completed" ? "closed" : first.key,
          revision: 1,
          startedAt: null,
        };
        const started = packet.session.status === "completed" ? [] : [{ kind: "session_started" as const, payload: { sessionId } }];
        if (await sync.advanceSession(sessionId, 0, next, started, new Date().toISOString())) saved = next;
        else saved = await sync.readProgress(sessionId);
      }
      if (!saved) throw new Error("Session progress could not be opened");
      ++lastProgressRequest.current;
      setProgress(saved);
      setActive({ packet, progress: packet.session.status === "completed" ? { ...saved, position: "closed" } : saved });
    } catch {
      setSaveError(true);
    } finally {
      startLock.current = false;
      setStarting(false);
    }
  }

  const current = packet && progress ? sessionScreens(packet).find((screen) => screen.key === progress.position) : undefined;
  // A beginner with nothing learned yet gets a session with no text, no exercise and no card to review: never offer it.
  const empty = packet !== null && !packet.text && packet.items.length === 0 && packet.cards.length === 0;
  const finished = packet?.session.status === "completed" || progress?.position === "closed";
  const action = finished ? t("reopen")
    : current ? today("session.resume", { current: stepNumber(current.step), total: 6 })
      : today("session.start");

  const retrySession = () => { setUnavailable(false); setRetry((value) => value + 1); };
  const reviews = packet ? sessionScreens(packet).filter((screen) => screen.kind === "card").length : 0;
  const sessionState: SessionState = unavailable ? "unavailable" : !packet ? "loading" : finished ? "finished" : empty ? "empty" : current ? "resume" : "ready";
  const next = path ? nextAction({
    reviewsDue: reviews,
    sessionHasText: Boolean(packet?.text),
    lesson: path.bilan ? null : { href: path.unitHref, number: path.currentLesson, started: path.started },
    bilan: path.bilan ? { href: path.unitHref } : null,
    sessionState,
    warmups: path.warmup?.count ?? 0,
    warmupHref: path.warmup?.href ?? null,
    goalMet,
  }) : null;

  // The action sits under the stop it leads to; "done" (going further) and "loading" have no stop and sit under the header.
  const stopLeads = next !== null && ["review", "session", "lesson", "bilan", "warmup"].includes(next.kind);
  const actionButton = next && <TodayAction action={next} resumeStep={current ? stepNumber(current.step) : null} busy={starting || !sync} onStart={() => { void begin(); }} />;

  return (
    <>
      <SessionPrefetch language={language} timeZone={timeZone} retry={retry} prepareText={prepareText} offlineLocale={locale} onPacket={receive} onUnavailable={missing} />
      {active && sync ? (
        <SessionPanel packet={active.packet} initial={active.progress} sync={sync} accentTolerance={accentTolerance} animateSummary={animateSummary} onLeave={(next) => {
          ++lastProgressRequest.current;
          setProgress(next);
          setActive(null);
          if (online) void sync.flushNow().then(() => router.refresh()).catch(() => undefined);
        }} />
      ) : (
        <>
          {children}
          {path && next ? (
            <div style={languageStyle(language)} className="pb-6">
              <div className="mt-6 flex items-center justify-between gap-4">
                <p aria-hidden="true" className="sd-display min-w-0 text-3xl">{today("title")}</p>
                {goal}
              </div>
              <p className="meta mt-2 break-words">{today("unit.meta", { language: languageName, unit: path.unitTitle })}</p>
              {!online && <p className="meta mt-1" role="status">{t("offline")}</p>}
              {online && cached && <p className="meta mt-1">{t("readyOffline")}</p>}
              {next.kind === "done" && (
                <div className="mt-5 rounded-card bg-success-soft p-5 text-success">
                  <p className="sd-display text-xl">{today("done.title")}</p>
                  <p className="mt-1">{today("done.body")}</p>
                </div>
              )}
              {!stopLeads && actionButton}
              <TodayPath
                model={path}
                language={language}
                session={{ state: sessionState, reviews, hasText: Boolean(packet?.text), minutes: packet?.session.format ?? null, textTitle: packet?.text?.title ?? null, resumeStep: current ? stepNumber(current.step) : null }}
                action={next}
                actionButton={stopLeads && actionButton}
                online={online}
                busy={starting || !sync}
                onRetry={retrySession}
                onStart={() => { void begin(); }}
              />
              {saveError && <FormMessage kind="error">{t("saveError")}</FormMessage>}
              <nav aria-labelledby="today-more" className="mt-10">
                <h2 id="today-more" className="meta">{today("more.title")}</h2>
                <div className="mt-2 border-t border-line">
                  {quests && (
                    <details className="group">
                      <summary className={`${MORE_ROW} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
                        <MoreRow title={questsText("title")} hint={today("more.questsHint")} />
                      </summary>
                      <div className="border-b border-line pb-3">{quests}</div>
                    </details>
                  )}
                  {oralLink && <Link href="/oral" className={MORE_ROW}><MoreRow title={today("path.oral")} hint={today("more.oralHint")} /></Link>}
                  {roleplayAvailable && finished && !empty && online && <Link href="/roleplay" className={MORE_ROW}><MoreRow title={roleplay("open")} hint={today("more.roleplayHint")} /></Link>}
                  {online && packet?.text && <Link href={`/library/${packet.text.id}`} className={MORE_ROW}><MoreRow title={today("path.readText")} hint={today("more.readHint")} /></Link>}
                  <Link href={`/parcours/${language}`} className={MORE_ROW}><MoreRow title={today("unit.map")} hint={today("more.mapHint")} /></Link>
                  {online && <Link href="/history" className={MORE_ROW}><MoreRow title={today("historyLink")} hint={today("more.historyHint")} /></Link>}
                </div>
              </nav>
              <div className="mt-5 empty:hidden">{sync && <WritingFeedback sync={sync} language={language} />}</div>
              {detail}
            </div>
          ) : (
            <>
          <article aria-labelledby="today-language" className="mt-10 space-y-5 rounded-card border border-line bg-surface p-6">
            <div className="flex items-center gap-4">
              {goal}
              <div className="min-w-0">
                <p className="meta">{languageName}</p>
                <h2 id="today-language" className="sd-display mt-1 break-words text-3xl" lang={packet?.text ? language : undefined} dir="auto">
                  {packet?.text?.title ?? t("title")}
                </h2>
                {packet && <p className="mt-2 text-muted">
                  {packet.text ? today("session.duration", { count: packet.session.format }) : t("reviewOnly")}
                </p>}
              </div>
            </div>
            {packet?.text?.generationReviewed && <p className="text-sm text-muted">{t("generatedText")}</p>}
            {!online && <p className="meta" role="status">{t("offline")}</p>}
            {packet && empty ? (
              <p className="text-muted">{t("nothingDue")}</p>
            ) : packet ? (
              <>
                {cached && <p className="text-sm text-muted">{t("readyOffline")}</p>}
                <Button disabled={starting || !sync} onClick={() => { void begin(); }}>{action}</Button>
                {online && packet.text && (
                  <Link href={`/library/${packet.text.id}`} className="inline-flex min-h-11 items-center text-accent-strong">{reader("open")}</Link>
                )}
                {online && <Link href="/history" className="inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-4">{today("historyLink")}</Link>}
              </>
            ) : unavailable ? (
              <>
                <p className="text-muted">{t(online ? "loadError" : "offlineMissing")}</p>
                {online && <Button variant="secondary" onClick={retrySession}>{t("retry")}</Button>}
              </>
            ) : <p className="text-muted" role="status">{common("loading")}</p>}
            {saveError && <FormMessage kind="error">{t("saveError")}</FormMessage>}
          </article>
          {quests}
          {unitCard}
          {oralCard}
          {roleplayAvailable && finished && !empty && online && (
            <Link href="/roleplay" className="mt-4 inline-flex min-h-11 items-center text-accent-strong">{roleplay("open")}</Link>
          )}
          <div className="mt-5 empty:hidden">{sync && <WritingFeedback sync={sync} language={language} />}</div>
          {detail}
            </>
          )}
        </>
      )}
    </>
  );
}
