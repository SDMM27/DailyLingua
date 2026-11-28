import type { Metadata } from "next";
import { countDueWords, listEnrollments, listWordLists, listWords } from "@dailylingua/data";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { FormMessage } from "@/components/ui/field";
import { buttonClass } from "@/components/ui/button";
import { ListTiles } from "@/components/words/list-tiles";
import { ReviewHero } from "@/components/words/review-hero";
import { WordCard } from "@/components/words/word-card";
import { WordSheet } from "@/components/words/word-sheet";
import { WordsHeader } from "@/components/words/words-header";
import { getRequestClient, getSessionUser } from "@/lib/session";
import { languageStyle } from "@/lib/units/language-style";
import { filterWords, wordsHref } from "@/lib/words";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("words");
  return { title: t("title") };
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function WordsPage({ searchParams }: PageProps<"/library/words">) {
  // "Due now" depends on the visitor's today, not on the date of the build.
  await connection();
  if (!(await getSessionUser())) redirect("/sign-in");
  const client = await getRequestClient();
  const language = (await listEnrollments(client))[0]?.language;
  if (!language) redirect("/welcome");

  const params = await searchParams;
  const [t, te, words, lists] = await Promise.all([getTranslations("words"), getTranslations("errors"), listWords(client, language), listWordLists(client, language)]);
  const requested = first(params.list);
  const list = lists.some(({ id }) => id === requested) ? requested : "all";
  const query = first(params.q).trim();
  const errorKey = z.enum(["generic", "unauthenticated", "invalid", "conflict", "notFound", "tooManyRequests"]).safeParse(first(params.error));
  const edit = first(params.edit);
  const editing = z.uuid().safeParse(edit).success ? words.find(({ id }) => id === edit) : undefined;

  const paused = new Set(lists.filter(({ active }) => !active).map(({ id }) => id));
  const due = countDueWords(words, lists, new Date());
  const shown = filterWords(words, list, query);
  const addHref = wordsHref({ list, edit: "new", term: query });
  const tiles = lists.map((entry) => ({ ...entry, count: words.filter(({ list_id }) => list_id === entry.id).length }));

  return (
    <div style={languageStyle(language)}>
      <h1 className="sr-only">{t("title")}</h1>
      {errorKey.success && <div className="mb-4"><FormMessage kind="error">{te(errorKey.data)}</FormMessage></div>}
      <WordsHeader query={query} list={list} addHref={wordsHref({ list, edit: "new" })} />
      {words.length === 0 ? (
        <section className="space-y-4">
          <p className="text-muted">{t("empty")}</p>
          <Link href={addHref} className={buttonClass("primary")}>{t("add")}</Link>
        </section>
      ) : (
        <>
          <ReviewHero due={due} />
          <ListTiles lists={tiles} selected={list} total={words.length} hrefFor={(next) => wordsHref({ list: next, q: query })} />
          {shown.length === 0 ? (
            <section className="space-y-2">
              <p className="text-muted">{query ? t("noResult") : t("emptyList")}</p>
              {query && <Link href={addHref} className="inline-flex min-h-11 items-center font-semibold text-accent-strong">{t("addQuery", { query })}</Link>}
            </section>
          ) : (
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {shown.map((word) => (
                <WordCard
                  key={word.id}
                  id={word.id}
                  term={word.front}
                  translation={word.back}
                  example={word.context}
                  state={word.state}
                  language={language}
                  paused={word.list_id !== null && paused.has(word.list_id)}
                  editHref={wordsHref({ list, q: query, edit: word.id })}
                />
              ))}
            </ul>
          )}
        </>
      )}
      {(edit === "new" || editing) && (
        <WordSheet
          key={editing?.id ?? "new"}
          language={language}
          lists={lists
            .filter(({ id, active }) => active || id === editing?.list_id || id === list)
            .map(({ id, name }) => ({ id, name }))}
          initial={editing
            ? { id: editing.id, term: editing.front, translation: editing.back ?? "", example: editing.context ?? "", listId: editing.list_id ?? "" }
            : { term: first(params.term), translation: "", example: "", listId: list === "all" ? "" : list }}
          closeHref={wordsHref({ list, q: query })}
          listParam={list}
        />
      )}
    </div>
  );
}
