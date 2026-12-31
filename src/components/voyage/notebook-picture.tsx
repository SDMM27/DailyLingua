import { Figure } from "./figure";

/** The picture on the notebook's cover: Leo in front of a town, in the language's colour. Decorative. */
export function NotebookPicture() {
  return (
    <svg viewBox="0 0 320 104" aria-hidden="true" className="block h-auto w-full">
      <rect width="320" height="104" fill="var(--sky)" />
      <path d="M0 104V70l40-22 30 16V36h50v30l36-20 40 26V50h46v22l40-18 38 24v26z" fill="var(--accent)" opacity=".35" />
      <path d="M0 104q80-22 160-8t160-10v18z" fill="var(--ground)" />
      <g transform="translate(262 102) scale(.6)">
        <Figure who="leo" mood="happy" />
      </g>
    </svg>
  );
}
