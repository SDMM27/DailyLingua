/** Broad fields, each with precise passions: « Les films de Miyazaki » gives a better story than « Cinéma ». */
const FIELDS: Record<string, readonly string[]> = {
  cinéma: ["Les films de Miyazaki", "Les westerns de Sergio Leone", "Les coulisses des cascades"],
  histoire: ["Napoléon", "Les derniers jours de Pompéi", "Les expéditions polaires"],
  sport: ["La Formule 1", "Les grandes étapes du Tour", "Les finales d’échecs"],
  cuisine: ["La cuisine de rue", "Les pâtes faites à la main", "Les marchés de nuit"],
  musique: ["Les opéras de Verdi", "La naissance du jazz", "Les luthiers de Crémone"],
  nature: ["Les pieuvres", "Les volcans actifs", "Les forêts anciennes"],
  sciences: ["Marie Curie", "La conquête de la Lune", "Les grandes expériences ratées"],
  voyage: ["Le Transsibérien", "Les cabanes du bout du monde", "Les villes sous la terre"],
  littérature: ["Les romans de Dostoïevski", "Sherlock Holmes", "Les poètes maudits"],
  "jeux vidéo": ["La naissance de Tetris", "L’univers de Zelda", "Les speedrunners"],
};

export const PASSION_EXAMPLES = ["Napoléon", "La Formule 1", "La cuisine de rue", "Les pieuvres", "Cinéma"] as const;

/** Precise examples when `label` names a whole field (« le cinéma »), otherwise null. */
export function narrowerPassions(label: string): readonly string[] | null {
  const key = label.trim().toLowerCase().replace(/^(les |le |la |l[’'])/, "");
  return Object.hasOwn(FIELDS, key) ? FIELDS[key] : null;
}

/** Whether ideas drawn from `used` still match the shelf, in any order. */
export function samePassions(used: readonly string[], current: readonly string[]): boolean {
  return used.length === current.length && [...used].sort().join("\n") === [...current].sort().join("\n");
}
