import type { Metadata } from "next";
import { SettingsView } from "@/components/preferences/settings-view";
import { getRepository, requirePreferences } from "@/lib/data/repository";
import { getPushConfig } from "@/lib/push/server";

export const metadata: Metadata = { title: "Réglages" };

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
    <SettingsView
      initial={preferences}
      languages={languages}
      persist={!repo.isDemo}
      email={email}
      isGuest={repo.isGuest}
      paidSources={paidSources}
      reminder={push && reminder ? { settings: reminder, publicKey: push.publicKey } : null}
    />
  );
}
