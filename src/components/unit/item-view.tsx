"use client";

import { useCallback, useRef, useState } from "react";
import { matchRightOrder, misplacedTiles, orderTiles, sentenceOf, serializeMatch, type Tile } from "@/lib/domain/units";
import type { Language } from "@/lib/schemas/common";
import type { UnitItem } from "@/lib/schemas/unit";
import { PinyinLine } from "./pinyin-context";

type Of<K extends UnitItem["kind"]> = Extract<UnitItem, { kind: K }>;

interface ViewProps<K extends UnitItem["kind"]> {
  item: Of<K>;
  language: Language;
  locked: boolean;
  /** The last try was wrong: the wrong parts are marked by a border and a word, never by colour alone. */
  wrong: boolean;
  onAnswer(answer: string | null): void;
}

export const PRIMARY_BUTTON =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-[15px] font-semibold text-paper disabled:opacity-40";
export const SECONDARY_BUTTON =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full border border-line px-6 text-[15px] font-semibold text-ink-soft hover:bg-surface-sunk";

export const KIND_LABELS: Record<UnitItem["kind"], string> = {
  mcq: "Choisis la bonne réponse",
  listen_mcq: "Écoute et choisis",
  order: "Remets les mots dans l’ordre",
  cloze: "Complète la phrase",
  type: "Écris en italien",
  match: "Associe les paires",
};

/** Plays the unit's recorded clips (the old app otherwise only has the device's speech synthesis). */
export function useClip() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [failed, setFailed] = useState(false);
  const play = useCallback((path: string) => {
    audio.current?.pause();
    const clip = new Audio(path);
    audio.current = clip;
    clip.play().then(() => setFailed(false), () => setFailed(true));
  }, []);
  return { play, failed };
}

export function ClipButton({ path, label }: { path: string | null; label: string }) {
  const clip = useClip();
  return (
    <span className="inline-flex flex-col items-start">
      <button
        type="button"
        aria-label={label}
        disabled={path === null}
        onClick={() => path && clip.play(path)}
        className="grid size-12 place-items-center rounded-full border border-line bg-surface text-ink-soft disabled:opacity-40"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M11 5 6 9H2v6h4l5 4V5Z" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
        </svg>
      </button>
      {clip.failed && <span role="status" className="mt-1 text-xs text-muted">Audio indisponible.</span>}
    </span>
  );
}

export function ItemView(props: ViewProps<UnitItem["kind"]> & { item: UnitItem }) {
  const { item } = props;
  switch (item.kind) {
    case "mcq":
    case "listen_mcq":
      return <ChoiceItem {...props} item={item} />;
    case "order":
      return <OrderItem {...props} item={item} />;
    case "cloze":
      return <ClozeItem {...props} item={item} />;
    case "type":
      return <TypeItem {...props} item={item} />;
    case "match":
      return <MatchItem {...props} item={item} />;
  }
}

const OPTION = "flex min-h-14 w-full items-center gap-3 rounded-2xl border-[1.5px] bg-surface px-4 py-2 text-start text-[17px]";

