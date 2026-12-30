"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, hidesNavigation, isActive } from "./nav-items";

/** Bottom navigation on phones, sits above the iOS home indicator. */
export function TabBar() {
  const pathname = usePathname();
  if (hidesNavigation(pathname)) return null;
  return (
    <nav
      aria-label="Navigation principale"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {NAV_ITEMS.map((item) => {
          const { href, label, icon: Icon } = item;
          const active = isActive(pathname, item);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-xs font-semibold transition-colors ${
                  active ? "text-ink" : "text-ink-soft"
                }`}
              >
                <span className={`grid h-7 w-12 place-items-center rounded-full ${active ? "bg-surface-sunk" : ""}`}>
                  <Icon width={22} height={22} strokeWidth={active ? 2 : 1.7} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
