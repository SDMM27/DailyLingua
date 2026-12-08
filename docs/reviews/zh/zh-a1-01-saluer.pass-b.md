# Relecture unité — chinois (zh) — passe B

Fichier : src/lib/units/zh/01-saluer.ts · Date : 2026-12-08 · Relecteur : agent relecteur-natif (claude-opus-5-5)

## Synthèse

Relu : 9 répliques du dialogue, 8 phrases clés, 24 gloses, résumé de grammaire (fr/en), 22 items, leçons, test, 7 tours de conversation.
Le chinois est naturel et correct partout (mandarin standard, caractères simplifiés) ; le pinyin est juste (bú shì, tons neutres de míngzi, xuésheng, rènshi ; sandhi du 3e ton non écrit). Chaque QCM n’a qu’une bonne réponse ; les items `order` n’admettent pas d’autre ordre correct.

6 remarques : 0 erreur, 2 améliorations, 4 détails (nit). 6 éléments distincts signalés.

## Remarques

1. **glosses[也].note** — amélioration
   - Actuel : « Toujours avant le verbe ou l’adjectif : 我也很高兴, 我也是学生. » / en « Always before the verb or adjective: … »
   - Proposé : « Juste après le sujet, avant le verbe ou 很 : 我也很高兴, 我也是学生. » / en « Right after the subject, before the verb or 很: 我也很高兴, 我也是学生. »
   - Pourquoi : « avant l’adjectif » pousse à écrire 我很也高兴 (le 也 collé à l’adjectif), qui est justement le distracteur de i19. 也 est un adverbe : il se place avant 很, pas directement devant l’adjectif. Il faut aussi rester cohérent avec l’explication de i19, qui est juste.

2. **glosses[中国].note** — amélioration
   - Actuel : « … zhōng, sans souffle : pas « chong ». » / en « … not "chong". »
   - Proposé : « … zhōng, sans souffle : pas chōng (avec souffle). » / en « … zhōng, unaspirated: not chōng (aspirated). »
   - Pourquoi : entre guillemets, un francophone lit « chong » à la française, donc [ʃ]. Ce n’est pas la confusion visée, qui porte sur le ch aspiré du pinyin. Écrire le pinyin avec son ton, comme dans i13, lève l’ambiguïté.

3. **glosses[是].note** — nit
   - Actuel : « Il ne change jamais : 我是, 你是, 他是. »
   - Proposé : « Il ne change jamais : 我是, 你是, 王丽是… » (ou glose 他 tā « il, lui » si le vocabulaire de l’unité le permet)
   - Pourquoi : 他 n’est ni glosé ni dans le vocabulaire de l’unité. Le vrai débutant ne peut ni le lire ni le prononcer.

4. **glosses[不是].lemma** — nit
   - Actuel : `lemma: "是"`
   - Proposé : `lemma: "不是"` (ou une glose séparée pour 不 bù « ne… pas »)
   - Pourquoi : la forme 不是 a pour sens « ne pas être ». Le lemme 是 fait que 不 n’a nulle part de sens propre, alors que le résumé de grammaire en parle (« mets 不 devant »). À vérifier selon l’usage du lemme dans l’app.

5. **grammar.summary.fr[2]** (et en[2]) — nit
   - Actuel : « Devant un adjectif, pas de 是 : on met 很 : 我很高兴。= Je suis content. » / en « Before an adjective, no 是: use 很: 我很高兴。= I'm happy. »
   - Proposé : « Devant un adjectif, pas de 是 ; on met 很 : 我很高兴。= Je suis content. » / en « Before an adjective, no 是; use 很: 我很高兴。= I'm happy. »
   - Pourquoi : deux deux-points de suite rendent la phrase difficile à lire.

6. **i02.prompt.fr** — nit
   - Actuel : « Que fait Martin ? »
   - Proposé : « Que fait Martin dans la vie ? » (en : « What does Martin do for a living? »)
   - Pourquoi : sans précision, « Que fait Martin ? » se comprend d’abord comme « Qu’est-ce qu’il est en train de faire ? ». La question porte sur son métier.

## Points vérifiés sans remarque

- Dialogue d1–d9 : enchaînement naturel ; 对 répond bien à une question en 吗 ; les traductions sont fidèles (accords en genre corrects : chinoise, étudiante, ravie).
- Gloses : décompositions justes (好 = 女 + 子, 国 = 囗 + 玉, 你 avec 亻, 叫 avec 口), 哪/那 bien distingués, 名字 avec ton neutre.
- i05–i07, i13–i15, i17–i22 : une seule option défendable. Les distracteurs sont bien faux (是不, 我是高兴, 我很也高兴, 我是不学生).
- i08–i10 : aucun autre ordre acceptable ; les distracteurs (你, 吗) restent hors réponse.
- i11 / i12 : les options se distinguent bien à l’oreille ; l’explication sur les tons de Fǎguó et Zhōngguó est exacte.

## Doutes

- Découpage du pinyin : « Fǎguó rén », « Zhōngguó rén ». La norme GB/T 16159 et les dictionnaires écrivent Fǎguórén et Zhōngguórén en un mot, mais beaucoup de manuels séparent comme ici. Le choix est acceptable ; à harmoniser avec le module pinyin (« fǎ guó rén », syllabe par syllabe).
- 认识你很高兴 est correct. 很高兴认识你 est un peu plus courant à l’oral, mais il n’y a pas lieu de changer.
- glosses[再见].note : « Mot à mot : « se revoir » ». Au sens strict, c’est « encore + voir ». La formulation actuelle reste acceptable.
