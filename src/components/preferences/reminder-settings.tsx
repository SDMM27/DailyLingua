"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { disableReminder, enableReminder, setReminderHours } from "@/app/actions/reminder";
import { REMINDER_HOURS, type ReminderHours, type ReminderSettings as Settings } from "@/lib/schemas/push";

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

/**
 * Reminders: on or off for this device, then which ones and at what hour, shared by all the user's
 * devices. Every change is saved at once.
 */
export function ReminderSettings({ initial, publicKey }: { initial: Settings; publicKey: string }) {
  const [device, setDevice] = useState<Device>("checking");
  const [hours, setHours] = useState<ReminderHours>({ daily: initial.daily, byLanguage: initial.byLanguage });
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
    const result = await enableReminder({ endpoint, keys });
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

  function toggleDevice(on: boolean) {
    setError(null);
    startTransition(async () => {
      const failure = await (on ? turnOn() : turnOff()).catch(() => GENERIC_ERROR);
      setError(failure);
      if (!failure) setDevice(on ? "on" : "off");
    });
  }

  function changeHours(next: ReminderHours) {
    const previous = hours;
    setHours(next);
    setError(null);
    startTransition(async () => {
      const result = await setReminderHours(next).catch(() => ({ ok: false as const, error: GENERIC_ERROR }));
      if (result.ok) return;
      setHours(previous);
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
      <Checkbox
        id="reminder-device"
        label="Recevoir des notifications sur cet appareil"
        hint="Jamais un jour de repos, ni quand tout est fait."
        checked={device === "on"}
        disabled={pending || device === "checking"}
        onChange={toggleDevice}
      />
      {device === "on" && (
        <div className="space-y-4 border-t border-line pt-4">
          <ReminderRow
            id="reminder-daily"
            label="Ma session du jour"
            hint="Une notification par jour, tant qu’il te reste quelque chose à faire."
            hour={hours.daily}
            defaultHour={18}
            disabled={pending}
            onChange={(daily) => changeHours({ ...hours, daily })}
          />
          <ReminderRow
            id="reminder-language"
            label="Chaque langue pas encore faite"
            hint="Une notification par langue du jour qu’il te reste à travailler."
            hour={hours.byLanguage}
            defaultHour={20}
            disabled={pending}
            onChange={(byLanguage) => changeHours({ ...hours, byLanguage })}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function Checkbox({
  id,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex min-h-11 flex-1 items-start gap-3 text-sm">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={`${id}-hint`}
        className="mt-0.5 size-5 shrink-0 accent-[var(--ink)]"
      />
      <div>
        <label htmlFor={id} className="block">
          {label}
        </label>
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      </div>
    </div>
  );
}

/** One kind of reminder: null = off, otherwise its hour. */
function ReminderRow({
  hour,
  defaultHour,
  onChange,
  ...checkbox
}: {
  id: string;
  label: string;
  hint: string;
  hour: number | null;
  defaultHour: number;
  disabled: boolean;
  onChange: (hour: number | null) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <Checkbox {...checkbox} checked={hour !== null} onChange={(on) => onChange(on ? defaultHour : null)} />
      {hour !== null && (
        <select
          aria-label={`Heure : ${checkbox.label}`}
          value={hour}
          disabled={checkbox.disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          className="shrink-0 rounded-xl border border-line bg-surface px-3 py-2 text-base font-semibold focus:border-ink-soft focus:outline-none"
        >
          {REMINDER_HOURS.map((h) => (
            <option key={h} value={h}>
              {h} h
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
