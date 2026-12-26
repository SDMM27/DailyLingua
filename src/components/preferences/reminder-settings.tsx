"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { disableReminder, enableReminder, setReminderHour } from "@/app/actions/reminder";
import { REMINDER_HOURS, type ReminderSettings as Settings } from "@/lib/schemas/push";

type Device = "checking" | "unsupported" | "needs-install" | "off" | "on";

const GENERIC_ERROR = "Une erreur est survenue. Réessaie dans un instant.";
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

async function readDevice(endpoints: string[]): Promise<Device> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    // iOS only offers notifications to an app opened from the home screen.
    return /iPhone|iPod|iPad/.test(navigator.userAgent) ? "needs-install" : "unsupported";
  }
  if (Notification.permission !== "granted") return "off";
  const subscription = await currentSubscription();
  return subscription && endpoints.includes(subscription.endpoint) ? "on" : "off";
}

/** Daily reminder: on or off for this device, at an hour shared by all the user's devices. Saved at once. */
export function ReminderSettings({ initial, publicKey }: { initial: Settings; publicKey: string }) {
  const [device, setDevice] = useState<Device>("checking");
  const [hour, setHour] = useState(initial.hour);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const { endpoints } = initial;
  useEffect(() => {
    let active = true;
    readDevice(endpoints)
      .catch((): Device => "off")
      .then((state) => active && setDevice(state));
    return () => {
      active = false;
    };
  }, [endpoints]);

  /** Returns an error message, or null when it worked. */
  async function turnOn(): Promise<string | null> {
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
    const result = await enableReminder({ subscription: { endpoint, keys }, hour });
    if (result.ok) return null;
    await subscription.unsubscribe();
    return result.error;
  }

  async function turnOff(): Promise<string | null> {
    const subscription = await currentSubscription();
    if (!subscription) return null;
    const result = await disableReminder(subscription.endpoint);
    if (!result.ok) return result.error;
    await subscription.unsubscribe();
    return null;
  }

  function toggle(on: boolean) {
    setError(null);
    startTransition(async () => {
      const failure = await (on ? turnOn() : turnOff()).catch(() => GENERIC_ERROR);
      setError(failure);
      if (!failure) setDevice(on ? "on" : "off");
    });
  }

  function changeHour(next: number) {
    const previous = hour;
    setHour(next);
    setError(null);
    // Off: the hour is sent with the activation.
    if (device !== "on") return;
    startTransition(async () => {
      const result = await setReminderHour(next).catch(() => ({ ok: false as const, error: GENERIC_ERROR }));
      if (result.ok) return;
      setHour(previous);
      setError(result.error);
    });
  }

  if (device === "needs-install") {
    return (
      <p className="text-sm leading-relaxed text-ink-soft">
        Sur iPhone et iPad, les notifications ne marchent que dans l’app ajoutée à l’écran d’accueil (iOS 16.4 ou plus
        récent).{" "}
        <Link href="/installer" className="font-semibold text-ink underline">
          Installe-la
        </Link>
        , ouvre-la depuis son icône, puis reviens ici.
      </p>
    );
  }
  if (device === "unsupported") {
    return <p className="text-sm text-ink-soft">Ce navigateur ne prend pas en charge les notifications.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex min-h-11 items-start gap-3 text-sm">
        <input
          id="reminder"
          type="checkbox"
          checked={device === "on"}
          disabled={pending || device === "checking"}
          onChange={(e) => toggle(e.target.checked)}
          aria-describedby="reminder-hint"
          className="mt-0.5 size-5 shrink-0 accent-[var(--ink)]"
        />
        <div>
          <label htmlFor="reminder" className="block">
            M’envoyer une notification sur cet appareil
          </label>
          <p id="reminder-hint" className="text-xs text-muted">
            Une par jour au plus, seulement si ta mission n’est pas finie, et jamais un jour de repos.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor="reminder-hour" className="text-sm text-ink-soft">
          Heure du rappel
        </label>
        <select
          id="reminder-hour"
          value={hour}
          disabled={pending}
          onChange={(e) => changeHour(Number(e.target.value))}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-base font-semibold focus:border-ink-soft focus:outline-none"
        >
          {REMINDER_HOURS.map((h) => (
            <option key={h} value={h}>
              {h} h
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