function ChoiceItem({ item, language, locked, wrong, onAnswer }: ViewProps<"mcq" | "listen_mcq">) {
  const [chosen, setChosen] = useState<string | null>(null);
  const prompt = typeof item.prompt === "string" ? { text: item.prompt, lang: language } : { text: item.prompt.fr, lang: "fr" };
  return (
    <div className="space-y-5">
      <p className="font-serif text-2xl leading-tight" lang={prompt.lang}>
        {prompt.text}
        {typeof item.prompt === "string" && <PinyinLine text={item.prompt} className="mt-1 font-sans" />}
      </p>
      {item.audio && <ClipButton path={item.audio} label="Écouter" />}
      <div role="radiogroup" aria-label={KIND_LABELS[item.kind]} className="space-y-2.5">
        {item.options.map((option) => {
          const selected = chosen === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={locked}
              lang={language}
              onClick={() => {
                setChosen(option.id);
                onAnswer(option.id);
              }}
              className={`${OPTION} ${selected ? (wrong ? "border-danger" : "border-ink") : "border-line"}`}
            >
              <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${selected ? "border-ink" : "border-line"}`}>
                {selected && <span className="size-2.5 rounded-full bg-ink" />}
              </span>
              <span className="min-w-0 break-words">
                {option.text}
                <PinyinLine text={option.text} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const TILE = "min-h-11 rounded-xl border-[1.5px] bg-surface px-3 text-[17px]";

function OrderItem({ item, language, locked, wrong, onAnswer }: ViewProps<"order">) {
  const [tiles] = useState<Tile[]>(() => orderTiles(item));
  const [placed, setPlaced] = useState<Tile[]>([]);
  const bad = wrong ? misplacedTiles(item, placed) : new Set<string>();
  const placedIds = new Set(placed.map((tile) => tile.id));
  function change(next: Tile[]) {
    setPlaced(next);
    onAnswer(next.length > 0 ? sentenceOf(next) : null);
  }
  return (
    <div className="space-y-5">
      <p className="font-serif text-2xl leading-tight">{item.prompt.fr}</p>
      <div aria-label="Ta phrase" className="flex min-h-16 flex-wrap content-start gap-2 border-b-[1.5px] border-line pb-3" lang={language}>
        {placed.length === 0 && <span className="self-center text-sm text-muted">Touche les mots dans l’ordre.</span>}
        {placed.map((tile) => (
          <button
            key={tile.id}
            type="button"
            disabled={locked}
            aria-label={bad.has(tile.id) ? `${tile.text}, mal placé : retirer` : `${tile.text} : retirer`}
            onClick={() => change(placed.filter((entry) => entry.id !== tile.id))}
            className={`${TILE} ${bad.has(tile.id) ? "border-danger border-dashed" : "border-ink"}`}
          >
            {tile.text}
            <PinyinLine text={tile.text} />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" lang={language}>
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            disabled={locked || placedIds.has(tile.id)}
            onClick={() => change([...placed, tile])}
            className={`${TILE} border-line disabled:opacity-30`}
          >
            {tile.text}
            <PinyinLine text={tile.text} />
          </button>
        ))}
      </div>
    </div>
  );
}

const INPUT = "min-h-12 rounded-xl border-[1.5px] bg-surface px-3 text-base outline-none focus:border-ink";

function ClozeItem({ item, language, locked, wrong, onAnswer }: ViewProps<"cloze">) {
  return (
    <div className="space-y-4">
      <p className="text-[19px] leading-loose" lang={language}>
        {item.before}
        <input
          aria-label="Mot manquant"
          disabled={locked}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          lang={language}
          onChange={(event) => onAnswer(event.target.value.trim() ? event.target.value : null)}
          className={`${INPUT} mx-1 w-32 ${wrong ? "border-danger" : "border-line"}`}
        />
        {item.after}
      </p>
      {item.hint && <p className="text-sm text-muted">Indice : {item.hint.fr}</p>}
    </div>
  );
}

function TypeItem({ item, language, locked, wrong, onAnswer }: ViewProps<"type">) {
  return (
    <div className="space-y-4">
      <p className="font-serif text-2xl leading-tight">{item.prompt.fr}</p>
      <input
        aria-label="Ta réponse"
        disabled={locked}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        lang={language}
        onChange={(event) => onAnswer(event.target.value.trim() ? event.target.value : null)}
        className={`${INPUT} w-full ${wrong ? "border-danger" : "border-line"}`}
      />
    </div>
  );
}

function MatchItem({ item, language, locked, wrong, onAnswer }: ViewProps<"match">) {
  const [right] = useState(() => matchRightOrder(item));
  const [pairing, setPairing] = useState<Record<number, number>>({});
  const [left, setLeft] = useState<number | null>(null);
  const usedRight = new Set(Object.values(pairing));
  function pick(rightIndex: number) {
    if (left === null) return;
    const next = Object.fromEntries(Object.entries(pairing).filter(([, value]) => value !== rightIndex));
    next[left] = rightIndex;
    setPairing(next);
    setLeft(null);
    onAnswer(Object.keys(next).length === item.pairs.length ? serializeMatch(next) : null);
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Touche un mot à gauche, puis sa traduction à droite.</p>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-2.5" lang={language}>
          {item.pairs.map((pair, index) => {
            const done = Object.hasOwn(pairing, index);
            const off = wrong && done && pairing[index] !== index;
            return (
              <button
                key={pair.left}
                type="button"
                disabled={locked}
                aria-pressed={left === index}
                onClick={() => setLeft(index)}
                className={`${OPTION} min-h-12 text-base ${left === index ? "border-ink" : off ? "border-danger border-dashed" : done ? "border-ink-soft bg-surface-sunk" : "border-line"}`}
              >
                <span>
                  {pair.left}
                  <PinyinLine text={pair.left} />
                </span>
                {done && <span className="ms-auto text-xs text-muted">{off ? "✗" : "✓"}</span>}
              </button>
            );
          })}
        </div>
        <div className="space-y-2.5">
          {right.map((index) => (
            <button
              key={index}
              type="button"
              disabled={locked || left === null}
              onClick={() => pick(index)}
              className={`${OPTION} min-h-12 text-base ${usedRight.has(index) ? "border-ink-soft bg-surface-sunk" : "border-line"}`}
            >
              {item.pairs[index]!.right.fr}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
