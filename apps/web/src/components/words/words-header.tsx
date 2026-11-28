import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { SectionSwitch } from "@/components/ui/section-switch";
import { WordsSearch } from "./words-search";

/**
 * Top of the vocabulary screen: the Textes | Mots switch, the search toggle and the add button, both 44 px with a
 * label.
 */
export async function WordsHeader({ query, list, addHref }: { query: string; list: string; addHref: string }) {
  const t = await getTranslations("words");
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      <SectionSwitch
        label={t("switchLabel")}
        current="/library/words"
        items={[{ href: "/library", label: t("texts") }, { href: "/library/words", label: t("words") }]}
      />
      <span className="flex-1" />
      <WordsSearch query={query} list={list} />
      <Link href={addHref} aria-label={t("add")} className="inline-flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-ink">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </Link>
    </div>
  );
}
