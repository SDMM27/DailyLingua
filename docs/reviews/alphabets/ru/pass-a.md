# Relecture alphabet — russe — passe A

Fichier : packages/content/src/alphabets/ru.ts · Date : 2026-11-28 · Relecteur : agent relecteur-natif (claude-opus-5-5)

## Synthèse
38 éléments relus (33 lettres, 5 groupes) · 25 sans remarque · 13 avec remarques (0 bloquante, 5 importantes, 10 mineures ; un élément peut en porter plusieurs)

Vérifications globales : noms des lettres, translittération (unique, une forme par lettre), accents toniques (U+0301) de tous les polysyllabes : corrects et bien placés partout (« ёлка » sans marque, conforme à la règle du fichier). Mots de groupe : tous n’utilisent que des lettres du groupe et des groupes précédents (vérifié mot par mot). Traductions : toutes justes.

## Lettres

- А — ok
- Б — ok
- В — ok (faux ami de « b », juste)
- Г — corrigé
  - [mineur] letters[Г].soundFr — Actuel : « comme « g » dans « gare » » — Proposé : « comme « g » dans « gare », toujours dur, même devant « е » ou « и » » — Pourquoi : le réflexe du francophone est de lire « ge/gi » comme « j » ; c’est le vrai piège.
- Д — ok
- Е — corrigé
  - [important] letters[Е].soundFr — Actuel : « comme « yé » dans « yeux » (« ié ») ; adoucit la consonne qui précède » — Proposé : « « yé » en début de mot ou après une voyelle (comme dans « yéti ») ; après une consonne, « é » qui adoucit cette consonne » — Pourquoi : « yeux » se prononce [jø], pas « yé » : l’exemple est faux. De plus, après une consonne (нет) on n’entend pas de vrai « y » mais une consonne mouillée.
- Ё — corrigé
  - [mineur] letters[Ё].soundFr — Actuel : « comme « yo » dans « yoyo » ; toujours accentué » — Proposé : « comme « yo » dans « yoyo » ; toujours accentué, souvent écrit « е » dans les textes courants » — Pourquoi : l’apprenant rencontrera « елка », « мед » ; le signaler évite une confusion fréquente.
- Ж — corrigé
  - [mineur] letters[Ж].soundFr — Actuel : « comme « j » dans « jour » » — Proposé : « comme « j » dans « jour » (toujours dur) » — Pourquoi : cohérence avec Ш, et explique pourquoi жизнь se lit « jyzn’ ».
- З — ok
- И — ok
- Й — ok
- К — ok
- Л — corrigé
  - [mineur] letters[Л].soundFr — Actuel : « comme « l » dans « lac » » — Proposé : « comme « l » dans « lac », mais plus sourd, la langue creusée (plus clair devant « е », « и », « ь ») » — Pourquoi : le л dur russe est vélarisé ; c’est une des marques d’accent français les plus audibles.
- М — ok
- Н — ok (faux ami de « h », juste)
- О — ok (voir Doutes sur la qualité du « o »)
- П — ok (voir Doutes sur la minuscule « п »)
- Р — ok
- С — ok
- Т — ok
- У — ok
- Ф — ok
- Х — ok
- Ц — ok
- Ч — ok
- Ш — ok
- Щ — ok
- Ъ — corrigé
  - [mineur] letters[Ъ].soundFr — Actuel : « aucun son : sépare une consonne de la voyelle suivante » — Proposé : « aucun son : sépare la consonne de la voyelle suivante, qui garde son « y » (объе́кт se dit « ob-yekt ») » — Pourquoi : dire seulement « sépare » ne permet pas de savoir ce qu’on entend ; l’exemple rend l’effet concret.
- Ы — ok
- Ь — ok
- Э — ok
- Ю — corrigé
  - [mineur] letters[Ю].soundFr — Actuel : « comme « iou » dans « you-you » » — Proposé : « comme « you » dans « youyou » » — Pourquoi : orthographe française usuelle « youyou » ; « iou » et « you » dans la même phrase brouillent.
- Я — corrigé
  - [important] letters[Я].soundFr — Actuel : « comme « ya » dans « yacht » » — Proposé : « comme « ya » dans « yak » » — Pourquoi : en français, « yacht » se prononce « yot » [jɔt] : l’exemple induit en erreur.

