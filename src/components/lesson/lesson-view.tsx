"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { z } from "zod";
import { saveLessonOpinion } from "@/app/actions/lesson";
import { callAction } from "@/components/app-update/call-action";
import { AudioPlayer } from "@/components/reading/audio-player";
import { YouTubePlayer } from "@/components/reading/youtube-player";
import { languageStyle } from "@/components/ui/language-style";
import { ListenButton } from "@/components/ui/listen-button";
import { Eyebrow, Spinner } from "@/components/ui/primitives";
import { TappableText, useWordLookup } from "@/components/vocabulary/word-lookup";
import { youtubeWatchUrl } from "@/lib/content/youtube";
import { languageInfo } from "@/lib/domain/languages";
import { CUSTOM_LESSON_LIMITS, type CustomLesson } from "@/lib/schemas/custom-lesson";

import { LessonFeedbackBar } from "./lesson-feedback";

type ReadyLesson = Extract<CustomLesson, { status: "ready" }>;
export interface LessonVideo {
  id: string;
  title: string;
  channel: string;
}

/** Where the learner stopped, kept in the browser: the page may be reloaded in the middle of a lesson. */
const progressSchema = z.object({
  shown: z.number().int().min(1),
  marks: z.record(z.string(), z.number().int().min(0).max(4)),
  word: z.string().nullable(),
  opinion: z.string(),
});
type Progress = z.infer<typeof progressSchema>;

const storageKey = (id: string) => `dl-lesson-${id}`;
const neverChanges = () => () => {};

function readProgress(raw: string | null): Progress | null {
  try {
    return progressSchema.parse(JSON.parse(raw ?? ""));
  } catch {
    return null;
  }
}

function readStorage(id: string): string | null {
  try {
    return localStorage.getItem(storageKey(id));
  } catch {
    return null;
  }
}

/** A lesson on a chosen subject: an illustrated file that unfolds on one page, one section at a time. */
export function LessonView(props: { lesson: ReadyLesson; video: LessonVideo | null; canSave: boolean }) {
  const hydrated = useSyncExternalStore(neverChanges, () => true, () => false);
  // Mounted again once in the browser, with the place kept there.
  return <LessonReader key={hydrated ? "browser" : "server"} {...props} saved={hydrated ? readProgress(readStorage(props.lesson.id)) : null} />;
}

const MARKS = [0, 1, 2, 3, 4] as const;

