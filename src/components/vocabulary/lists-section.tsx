"use client";

import { useState } from "react";
import { CardsIcon, ClockIcon, CloseIcon } from "@/components/icons";
import { ActionRow, FIELD, Fold, OUTLINE_BUTTON } from "@/components/voyage/notebook";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";
import {
  newVocabularyListInputSchema,
  type NewVocabularyListInput,
  type VocabularyItem,
  type VocabularyList,
} from "@/lib/schemas/vocabulary";

/** "Mes listes": one card per list, closed; its actions are inside. Below, the form for an empty list. */
export function ListsSection({
  lists,
  items,
  dueCounts,
  languages,
  initialLanguage,
  onCreate,
  onReview,
  onToggle,
  onDelete,
}: {
  lists: VocabularyList[];
  items: VocabularyItem[];
  /** Words to review today, by list id (paused lists count for nothing). */
  dueCounts: ReadonlyMap<string, number>;
  languages: Language[];
  /** The language the learner is in. */
  initialLanguage: Language;
  /** Resolves to an error message to show in the form, or null when the list was created. */
  onCreate: (input: NewVocabularyListInput) => Promise<string | null>;
  onReview: (list: VocabularyList) => void;
  onToggle: (list: VocabularyList) => void;
  onDelete: (list: VocabularyList) => void;
}) {
  const [creating, setCreating] = useState(false);

  return (
    <div className="space-y-4">
      {lists.length === 0 ? (
        <p className="rounded-[20px] bg-surface-sunk p-4.5">
          Aucune liste pour l’instant. Importe les mots d’un livre ou d’un cours, ou crée une liste vide.
        </p>
      ) : (
        <ul aria-label="Mes listes" className="space-y-3">
          {lists.map((list) => (
            <ListCard
              key={list.id}
              list={list}
              wordCount={items.filter((i) => i.listId === list.id).length}
              dueCount={dueCounts.get(list.id) ?? 0}
              onReview={() => onReview(list)}
              onToggle={() => onToggle(list)}
              onDelete={() => onDelete(list)}
            />
          ))}
        </ul>
      )}
      <Fold summary="Créer une liste vide" open={creating} onToggle={setCreating}>
        <NewListForm
          languages={languages}
          initialLanguage={initialLanguage}
          onCreate={async (input) => {
            const error = await onCreate(input);
            if (!error) setCreating(false);
            return error;
          }}
        />
      </Fold>
    </div>
  );
}

function ListCard({
  list,
  wordCount,
  dueCount,
  onReview,
  onToggle,
  onDelete,
}: {
  list: VocabularyList;
  wordCount: number;
  dueCount: number;
  onReview: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const words = `${wordCount} mot${wordCount > 1 ? "s" : ""}`;
  return (
    <li className="rounded-[20px] border border-line bg-surface px-4.5 py-1.5">
      <Fold
        summary={
          <span className="block py-2">
            <span className="block break-words">{list.name}</span>
            <span className="block text-sm font-normal text-ink-soft">
              {languageInfo(list.language).nameFr}, {words}
              {!list.active && ", en pause"}
            </span>
          </span>
        }
      >
        {list.description && <p className="pb-2 text-sm text-ink-soft">{list.description}</p>}
        <div className="divide-y divide-line border-t border-line">
          {list.active && dueCount > 0 && <ActionRow icon={CardsIcon} title="Réviser cette liste" hint={`${dueCount} à revoir`} onClick={onReview} />}
          <ActionRow
            icon={ClockIcon}
            title={list.active ? "Mettre en pause" : "Réactiver"}
            hint={list.active ? "Ses mots ne seront plus à revoir" : undefined}
            onClick={onToggle}
            trailing={null}
          />
          {confirmingDelete ? (
            <ActionRow
              danger
              icon={CloseIcon}
              title="Confirmer la suppression de la liste"
              hint={wordCount > 0 ? `Supprime aussi ${wordCount > 1 ? `ses ${words}` : "son mot"}` : undefined}
              onClick={onDelete}
              trailing={null}
            />
          ) : (
            <ActionRow icon={CloseIcon} title="Supprimer la liste" onClick={() => setConfirmingDelete(true)} trailing={null} />
          )}
        </div>
      </Fold>
    </li>
  );
}

function NewListForm({
  languages,
  initialLanguage,
  onCreate,
}: {
  languages: Language[];
  initialLanguage: Language;
  onCreate: (input: NewVocabularyListInput) => Promise<string | null>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget; // not available after the first await
    const data = new FormData(form);
    const description = String(data.get("description") ?? "").trim();
    const parsed = newVocabularyListInputSchema.safeParse({
      language: data.get("language"),
      name: data.get("name"),
      description: description === "" ? undefined : description,
    });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Données invalides.");
    setError(null);
    setPending(true);
    const failure = await onCreate(parsed.data);
    setPending(false);
    if (failure) setError(failure);
    else form.reset();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="flex gap-2" role="radiogroup" aria-label="Langue de la liste">
        {languages.map((lang) => (
          <label key={lang} className="flex-1">
            <input type="radio" name="language" value={lang} defaultChecked={lang === initialLanguage} className="peer sr-only" />
            <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-line bg-surface px-2 text-center text-[15px] transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:ring-2 peer-focus-visible:ring-ink">
              {languageInfo(lang).nameFr}
            </span>
          </label>
        ))}
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Nom de la liste</span>
        <input name="name" autoComplete="off" maxLength={80} placeholder="ex. Le Petit Prince, cours du jeudi" className={FIELD} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Description (facultatif)</span>
        <input name="description" autoComplete="off" maxLength={300} className={FIELD} />
      </label>
      {error && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={OUTLINE_BUTTON}>
        Créer la liste
      </button>
    </form>
  );
}
