const SCENES = [
  {
    sky: "fill-teal-soft",
    shapes: (
      <>
        <circle cx="250" cy="62" r="30" className="fill-teal opacity-35" />
        <path d="M0 170Q90 90 190 150T400 120V240H0Z" className="fill-olive opacity-55" />
        <path d="M0 205Q140 130 260 195T400 180V240H0Z" className="fill-olive" />
      </>
    ),
  },
  {
    sky: "fill-indigo-soft",
    shapes: (
      <>
        <circle cx="160" cy="62" r="26" className="fill-plum opacity-45" />
        <path d="M170 165l34-58 24 16 22-36 34 42 20 36Z" className="fill-plum" />
        <path d="M0 162q50-10 100 0t100 0 100 0 100 0V240H0Z" className="fill-indigo opacity-55" />
        <path d="M0 196q50-10 100 0t100 0 100 0 100 0V240H0Z" className="fill-indigo" />
      </>
    ),
  },
  {
    sky: "fill-ochre-soft",
    shapes: (
      <>
        <circle cx="200" cy="112" r="48" className="fill-ochre opacity-35" />
        <path d="M0 128h400v112H0Z" className="fill-ochre opacity-30" />
        <path d="M180 128h40l110 112H70Z" className="fill-terracotta" />
        <path d="M200 140v14M200 172v22M200 214v26" strokeWidth="7" className="stroke-ochre-soft" />
      </>
    ),
  },
] as const;

/** A plain landscape: it sets a mood and does not claim to show the story. */
export function StoryArt({ scene }: { scene: number }) {
  const { sky, shapes } = SCENES[scene % SCENES.length];
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="block size-full">
      <rect width="400" height="240" className={sky} />
      {shapes}
    </svg>
  );
}