function LessonReader({
  lesson,
  video,
  canSave,
  saved,
}: {
  lesson: ReadyLesson;
  video: LessonVideo | null;
  canSave: boolean;
  saved: Progress | null;
}) {
  const { content, language } = lesson;
  const { scale, chapters, gap, podcast } = content;
  const info = languageInfo(language);
  const style = languageStyle(language);
  const canTouch = useWordLookup();

  const sections = ["hook", "chapter-0", "chapter-1", ...(video ? ["video"] : []), "chapter-2", ...(podcast ? ["podcast"] : []), "gap", "opinion", "end"];
  const [progress, setProgress] = useState<Progress>({
    shown: lesson.finished ? sections.length : Math.min(saved?.shown ?? 1, sections.length),
    marks: saved?.marks ?? {},
    word: saved?.word ?? null,
    opinion: saved?.opinion || lesson.opinion,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const opened = useRef(false);

  function update(change: Partial<Progress>) {
    const next = { ...progress, ...change };
    setProgress(next);
    try {
      localStorage.setItem(storageKey(lesson.id), JSON.stringify(next));
    } catch {
      // Private browsing: the place is not kept.
    }
  }

  useEffect(() => {
    if (!opened.current) return;
    opened.current = false;
    const section = list.current?.lastElementChild as HTMLElement | null;
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [progress.shown]);

  function more() {
    opened.current = true;
    update({ shown: progress.shown + 1 });
  }

  async function finish() {
    if (canSave) {
      setSaving(true);
      setError(null);
      const result = await callAction(() => saveLessonOpinion({ id: lesson.id, opinion: progress.opinion, finished: true }), { timeoutMs: 15_000 });
      setSaving(false);
      if (!result.ok) return setError(result.error);
    }
    if (progress.shown < sections.length) more();
  }

  const text = (value: string, className: string) => (
    <p lang={language} dir={info.dir} className={`font-serif ${className}`}>
      <TappableText language={language} text={value} />
    </p>
  );
  const reading = "mt-5 text-[1.18rem] leading-[1.75]";
  const next = (label: string, disabled = false) => (
    <button
      type="button"
      onClick={more}
      disabled={disabled}
      className="mt-10 flex min-h-13 w-full items-center justify-center rounded-full bg-ink px-6 font-semibold text-paper disabled:opacity-40"
    >
      {label}
    </button>
  );
  const judge = (key: string, label: string) =>
    scale && (
      <Judgement
        name={`${lesson.id}-${key}`}
        question={label}
        left={scale.left}
        right={scale.right}
        value={progress.marks[key]}
        onChange={(mark) => update({ marks: { ...progress.marks, [key]: mark } })}
        accent={style.bg}
      />
    );
  /** The chapters wait for a judgement, so that the path shown at the end has no hole. */
  const unjudged = (key: string) => scale !== null && progress.marks[key] === undefined;

  function section(id: string, isLast: boolean): ReactNode {
    if (id === "hook") {
      return (
        <>
          <div className="wrap-anywhere">
            <Eyebrow>Dossier · {lesson.subject}</Eyebrow>
          </div>
          <h1 className="mt-2 font-serif text-[2.1rem] leading-[1.12] font-semibold tracking-tight text-balance">{content.title}</h1>
          {text(content.hook, reading)}
          {canTouch && <p className="mt-4 text-sm text-muted">Touche un mot pour voir sa traduction.</p>}
          {judge("hook", scale?.question ?? "")}
          {isLast && next("Commencer l’histoire", unjudged("hook"))}
        </>
      );
    }
    if (id.startsWith("chapter-")) {
      const chapter = chapters[Number(id.at(-1))];
      return (
        <>
          {chapter.image && (
            <figure className="mb-8">
              {/* Shown from Wikimedia, as it asks, and not copied: next/image would store it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={chapter.image.url} alt="" loading="lazy" referrerPolicy="no-referrer" className="max-h-[26rem] w-full rounded-lg bg-surface-sunk object-contain" />
              <figcaption className="mt-2 text-xs text-muted">
                <a href={chapter.image.page} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                  {chapter.image.credit}, {chapter.image.licence}
                </a>
              </figcaption>
            </figure>
          )}
          <Eyebrow>{chapter.label}</Eyebrow>
          <h2 className="mt-2 font-serif text-[1.9rem] leading-[1.15] font-semibold tracking-tight text-balance">{chapter.title}</h2>
          {text(chapter.highlight, `mt-5 text-[1.45rem] leading-[1.45] ${style.text}`)}
          {chapter.paragraphs.map((paragraph) => (
            <div key={paragraph}>{text(paragraph, reading)}</div>
          ))}
          <div className="mt-5">
            <ListenButton text={chapter.paragraphs.join(" ")} language={language} />
          </div>
          {judge(id, "Et maintenant, où te places-tu ?")}
          {isLast && next("Continuer", unjudged(id))}
        </>
      );
    }
    if (id === "video" && video) {
      return (
        <>
          <Eyebrow>En images</Eyebrow>
          <h2 className="mt-2 mb-3 font-serif text-[1.9rem] leading-[1.15] font-semibold">Regarde, sans tout comprendre</h2>
          <p className="mb-6 text-[17px] leading-relaxed text-ink-soft">{content.watchFor}</p>
          <YouTubePlayer videoId={video.id} title={video.title} language={language} />
          <p className="mt-3 text-sm text-muted">
            {video.channel} ·{" "}
            <a href={youtubeWatchUrl(video.id)} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              Ouvrir sur YouTube
            </a>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted">Vidéo choisie automatiquement d’après son titre et sa description.</p>
          {isLast && next("Continuer")}
        </>
      );
    }
    if (id === "podcast" && podcast) {
      return (
        <>
          <Eyebrow>À écouter</Eyebrow>
          <h2 className="mt-2 mb-3 font-serif text-[1.9rem] leading-[1.15] font-semibold">Quelques minutes suffisent</h2>
          {podcast.listenFor && <p className="mb-6 text-[17px] leading-relaxed text-ink-soft">{podcast.listenFor}</p>}
          <div className="rounded-2xl border border-line bg-surface p-5 wrap-anywhere">
            <p lang={language} dir={info.dir} className="font-serif text-xl leading-snug font-semibold">
              {podcast.title}
            </p>
            <p className="mt-1 text-sm text-muted">
              {podcast.show} · {podcast.minutes} min
            </p>
            <AudioPlayer audioUrl={podcast.audioUrl} title={podcast.title} />
          </div>
          <p className="mt-3 text-sm text-muted">
            <a href={podcast.pageUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-2">
              Ouvrir dans Apple Podcasts
            </a>
          </p>
          <p className="text-xs leading-relaxed text-muted">Épisode choisi automatiquement d’après son titre et sa description.</p>
          {isLast && next("Continuer")}
        </>
      );
    }
    if (id === "gap") {
      const right = progress.word === gap.answer;
      return (
        <>
          <Eyebrow>Petit défi</Eyebrow>
          <h2 className="mt-2 font-serif text-[1.9rem] leading-[1.15] font-semibold">Un mot a disparu</h2>
          <p lang={language} dir={info.dir} className="mt-5 font-serif text-[1.35rem] leading-[1.8]">
            {gap.before}
            <span className={`inline-block min-w-24 border-b-2 text-center ${style.border} ${style.text}`}>{progress.word ?? "\u00a0"}</span>
            {gap.after}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {gap.choices.map((choice) => (
              <button
                key={choice}
                type="button"
                lang={language}
                aria-pressed={progress.word === choice}
                onClick={() => update({ word: choice })}
                className={`min-h-11 rounded-full border px-5 text-[17px] ${progress.word === choice ? `${style.border} ${style.softBg}` : "border-line bg-surface"}`}
              >
                {choice}
              </button>
            ))}
          </div>
          <p role="status" className="mt-4 min-h-6 text-[15px] text-ink-soft">
            {progress.word && (right ? "C’est bien ce mot." : "Pas dans cette histoire. Essaie encore.")}
          </p>
          {isLast && next(right ? "Donner ton avis" : "Passer")}
        </>
      );
    }
    if (id === "opinion") {
      const path = [
        { key: "hook", label: "Au départ" },
        ...chapters.map((chapter, i) => ({ key: `chapter-${i}`, label: chapter.title })),
      ].filter(({ key }) => progress.marks[key] !== undefined);
      return (
        <>
          <Eyebrow>Ton avis</Eyebrow>
          <h2 className="mt-2 font-serif text-[1.9rem] leading-[1.15] font-semibold text-balance">{content.opinion.questionFr}</h2>
          {scale && path.length > 1 && (
            <div className="mt-7">
              <p className="mb-3 text-sm text-muted">Le chemin de ton jugement</p>
              <ol className="space-y-3">
                {path.map(({ key, label }) => (
                  <li key={key}>
                    <span className="text-xs text-muted">{label}</span>
                    <span className="relative mt-2 mb-2 block h-0.5 bg-line" role="img" aria-label={`${progress.marks[key] + 1} sur 5, de ${scale.left} à ${scale.right}`}>
                      <span className={`absolute -top-1.5 size-3.5 -translate-x-1/2 rounded-full ${style.bg}`} style={{ left: `${4 + progress.marks[key] * 23}%` }} />
                    </span>
                  </li>
                ))}
              </ol>
              <Ends left={scale.left} right={scale.right} />
            </div>
          )}
          {text(content.opinion.question, reading)}
          <label htmlFor="lesson-opinion" className="sr-only">
            Ton avis
          </label>
          <textarea
            id="lesson-opinion"
            lang={language}
            dir={info.dir}
            rows={5}
            maxLength={CUSTOM_LESSON_LIMITS.opinion}
            value={progress.opinion}
            onChange={(event) => update({ opinion: event.target.value })}
            className="mt-5 w-full rounded-2xl border border-line bg-surface p-4 text-[17px] leading-relaxed"
          />
          <p className="mt-2 text-sm text-muted">Deux phrases suffisent, ou dis-le à voix haute. Aucune réponse n’est fausse.</p>
          {(isLast || canSave) && (
            <button
              type="button"
              onClick={finish}
              disabled={saving}
              className={`mt-8 flex min-h-13 w-full items-center justify-center gap-2 rounded-full px-6 font-semibold disabled:opacity-60 ${isLast ? "bg-ink text-paper" : "border border-line"}`}
            >
              {saving && <Spinner />} {isLast ? "Refermer le dossier" : "Enregistrer mon avis"}
            </button>
          )}
          <p role="alert" className="mt-3 text-sm text-danger empty:hidden">
            {error}
          </p>
        </>
      );
    }
    return (
      <>
        <Eyebrow>Dossier refermé</Eyebrow>
        <h2 className="mt-2 font-serif text-[1.9rem] leading-[1.15] font-semibold">Ce que tu emportes</h2>
        <ul className="mt-6 list-disc space-y-4 pl-5 font-serif text-[1.08rem] leading-relaxed">
          {content.takeaways.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
        <LessonFeedbackBar id={lesson.id} initial={lesson.feedback} canSave={canSave} />
        {content.nextSubjects.length > 0 && (
          <>
            <h3 className="mt-12 mb-4 font-serif text-xl font-semibold">Le dossier suivant ?</h3>
            <ul className="space-y-3">
              {content.nextSubjects.map((subject, i) => (
                <li key={subject}>
                  <Link
                    href={`/lecon?depuis=${lesson.id}&idee=${i}`}
                    className="flex min-h-14 items-center rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] font-medium"
                  >
                    {subject}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <Link href={`/passions/idees?langue=${language}`} className="mt-4 mr-7 inline-flex min-h-11 items-center text-[15px] font-medium text-ink-soft underline underline-offset-4">
          D’après mes passions
        </Link>
        <Link href="/lecon" className="mt-4 inline-flex min-h-11 items-center text-[15px] font-medium text-ink-soft underline underline-offset-4">
          Un tout autre sujet
        </Link>
        <Sources content={content} />
      </>
    );
  }

  return (
    <div ref={list}>
      {sections.slice(0, progress.shown).map((id, i) => (
        <section key={id} tabIndex={-1} className="scroll-mt-20 border-b border-line py-12 outline-none first:pt-2 last:min-h-[75dvh] last:border-0">
          {section(id, i === progress.shown - 1)}
        </section>
      ))}
    </div>
  );
}

function Sources({ content }: { content: ReadyLesson["content"] }) {
  return (
    <details className="mt-10 border-t border-line text-sm leading-relaxed text-ink-soft">
      <summary className="flex min-h-12 cursor-pointer items-center font-semibold">Sources et fiabilité</summary>
      <p>
        Histoire écrite par une IA à partir des articles ci-dessous, puis relue par une IA. Aucun natif ni historien ne l’a relue :
        une erreur reste possible.
      </p>
      {content.doubts.length > 0 && (
        <>
          <p className="mt-3 font-semibold text-ink">Points à prendre avec prudence</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {content.doubts.map((doubt) => (
              <li key={doubt}>{doubt}</li>
            ))}
          </ul>
        </>
      )}
      <ul className="mt-3">
        {content.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noreferrer" className="flex min-h-11 items-center underline underline-offset-2">
              {source.title}, Wikipédia
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 pb-4">
        Texte adapté de Wikipédia, sous licence{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          CC BY-SA 4.0
        </a>
        .
      </p>
    </details>
  );
}

function Ends({ left, right }: { left: string; right: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm text-ink-soft" aria-hidden="true">
      <span>{left}</span>
      <span className="text-right">{right}</span>
    </div>
  );
}

function Judgement({
  name,
  question,
  left,
  right,
  value,
  onChange,
  accent,
}: {
  name: string;
  question: string;
  left: string;
  right: string;
  value: number | undefined;
  onChange: (mark: number) => void;
  accent: string;
}) {
  const labels = [left, `Plutôt : ${left}`, "Entre les deux", `Plutôt : ${right}`, right];
  return (
    <fieldset className="mt-12 border-t border-line pt-6">
      <legend className="float-left mb-3 w-full font-serif text-xl leading-snug font-semibold">{question}</legend>
      <div className="relative clear-both grid grid-cols-5 before:absolute before:top-1/2 before:right-[10%] before:left-[10%] before:h-0.5 before:bg-line">
        {MARKS.map((mark) => (
          <label key={mark} className="relative grid h-12 cursor-pointer place-items-center rounded-xl has-focus-visible:outline-2">
            <input type="radio" name={name} checked={value === mark} onChange={() => onChange(mark)} className="sr-only" aria-label={labels[mark]} />
            <span className={`rounded-full transition-all ${value === mark ? `size-7 ${accent}` : "size-4.5 border-2 border-muted bg-paper"}`} />
          </label>
        ))}
      </div>
      <Ends left={left} right={right} />
    </fieldset>
  );
}
