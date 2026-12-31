import Link from "next/link";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import type { Language } from "@/lib/schemas/common";
import { pathHref } from "./quest-frame";
import { QuestNotice } from "./quest-notice";

/** Shown instead of the quest on a weekday when its language is not worked. */
export function RestDayCard({ language }: { language: Language }) {
  return (
    <QuestNotice
      language={language}
      title="Pas de quête aujourd’hui : c’est un jour de repos."
      action={
        <Link href={pathHref(language)} className={ACCENT_BUTTON}>
          Voir mon chemin
        </Link>
      }
    >
      Les révisions restent disponibles.
    </QuestNotice>
  );
}
