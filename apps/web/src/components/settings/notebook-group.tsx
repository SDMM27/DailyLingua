import { useTranslations } from "next-intl";
import Link from "next/link";

export interface NotebookRow {
  href: string;
  label: string;
  hint: string;
}

/**
 * « Mon carnet »: the places a learner can reach even when the tab bar does not show them (History today; Grammar and
 * Alphabet are rows to add to the list the page passes, with their label and hint).
 */
export function NotebookGroup({ rows }: { rows: readonly NotebookRow[] }) {
  const t = useTranslations("settings.notebook");
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="settings-notebook" className="space-y-3">
      <h2 id="settings-notebook" className="meta">{t("title")}</h2>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.href}>
            <Link href={row.href} className="flex min-h-11 flex-col justify-center rounded-xl border border-line bg-surface px-4 py-3">
              <span className="font-semibold">{row.label}</span>
              <span className="text-sm text-muted">{row.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
