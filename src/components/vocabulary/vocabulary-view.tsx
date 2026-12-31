"use client";

import { useState, type ReactNode } from "react";
import {
  addWord,
  createList,
  deleteList,
  deleteWord,
  importWords,
  reviewWord,
  setWordStatus,
  translateWords,
  updateList,
} from "@/app/actions/vocabulary";
import type { ActionResult } from "@/app/actions/result";
import { CardsIcon, PlusIcon } from "@/components/icons";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { accentVars } from "@/components/ui/language-style";
import { useScreen } from "@/components/ui/use-screen";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { LanguageSwitch } from "@/components/voyage/language-switch";
import {
  ActionRow,
  BackButton,
  BackLink,
  Chips,
  COVER,
  chipClass,
  FIELD,
  NotebookTitle,
  OUTLINE_BUTTON,
  QUIET_LINK,
} from "@/components/voyage/notebook";
import { languageInfo } from "@/lib/domain/languages";
import {
  applyReview,
  dueToday,
  initialReviewState,
  relativeDueLabel,
} from "@/lib/domain/spaced-repetition";
import { normalizeTermKey } from "@/lib/domain/vocabulary-import";
import type { DateKey, Language } from "@/lib/schemas/common";
import type {
  ImportVocabularyInput,
  ImportVocabularyResult,
  NewVocabularyInput,
  NewVocabularyListInput,
  ReviewGrade,
  ReviewMode,
  VocabularyItem,
  VocabularyList,
} from "@/lib/schemas/vocabulary";
import { AddWordForm } from "./add-word-form";
import { ImportWordsForm } from "./import-words-form";
import { ListsSection } from "./lists-section";
import { ReviewSession } from "./review-session";

type StatusFilter = "learning" | "known" | "all";
/** "all", "none" (words without a list), or the id of a list. */
type ListFilter = string;

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tous" },
  { value: "learning", label: "En cours" },
  { value: "known", label: "Connus" },
];

/** The screens of the page, as in the address (`?vue=`); "" is the first one. */
const FIND = "mots";
const LISTS = "listes";

type Sheet = { kind: "add"; term: string } | { kind: "import" } | { kind: "filter" } | { kind: "word"; id: string };

const count = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** Id of a list or word created in memory (demo): never sent to the server. */
const localId = (prefix: string, suffix: string | number = "") => `${prefix}-${Date.now().toString(36)}${suffix}`;

/**
 * "Mes mots": how many words wait today and one button to review them; searching, adding and the
 * lists are screens of their own. Changes are applied on screen at once and saved by server actions;
 * a change the server refuses is rolled back and reported. `persist` is false in the demo, where
 * changes only live in memory.
 */
