"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { saveReminderSettings } from "@/app/actions/reminders";
import { Button } from "@/components/ui/button";
import { canSubscribeToPush, subscribeToPush } from "@/lib/push/browser";

/** What the screen needs to offer the reminder: the settings as the settings page reads them. */
export interface ReminderOffer {
  userId: string;
  publicKey: string | null;
  /** « HH:MM », the learner's reminder time. */
  time: string;
  weeklySummary: boolean;
  /** Reminders are already on in the settings. */
  enabled: boolean;
}

const SNOOZE_KEY = "dl.reminder.snoozedUntil";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function snoozed(): boolean {
  try {
    const until = Number(window.localStorage.getItem(SNOOZE_KEY));
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

function snooze(): void {
  try {
    window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
  } catch {
    // The offer simply comes back next time.
  }
}

/**
 * « Je te le rappelle demain à 19 h ? » after a unit. Shown only when reminders are off, the browser can do push and the
 * learner did not say « Plus tard » in the last seven days. « Oui » takes the path of the settings screen (the browser
 * permission, the subscription, `saveReminderSettings`): nothing new on the server. It has no primary button: the
 * screen's one primary action stays « Continuer ».
 */
export function ReminderOptIn({ offer }: { offer: ReminderOffer | null }) {
  const t = useTranslations("reminderPrompt");
  const format = useFormatter();
  const [state, setState] = useState<"hidden" | "ask" | "saving" | "yes" | "blocked" | "failed">("hidden");

  useEffect(() => {
    if (!offer || offer.enabled || !offer.publicKey || !canSubscribeToPush()) return;
    if (Notification.permission === "denied" || snoozed()) return;
    // Support and the snooze live in the browser: they are known after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState("ask");
  }, [offer]);

  if (!offer || !offer.publicKey || state === "hidden") return null;
  const [hours = 19, minutes = 0] = offer.time.split(":").map(Number);
  const time = format.dateTime(new Date(Date.UTC(2000, 0, 1, hours, minutes)), { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

  async function enable() {
    if (!offer || !offer.publicKey) return;
    setState("saving");
    try {
      const subscription = await subscribeToPush(offer.publicKey);
      if (!subscription) {
        setState("blocked");
        return;
      }
      const saved = await saveReminderSettings({ userId: offer.userId, time: offer.time, weeklySummary: offer.weeklySummary, enabled: true, subscription: subscription.toJSON() });
      setState(saved ? "yes" : "failed");
    } catch {
      setState("failed");
    }
  }

  return (
    <section className="rounded-[14px] bg-accent-soft px-4 py-3.5" aria-label={t("ask", { time })}>
      <p className="font-display text-lg leading-snug">{t("ask", { time })}</p>
      {state === "yes" ? (
        <p role="status" className="mt-1.5 text-[15px] text-success">{t("done", { time })}</p>
      ) : (
        <>
          {(state === "blocked" || state === "failed") && <p role="status" className="mt-1.5 text-sm text-muted">{t(state)}</p>}
          <div className="mt-2.5 flex items-center gap-2">
            <Button variant="secondary" className="w-auto" disabled={state === "saving"} onClick={() => { void enable(); }}>{t("yes")}</Button>
            <Button variant="ghost" disabled={state === "saving"} onClick={() => { snooze(); setState("hidden"); }}>{t("later")}</Button>
          </div>
        </>
      )}
    </section>
  );
}
