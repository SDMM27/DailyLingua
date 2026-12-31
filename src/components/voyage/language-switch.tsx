import Link from "next/link";
import { languageStyle } from "@/components/ui/language-style";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";

/** Chooses the language a page shows; hidden when there is only one. */
export function LanguageSwitch({ page, languages, active }: { page: "/" | "/moi" | "/moi/capacites" | "/vocabulaire" | "/productions" | "/grammaire"; languages: Language[]; active: Language }) {
  if (languages.length < 2) return null;
  return (
    <nav aria-label="Langue" className="flex flex-wrap gap-2">
      {languages.map((language) => (
        <Link
          key={language}
          href={`${page}?langue=${language}`}
          replace
          aria-current={language === active ? "true" : undefined}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[15px] font-semibold ${
            language === active ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-soft"
          }`}
        >
          <span className={`size-2 rounded-full ${languageStyle(language).bg}`} aria-hidden="true" />
          {languageInfo(language).nameFr}
        </Link>
      ))}
    </nav>
  );
}
