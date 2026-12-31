import Link from "next/link";
import type { ComponentProps, ReactNode, SVGProps, ComponentType } from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons";

const BACK = "-ml-2.5 inline-flex min-h-11 items-center gap-1.5 px-2.5 text-sm font-semibold text-ink-soft";

/** The way back, above the title: to another page, or to another screen of the same page. */
export function BackLink({ href, label }: { href: ComponentProps<typeof Link>["href"]; label: string }) {
  return (
    <Link href={href} className={BACK}>
      <ArrowLeftIcon width={20} height={20} />
      {label}
    </Link>
  );
}

export function BackButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className={BACK}>
      <ArrowLeftIcon width={20} height={20} />
      {label}
    </button>
  );
}

/** Title of a notebook page. */
export function NotebookTitle({ children, lang }: { children: ReactNode; lang?: string }) {
  return (
    <h1 lang={lang} className="font-serif text-[1.875rem] leading-[1.15] font-semibold tracking-tight text-balance break-words">
      {children}
    </h1>
  );
}

/** The paper edge shared by the notebook's covers: thick on the binding side. */
export const COVER = "rounded-[6px_22px_22px_6px] border border-l-12 border-line border-l-[var(--accent)] bg-surface";

/** A line that does something on the page itself (`QuietRow` goes to another page). */
export function ActionRow({
  onClick,
  icon: Icon,
  title,
  hint,
  lang,
  trailing,
  danger = false,
}: {
  onClick: () => void;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  title: ReactNode;
  hint?: ReactNode;
  /** Language of the title, when it is a word of a studied language. */
  lang?: string;
  trailing?: ReactNode;
  danger?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-3.5 py-3 text-left">
      {Icon && <Icon width={24} height={24} className={`shrink-0 ${danger ? "text-danger" : "text-ink-soft"}`} />}
      <span className="min-w-0 flex-1">
        <span lang={lang} className={`block break-words ${lang ? "font-serif text-lg font-semibold" : "font-semibold"} ${danger ? "text-danger" : ""}`}>
          {title}
        </span>
        {hint && <span className="block text-sm break-words text-ink-soft">{hint}</span>}
      </span>
      {trailing ?? <ArrowRightIcon width={16} height={16} className="shrink-0 text-muted" />}
    </button>
  );
}

export const FIELD = "min-h-13 w-full rounded-[14px] border-2 border-line bg-surface px-3.5 py-2.5 placeholder:text-muted focus:border-ink-soft focus:outline-none";
/** For a `<select>`: the same look on every device, with its own arrow. */
export const SELECT = `${FIELD} select-arrow`;
export const QUIET_LINK = "mx-auto flex min-h-11 items-center px-2 text-sm text-ink-soft underline underline-offset-4";
export const OUTLINE_BUTTON = "flex min-h-14 w-full items-center justify-center rounded-2xl border-2 border-line px-5 py-2 text-[17px] font-bold wrap-anywhere disabled:opacity-40";
const CHIP = "min-h-11 rounded-full border px-4 text-[15px] transition-colors disabled:opacity-60";

export function chipClass(on: boolean): string {
  return `${CHIP} ${on ? "border-ink bg-ink text-paper" : "border-line bg-surface hover:bg-surface-sunk"}`;
}

/** One choice among a few, shown as pills. */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={chipClass(value === o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** « + » opens, « – » closes: something kept out of the way. */
export function Fold({ summary, open, onToggle, children }: { summary: ReactNode; open?: boolean; onToggle?: (open: boolean) => void; children: ReactNode }) {
  return (
    <details open={open} onToggle={onToggle && ((event) => onToggle(event.currentTarget.open))} className="group">
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">{summary}</span>
        <span aria-hidden="true" className="text-[22px] font-normal text-ink-soft group-open:hidden">
          +
        </span>
        <span aria-hidden="true" className="hidden text-[22px] font-normal text-ink-soft group-open:inline">
          –
        </span>
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}
