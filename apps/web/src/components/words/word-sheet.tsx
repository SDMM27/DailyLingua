"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useActionState, useId } from "react";
import { deleteWordAction, saveWordAction, type WordFormState } from "@/app/actions/words";
import { Button } from "@/components/ui/button";
import { FormMessage, SelectField, TextField } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";

/** Add or edit a word: term, translation, example, list. The language is the learner's, sent as a hidden field. */
export function WordSheet({ language, lists, initial, closeHref, listParam }: {
  language: string;
  lists: readonly { id: string; name: string }[];
  /** Absent for a new word. */
  initial: { id?: string; term: string; translation: string; example: string; listId: string };
  closeHref: string;
  /** The list the learner was looking at, to come back to it. */
  listParam: string;
}) {
  const t = useTranslations("words.sheet");
  const te = useTranslations("errors");
  const router = useRouter();
  const titleId = useId();
  const [state, formAction, pending] = useActionState<WordFormState, FormData>(saveWordAction, { attempt: 0 });
  const values = state.attempt === 0 ? initial : {
    term: state.term ?? "", translation: state.translation ?? "", example: state.example ?? "", listId: state.listId ?? "",
  };

  return (
    <Sheet labelledBy={titleId} onClose={() => router.push(closeHref)}>
      <h2 id={titleId} data-sheet-title tabIndex={-1} className="sd-display mb-4 text-2xl outline-none">
        {initial.id ? t("editTitle") : t("newTitle")}
      </h2>
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="language" value={language} />
        <input type="hidden" name="list" value={listParam} />
        {initial.id && <input type="hidden" name="id" value={initial.id} />}
        {/* A new key after every answer: the fields start again from what the server sent back. */}
        <div key={state.attempt} className="space-y-4">
          <TextField label={t("term")} name="term" defaultValue={values.term} required maxLength={120} lang={language} dir="auto" disabled={pending} />
          <TextField label={t("translation")} name="translation" defaultValue={values.translation} required maxLength={300} disabled={pending} />
          <TextField label={t("example")} name="example" defaultValue={values.example} maxLength={500} lang={language} dir="auto" disabled={pending} />
          <SelectField label={t("list")} name="listId" defaultValue={values.listId} disabled={pending}>
            <option value="">{t("noList")}</option>
            {lists.map((list) => (
              <option key={list.id} value={list.id}>{list.name}</option>
            ))}
          </SelectField>
        </div>
        {state.error && <FormMessage kind="error">{te(state.error)}</FormMessage>}
        <div className="flex flex-col gap-2">
          <Button type="submit" disabled={pending}>{pending ? t("saving") : t("save")}</Button>
          <Button variant="secondary" disabled={pending} onClick={() => router.push(closeHref)}>{t("cancel")}</Button>
        </div>
      </form>
      {initial.id && <DeleteWord id={initial.id} listParam={listParam} />}
    </Sheet>
  );
}

/** Two steps, so that a word is never deleted by one stray tap: the first press reveals the confirming button. */
function DeleteWord({ id, listParam }: { id: string; listParam: string }) {
  const t = useTranslations("words.sheet");
  return (
    <details className="mt-4 border-t border-line pt-2">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-error">{t("delete")}</summary>
      <form action={deleteWordAction} className="pt-2">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="list" value={listParam} />
        <Button type="submit" variant="secondary" className="text-error">{t("confirmDelete")}</Button>
      </form>
    </details>
  );
}
