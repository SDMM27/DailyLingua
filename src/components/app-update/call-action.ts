import { unstable_isUnrecognizedActionError as isUnrecognizedActionError } from "next/navigation";
import type { ActionResult } from "@/app/actions/result";

/** Sent on `window` when the open page belongs to an older deployment (see `AppUpdateBanner`). */
export const APP_OUTDATED_EVENT = "dl-app-outdated";

const OUTDATED = "l’application a été mise à jour. Recharge la page pour continuer.";
const UNREACHABLE = "le serveur ne répond pas. Vérifie ta connexion et réessaie.";

/** True when the server no longer knows the action: a new version was deployed while the page was open. */
export function isOutdatedAppError(error: unknown): boolean {
  return isUnrecognizedActionError(error);
}

/**
 * Calls a server action and always settles with a result. A server action rejects when the network
 * fails or when a deployment replaced the one the page came from; and since Next.js runs actions one
 * after the other, a frozen request holds back all the next ones: `timeoutMs` stops waiting for it
 * (the request itself may still succeed later).
 */
export async function callAction<T>(
  request: () => Promise<ActionResult<T>>,
  { timeoutMs }: { timeoutMs?: number } = {},
): Promise<ActionResult<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const pending = request();
    if (timeoutMs === undefined) return await pending;
    const timeout = new Promise<ActionResult<T>>((resolve) => {
      timer = setTimeout(() => resolve({ ok: false, error: UNREACHABLE }), timeoutMs);
    });
    return await Promise.race([pending, timeout]);
  } catch (error) {
    if (isOutdatedAppError(error)) {
      window.dispatchEvent(new Event(APP_OUTDATED_EVENT));
      return { ok: false, error: OUTDATED };
    }
    console.error(error);
    return { ok: false, error: UNREACHABLE };
  } finally {
    clearTimeout(timer);
  }
}
