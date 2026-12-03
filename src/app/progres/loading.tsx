export default function Loading() {
  return (
    <div data-wide className="animate-pulse lg:grid lg:grid-cols-[420px_minmax(0,1fr)] lg:gap-16" aria-busy="true" aria-label="Chargement">
      <div className="mb-8 space-y-3 lg:mb-0">
        <div className="h-3 w-40 rounded-full bg-surface-sunk" />
        <div className="h-14 w-32 rounded-xl bg-surface-sunk" />
        <div className="h-28 rounded-2xl bg-surface-sunk" />
      </div>
      <div className="space-y-4">
        <div className="h-12 rounded-xl bg-surface-sunk" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-12 rounded-xl bg-surface-sunk" />
        ))}
      </div>
    </div>
  );
}
