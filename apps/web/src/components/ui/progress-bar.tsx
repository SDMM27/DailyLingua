/**
 * A thin progress bar. `role="progressbar"` with the value, the bounds and a name (`label`); `valueText` gives the
 * spoken form ("Exercice 2 sur 5") when the bare number says too little.
 */
export function ProgressBar({ label, value, max, valueText }: { label: string; value: number; max: number; valueText?: string }) {
  const now = Math.min(Math.max(value, 0), max);
  const percent = max > 0 ? Math.round((now / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={now}
      aria-valuetext={valueText}
      className="h-2 w-full overflow-hidden rounded-full bg-accent-soft"
    >
      <div className="h-full rounded-full bg-lang motion-safe:transition-[inline-size] motion-safe:duration-300" style={{ inlineSize: `${percent}%` }} />
    </div>
  );
}
