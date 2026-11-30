import Link from "next/link";
import { getTranslations } from "next-intl/server";

/** Every 404 of the app (unknown address, unit or text): in the learner's language, with a way back to Today. */
export default async function NotFound() {
  const [t, common] = await Promise.all([getTranslations("errors"), getTranslations("common")]);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      {/* The metadata of a not-found page is not applied when it streams: the title is set here. */}
      <title>{`${t("notFoundTitle")} · ${common("appName")}`}</title>
      <p className="meta">404</p>
      <h1 className="sd-display mt-2 text-3xl">{t("notFoundTitle")}</h1>
      <p className="mt-2 text-muted">{t("notFound")}</p>
      <Link href="/" className="mt-8 inline-flex min-h-12 items-center justify-center rounded-xl bg-ink px-5 font-semibold text-bg">
        {t("backHome")}
      </Link>
    </main>
  );
}
