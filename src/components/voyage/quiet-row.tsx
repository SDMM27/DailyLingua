import Link from "next/link";
import type { ComponentProps, ComponentType, ReactNode, SVGProps } from "react";
import { ArrowRightIcon } from "@/components/icons";

/** A secondary action under the main one: a line, not a card, so that it never competes with the button. */
export function QuietRow({
  href,
  icon: Icon,
  title,
  hint,
}: {
  href: ComponentProps<typeof Link>["href"];
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-4 border-b border-line py-3 last:border-0">
      <Icon width={24} height={24} className="shrink-0 text-ink-soft" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {hint && <span className="block text-sm text-ink-soft">{hint}</span>}
      </span>
      <ArrowRightIcon width={16} height={16} className="shrink-0 text-muted" />
    </Link>
  );
}
