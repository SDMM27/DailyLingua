import { customLessonSchema, type CustomLesson } from "@/lib/schemas/custom-lesson";

/** A lesson of the trial of 2026-12-30, written from Wikipedia in Italian (CC BY-SA 4.0). */
export function buildMockCustomLesson(): Extract<CustomLesson, { status: "ready" }> {
  const lesson = customLessonSchema.parse({
    id: "5f0c1f0e-0000-4000-8000-000000000001",
    status: "ready",
    language: "it",
    level: "B1",
    subject: "L’histoire de l’espresso",
    opinion: "",
    finished: false,
    feedback: null,
    content: CONTENT,
  });
  if (lesson.status !== "ready") throw new Error("mock lesson not ready");
  return lesson;
}

const CONTENT = {
  "title": "L'inventeur oublié de l'espresso",
  "hook": "Torino, 1884. Un imprenditore presenta una macchina per fare il caffè in un istante e riceve una medaglia. Oggi l'espresso è famoso in Italia: perché allora il nome di quest'uomo è così poco conosciuto?",
  "scale": {
    "question": "Pour toi, qui est Moriondo ?",
    "left": "Un malchanceux",
    "right": "Un pionnier"
  },
  "chapters": [
    {
      "label": "Turin, 1884",
      "title": "Une cloche de cuivre",
      "highlight": "Una macchina di rame e bronzo, con «la forma di campana».",
      "paragraphs": [
        "Torino, 1884. La città prepara una grande Esposizione al Valentino. Si aspettano centinaia di migliaia di visitatori, dall'Italia e dall'estero. Angelo Moriondo è un imprenditore e vede un'occasione da non perdere. Vuole rendere più moderne le sue attività. E ha un'idea che riguarda il caffè.",
        "Al suo stand c'è una macchina di rame e bronzo. È alta circa un metro. Un giornale, la Gazzetta Piemontese, scrive che ha «la forma di campana». È stata costruita con il meccanico Martina, sotto la direzione di Moriondo. E l'inventore riceve una medaglia di bronzo."
      ],
      "image": null
    },
    {
      "label": "Turin, Paris, Milan",
      "title": "Des brevets, puis d'autres noms",
      "highlight": "A Parigi, nel 1885, l'invenzione di Torino riceve un brevetto francese.",
      "paragraphs": [
        "Moriondo protegge la sua invenzione con un brevetto. Il titolo parla di apparecchi a vapore per la «confezione economica ed istantanea del caffè»: prepararlo subito e spendendo poco. Poi, forse anche grazie al successo di Torino, l'inventore guarda all'estero. Nel 1885, a Parigi, ottiene un brevetto francese.",
        "Nel 1901 il milanese Luigi Bezzera brevetta un'altra macchina. Il modo di estrarre il caffè è molto simile a quello di Moriondo. La novità principale è un portafiltro che si può togliere. Nel 1906, alla Fiera di Milano, Desiderio Pavoni usa per la prima volta il nome «caffè espresso»."
      ],
      "image": null
    },
    {
      "label": "1910-1914",
      "title": "Le pas qu'il n'a pas franchi",
      "highlight": "Aveva l'invenzione, ma non l'ha mai prodotta in serie.",
      "paragraphs": [
        "A questo punto, sarebbe logico immaginare Moriondo a capo di una grande produzione di macchine da caffè. Non succede. Non fabbrica la sua invenzione in serie e non la vende su larga scala. Forse è proprio per questo che pochi storici del caffè conoscono il suo nome.",
        "Eppure non dimentica la sua macchina. La migliora ancora, e nel 1911 riceve un nuovo brevetto. Muore nel 1914 nella sua casa di campagna, quando i suoi affari negli alberghi vanno benissimo. Tra chi scrive la storia del caffè, il primo a parlare di lui sarà un australiano, Ian Bersten."
      ],
      "image": null
    }
  ],
  "videoId": null,
  "podcast": {
    "title": "Caffè espresso (il mistero di un travolgente successo italiano)",
    "show": "Coffeelines",
    "audioUrl": "https://example.com/episodio.mp3",
    "pageUrl": "https://podcasts.apple.com/",
    "minutes": 16,
    "listenFor": "Pourquoi l’espresso a-t-il eu autant de succès en Italie ?"
  },
  "watchFor": "Regarde si la vidéo cite Angelo Moriondo, ou si elle commence l'histoire de l'espresso avec un autre nom.",
  "gap": {
    "before": "Moriondo non fabbrica la sua invenzione in ",
    "after": " e non la vende su larga scala.",
    "answer": "serie",
    "choices": [
      "miniatura",
      "segreto",
      "serie"
    ]
  },
  "opinion": {
    "question": "Secondo te, è più importante inventare una cosa o riuscire a farla arrivare a tante persone?",
    "questionFr": "Selon toi, est-il plus important d'inventer une chose ou de réussir à la faire arriver à beaucoup de gens ?"
  },
  "takeaways": [
    "En 1884, à Turin, Angelo Moriondo a présenté une machine à café en cuivre et bronze, haute d'environ un mètre, et a reçu une médaille de bronze.",
    "La machine brevetée en 1901 par le Milanais Luigi Bezzera extrayait le café d'une façon très proche de celle de Moriondo.",
    "Moriondo n'a jamais produit sa machine en série, et c'est peut-être pour cela que son nom est peu connu."
  ],
  "nextSubjects": [
    "Achille Gaggia et la naissance de la crème sur l'espresso",
    "Luigi Bezzera et l'invention du porte-filtre amovible"
  ],
  "sources": [
    {
      "title": "Angelo Moriondo",
      "url": "https://it.wikipedia.org/wiki/Angelo_Moriondo"
    },
    {
      "title": "Caffè espresso",
      "url": "https://it.wikipedia.org/wiki/Caff%C3%A8_espresso"
    }
  ],
  "doubts": []
};
