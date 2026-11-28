import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

/**
 * The words to review now, and the single primary action of the screen. The review is the daily session (`/`), which
 * serves the due cards. Nothing due: a calm sentence and no button.
 */
export async function ReviewHero({ due }: { due: number }) {
  const t = await getTranslations("words");
  return (
    <section className="mb-6 flex flex-col gap-4 rounded-card bg-accent-soft p-5 lg:flex-row lg:items-center lg:justify-between">
      <p className="sd-display text-3xl">{due > 0 ? t("heroDue", { count: due }) : t("heroNone")}</p>
      {due > 0 && <Link href="/" className={`${buttonClass("primary")} lg:w-auto`}>{t("review")}</Link>}
    </section>
  );
}
