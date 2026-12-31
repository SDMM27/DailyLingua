import { sendNotification } from "web-push";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";
import { isPushEndpoint, type PushSubscriptionInput } from "@/lib/schemas/push";
import type { PushConfig } from "./config";

/** Shown by public/sw.js. */
export interface PushMessage {
  title: string;
  body: string;
  /** Path opened by a tap. */
  url: string;
  /** A new notification replaces the previous one with the same tag. */
  tag: string;
}

/** "gone": the browser no longer accepts messages, its subscription must be deleted. */
export type PushOutcome = "sent" | "gone" | "failed";
export type PushSender = (subscription: PushSubscriptionInput, message: PushMessage) => Promise<PushOutcome>;

export const DAILY_MESSAGE: PushMessage = {
  title: "Ta quête du jour t’attend",
  body: "Elle n’est pas encore finie. On s’y met ?",
  url: "/mission",
  tag: "daily",
};

export function languageMessage(language: Language): PushMessage {
  return {
    title: `${languageInfo(language).nameFr} : pas encore fait aujourd’hui`,
    body: "Il te reste cette langue à travailler.",
    url: `/mission?langue=${language}`,
    tag: `language-${language}`,
  };
}

export const CONFIRMATION_MESSAGE: PushMessage = {
  title: "Notifications activées",
  body: "Tes rappels arriveront ici.",
  url: "/preferences",
  tag: "confirmation",
};

/** A reminder that could not be delivered within 4 hours (phone off) is dropped. */
const TTL_SECONDS = 4 * 3600;
const TIMEOUT_MS = 10_000;

export function createPushSender(
  config: PushConfig,
  log: (message: string) => void = console.warn,
  send: typeof sendNotification = sendNotification,
): PushSender {
  return async (subscription, message) => {
    // Checked again here: the database only guarantees an https address.
    if (!isPushEndpoint(subscription.endpoint)) return "gone";
    try {
      await send(subscription, JSON.stringify(message), {
        vapidDetails: config,
        TTL: TTL_SECONDS,
        urgency: "high",
        timeout: TIMEOUT_MS,
      });
      return "sent";
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) return "gone";
      // The host only: the full endpoint lets anyone holding our key reach the device.
      log(
        `Notification refusée (${new URL(subscription.endpoint).hostname}) : ${status ?? (error instanceof Error ? error.message : "erreur")}`,
      );
      return "failed";
    }
  };
}
