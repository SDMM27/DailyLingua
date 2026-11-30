import { getTranslations } from "next-intl/server";

/**
 * Shown at once when a signed-in screen is opened, while the server reads its data: the tab bar stays and the screen
 * answers the tap. The placeholder fades in after a short delay so that a fast navigation does not flash it.
 */
export default async function AppLoading() {
  const t = await getTranslations("common");
  return (
    <div role="status" aria-live="polite" className="animate-[sheet-fade_200ms_ease-out_150ms_both]">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <div className="h-6 w-32 rounded-md bg-line motion-safe:animate-pulse" />
          <div className="h-4 w-24 rounded-md bg-line motion-safe:animate-pulse" />
        </div>
        <div className="h-40 rounded-xl border border-line bg-surface" />
        <div className="h-20 rounded-xl border border-line bg-surface" />
        <div className="h-20 rounded-xl border border-line bg-surface" />
      </div>
    </div>
  );
}
