/** Marks content not yet reviewed by a native teacher: worded for learners, explained on hover. */
export function DraftBadge() {
  return (
    <span
      title="Pas encore relu par un enseignant natif : une erreur peut s’y glisser."
      className="rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-muted"
    >
      Provisoire
    </span>
  );
}
