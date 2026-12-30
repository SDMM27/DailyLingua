import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { loadPathRows } from "@/components/mission/path-mission";
import { ContentItem } from "@/components/reading/content-item";
import { accentVars, languageStyle } from "@/components/ui/language-style";
import { MarketScene } from "@/components/voyage/scenes";
import { Card, DemoNotice, PageHeader } from "@/components/ui/primitives";
import { getRepository, getToday, requirePreferences, type DailyLinguaRepository } from "@/lib/data/repository";
import { appendPicks, missionPickHref, readPicks } from "@/lib/domain/content-pick";
import { languageInfo } from "@/lib/domain/languages";
import { wantedLevels } from "@/lib/domain/levels";
import { goalsForDate } from "@/lib/domain/schedule";
import { balanceTopics } from "@/lib/domain/topic-mix";
import { topicLabel } from "@/lib/domain/labels";
import type { CefrLevel, ContentType, Language } from "@/lib/schemas/common";
import type { ContentListItem } from "@/lib/schemas/content";
import { TOPICS, topicSchema, type Preferences, type Topic } from "@/lib/schemas/preferences";

export const metadata: Metadata = { title: "Explorer" };

/** Items per language when every language is shown, and when one is selected. */
const PER_LANGUAGE_ALL = 8;
const PER_LANGUAGE_ONE = 30;
/** Without a theme filter, this many times more items are read, to vary the themes shown. */
const MIX_FACTOR = 4;

/** Type filter: the query value, its chip label and the content type it keeps. Interviews only show under « Tout ». */
const TYPE_FILTERS = [
  { value: "article", label: "Lire", type: "article" },
  { value: "video", label: "Regarder", type: "video" },
  { value: "podcast", label: "Écouter", type: "podcast" },
] as const satisfies readonly { value: string; label: string; type: ContentType }[];

/** Query value of the level filter that shows every level; without it, only the learner's levels are shown. */
const ALL_LEVELS = "tous";

/** `picks`: contents already picked for today's mission in other languages, kept while browsing. */
type ReadingFilters = { langue?: Language; type?: string; theme?: Topic; allLevels: boolean; picks: string[] };

/** `/lire` with the given filters; a missing filter is left out of the query string. */
function readingHref({ langue, type, theme, allLevels, picks }: ReadingFilters): string {
  const params = new URLSearchParams();
  if (langue) params.set("langue", langue);
  if (type) params.set("type", type);
  if (theme) params.set("theme", theme);
  if (allLevels) params.set("niveau", ALL_LEVELS);
  appendPicks(params, picks);
  const query = params.toString();
  return query ? `/lire?${query}` : "/lire";
}

/** « A1 à A2 » for a run of levels, or the single level. */
function levelRange(levels: CefrLevel[]): string {
  return levels.length > 1 ? `${levels[0]} à ${levels[levels.length - 1]}` : (levels[0] ?? "");
}

/** The languages whose mission of the day can still be built on a content picked here. */
async function languagesToPrepare(repository: DailyLinguaRepository, preferences: Preferences): Promise<Set<Language>> {
  if (repository.isDemo) return new Set();
  const today = await getToday();
  const [mission, guestTrial] = await Promise.all([repository.getMission(today), repository.getGuestTrial()]);
  if (mission || (guestTrial && !guestTrial.canStartToday)) return new Set();
  const goals = goalsForDate(preferences.goals, today);
  // A language on the beginner path works on its unit, not on a content.
  const onPath = new Set((await loadPathRows(repository, goals)).map((row) => row.language));
  return new Set(goals.map((g) => g.language).filter((language) => !onPath.has(language)));
}

