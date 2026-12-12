# Arbitrage unité — chinois (zh)

Fichier : src/lib/units/zh/01-saluer.ts · Date : 2026-12-08 · Arbitre : arbitre-relecture (claude-opus-5-5) · Passes : zh-a1-01-saluer.pass-a.md, zh-a1-01-saluer.pass-b.md

## Synthèse

15 remarques (A : 9, B : 6) · 13 retenues · 2 écartées · 8 éléments modifiés · 0 ajout de l’arbitre hors remarques
Accord entre passes : 5 remarques vues par les deux (也, 是, lemme 不是, résumé ligne 3, i02 prompt), 4 par A seule, 1 par B seule.

Décision : **approuvé**. Aucune erreur bloquante ; le chinois, le pinyin et les items sont justes. Statut posé : `aiReview: { reviewedOn: "2026-12-08", passes: 2, arbiter: "arbitre-relecture" }`, `status: "published"`. Tests `src/lib/pinyin` et `src/lib/units` : verts.

## Décisions

- Retenue (A1) situation.fr : « À un échange… » → « Lors d’un échange linguistique à Pékin… » — double « à » maladroit.
- Retenue, fusionnée (A2, B6) i02.prompt : « Que fait Martin ? » → « Quel est le métier de Martin ? » / « What is Martin's job? » — la question porte sur la profession ; formulation de A, plus univoque.
- Retenue (A5) i02.explain : suppression du premier deux-points (fr et en).
- Retenue (A3) grammar.summary ligne 2 : « mets 不 devant » → « mets 不 devant le verbe » (en : « before the verb ») — c’est le piège testé en i05 et i18.
- Retenue, fusionnée (A4, B5) grammar.summary ligne 3 : « pas de 是 ; on met 很 (qui ne veut pas forcément dire « très ») : … » (en idem) — double deux-points, et le rappel sur 很 est utile dans le résumé.
- Retenue, fusionnée (A6, B3) glose 是 : « 我是, 你是, 他是 » → « 我是, 你是, 王丽是… » — 他 n’est ni glosé ni dans le lexique ; 王丽 est connu de l’apprenant. Pas de glose 他 ajoutée.
- Retenue, fusionnée (A7, B1) glose 也 : « Juste après le sujet, avant le verbe, 很 ou 不 : … » (en : « Right after the subject, before the verb, 很 or 不 ») — « avant l’adjectif » mène au distracteur 我很也高兴 de i19.
- Écartée (A8, B4) glose 不是.lemma : le lemme 是 (affiché entre parenthèses) renvoie bien à la forme de dictionnaire ; le vrai manque (不 sans sens propre) est réglé par la note : « 不 bù = ne… pas, devant le verbe. Il devient bú devant un 4e ton : bú shì. » (en idem).
- Retenue (B2) glose 中国.note : « pas « chong » » → « pas chōng (avec souffle) » (fr et en) — entre guillemets français, « chong » se lit [ʃ].
- Retenue (A9) i11.explain : ajout « Pas de 吗 à la fin : ce n’est pas une question. » (en : « No 吗 at the end: it isn't a question. ») — l’option c n’était pas couverte.

## Doutes des passes (sans changement)

- nǎ / něi guó rén, Fǎguó rén vs Fǎguórén, 认识你很高兴 vs 很高兴认识你 : conventions de manuel acceptables, gardées.
- 再见 « Mot à mot : « se revoir » » : acceptable, gardé.
