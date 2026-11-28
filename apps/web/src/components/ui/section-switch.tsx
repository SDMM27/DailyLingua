import Link from "next/link";

export interface SectionSwitchItem {
  href: string;
  label: string;
}

/**
 * A segmented control used as a sub-navigation between the sibling screens of a section (Textes | Mots). Links, not tabs:
 * each segment is a page, and the current one carries `aria-current="page"`.
 */
export function SectionSwitch({ label, items, current }: { label: string; items: readonly SectionSwitchItem[]; current: string }) {
  return (
    <nav aria-label={label} className="inline-flex rounded-xl border border-line bg-surface p-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === current ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold ${item.href === current ? "bg-accent text-accent-ink" : "text-muted"}`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
