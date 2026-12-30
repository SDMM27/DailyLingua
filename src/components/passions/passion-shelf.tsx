"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { addPassion, removePassion, updatePassion } from "@/app/actions/passions";
import type { ActionResult } from "@/app/actions/result";
import { callAction } from "@/components/app-update/call-action";
import { Eyebrow, Spinner } from "@/components/ui/primitives";
import { PASSION_EXAMPLES, narrowerPassions } from "@/lib/domain/passions";
import { PASSION_LIMITS, type Passion } from "@/lib/schemas/passion";

/** Static class names: Tailwind only sees literal strings. */
const BOOKS = [
  { colour: "border-teal bg-teal-soft", vague: "border-teal", text: "text-teal", shape: "w-[96%]" },
  { colour: "border-indigo bg-indigo-soft", vague: "border-indigo", text: "text-indigo", shape: "ml-[8%] w-[88%]" },
  { colour: "border-ochre bg-ochre-soft", vague: "border-ochre", text: "text-ochre", shape: "w-full" },
  { colour: "border-plum bg-plum-soft", vague: "border-plum", text: "text-plum", shape: "ml-[3%] w-[92%]" },
  { colour: "border-olive bg-olive-soft", vague: "border-olive", text: "text-olive", shape: "ml-[11%] w-[86%]" },
] as const;

const PRIMARY = "flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-paper disabled:opacity-40";
const QUIET = "inline-flex min-h-11 items-center text-[15px] font-medium text-ink-soft underline underline-offset-4";
const CHIP = "min-h-11 rounded-full border border-line bg-surface px-4 text-left text-[15px]";

type Sheet = { kind: "new" } | { kind: "book"; passion: Passion };

