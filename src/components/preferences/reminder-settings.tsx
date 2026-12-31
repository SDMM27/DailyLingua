"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { setReminderHours } from "@/app/actions/reminder";
import { GENERIC_ERROR, readDevice, turnOffDevice, turnOnDevice, type Device } from "@/components/reminders/device";
import { REMINDER_HOURS, type ReminderHours, type ReminderSettings as Settings } from "@/lib/schemas/push";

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

  function toggleDevice(on: boolean) {
    setError(null);
    startTransition(async () => {
      const failure = await (on ? turnOnDevice(publicKey) : turnOffDevice()).catch(() => GENERIC_ERROR);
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
        <p role="alert" className="text-sm text-danger">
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
    <div className="flex min-h-11 flex-1 items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={`${id}-hint`}
        className="mt-0.5 size-6 shrink-0 accent-[var(--ink)]"
      />
      <div>
        <label htmlFor={id} className="block font-semibold">
          {label}
        </label>
        <p id={`${id}-hint`} className="text-sm text-ink-soft">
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
