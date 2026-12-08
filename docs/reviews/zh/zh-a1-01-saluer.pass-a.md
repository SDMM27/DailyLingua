# Relecture unité — zh — passe A

Fichier : src/lib/units/zh/01-saluer.ts · Date : 2026-12-08 · Relecteur : agent relecteur-natif (claude-opus-5-5)

## Synthèse

Unité saine dans l’ensemble : les 9 répliques sont naturelles (mandarin standard de Chine continentale, registre parlé), le pinyin est juste (bú shì noté, sandhi du 3e ton non noté, tons neutres de míngzi, xuésheng, shénme corrects), chaque QCM n’a qu’une seule réponse défendable et les items `order` n’admettent pas d’autre ordre correct. Les décompositions de caractères (好 = 女 + 子, 国 = 囗 + 玉, 你 avec 亻, 叫 avec 口, 中) sont exactes en tant qu’aides-mémoire. Aucune erreur bloquante. Les remarques portent sur la clarté du français et sur quelques précisions.

Relus : 9 répliques, 26 gloses, 8 phrases clés, le résumé de grammaire (5 + 5 lignes), 22 items, la conversation (7 tours), la situation, les can-do et le test.

## Remarques

1. **situation.fr** — amélioration
   - Actuel : « À un échange linguistique à Pékin, Martin, un Français, fait la connaissance de Wang Li. »
   - Proposé : « Lors d’un échange linguistique à Pékin, Martin, un Français, fait la connaissance de Wang Li. »
   - Pourquoi : « à un échange » + « à Pékin » : double « à » maladroit ; « lors d’un échange linguistique » est la tournure naturelle.

2. **items[i02].prompt.fr** — amélioration
   - Actuel : « Que fait Martin ? »
   - Proposé : « Quel est le métier de Martin ? » (en : « What is Martin's job? »)
   - Pourquoi : « Que fait Martin ? » se comprend d’abord comme « qu’est-ce qu’il est en train de faire » ; la question porte sur la profession.

3. **grammar.summary.fr[1]** (ligne 2) — amélioration
   - Actuel : « Pour dire non, mets 不 devant : 我不是学生。= Je ne suis pas étudiant. (不 se dit bú devant 是.) »
   - Proposé : « Pour la négation, mets 不 devant le verbe : 我不是学生。= Je ne suis pas étudiant. (不 se dit bú devant 是.) »
   - Pourquoi : « devant » sans complément laisse l’apprenant deviner devant quoi ; c’est justement le piège testé en i05 et i18 (是不). Même correction pour `en` : « put 不 before the verb ».

4. **grammar.summary.fr[2]** (ligne 3) — nit
   - Actuel : « Devant un adjectif, pas de 是 : on met 很 : 我很高兴。= Je suis content. »
   - Proposé : « Devant un adjectif, pas de 是 ; on met 很 (qui ne veut pas forcément dire « très ») : 我很高兴。= Je suis content. »
   - Pourquoi : deux deux-points de suite ; et rappeler ici que 很 est souvent un simple lien (déjà dit dans la glose, mais le résumé est ce que l’apprenant relit).

5. **items[i02].explain.fr** — nit
   - Actuel : « Martin dit : « 我不是学生，我是老师 » : il est professeur. »
   - Proposé : « Martin dit « 我不是学生，我是老师 » : il est professeur. »
   - Pourquoi : deux deux-points dans la même phrase.

6. **dialogue.glosses[是].note** — nit
   - Actuel : « Il ne change jamais : 我是, 你是, 他是. » (en : « 我是, 你是, 他是. »)
   - Proposé : « Il ne change jamais : 我是, 你是, 王丽是… » (en idem)
   - Pourquoi : 他 n’est pas dans le vocabulaire de l’unité ni glosé (SPEC : seulement les caractères autorisés) ; un débutant ne sait pas le lire.

7. **dialogue.glosses[也].note** — nit
   - Actuel : « Toujours avant le verbe ou l’adjectif : 我也很高兴, 我也是学生. »
   - Proposé : « Juste après le sujet, avant le verbe, 很 ou 不 : 我也很高兴, 我也是学生. »
   - Pourquoi : dans 我也很高兴, 也 n’est pas devant l’adjectif mais devant 很 ; la formulation de i19 (« juste après le sujet, avant 很 ») est plus juste, autant aligner la glose.

8. **dialogue.glosses[不是].lemma** — nit
   - Actuel : `lemma: "是"`
   - Proposé : `lemma: "不是"` (ou garder 是 si le lexique ne prévoit pas de lemme composé)
   - Pourquoi : la glose porte sur la négation (sens « ne pas être », note sur 不) ; rattacher au lemme 是 seul la confond avec la glose de 是. À trancher selon l’usage du champ `lemma` dans l’app.

9. **items[i11].explain** — nit
   - Actuel : « Fǎguó (France) commence par un 3e ton ; Zhōngguó (Chine) par un 1er ton. »
   - Proposé : « Fǎguó (France) commence par un 3e ton ; Zhōngguó (Chine) par un 1er ton. Pas de 吗 à la fin : ce n’est pas une question. »
   - Pourquoi : l’option c (你是法国人吗？) n’est pas couverte par l’explication. En : « No 吗 at the end: it isn't a question. »

## Points vérifiés sans remarque (pour l’arbitre)

- d1–d9 et c1–c7 : texte, pinyin, traductions fr/en justes et naturels ; accords au féminin pour Wang Li (chinoise, étudiante, ravie) corrects.
- Gloses 你好 (ní hǎo + 好 = 女 + 子), 国 (玉 dans 囗), 中 (trait qui coupe une boîte), 名字 (字 au ton neutre), 哪 vs 那 : exactes.
- i05, i06, i07, i13, i14, i15, i17–i22 : une seule réponse correcte, distracteurs vraiment faux.
- i08, i09, i10 : aucun autre ordre correct ; `accept: []` est juste.
- i03, i04, i16 : paires univoques.

## Doutes

- d3 / c3 « nǎ guó rén » : à l’oral, beaucoup de natifs disent « něi guó rén » ; l’écriture nǎ est celle des manuels, je ne la change pas.
- « Zhōngguó rén », « Fǎguó rén » : la norme orthographique (GB/T 16159) colle « Zhōngguórén » ; les manuels séparent souvent. Choix de convention, pas une faute.
- 认识你很高兴 vs 很高兴认识你 : les deux sont naturels ; le second est un peu plus fréquent aujourd’hui à l’oral, pas de changement demandé.

## Décompte

- error : 0
- improvement : 3 (1, 2, 3)
- nit : 6 (4, 5, 6, 7, 8, 9)
- Éléments distincts signalés : 9 (situation, i02 prompt, i02 explain, résumé ligne 2, résumé ligne 3, glose 是, glose 也, glose 不是, i11 explain)
