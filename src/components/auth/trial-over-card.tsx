import Link from "next/link";
import { QuestNotice } from "@/components/mission/quest-notice";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import type { Language } from "@/lib/schemas/common";

/** Shown instead of the quest once a guest has used their trial days. */
export function TrialOverCard({ language }: { language: Language }) {
  return (
    <QuestNotice
      language={language}
      title="Ton essai est terminé."
      action={
        <Link href="/creer-mon-compte" className={ACCENT_BUTTON}>
          Créer mon compte
        </Link>
      }
    >
      Crée ton compte pour continuer : tout ce que tu as fait pendant l’essai est conservé.
    </QuestNotice>
  );
}
