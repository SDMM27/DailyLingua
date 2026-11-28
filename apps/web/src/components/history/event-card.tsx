import { useTranslations } from "next-intl";
import Link from "next/link";
import type { HistoryEvent } from "@/lib/history";

const CARD = "block rounded-card border border-line bg-surface p-4";

/**
 * One thing done on a day: a type tag (Révision, Unité, Séance, Production), a title and a meta line. Only a production
 * is a link (to its text and its correction).
 */
export function EventCard({ event, unitTitle, meta }: { event: HistoryEvent; unitTitle?: string; meta?: string }) {
  const t = useTranslations("history");
  const title = event.kind === "review" ? t("reviewTitle", { count: event.count })
    : event.kind === "session" ? t("sessionTitle")
      : event.kind === "unit" ? (unitTitle ? t("unitTitle", { title: unitTitle }) : t("unitTitleUnknown"))
        : event.text.length > 80 ? `${event.text.slice(0, 80).trimEnd()}…` : event.text;
  const body = (
    <>
      <span className="meta">{t(`events.${event.kind}`)}</span>
      <span className="mt-1 block break-words font-semibold" {...(event.kind === "production" ? { lang: event.language, dir: "auto" as const } : {})}>{title}</span>
      {meta && <span className="mt-1 block text-sm text-muted">{meta}</span>}
    </>
  );
  return event.kind === "production"
    ? <Link href={`/history/productions/${event.id}`} className={`${CARD} min-h-11`}>{body}</Link>
    : <div className={CARD}>{body}</div>;
}