export default async function ReadingPage({
  searchParams,
}: {
  searchParams: Promise<{ langue?: string; type?: string; theme?: string; niveau?: string; contenu?: string | string[] }>;
}) {
  await connection();
  const preferences = await requirePreferences();
  const repository = await getRepository();
  const languages = preferences.goals.map((g) => g.language);
  const { langue, type, theme, niveau, contenu } = await searchParams;
  const picks = readPicks(contenu);
  const selected = languages.find((l) => l === langue);
  const selectedType = TYPE_FILTERS.find((f) => f.value === type);
  const parsedTheme = topicSchema.safeParse(theme);
  const selectedTheme = parsedTheme.success ? parsedTheme.data : undefined;
  const allLevels = niveau === ALL_LEVELS;
  const filtered = Boolean(selectedType || selectedTheme || allLevels);
  const filters: ReadingFilters = { langue: selected, type: selectedType?.value, theme: selectedTheme, allLevels, picks };
  // By default each language shows the levels its missions draw from: the learner's level and its neighbours.
  const shown = selected ? preferences.goals.filter((g) => g.language === selected) : preferences.goals;
  const levelsByLanguage = shown.map((goal) => ({
    language: goal.language,
    levels: wantedLevels(goal.level, preferences.difficulty),
  }));
  // The learner's own domains first (in the order of TOPICS), then the others.
  const chosen = new Set(preferences.goals.flatMap((g) => g.topics));
  const topicChips = [...TOPICS.filter((t) => chosen.has(t)), ...TOPICS.filter((t) => !chosen.has(t))];

  const perLanguage = selected ? PER_LANGUAGE_ONE : PER_LANGUAGE_ALL;
  const options = {
    ...(selectedType && { types: [selectedType.type] }),
    ...(selectedTheme && { topics: [selectedTheme] }),
  };
  const items = (
    await Promise.all(
      shown.map(async ({ language, topics }) => {
        const levels = allLevels ? undefined : levelsByLanguage.find((l) => l.language === language)?.levels;
        const limit = selectedTheme ? perLanguage : perLanguage * MIX_FACTOR;
        const found = await repository.listContents([language], limit, { ...options, levels });
        return selectedTheme ? found : balanceTopics(found, perLanguage, topics);
      }),
    )
  ).flat();
  // Newest first across languages; undated items last.
  items.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  const now = new Date();
  // Missions only use the paid sources the learner declared.
  const [toPrepare, paidSources] = await Promise.all([languagesToPrepare(repository, preferences), repository.listPaidSources()]);
  const canWorkOn = ({ language, source }: ContentListItem) =>
    toPrepare.has(language) &&
    (source.access === "free" || paidSources.some((s) => s.declared && s.language === language && s.name === source.name));

  return (
    <>
      <PageHeader title="Explorer">De vrais articles, vidéos et podcasts, à ton niveau.</PageHeader>

      {repository.isDemo && (
        <DemoNotice>
          Mode démonstration : titres et résumés d’exemple, les liens mènent à l’accueil des sources réelles.
        </DemoNotice>
      )}

      {repository.canCreateLessons && (
        <Link
          href="/lecon"
          className="voyage mb-8 block overflow-hidden rounded-3xl bg-flood text-on-flood"
          style={accentVars(selected ?? languages[0])}
        >
          <MarketScene />
          <span className="block p-5">
            <span className="block font-serif text-2xl leading-tight font-semibold">Crée une leçon sur ce que tu aimes</span>
            <span className="mt-1 block text-[15px]">Dis-moi un sujet, la leçon s’écrit pour toi.</span>
          </span>
        </Link>
      )}

      {languages.length > 1 && (
        <nav aria-label="Filtrer par langue" className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ul className="flex gap-2 sm:flex-wrap">
            <FilterChip href={readingHref({ ...filters, langue: undefined })} active={!selected} label="Toutes" />
            {languages.map((language) => (
              <FilterChip
                key={language}
                href={readingHref({ ...filters, langue: language })}
                active={selected === language}
                label={languageInfo(language).nameFr}
                language={language}
              />
            ))}
          </ul>
        </nav>
      )}

      {/* Closed by default: the contents come first. A filter in use keeps it open. */}
      <details open={filtered} className="mb-4">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Filtrer</summary>
        <div className="pt-2">
      <nav aria-label="Filtrer par niveau" className="-mx-4 mb-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ul className="flex gap-2 sm:flex-wrap">
          <FilterChip href={readingHref({ ...filters, allLevels: false })} active={!allLevels} label="À mon niveau" />
          <FilterChip href={readingHref({ ...filters, allLevels: true })} active={allLevels} label="Tous les niveaux" />
        </ul>
      </nav>
      <p className="mb-4 text-xs text-muted">
        {allLevels
          ? "Tous les niveaux, du débutant au plus exigeant."
          : levelsByLanguage
              .map(({ language, levels }) => `${languageInfo(language).nameFr} ${levelRange(levels)}`)
              .join(" · ")}
      </p>

      <nav aria-label="Filtrer par type" className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ul className="flex gap-2 sm:flex-wrap">
          <FilterChip href={readingHref({ ...filters, type: undefined })} active={!selectedType} label="Tout" />
          {TYPE_FILTERS.map((filter) => (
            <FilterChip
              key={filter.value}
              href={readingHref({ ...filters, type: filter.value })}
              active={selectedType?.value === filter.value}
              label={filter.label}
            />
          ))}
        </ul>
      </nav>

      <nav aria-label="Filtrer par thème" className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ul className="flex gap-2 sm:flex-wrap">
          <FilterChip href={readingHref({ ...filters, theme: undefined })} active={!selectedTheme} label="Tous" />
          {topicChips.map((topic) => (
            <FilterChip
              key={topic}
              href={readingHref({ ...filters, theme: topic })}
              active={selectedTheme === topic}
              label={topicLabel(topic)}
            />
          ))}
        </ul>
      </nav>

        </div>
      </details>

      {items.length === 0 ? (
        <Card className="text-center">
          {!allLevels && !selectedType && !selectedTheme ? (
            <>
              <p className="text-sm text-ink-soft">Pas encore de contenu à ton niveau ici.</p>
              <p className="mt-1 text-xs text-muted">
                Les sources faciles sont rares au début. Continue ta mission du jour, ou{" "}
                <Link href={readingHref({ ...filters, allLevels: true })} className="underline underline-offset-2 hover:text-ink">
                  regarde tous les niveaux
                </Link>
                .
              </p>
            </>
          ) : selectedType || selectedTheme ? (
            <>
              <p className="text-sm text-ink-soft">
                Rien{selectedType && ` à ${selectedType.label.toLowerCase()}`}
                {selectedTheme && ` en ${selectedTheme}`} pour l’instant.
              </p>
              <p className="mt-1 text-xs text-muted">
                {selectedTheme
                  ? "Essaie un autre thème ou « Tous » : les contenus reçoivent leurs thèmes au fil des relevés."
                  : "Essaie une autre langue, ou « Tout » : toutes les langues n’ont pas encore de source de ce type."}
              </p>
              {!allLevels && (
                <p className="mt-2 text-xs">
                  <Link href={readingHref({ ...filters, allLevels: true })} className="underline underline-offset-2 hover:text-ink">
                    Voir tous les niveaux
                  </Link>
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-sm text-ink-soft">Aucun contenu pour l’instant.</p>
              <p className="mt-1 text-xs text-muted">
                Les flux n’ont pas encore été relevés. En local : <code>npm run content:ingest</code>.
              </p>
            </>
          )}
        </Card>
      ) : (
        <Card className="py-1 sm:py-2">
          {items.map((item) => (
            <ContentItem
              key={item.id}
              item={item}
              now={now}
              timeZone={preferences.timeZone}
              workHref={canWorkOn(item) ? missionPickHref(picks, item.id) : undefined}
            />
          ))}
        </Card>
      )}

      <p className="mt-6 text-center text-xs text-muted">
        <Link href="/lire/sources" className="underline underline-offset-2 hover:text-ink">
          Sources et licences
        </Link>
        <span className="mt-2 block">Tu lis ou écoutes chez l’éditeur : seuls le titre, une courte accroche et le lien sont repris ici.</span>
      </p>
    </>
  );
}

function FilterChip({
  href,
  active,
  label,
  language,
}: {
  href: string;
  active: boolean;
  label: string;
  language?: Language;
}) {
  return (
    <li className="shrink-0">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors ${
          active ? "border-ink bg-ink text-paper" : "border-line text-ink-soft hover:border-ink-soft"
        }`}
      >
        {language && <span className={`size-1.5 rounded-full ${languageStyle(language).bg}`} aria-hidden="true" />}
        {label}
      </Link>
    </li>
  );
}