/** What the learner loves, as books on a shelf they alone fill. */
export function PassionShelf({ initial, canEdit }: { initial: Passion[]; canEdit: boolean }) {
  const router = useRouter();
  const [passions, setPassions] = useState(initial);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; removed?: string } | null>(null);
  const empty = passions.length === 0;
  const status = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The button that opened the sheet may be gone (book removed, first book added).
    if (notice && document.activeElement === document.body) status.current?.focus();
  }, [notice]);

  function open(next: Sheet) {
    setError(null);
    setLabel(next.kind === "book" && !narrowerPassions(next.passion.label) ? next.passion.label : "");
    setSheet(next);
  }

  /** Runs a change on the server, then on the shelf. */
  async function change<T>(request: () => Promise<ActionResult<T>>, apply: (data: T) => void, done: { text: string; removed?: string }) {
    setBusy(true);
    setError(null);
    const result = await callAction(request, { timeoutMs: 15_000 });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    apply(result.data as T);
    setSheet(null);
    setNotice(done);
    router.refresh();
  }

  const add = (text: string) =>
    change(() => addPassion({ label: text }), (added) => setPassions((list) => [...list, added]), { text: `« ${text} » est sur l’étagère.` });

  const rename = (passion: Passion, text: string) =>
    change(
      () => updatePassion({ id: passion.id, label: text }),
      () => setPassions((list) => list.map((p) => (p.id === passion.id ? { ...p, label: text } : p))),
      { text: "Passion mise à jour." },
    );

  const remove = (passion: Passion) =>
    change(() => removePassion({ id: passion.id }), () => setPassions((list) => list.filter((p) => p.id !== passion.id)), {
      text: "Passion retirée.",
      removed: passion.label,
    });

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = label.trim();
    if (sheet?.kind === "book") void rename(sheet.passion, text);
    else void add(text);
  }

  const canSave = canEdit && !busy && label.trim().length >= 2;
  const field = (id: string, placeholder?: string) => (
    <input
      id={id}
      value={label}
      onChange={(event) => setLabel(event.target.value)}
      maxLength={PASSION_LIMITS.label}
      placeholder={placeholder}
      autoComplete="off"
      className="my-3 min-h-14 w-full rounded-2xl border border-line bg-surface px-4 font-serif text-xl placeholder:text-muted"
    />
  );
  const problem = (
    <p role="alert" className="mt-3 text-center text-sm text-danger empty:hidden">
      {error}
    </p>
  );
  const examples = narrowerPassions(label);

  return (
    <>
      <div role="status" ref={status} tabIndex={-1} className="outline-none">
        {notice && (
          <div className="mb-6 flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-surface-sunk py-1 pr-3 pl-4 text-sm wrap-anywhere">
            {notice.text}
            {notice.removed && (
              <button type="button" disabled={busy} onClick={() => add(notice.removed!)} className={QUIET}>
                Annuler
              </button>
            )}
          </div>
        )}
      </div>
      {!sheet && problem}

      {!empty && (
        <ul className="space-y-1 rounded-sm border-b-[10px] border-surface-sunk px-1.5">
          {passions.map((passion, i) => {
            const book = BOOKS[i % BOOKS.length];
            const vague = narrowerPassions(passion.label) !== null;
            return (
              <li key={passion.id} className={book.shape}>
                <button
                  type="button"
                  onClick={() => open({ kind: "book", passion })}
                  className={`flex min-h-17 w-full items-center gap-3 rounded-l-sm rounded-r-xl px-4 py-2.5 text-left motion-safe:transition-transform motion-safe:hover:translate-x-1 ${
                    vague ? `border-2 border-l-[10px] border-dashed [border-left-style:solid] ${book.vague}` : `border-l-[10px] ${book.colour}`
                  }`}
                >
                  <span className="min-w-0 flex-1 font-serif text-[1.2rem] leading-tight font-semibold wrap-anywhere">{passion.label}</span>
                  {vague && <span className={`text-xs font-semibold ${book.text}`}>Préciser</span>}
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => open({ kind: "new" })}
              className="min-h-17 w-full rounded-l-sm rounded-r-xl border-2 border-dashed border-line px-4 font-semibold text-ink-soft"
            >
              Ajouter une passion
            </button>
          </li>
        </ul>
      )}

      <div className="mt-10">
        {empty ? (
          <button type="button" onClick={() => open({ kind: "new" })} className={PRIMARY}>
            Ajouter une passion
          </button>
        ) : (
          <Link href="/passions/idees" className={PRIMARY}>
            Voir mes idées
          </Link>
        )}
      </div>

      {sheet && (
        <BottomSheet
          key={sheet.kind === "book" ? sheet.passion.id : "new"}
          label={sheet.kind === "new" ? "Ajouter une passion" : "Modifier une passion"}
          onClose={() => {
            setSheet(null);
            setError(null);
          }}
        >
          <form onSubmit={submit}>
            {sheet.kind === "new" ? (
              <>
                <label htmlFor="passion" className="block pr-14 font-serif text-2xl leading-snug font-semibold">
                  Je pourrais regarder pendant des heures…
                </label>
                {field("passion", "les films de Miyazaki")}
                <div className="flex flex-wrap gap-2">
                  {(examples ?? PASSION_EXAMPLES).map((example) => (
                    <button key={example} type="button" onClick={() => setLabel(example)} className={CHIP}>
                      {example}
                    </button>
                  ))}
                </div>
                <p role="status" className="my-3 min-h-6 text-sm text-muted">
                  {examples && "C’est large. Plus c’est précis, plus l’histoire a des chances de te plaire."}
                </p>
              </>
            ) : (
              <EditFields passion={sheet.passion} onPick={(text) => rename(sheet.passion, text)} disabled={!canEdit || busy}>
                {field("passion")}
              </EditFields>
            )}
            <button type="submit" disabled={!canSave} className={PRIMARY}>
              {busy && <Spinner />} {sheet.kind === "new" ? "Poser sur l’étagère" : "Enregistrer"}
            </button>
          </form>
          {sheet.kind === "book" && (
            <div className="mt-2 text-center">
              <button type="button" disabled={!canEdit || busy} onClick={() => remove(sheet.passion)} className={`${QUIET} disabled:opacity-40`}>
                Retirer de l’étagère
              </button>
            </div>
          )}
          {problem}
        </BottomSheet>
      )}
    </>
  );
}

function EditFields({
  passion,
  onPick,
  disabled,
  children,
}: {
  passion: Passion;
  onPick: (label: string) => void;
  disabled: boolean;
  children: ReactNode;
}) {
  const examples = narrowerPassions(passion.label);
  return (
    <>
      <div className="mb-5 pr-14 wrap-anywhere">
        {examples && <Eyebrow className="mb-1.5">{passion.label}</Eyebrow>}
        <h2 className="font-serif text-2xl leading-snug font-semibold">{examples ? "Qu’est-ce qui te retient là-dedans ?" : passion.label}</h2>
      </div>
      {examples && (
        <div className="mb-6 flex flex-wrap gap-2">
          {examples.map((example) => (
            <button key={example} type="button" disabled={disabled} onClick={() => onPick(example)} className={`${CHIP} disabled:opacity-40`}>
              {example}
            </button>
          ))}
        </div>
      )}
      <label htmlFor="passion" className="text-sm text-muted">
        {examples ? "Ou avec tes mots" : "Précise ou reformule"}
      </label>
      {children}
    </>
  );
}

/** A native modal: it keeps the focus inside, closes with Escape and gives the focus back. */
function BottomSheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Before the element leaves the page: a dialog removed while open does not give the focus back.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] bg-paper text-ink backdrop:bg-black/55 sm:my-auto sm:rounded-[28px]"
    >
      <div className="relative px-5 pt-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-7">
        <button
          type="button"
          aria-label="Fermer"
          onClick={onClose}
          className="absolute top-5 right-5 grid size-11 place-items-center rounded-full border border-line bg-surface text-xl"
        >
          ×
        </button>
        {children}
      </div>
    </dialog>
  );
}
