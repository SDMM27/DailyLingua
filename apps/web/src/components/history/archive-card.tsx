import { formatLongDate } from "@dailylingua/core";
import { useLocale, useTranslations } from "next-intl";
import type { ArchivedMission } from "@dailylingua/data";

/** A mission of the old app: a dashed card with a « Lecture seule » tag, and nothing to press. */
export function ArchiveCard({ mission }: { mission: ArchivedMission }) {
  const t = useTranslations("history");
  const locale = useLocale();
  return (
    <div className="space-y-1 rounded-card border border-dashed border-line p-4">
      <span className="meta">{t("readOnly")}</span>
      <p className="font-semibold">{mission.day ? t("mission", { date: formatLongDate(mission.day, locale) }) : t("missionUndated")}</p>
      <p className="text-sm text-muted">
        {t("missionSessions", { count: mission.sessions })} · {t(mission.completed ? "missionDone" : "missionOpen")}
      </p>
    </div>
  );
}
