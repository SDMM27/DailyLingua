import { disableReminder, enableReminder } from "@/app/actions/reminder";

export type Device = "checking" | "unsupported" | "needs-install" | "off" | "on";

export const GENERIC_ERROR = "Une erreur est survenue. Réessaie dans un instant.";
const BLOCKED =
  "Les notifications sont bloquées pour Daily Lingua. Autorise-les dans les réglages de ton téléphone ou de ton navigateur, puis réessaie.";

function toBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64Url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Where this browser stands: can it receive notifications, and is it one of the user's devices? */
export async function readDevice(endpoints: string[]): Promise<Device> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    // iOS only offers notifications to an app opened from the home screen.
    return /iPhone|iPod|iPad/.test(navigator.userAgent) ? "needs-install" : "unsupported";
  }
  if (Notification.permission !== "granted") return "off";
  const subscription = await currentSubscription();
  return subscription && endpoints.includes(subscription.endpoint) ? "on" : "off";
}

/** Asks for the permission and adds this device. Call it from a tap. Returns an error message, or null when it worked. */
export async function turnOnDevice(publicKey: string): Promise<string | null> {
  // First, while the tap still counts as a user gesture (Safari requires one).
  if ((await Notification.requestPermission()) !== "granted") return BLOCKED;
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const { pushManager } = await navigator.serviceWorker.ready;
  // A subscription left from before may be tied to another key, which `subscribe` refuses.
  await (await pushManager.getSubscription())?.unsubscribe();
  const subscription = await pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: toBytes(publicKey),
  });
  const { endpoint, keys } = subscription.toJSON();
  const result = await enableReminder({ endpoint, keys });
  if (result.ok) return null;
  await subscription.unsubscribe();
  return result.error;
}

/** Removes this device. Returns an error message, or null when it worked. */
export async function turnOffDevice(): Promise<string | null> {
  const subscription = await currentSubscription();
  if (!subscription) return null;
  const result = await disableReminder(subscription.endpoint);
  if (!result.ok) return result.error;
  await subscription.unsubscribe();
  return null;
}
