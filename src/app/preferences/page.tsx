import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, CheckIcon, HistoryIcon, InfoIcon, PenIcon, PhoneIcon } from "@/components/icons";
import { PreferencesForm } from "@/components/preferences/preferences-form";
import { ReminderSettings } from "@/components/preferences/reminder-settings";
import { SourceAccessList } from "@/components/preferences/source-access-list";
import { Card, Eyebrow, PageHeader, SectionTitle } from "@/components/ui/primitives";
import { signOut } from "@/app/actions/auth";
import { DeleteAccount } from "@/components/auth/delete-account";
import { getRepository, requirePreferences } from "@/lib/data/repository";
import { getPushConfig } from "@/lib/push/server";

export const metadata: Metadata = { title: "Préférences" };

export default async function PreferencesPage() {
  const repo = await getRepository();
  const preferences = await requirePreferences();
  const push = repo.isDemo ? null : await getPushConfig();
  const [email, languages, paidSources, reminder] = await Promise.all([
    repo.getAccountEmail(),
    repo.listAvailableLanguages(),
    repo.listPaidSources(),
    push ? repo.getReminder() : null,
  ]);
  return (
    <>
      <PageHeader eyebrow="Réglages" title="Préférences">
        Tes langues, ton temps et tes centres d’intérêt guident le choix des contenus de chaque matin.
      </PageHeader>
      <Link
        href="/historique"
        className="mb-6 flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4 transition-colors hover:bg-surface-sunk"
      >
        <HistoryIcon className="text-ink-soft" />
        <span className="flex-1 font-semibold">Historique des missions</span>
        <ArrowRightIcon width={16} height={16} className="text-muted" />
      </Link>
      <Link
        href="/progres"
        className="mb-6 flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4 transition-colors hover:bg-surface-sunk"
      >
        <CheckIcon className="text-ink-soft" />
        <span className="flex-1 font-semibold">Progrès</span>
        <ArrowRightIcon width={16} height={16} className="text-muted" />
      </Link>
      <Link
        href="/niveau"
        className="mb-6 flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4 transition-colors hover:bg-surface-sunk"
      >
        <CheckIcon className="text-ink-soft" />
        <span className="flex-1 font-semibold">Test de niveau</span>
        <ArrowRightIcon width={16} height={16} className="text-muted" />
      </Link>
      <Link
        href="/installer"
        className="mb-6 flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4 transition-colors hover:bg-surface-sunk"
      >
        <PhoneIcon className="text-ink-soft" />
        <span className="flex-1 font-semibold">Installer sur l’écran d’accueil</span>
        <ArrowRightIcon width={16} height={16} className="text-muted" />
      </Link>
      {push && reminder && (
        <Card className="mb-6">
          <SectionTitle>Rappels</SectionTitle>
          <ReminderSettings initial={reminder} publicKey={push.publicKey} />
        </Card>
      )}
      <PreferencesForm initial={preferences} languages={languages} persist={!repo.isDemo} />
      {paidSources.length > 0 && (
        <Card className="mt-6">
          <SectionTitle>Mes abonnements</SectionTitle>
          <p className="mb-3 text-sm leading-relaxed text-ink-soft">
            Coche les sources payantes que tu peux lire : leurs contenus pourront entrer dans tes missions.
          </p>
          <SourceAccessList sources={paidSources} readOnly={repo.isDemo} />
        </Card>
      )}
      {repo.isGuest && (
        <Card className="mt-6">
          <Eyebrow>Compte d’essai</Eyebrow>
          <p className="mt-2 text-sm text-ink-soft">
            Tu n’as pas encore de compte : ta progression n’existe que sur ce navigateur.
          </p>
          <Link
            href="/creer-mon-compte"
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper"
          >
            Créer mon compte
          </Link>
          <form action={signOut} className="mt-5 border-t border-line pt-4">
            <p className="text-xs leading-relaxed text-muted">
              Si tu te déconnectes, tu perds ton essai et tout ce que tu as fait : il n’y a aucun moyen de le
              retrouver.
            </p>
            <button
              type="submit"
              className="mt-3 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink-soft hover:bg-surface-sunk"
            >
              Se déconnecter et perdre l’essai
            </button>
          </form>
        </Card>
      )}
      {email && (
        <Card className="mt-6 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <Eyebrow>Compte</Eyebrow>
            <p className="mt-1 truncate text-sm">{email}</p>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              className="shrink-0 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink-soft hover:bg-surface-sunk"
            >
              Se déconnecter
            </button>
          </form>
        </Card>
      )}
      {(email || repo.isGuest) && <DeleteAccount email={email} />}
      <div className="mt-6 space-y-3">
      <Link
        href="/retour?depuis=/preferences"
        className="flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4 transition-colors hover:bg-surface-sunk"
      >
        <PenIcon className="text-ink-soft" />
        <span className="flex-1 font-semibold">Envoyer un retour</span>
        <ArrowRightIcon width={16} height={16} className="text-muted" />
      </Link>
      <Link
        href="/confidentialite"
        className="flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4 transition-colors hover:bg-surface-sunk"
      >
        <InfoIcon className="text-ink-soft" />
        <span className="flex-1 font-semibold">Confidentialité</span>
        <ArrowRightIcon width={16} height={16} className="text-muted" />
      </Link>
      </div>
    </>
  );
}
