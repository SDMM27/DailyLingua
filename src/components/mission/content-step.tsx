import { ExternalIcon } from "@/components/icons";
import { AudioPlayer } from "@/components/reading/audio-player";
import { TappableText } from "@/components/vocabulary/word-lookup";
import { Cover } from "@/components/voyage/cover";
import { traitLabels } from "@/lib/content/trait-labels";
import { CONTENT_TYPE_LABELS } from "@/lib/domain/labels";
import type { Content } from "@/lib/schemas/mission";

const COVER = "relative -mx-5 mb-5 min-h-24 shrink overflow-hidden sm:mx-0 sm:rounded-3xl";

/** A channel explained in French or English writes its titles and teasers partly in that language. */
export function inTargetLanguage(content: Content): boolean {
  return !content.source.traits?.instructionLanguage;
}

/** Title and teaser of the content, before anything is asked about them. */
export function ContentIntro({ content }: { content: Content }) {
  const tappable = inTargetLanguage(content);
  return (
    <>
      <div className={`${COVER} h-[26dvh]`}>
        <Cover topics={content.topics} />
      </div>
      <p className="text-sm text-ink-soft">
        {[CONTENT_TYPE_LABELS[content.type], content.source.name, `${content.durationMinutes} min`, content.difficulty, ...traitLabels(content.source.traits ?? {})].join(" · ")}
      </p>
      <p lang={content.language} dir="auto" className="mt-2 font-serif text-2xl leading-tight font-semibold text-balance">
        {tappable ? <TappableText language={content.language} text={content.title} /> : content.title}
      </p>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
        {tappable ? <TappableText language={content.language} text={content.summary} /> : content.summary}
      </p>
    </>
  );
}

/** The article or the episode itself: read at its source, or played here when the episode can be. */
export function ContentStep({ content, introduced }: { content: Content; introduced: boolean }) {
  const audioUrl = content.type === "podcast" ? content.audioUrl : null;
  return (
    <>
      {introduced ? (
        <>
          <div className={`${COVER} h-[24dvh]`}>
            <Cover topics={content.topics} />
          </div>
          <p lang={content.language} dir="auto" className="font-serif text-2xl leading-tight font-semibold text-balance">
            {content.title}
          </p>
        </>
      ) : (
        <ContentIntro content={content} />
      )}
      {audioUrl && (
        <div className="mt-5">
          <AudioPlayer audioUrl={audioUrl} title={content.title} />
        </div>
      )}
      <p className="mt-4 text-[15px] leading-relaxed">
        {content.type === "article"
          ? "Lis à ton rythme : tu n’as pas besoin de tout comprendre. Reviens ici quand tu as fini."
          : "Qui parle, et de quoi ? Tu n’as pas besoin de tout comprendre."}
      </p>
      <a
        href={content.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-line px-5 text-center font-semibold"
      >
        <ExternalIcon width={18} height={18} className="shrink-0" />
        Ouvrir sur {content.source.name}
      </a>
    </>
  );
}
