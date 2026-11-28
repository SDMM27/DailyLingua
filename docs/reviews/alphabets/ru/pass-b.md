# Relecture alphabet — russe — passe B

Fichier : packages/content/src/alphabets/ru.ts · Date : 2026-11-28 · Relecteur : agent relecteur-natif (claude-opus-5-5)

## Synthèse
38 éléments relus (33 lettres, 5 groupes) · 31 sans remarque · 7 avec remarques (0 bloquante, 6 importantes, 3 mineures)

Contrôles transverses : les 33 lettres sont dans l’ordre alphabétique, noms et translittérations (style savant, une forme par lettre, toutes uniques) corrects ; accent tonique présent et bien placé sur tous les polysyllabes (ё non marqué, conformément à la convention du fichier) ; tous les mots de groupe n’utilisent que des lettres du groupe et des groupes précédents (vérifié lettre par lettre) ; toutes les traductions sont justes.

## Lettres

- а — ok
- б — ok
- в — ok (voir mineur sur `lookalike` plus bas)
- г — ok
- д — ok
- е — corrigé
  - [important] letters[5].soundFr — Actuel : « comme « yé » dans « yeux » (« ié ») ; adoucit la consonne qui précède » — Proposé : « en début de mot ou après une voyelle, « yé » comme dans « yéti » ; après une consonne, « é », et la consonne s’adoucit » — Pourquoi : « yeux » se prononce [jø], pas « yé » : l’exemple contredit la règle. Et l’exemple de la carte, нет, se lit « niét » (consonne adoucie + é), pas « n-yé-t » : il faut distinguer les deux positions.
- ё — ok
- ж — ok
- з — ok
- и — ok
- й — ok
- к — ok
- л — ok
- м — ok
- н — ok (voir mineur sur `lookalike`)
- о — ok
- п — ok
- р — ok
- с — corrigé
  - [important] letters[18].soundFr — Actuel : « comme « s » dans « sac » (toujours dur, jamais « z ») » — Proposé : « comme « s » dans « sac » (jamais « z », même entre deux voyelles) » — Pourquoi : en phonétique russe, « dur » veut dire « non mouillé » (c’est le sens employé pour ш et ч dans ce même fichier) ; or с peut être mouillé (сесть, си́ний). Ici l’intention est « sourd », ce qui induit en erreur.
- т — ok
- у — ok
- ф — ok
- х — ok
- ц — ok
- ч — ok
- ш — ok
- щ — ok
- ъ — ok
- ы — ok
- ь — ok
- э — ok
- ю — corrigé
  - [mineur] letters[31].soundFr — Actuel : « comme « iou » dans « you-you » » — Proposé : « comme « you » dans « youpi » » — Pourquoi : « you-you » n’est pas la graphie usuelle (« youyou ») et le mot est rare ; « youpi » est connu de tous.
- я — corrigé
  - [important] letters[32].soundFr — Actuel : « comme « ya » dans « yacht » » — Proposé : « comme « ya » dans « yak » » — Pourquoi : en français « yacht » se prononce [jɔt] (« yot ») : l’exemple donne un « o », pas un « a ».

- [mineur] letters[2].lookalike et letters[14].lookalike — Actuel : « b », « h » — Proposé : « B », « H » — Pourquoi : c’est la majuscule В / Н qui ressemble à B / H ; les minuscules в et н ne ressemblent ni à b ni à h. Avec « b » et « h », la mise en garde « faux ami » est moins parlante. (р, с, у, х ressemblent aux minuscules p, c, y, x : ok.)

## Groupes

### ru-alphabet-1
Verdict : à corriger
- title, summary, letters — ok
- words : ма́ма ok · кот ok · там ok · кто ok · мак ok · те́ма ok
- [important] groups[0].tip — Actuel : « Le « о » ne se prononce « o » que sous l’accent tonique : sans accent, il devient un « a » faible. Le « е » se lit « yé » : il commence par un « y ». » — Proposé : « Le « о » ne se prononce « o » que sous l’accent tonique : sans accent, il devient un « a » faible. Le « е » se lit « yé » en début de mot, mais « é » après une consonne, qu’il adoucit : те́ма se lit « tiéma ». » — Pourquoi : le seul mot du groupe avec е (те́ма) a е après consonne ; dire « il commence par un y » pousse à lire « t-yé-ma ».

### ru-alphabet-2
Verdict : à corriger
- title, summary, letters, tip — ok
- words : нет ok · вот ok · сок ok · рот ok · рука́ ok · у́тро ok · сестра́ ok
- [important] groups[1].words — Actuel : aucun mot ne contient « х » — Proposé : ajouter `{ word: "са́хар", translation: "sucre" }` (lettres с а х а р, toutes déjà vues) — Pourquoi : la lettre la plus déroutante du groupe n’est jamais lue en contexte ; le groupe passe à 8 mots (maximum autorisé).

### ru-alphabet-3
Verdict : à corriger
- title, summary, letters, tip — ok
- words : дом ok · друг ok · го́род ok · кни́га ok · брат ok · зима́ ok · спаси́бо ok
- [important] groups[2].words — Actuel : aucun mot ne contient « л » — Proposé : ajouter `{ word: "молоко́", translation: "lait" }` (lettres м о л к, toutes déjà vues) — Pourquoi : л, cité dans l’astuce, n’est jamais pratiqué ; молоко́ montre en plus la réduction des о non accentués vue au groupe 1. Le groupe passe à 8 mots.

### ru-alphabet-4
Verdict : à corriger
- title, summary, letters, tip — ok (« ы jamais en début de mot » : vrai hors quelques toponymes, inutile de nuancer à ce niveau)
- words : чай ok · муж ok · сын ok · ры́ба ok · цирк ok · хорошо́ ok · шарф ok
- [mineur] groups[3].words — Actuel : aucun mot ne contient « щ » (ni « ф » hors шарф : ok) — Proposé : ajouter `{ word: "борщ", translation: "bortsch" }` (lettres б о р щ, déjà vues) — Pourquoi : щ, que l’astuce oppose à ш, n’est pas lu en contexte ; le groupe passe à 8 mots.

### ru-alphabet-5
Verdict : ok
- title, summary, letters — ok
- words : день ok · юг ok · семья́ ok · я́блоко ok · э́тот ok · объе́кт ok · мёд ok
- tip — ok (« я n’est pas un R » se comprend : la forme évoque un R inversé ; on pourrait écrire « n’est pas un R à l’envers », simple préférence)

## Doutes
- е classé `same` : sa forme est latine mais sa lecture (« yé » / « é » mouillant) diffère du « e » français ; `false-friend` (lookalike « e ») serait défendable. Je laisse l’arbitre trancher : le classement actuel est cohérent avec le titre du groupe 1 (« presque pareil »).
- х translittéré « h » (ISO 9) : correct en style savant, mais la tradition française écrit « kh ». Sans importance si l’app n’affiche la translittération que pour relire les mots.
- л : le л russe dur est plus « sombre » que le l français (proche du l anglais de « full ») ; on pourrait le signaler dans `soundFr`, mais ce n’est pas indispensable pour un débutant.