## ru-alphabet-1
Verdict : à corriger
- [important] words[5] — Actuel : « те́ма » / « thème, sujet » — Proposé : « коме́та » / « comète » — Pourquoi : « тема » est un emprunt prononcé avec un т dur [тэ́ма] ; il contredit la règle enseignée (е adoucit la consonne). « коме́та » n’utilise que к о м е т а et illustre en plus la réduction du « о » non accentué (« kaméta »).
- [important] tip — Actuel : « Le « о » ne se prononce « o » que sous l’accent tonique : sans accent, il devient un « a » faible. Le « е » se lit « yé » : il commence par un « y ». » — Proposé : « Le « о » ne se prononce « o » que sous l’accent tonique : sans accent, il devient un « a » faible (коме́та se dit « kaméta »). Le « е » se lit « yé » en début de mot ; après une consonne, il se lit « é » et adoucit cette consonne. » — Pourquoi : « il commence par un y » pousse à lire « t-yé », « n-yet » de façon exagérée ; après consonne, il n’y a pas de « y » distinct.
- [mineur] summary — Actuel : « …ressemblent à des lettres latines, et qui se lisent presque pareil. » — Proposé : « а к м о т е : des lettres qui ressemblent à des lettres latines et se lisent presque pareil. » — Pourquoi : virgule superflue devant « et ».
- words[0..4] (ма́ма, кот, там, кто, мак) — ok

## ru-alphabet-2
Verdict : à corriger
- [mineur] words — Actuel : aucun mot ne contient « х » — Proposé : ajouter { word: "са́хар", translation: "sucre" } — Pourquoi : « х » est la lettre la plus déroutante du groupe ; aucun mot de lecture ne l’entraîne. « са́хар » n’utilise que с а х р (groupes 1–2).
- words (нет, вот, сок, рот, рука́, у́тро, сестра́) — ok
- tip — ok

## ru-alphabet-3
Verdict : à corriger
- [important] tip — Actuel : « Astuce : « и » est un « i » (comme un N retourné), « з » ressemble à un 3 et se lit « z », « л » ressemble à un petit toit et se lit « l ». » — Proposé : « « и » se lit « i » (un N à l’envers), « з » ressemble à un 3 et se lit « z », « л » (un petit toit) se lit « l ». En fin de mot, « б г д з » sonnent « p k t s » : друг se dit « drouk », го́род « gorat ». » — Pourquoi : deux mots du groupe (друг, го́род) se terminent par une sonore assourdie ; sans cette règle, l’apprenant les lit faux.
- [mineur] words — Actuel : aucun mot ne contient « л » — Proposé : ajouter { word: "стол", translation: "table" } — Pourquoi : « л » est enseignée dans ce groupe mais jamais lue ; « стол » est très courant et n’utilise que с т о л.
- words (дом, друг, го́род, кни́га, брат, зима́, спаси́бо) — ok

## ru-alphabet-4
Verdict : à corriger
- [mineur] words — Actuel : aucun mot ne contient « щ » — Proposé : ajouter { word: "борщ", translation: "bortsch" } — Pourquoi : la tip compare ш et щ, mais seul ш est lu ; « борщ » n’utilise que б о р щ.
- words (чай, муж, сын, ры́ба, цирк, хорошо́, шарф) — ok
- tip — ok

## ru-alphabet-5
Verdict : ok
- words (день, юг, семья́, я́блоко, э́тот, объе́кт, мёд) — ok
- tip — ok

## Doutes
- Е, `kind: "same"` : pour un francophone, « e » latin évoque le « e » muet, et en début de mot е se lit « yé ». On pourrait le classer `false-friend` (lookalike « e »). Je laisse à l’arbitre ; le contenu reste juste si la description sonore est corrigée.
- П et И : en minuscule, « п » ressemble à « n » et « и » à « u », vraie source d’erreur à la lecture. Le schéma ne permet qu’un lookalike par lettre et le classement actuel (`new`) se défend d’après la majuscule.
- О, `soundFr` « comme « o » dans « mot » » : le о accentué russe est un peu plus ouvert (entre « mot » et « botte ») ; approximation acceptable pour un débutant.
- Х, `latin: "h"` : la translittération savante usuelle est « x » ou « ch » ; « h » (ISO 9) reste unique dans le fichier, donc acceptable.
- Ы « ne se trouve jamais en début de mot » : vrai sauf quelques noms propres et onomatopées ; formulation acceptable au niveau visé.