export function VocabularyView({
  initialItems,
  initialLists,
  languages,
  language,
  initialScreen = "",
  today,
  persist,
  canTranslate,
  isGuest,
}: {
  initialItems: VocabularyItem[];
  initialLists: VocabularyList[];
  languages: Language[];
  /** The language shown. */
  language: Language;
  initialScreen?: string;
  today: DateKey;
  persist: boolean;
  /** Automatic translation of added or imported words is on for this server. */
  canTranslate: boolean;
  isGuest: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [lists, setLists] = useState(initialLists);
  const { screen, open, back } = useScreen(initialScreen);
  /** The words being reviewed, fixed when the session starts: grading one doesn't reshuffle them. */
  const [queue, setQueue] = useState<VocabularyItem[] | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // The phone's « back » changes the screen underneath: what was open over it goes away too.
  const [under, setUnder] = useState(screen);
  if (under !== screen) {
    setUnder(screen);
    setSheet(null);
    setQueue(null);
  }
  const [query, setQuery] = useState("");
  /** Until the learner picks one, the language shown. */
  const [languageChoice, setLanguageFilter] = useState<Language | "all" | null>(null);
  const languageFilter = languageChoice ?? language;
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [listFilter, setListFilter] = useState<ListFilter>("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const update = (id: string, change: (item: VocabularyItem) => VocabularyItem) =>
    setItems((list) => list.map((item) => (item.id === id ? change(item) : item)));

  const startReview = (words: VocabularyItem[]) => {
    setNotice(null);
    setError(null);
    setQueue(words);
  };

  const handleReviewed = async (reviewed: VocabularyItem, grade: ReviewGrade, mode: ReviewMode) => {
    const before = reviewed.review;
    update(reviewed.id, (item) => ({ ...item, review: applyReview(item.review, grade, today) }));
    if (!persist) return;
    const result = await reviewWord({ id: reviewed.id, grade, mode, expectedReviewCount: before.reviewCount });
    if (result.ok) {
      update(reviewed.id, (item) => ({ ...item, review: result.data.review }));
      setError(null);
    } else {
      update(reviewed.id, (item) => ({ ...item, review: before }));
      setError(`« ${reviewed.term} » n’a pas été enregistré : ${result.error}`);
    }
  };

  /** Resolves to an error message for the form, or null once the word is added. */
  const handleAdd = async (input: NewVocabularyInput): Promise<string | null> => {
    let item: VocabularyItem;
    if (persist) {
      const result = await addWord(input);
      if (!result.ok) return result.error;
      item = result.data;
    } else {
      item = {
        id: localId("local"),
        language: input.language,
        term: input.term,
        translation: input.translation,
        definition: input.definition,
        example: input.example,
        source: input.sourceName ? { name: input.sourceName } : undefined,
        status: "learning",
        review: initialReviewState(today),
        addedOn: today,
        listId: input.listId,
      };
    }
    setItems((list) => [item, ...list]);
    setSheet(null);
    setNotice(`« ${item.term} » est ajouté à tes mots.`);
    setError(null);
    return null;
  };

  /** Adds the words of an import; in the demo they only exist in memory. */
  const handleImport = async (input: ImportVocabularyInput): Promise<ActionResult<ImportVocabularyResult>> => {
    let result: ImportVocabularyResult;
    if (persist) {
      const response = await importWords(input);
      if (!response.ok) return response;
      result = response.data;
    } else {
      const taken = new Set(items.filter((i) => i.language === input.language).map((i) => normalizeTermKey(i.term)));
      const entries = input.entries.filter((entry) => !taken.has(normalizeTermKey(entry.term)));
      const list: VocabularyList | undefined = input.newListName
        ? { id: localId("local-list"), language: input.language, name: input.newListName, active: true }
        : undefined;
      result = {
        added: entries.map((entry, index) => ({
          id: localId("local", `-${index}`),
          language: input.language,
          term: entry.term,
          translation: entry.translation,
          example: entry.example,
          status: "learning",
          review: initialReviewState(today),
          addedOn: today,
          listId: list?.id ?? input.listId,
        })),
        skipped: input.entries.filter((entry) => !entries.includes(entry)).map((entry) => entry.term),
        list,
      };
    }
    setItems([...result.added, ...items]);
    if (result.list) setLists([...lists, result.list]);
    setError(null);
    return { ok: true, data: result };
  };

  /** Resolves to an error message for the form, or null once the list is created. */
  const handleCreateList = async (input: NewVocabularyListInput): Promise<string | null> => {
    let list: VocabularyList;
    if (persist) {
      const result = await createList(input);
      if (!result.ok) return result.error;
      list = result.data;
    } else {
      if (lists.some((l) => l.name === input.name)) return "Tu as déjà une liste de ce nom.";
      list = { id: localId("local-list"), language: input.language, name: input.name, description: input.description, active: true };
    }
    setLists((all) => [...all, list]);
    setError(null);
    return null;
  };

  const handleToggleList = async (list: VocabularyList) => {
    const active = !list.active;
    const withActive = (value: boolean) => lists.map((l) => (l.id === list.id ? { ...l, active: value } : l));
    setLists(withActive(active));
    if (!persist) return;
    const result = await updateList({ id: list.id, active });
    if (result.ok) return setError(null);
    setLists(withActive(list.active));
    setError(result.error);
  };

  const handleDeleteList = async (list: VocabularyList) => {
    if (persist) {
      const result = await deleteList({ id: list.id });
      if (!result.ok) return setError(result.error);
    }
    setLists(lists.filter((l) => l.id !== list.id));
    setItems(items.filter((i) => i.listId !== list.id));
    if (listFilter === list.id) setListFilter("all");
    setError(null);
  };

  const handleToggleKnown = async (item: VocabularyItem) => {
    const status = item.status === "known" ? "learning" : "known";
    update(item.id, (i) => ({ ...i, status }));
    if (!persist) return;
    const result = await setWordStatus({ id: item.id, status });
    if (result.ok) return setError(null);
    update(item.id, (i) => ({ ...i, status: item.status }));
    setError(result.error);
  };

  const handleDelete = async (item: VocabularyItem) => {
    if (persist) {
      const result = await deleteWord({ id: item.id });
      if (!result.ok) return setError(result.error);
    }
    setItems((list) => list.filter((i) => i.id !== item.id));
    setSheet(null);
    setError(null);
  };

  const allDue = dueToday(items, today, lists);
  const due = allDue.filter((item) => item.language === language);
  const dueCounts = new Map<string, number>();
  for (const item of allDue) {
    if (item.listId) dueCounts.set(item.listId, (dueCounts.get(item.listId) ?? 0) + 1);
  }

  const wanted = searchKey(query);
  const visible = items
    .filter((i) => languageFilter === "all" || i.language === languageFilter)
    .filter((i) => statusFilter === "all" || i.status === statusFilter)
    .filter((i) => listFilter === "all" || (listFilter === "none" ? i.listId === undefined : i.listId === listFilter))
    .filter((i) => wanted === "" || searchKey(i.term).includes(wanted) || searchKey(i.translation).includes(wanted))
    .sort((a, b) => a.review.dueOn.localeCompare(b.review.dueOn));
  const filtered = statusFilter !== "all" || listFilter !== "all" || languageFilter !== language;
  const shownWord = sheet?.kind === "word" ? items.find((i) => i.id === sheet.id) : undefined;
  // The sheets cover the page: what the server refused is said in the one that is open.
  const alert = error && (
    <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
      {error}
    </p>
  );

  return (
    <div className="voyage space-y-6" style={accentVars(language)}>
      {screen === FIND ? (
        <>
          <div>
            <BackButton label="Mes mots" onClick={() => back()} />
            <NotebookTitle>Chercher un mot</NotebookTitle>
          </div>
          {!sheet && alert}
          {notice && <Notice>{notice}</Notice>}
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Mot ou traduction</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className={FIELD}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setSheet({ kind: "add", term: "" })} className={chipClass(false)}>
              Ajouter un mot
            </button>
            <button type="button" onClick={() => setSheet({ kind: "filter" })} className={chipClass(filtered)}>
              {filtered ? "Filtres actifs" : "Filtrer"}
            </button>
          </div>
          {visible.length === 0 ? (
            <>
              <p className="text-ink-soft">Aucun mot dans cette sélection.</p>
              {query.trim() !== "" && (
                <button type="button" onClick={() => setSheet({ kind: "add", term: query.trim() })} className={OUTLINE_BUTTON}>
                  Ajouter « {query.trim()} »
                </button>
              )}
            </>
          ) : (
            <ul aria-label="Mes mots" className="divide-y divide-line">
              {visible.map((item) => (
                <li key={item.id}>
                  <ActionRow
                    title={item.term}
                    lang={item.language}
                    hint={`${item.translation}${item.status === "known" ? " · connu" : ""}`}
                    onClick={() => {
                      setError(null);
                      setSheet({ kind: "word", id: item.id });
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      ) : screen === LISTS ? (
        <>
          <div>
            <BackButton label="Mes mots" onClick={() => back()} />
            <NotebookTitle>Mes listes</NotebookTitle>
          </div>
          {!queue && !sheet && alert}
          <button type="button" onClick={() => setSheet({ kind: "import" })} className={ACCENT_BUTTON}>
            Importer des mots
          </button>
          <ListsSection
            lists={lists}
            items={items}
            dueCounts={dueCounts}
            languages={languages}
            initialLanguage={language}
            onCreate={handleCreateList}
            onReview={(list) => startReview(allDue.filter((item) => item.listId === list.id))}
            onToggle={handleToggleList}
            onDelete={handleDeleteList}
          />
        </>
      ) : (
        <>
          <div>
            <BackLink href={`/moi?langue=${language}`} label="Moi" />
            <NotebookTitle>Mes mots</NotebookTitle>
          </div>
          <LanguageSwitch page="/vocabulaire" languages={languages} active={language} />
          {!queue && !sheet && alert}
          {notice && <Notice>{notice}</Notice>}
          <div className={`px-3 py-7 text-center ${COVER}`}>
            <p className="font-serif text-7xl leading-none font-semibold text-[var(--accent)]">{due.length}</p>
            <p className="mt-2">
              {due.length > 1
                ? "mots t’attendent aujourd’hui"
                : due.length === 1
                  ? "mot t’attend aujourd’hui"
                  : items.some((i) => i.language === language)
                    ? "Rien à revoir aujourd’hui. Tu es à jour."
                    : "Garde un mot pendant une quête, il arrivera ici."}
            </p>
          </div>
          {due.length > 0 ? (
            <button type="button" onClick={() => startReview(due)} className={ACCENT_BUTTON}>
              Réviser {count(due.length, "mot")}
            </button>
          ) : (
            <button type="button" onClick={() => setSheet({ kind: "add", term: "" })} className={ACCENT_BUTTON}>
              Ajouter un mot
            </button>
          )}
          <div className="divide-y divide-line">
            <ActionRow icon={PlusIcon} title="Chercher ou ajouter un mot" onClick={() => open(FIND)} />
            <ActionRow icon={CardsIcon} title="Mes listes et l’import" hint={lists.length > 0 ? count(lists.length, "liste") : undefined} onClick={() => open(LISTS)} />
          </div>
        </>
      )}

      {sheet?.kind === "add" && (
        <BottomSheet title="Ajouter un mot" keepOnBackdrop onClose={() => setSheet(null)}>
          <AddWordForm
            languages={languages}
            initialLanguage={languageFilter === "all" ? language : languageFilter}
            initialTerm={sheet.term}
            lists={lists}
            canTranslate={canTranslate}
            isGuest={isGuest}
            onAdd={handleAdd}
            onTranslate={translateWords}
          />
        </BottomSheet>
      )}
      {sheet?.kind === "import" && (
        <BottomSheet title="Importer des mots" keepOnBackdrop onClose={() => setSheet(null)}>
          <ImportWordsForm
            languages={languages}
            initialLanguage={language}
            lists={lists}
            items={items}
            canTranslate={canTranslate}
            isGuest={isGuest}
            onImport={handleImport}
            onTranslate={translateWords}
            onClose={() => setSheet(null)}
          />
        </BottomSheet>
      )}
      {sheet?.kind === "filter" && (
        <BottomSheet title="Filtrer" onClose={() => setSheet(null)}>
          <FilterGroup
            label="Langue"
            options={[{ value: "all" as const, label: "Toutes" }, ...languages.map((l) => ({ value: l, label: languageInfo(l).nameFr }))]}
            value={languageFilter}
            onChange={setLanguageFilter}
          />
          <FilterGroup label="Statut" options={STATUS_FILTERS} value={statusFilter} onChange={setStatusFilter} />
          {lists.length > 0 && (
            <FilterGroup
              label="Liste"
              options={[{ value: "all", label: "Toutes" }, { value: "none", label: "Sans liste" }, ...lists.map((l) => ({ value: l.id, label: l.name }))]}
              value={listFilter}
              onChange={setListFilter}
            />
          )}
          <button type="button" onClick={() => setSheet(null)} className={ACCENT_BUTTON}>
            Voir {count(visible.length, "mot")}
          </button>
        </BottomSheet>
      )}
      {shownWord && (
        <WordSheet
          key={shownWord.id}
          item={shownWord}
          listName={lists.find((l) => l.id === shownWord.listId)?.name}
          today={today}
          alert={alert}
          onToggleKnown={() => handleToggleKnown(shownWord)}
          onDelete={() => handleDelete(shownWord)}
          onClose={() => {
            setError(null);
            setSheet(null);
          }}
        />
      )}
      {queue && (
        <ReviewSession queue={queue} lists={lists} today={today} error={error} onReviewed={handleReviewed} onClose={() => setQueue(null)} />
      )}
    </div>
  );
}

/** Without case, accents or stress marks: « vprochem » is found however it is typed. */
function searchKey(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-2xl bg-success-soft px-4 py-3 text-sm text-success">
      {children}
    </p>
  );
}

function FilterGroup<T extends string>(props: { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{props.label}</p>
      <Chips {...props} />
    </div>
  );
}

/** Everything about one word, and what can be done with it. */
function WordSheet({
  item,
  listName,
  today,
  alert,
  onToggleKnown,
  onDelete,
  onClose,
}: {
  item: VocabularyItem;
  listName?: string;
  today: DateKey;
  alert: ReactNode;
  onToggleKnown: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const known = item.status === "known";
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const facts = [
    listName && `Liste : ${listName}`,
    item.source?.name,
    known ? "Connu" : `Révision ${relativeDueLabel(item.review.dueOn, today)}`,
    `Boîte ${item.review.box}`,
  ].filter(Boolean);
  return (
    <BottomSheet title={item.term} lang={item.language} onClose={onClose}>
      <div className="space-y-2">
        <p className="text-lg">{item.translation}</p>
        {item.definition && (
          <p lang={item.language} className="text-ink-soft">
            {item.definition}
          </p>
        )}
        {item.example && (
          <p lang={item.language} className="font-serif-italic text-ink-soft italic">
            {item.example}
          </p>
        )}
        <p className="pt-1 text-sm text-ink-soft">{facts.join(" · ")}</p>
      </div>
      {alert}
      <button type="button" onClick={onToggleKnown} className={ACCENT_BUTTON}>
        {known ? "Remettre en apprentissage" : "Marquer comme connu"}
      </button>
      <button type="button" onClick={confirmingDelete ? onDelete : () => setConfirmingDelete(true)} className={`${QUIET_LINK} text-danger`}>
        {confirmingDelete ? "Confirmer la suppression" : "Supprimer ce mot"}
      </button>
    </BottomSheet>
  );
}
