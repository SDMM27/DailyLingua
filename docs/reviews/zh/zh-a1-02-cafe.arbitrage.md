# Arbitrage unité — chinois (zh)

Fichier : src/lib/units/zh/02-cafe.ts · Date : 2026-12-08 · Arbitre : arbitre-relecture (claude-opus-5-5) · Passes : zh-a1-02-cafe.pass-a.md, zh-a1-02-cafe.pass-b.md

## Synthèse

29 remarques (A : 16, B : 13) · 27 retenues (A : 16, B : 11) · 2 écartées (B5, B13) + 1 doute commun écarté · 21 éléments modifiés · 0 ajout de l’arbitre hors remarques
Accord entre passes : 10 points vus par les deux (traduction d1, glose 一杯, glose 咖啡, glose 服务员, résumé lignes 2 et 3, i13, i16, i21.explain, c3), 5 par A seule (d5, résumé ligne 1, i11, i14, i15), 4 par B seule (喝, glose 水, glose 欢迎光临, prix).

Décision : **approuvé**. Une erreur factuelle (i13, « sí (quatre) ») corrigée ; le reste relève de la pédagogie et de la vraisemblance. Lexique : ajout de 还 « hái » et 还要 « hái yào ». Statut posé : `aiReview: { reviewedOn: "2026-12-08", passes: 2, arbiter: "arbitre-relecture" }`, `status: "published"`. Tests `src/lib/pinyin` et `src/lib/units` : verts ; aucun `audio` modifié.

## Décisions

- Retenue, fusionnée (A1, B12) d1, c1, k2, i03, i09 (consigne) : « Qu’est-ce que vous voulez ? » → « Qu’est-ce que vous prenez ? » — formule naturelle au café ; version de A, plus neutre que « je vous sers ».
- Écartée (B5) 请问你要喝什么？ : 请问你要什么？ est correct et courant ; gain de style contre une cascade sur cinq éléments.
- Retenue (A2) d5 : « 二十块。 » → « 两杯，二十块。 » (Liǎng bēi, èrshí kuài. / « Les deux, ça fait vingt yuans. ») + glose 两杯 — met 两 et 二十 côte à côte dans le dialogue ; k7 garde « 二十块。 ».
- Retenue, fusionnée (A3, B11) glose 一杯.note : yì devant les tons 1, 2, 3 et yí devant un 4e ton — règle complète.
- Retenue, fusionnée (A4, B10) glose 咖啡.note : « Emprunt d’après le son, comme « café » en français » — l’origine anglaise n’est pas établie.
- Retenue, fusionnée (A5, B8) glose 服务员 ajoutée (serveur, serveuse ; note de B) — nom de locuteur visible à chaque réplique.
- Retenue (B8) i01 option c : « 一杯水 » → « 两杯咖啡 » — 水 n’avait aucune glose ; le nouveau distracteur rappelle 两.
- Retenue (B9) glose 欢迎光临.note : « (nous) accueillons (votre) honorable venue » — 光临 est honorifique, « venir honorer » était un contresens léger.
- Retenue (A6) résumé ligne 1 (fr, en) : définit le classificateur et dit « on ne dit jamais 一咖啡 » — piège testé par i05 c.
- Retenue, fusionnée (A7, B3) résumé ligne 2 (fr, en) : ajout « mais dans 二十 on garde 二 : 二十块 » — sinon contradiction apparente avec le prix.
- Retenue, fusionnée (A8, A9, B4) résumé ligne 3 (fr, en) : exemple complet 你要咖啡还是茶？ + « seulement en question, sans 吗 ».
- Retenue (A8) i06.explain : ajout « on n’ajoute pas 吗 » — explique le distracteur b.
- Retenue (A10) i11 : « 好的 谢谢 » → ordre « 你 要 咖啡 还是 茶 » (distracteur 吗 ; accept « 你 要 茶 还是 咖啡 ») — l’ancien exercice était sans enjeu, 还是 n’était pratiqué qu’une fois.
- Retenue, fusionnée (A11, B1) i13.explain : suppression de « sí (quatre) » (faux : 四 = sì), description de s et x ; version de A, sans 四 (hors lexique).
- Retenue (A12) i14 option b : « zá » → « zhá », explication adaptée — zh/ch est la vraie confusion pour 茶 ; c couvre déjà la série dentale.
- Retenue (A13) i15.explain : suppression de 千 — hors vocabulaire et hors lexique.
- Retenue, fusionnée (A14, B6) i16.explain : 我 au début, pas de 吗, 咖啡 et non 茶 — écarte les options b et c ; version de A.
- Retenue, fusionnée (A15, B7) i21.explain : « 二杯 est doublement faux… 我要一杯茶 parlerait de toi », point 。 — raisonnement clarifié, option c couverte ; version de A.
- Retenue, fusionnée (A16, B2) c3 : « 好的。王丽要什么？ » → « 好的。还要什么？ » (Hǎo de. Hái yào shénme? / « D’accord. Et avec ceci ? ») et i21.prompt adapté — la serveuse ne connaît pas Wang Li ; 还 et 还要 ajoutés au lexique.
- Écartée (B13) prix 二十块 → 五十块 : plausible (chaînes type Luckin) ; changerait l’audio fixe de i17.
- Écartée (doute A, B) 你 → 您 : 您 hors vocabulaire ; 你 acceptable dans un café jeune.

## Éléments modifiés (21)

d1, d5, c1, c3, k2, i01, i03, i06, i09, i11, i13, i14, i15, i16, i21, grammar.summary, gloses 欢迎光临, 一杯, 咖啡, 服务员 (nouvelle), 两杯 (nouvelle). Hors unité : `src/lib/pinyin/zh-lexicon.ts` (还, 还要).
