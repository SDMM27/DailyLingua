import { useTranslations } from "next-intl";
import Link from "next/link";
import { sheetHref, type SheetNode } from "@/lib/grammar/sheets";

/** The sheets of a level as a numbered path: nodes joined by a line. A finished sheet shows a check mark and the word « terminée », not only a colour. */
export function SheetPath({ level, nodes }: { level: string; nodes: readonly SheetNode[] }) {
  const t = useTranslations("grammar");
  return (
    <ol aria-label={t("pathLabel", { level })} className="flex flex-col">
      {nodes.map((node) => (
        <li
          key={node.id}
          className="relative grid grid-cols-[44px_1fr] gap-x-3 pb-3 before:absolute before:inset-y-0 before:start-[21px] before:border-s-2 before:border-line before:content-[''] first:before:top-5 last:before:bottom-auto last:before:h-5"
        >
          <span
            aria-hidden="true"
            className={`relative z-[1] flex size-11 items-center justify-center rounded-full border-2 text-base font-bold ${node.done ? "border-lang bg-lang text-on-lang" : "border-line bg-bg text-muted"}`}
          >
            {node.done ? "✓" : node.number}
          </span>
          <Link href={sheetHref(node.id)} className="flex min-h-11 flex-col justify-center rounded-xl border border-line bg-surface px-4 py-3">
            <span className="font-semibold">
              <span className="sr-only">{node.number}. </span>
              {node.title}
            </span>
            <span className="text-sm text-muted">{node.summary}</span>
            <span className={`meta mt-1 ${node.done ? "text-accent-strong" : ""}`}>{node.done ? t("done") : t("todo")}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
