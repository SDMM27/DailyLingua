# Arbitrage alphabet — russe

Fichier : packages/content/src/alphabets/ru.ts · Date : 2026-11-28 · Grille : x0-2026-11-05 · Passes : docs/reviews/alphabets/ru/pass-a.md, docs/reviews/alphabets/ru/pass-b.md

## Synthèse
38 éléments (33 lettres, 5 groupes), relus comme un tout · alphabet approuvé · 0 reste brouillon · 17 corrections appliquées · 1 remarque écartée (1 retenue en partie, voir ru-alphabet-3)
Accord entre passes : 7 remarques vues par les deux, 8 par A seule, 2 par B seule, 3 ajoutées par l’arbitre

Contrôles de l’arbitre : chaque mot ajouté n’utilise que des lettres de son groupe et des précédents ; accents toniques posés (U+0301) ; `soundFr` ≤ 160 et `tip` ≤ 300 caractères ; groupes 2, 3 et 4 à 8 mots (maximum). `version` passe à 2026-11-28. `aiReview` posé sur l’alphabet, `reviewedOn` reste null.

## Lettres
Décision : approuvé
- Retenue (A, B) Е.soundFr : « comme « yé » dans « yeux » (« ié ») ; adoucit la consonne qui précède » → « « yé » en début de mot ou après une voyelle (comme dans « yéti ») ; après une consonne, « é », et la consonne s’adoucit » — « yeux » se dit [jø], et après consonne (нет) on n’entend pas de « y ».
- Retenue (A, B) Я.soundFr : « yacht » → « yak » — « yacht » se prononce « yot » ; complété par l’arbitre (voir ci-dessous).
- Retenue (A, B) Ю.soundFr : « comme « iou » dans « you-you » » → « comme « you » dans « youpi » » — graphie et mot de B, plus connus que « youyou » (A).
- Retenue (A, en partie) Г.soundFr : « comme « g » dans « gare » » → « …, même devant « е » ou « и » (jamais « j ») » — le piège est réel, mais « toujours dur » proposé par A serait faux (г est mouillé devant е, и : гита́ра), pour la raison que B donne sur с.
- Retenue (A) Ё.soundFr : ajout « souvent écrit « е » dans les textes courants » — l’apprenant rencontrera елка, мед.
- Retenue (A) Ж.soundFr : ajout « (toujours dur) » — exact (ж n’est jamais mouillé), cohérent avec ш.
- Retenue (A ; B dans ses doutes) Л.soundFr : ajout « mais plus sombre, la langue creusée (plus clair devant « е », « и », « ь ») » — le л dur vélarisé est une marque d’accent très audible.
- Retenue (A) Ъ.soundFr : « sépare une consonne de la voyelle suivante » → « sépare la consonne de la voyelle suivante, qui garde son « y » (объе́кт se dit « ob-yékt ») » — rend l’effet concret.
- Retenue (B) С.soundFr : « (toujours dur, jamais « z ») » → « (jamais « z », même entre deux voyelles) » — « dur » signifie « non mouillé », or с peut être mouillé (си́ний).
- Retenue (B) В.lookalike « b » → « B », Н.lookalike « h » → « H » — seule la majuscule ressemble à la lettre latine ; р, с, у, х gardent la minuscule.
- Ajoutée (arbitre) Я.soundFr et Ю.soundFr : ajout « après une consonne, « a » / « ou », et la consonne s’adoucit » ; Ё.soundFr : « (après une consonne, « o », et la consonne s’adoucit) » — même règle que celle corrigée pour е, sinon мёд se lirait « m-yot ».
- Doutes non retenus : е reste `same` (cohérent avec le titre « presque pareil » du groupe 1, et le son est désormais décrit juste) ; п/и minuscules proches de n/u : le schéma n’admet qu’un `lookalike`, classement `new` défendable ; х translittéré « h » (ISO 9, unique dans le fichier) ; о « comme dans mot » et ы « jamais en début de mot » : approximations acceptables pour un débutant.

## ru-alphabet-1
Décision : approuvé
- Retenue (A) words[5] : « те́ма » / « thème, sujet » → « коме́та » / « comète » — те́ма se dit avec un т dur [тэ́ма] et contredit la règle de е ; коме́та n’utilise que к о м е т а et montre la réduction du о.
- Retenue (A, B) tip : « … Le « е » se lit « yé » : il commence par un « y ». » → « … sans accent, il devient un « a » faible (коме́та se lit « kamiéta »). Le « е » se lit « yé » en début de mot ; après une consonne, il se lit « é » et adoucit cette consonne. » — l’exemple de B (те́ма) est remplacé par коме́та.
- Écartée (A) summary : virgule devant « et qui » — correcte avec la reprise de « qui » ; simple préférence.

## ru-alphabet-2
Décision : approuvé
- Retenue (A, B) words : ajout « са́хар » / « sucre » — х n’était lu dans aucun mot ; с а х р déjà vues.

## ru-alphabet-3
Décision : approuvé
- Retenue (A, B ; en partie pour A) words : ajout « молоко́ » / « lait » (B) plutôt que « стол » (A) — un seul mot possible (8 au maximum) ; молоко́ entraîne aussi la réduction du о.
- Retenue (A) tip : « Astuce : « и » est un « i » (comme un N retourné)… » → « « и » se lit « i » (un N à l’envers), « з » ressemble à un 3 et se lit « z », « л » (un petit toit) se lit « l ». En fin de mot, « б г д з » sonnent « p k t s » : друг se dit « drouk », го́род « gorat ». » — друг et го́род se lisaient faux sans la règle d’assourdissement.

## ru-alphabet-4
Décision : approuvé
- Retenue (A, B) words : ajout « борщ » / « bortsch » — щ, opposé à ш dans l’astuce, n’était lu dans aucun mot.

## ru-alphabet-5
Décision : approuvé
- Aucune remarque retenue ; relu en entier. « я n’est pas un R » (suggestion « R à l’envers », B) : simple préférence, laissé tel quel.
