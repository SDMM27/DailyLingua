import { TOPICS, type Topic } from "@/lib/schemas/preferences";

/** Subjects suggested for a custom lesson: stories that exist on Wikipedia in most languages. */
const SUBJECTS: Record<Topic, readonly string[]> = {
  société: ["Tchernobyl, la ville abandonnée", "Le mur de Berlin", "L’invention du week-end"],
  culture: ["Le vol de la Joconde", "La naissance du Bauhaus", "Les Ballets russes"],
  histoire: ["La course à la Lune", "Pompéi avant l’éruption", "La chute de Constantinople"],
  sciences: ["Marie Curie et le radium", "Le procès de Galilée", "La découverte de la pénicilline"],
  économie: ["La folie des tulipes", "La route de la soie", "La crise de 1929"],
  politique: ["La crise des missiles de Cuba", "Le procès de Socrate", "La révolution des Œillets"],
  littérature: ["Le vrai comte de Monte-Cristo", "Dostoïevski face au peloton", "Frankenstein, né un été sans soleil"],
  cinéma: ["Fellini et la Dolce Vita", "Le tournage de Stalker", "L’arrivée du cinéma parlant"],
  technologie: ["La machine Enigma", "Le Concorde", "Les débuts d’Internet"],
  voyage: ["Le Transsibérien", "L’Orient-Express", "La conquête de l’Everest"],
  gastronomie: ["L’histoire de l’espresso", "La guerre des épices", "Le voyage de la tomate"],
  sport: ["Maradona contre l’Angleterre, 1986", "Le premier marathon moderne", "Fischer contre Spassky"],
};

/** `count` subjects, taken in turn from the learner's interests (from every topic when they have none); `turn` changes the choice. */
export function suggestSubjects(topics: readonly Topic[], count: number, turn: number): string[] {
  const pool = topics.length > 0 ? topics : TOPICS;
  const rounds = Array.from({ length: 3 }, (_, round) =>
    pool.map((_, i) => {
      const list = SUBJECTS[pool[(i + turn) % pool.length]];
      return list[(round + turn) % list.length];
    }),
  );
  return [...new Set(rounds.flat())].slice(0, count);
}
