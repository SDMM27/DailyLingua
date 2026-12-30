import type { ReactNode } from "react";
import { FlameIcon } from "@/components/icons";
import { SunScene } from "@/components/voyage/scenes";

const PETALS = Array.from({ length: 12 }, (_, i) => ({ left: `${(i * 31) % 96}%`, delay: `${(i % 5) * 0.25}s`, sun: i % 2 === 1 }));

/** The picture and the words of a finished lesson or unit (inside a `.voyage` element). */
export function Celebration({
  eyebrow,
  title,
  streak,
  picture = <SunScene className="mx-auto max-w-sm" />,
}: {
  eyebrow: string;
  title: string;
  streak: number | null;
  /** The sun and its cup by default. */
  picture?: ReactNode;
}) {
  return (
    <header className="relative -mx-4 -mt-6 overflow-hidden bg-flood px-5 pb-8 text-center text-on-flood sm:mx-0 sm:mt-0 sm:rounded-3xl">
      {PETALS.map((petal, i) => (
        <i
          key={i}
          aria-hidden="true"
          className="voyage-petal pointer-events-none absolute -top-5 h-3.5 w-2.5 rounded-tl-lg rounded-br-lg"
          style={{ left: petal.left, animationDelay: petal.delay, background: petal.sun ? "var(--sun)" : "var(--trim)" }}
        />
      ))}
      {picture}
      <p className="mt-2 font-semibold">{eyebrow}</p>
      <h1 className="mt-1 font-serif text-4xl leading-tight font-semibold tracking-tight text-balance">{title}</h1>
      {streak !== null && streak > 1 && (
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-on-flood/15 px-4 py-2 font-semibold">
          <FlameIcon />
          {streak} jours d’affilée
        </p>
      )}
    </header>
  );
}
