import type { Metadata } from "next";
import { grammarReviewStatus, visibleGrammarPoints } from "@dailylingua/content";
import { listEnrollments, listFinishedGrammarIds } from "@dailylingua/data";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LevelPicker } from "@/components/grammar/level-picker";
import { SheetPath } from "@/components/grammar/sheet-path";
import { buttonClass } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SectionSwitch } from "@/components/ui/section-switch";
import { grammarDraftPolicy } from "@/lib/content-drafts";
import { chooseLevel, GRAMMAR_LEVELS, nextSheet, sheetHref, sheetNodes } from "@/lib/grammar/sheets";
import { getRequestClient, getSessionUser } from "@/lib/session";
import { languageStyle } from "@/lib/units/language-style";
import { getPathLanguage } from "@/lib/units/path-access";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("grammar");
  return { title: t("title") };
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function GrammarPage({ searchParams }: PageProps<"/grammar">) {
  // Which sheets are done depends on the visitor, never on the build.
  await connection();
  if (!(await getSessionUser())) redirect("/sign-in");
  const client = await getRequestClient();
  const language = (await listEnrollments(client))[0]?.language;
  if (!language) redirect("/welcome");

  const points = visibleGrammarPoints(language, grammarDraftPolicy());
  const [t, tn, finishedIds, pathLanguage, params] = await Promise.all([
    getTranslations("grammar"), getTranslations("common.nav"), listFinishedGrammarIds(client, language), getPathLanguage(), searchParams,
  ]);
  const finished = new Set(finishedIds);
  const level = chooseLevel(first(params.level), points, finished);
  const nodes = sheetNodes(points, level, finished);
  const next = nextSheet(points, finished);
  const done = points.filter((point) => finished.has(point.id)).length;
  const aiOnly = points.some((point) => grammarReviewStatus(point) === "ai");

  return (
    <div style={languageStyle(language)} className="space-y-6">
      {pathLanguage && (
        <SectionSwitch
          label={t("switchLabel")}
          current="/grammar"
          items={[{ href: `/parcours/${pathLanguage}`, label: tn("path") }, { href: "/grammar", label: t("title") }]}
        />
      )}
      <header className="space-y-3">
        <h1 className="sd-display text-3xl">{t("title")}</h1>
        {points.length > 0 && (
          <>
            <ProgressBar label={t("title")} value={done} max={points.length} valueText={t("progress", { done, total: points.length })} />
            <p className="text-sm text-muted">{t("progress", { done, total: points.length })}</p>
          </>
        )}
      </header>

      {next && (
        <Link href={sheetHref(next.id)} className={buttonClass("primary")}>
          {t(done > 0 ? "resume" : "start", { title: next.title })}
        </Link>
      )}

      {points.length === 0 ? (
        <p className="text-muted">{t("empty")}</p>
      ) : (
        <>
          <LevelPicker levels={GRAMMAR_LEVELS.map((candidate) => ({ level: candidate, available: points.some((point) => point.level === candidate) }))} current={level} />
          {nodes.length === 0 ? <p className="text-muted">{t("empty")}</p> : <SheetPath level={level} nodes={nodes} />}
          {aiOnly && <p className="text-sm text-muted">{t("aiNotice")}</p>}
        </>
      )}
    </div>
  );
}
