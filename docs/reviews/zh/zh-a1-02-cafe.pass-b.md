# Relecture unité — chinois (zh) — passe B

Fichier : `src/lib/units/zh/02-cafe.ts` · Date : 2026-12-08 · Relecteur : agent relecteur-natif (claude-opus-5-5)

## Synthèse

Unité saine dans l’ensemble : chinois correct et naturel, pinyin juste partout (tons, espacement, yì bēi, bú kèqi, sandhi du 3e ton non écrit), une seule bonne réponse par QCM, `audioText` des deux `listen_mcq` égal à une option, pas d’item `type`/`cloze`, vocabulaire conforme à la spec. Points vérifiés sans remarque : i01, i02, i03, i04, i05, i06, i07, i08, i10, i11, i12, i14, i15, i17, i18, i19, i20, i22, leçons (22 items répartis 2/2/3/12/3), test (10 ids existants, passScore 8).

Une erreur factuelle (i13), puis surtout des améliorations pédagogiques sur le résumé de grammaire et la vraisemblance de la conversation.

## Remarques

### 1. i13.explain — error
- Actuel : « sh : langue recourbée. s seul donne sí (quatre), et x donne xí. » / en « s alone gives sí (four), and x gives xí. »
- Proposé : fr « sh : langue recourbée vers le palais. s (langue contre les dents) donnerait sí, et x (langue contre les dents du bas, lèvres étirées) donnerait xí. Attention à ne pas confondre 十 shí (dix) et 四 sì (quatre). » / en « sh: tongue curled back towards the palate. s (tongue against the teeth) would give sí, and x (tongue behind the lower teeth, lips spread) would give xí. Don’t confuse 十 shí (ten) with 四 sì (four). »
- Pourquoi : « quatre » se dit sì (4e ton), pas sí : l’explication enseigne un ton faux. La confusion shí/sì est justement le piège classique, autant la nommer correctement. x n’était pas décrit.

### 2. conversation.turns[2] (c3) + items i21.prompt — improvement
- Actuel : c3 « 好的。王丽要什么？ » (« D’accord. Et pour Wang Li, qu’est-ce qu’elle veut ? »)
- Proposé : c3 text « 好的。还要什么？ », transliteration « Hǎo de. Hái yào shénme? », translation fr « D’accord. Et avec ça ? », en « Alright. Anything else? » ; i21.prompt fr « Elle te demande si tu veux autre chose. Tu commandes pour Wang Li : », en « She asks if you want anything else. You order for Wang Li: ».
- Pourquoi : la serveuse ne connaît pas le nom de Wang Li ; dans le dialogue, c’est Martin qui le dit (d2). « 还要什么？ » est la question réelle d’un comptoir pékinois. Le caractère 还 est déjà dans 还是 (règle « caractères autorisés »), mais ce sens (« encore, en plus ») est nouveau : ajouter une petite note si on retient la proposition. Alternative minimale si on refuse 还 : « 好的。王丽呢？ » ne règle pas le problème du nom ; garder alors c3 et accepter l’invraisemblance.

### 3. grammar.summary (ligne 2, fr et en) — improvement
- Actuel : « Devant un classificateur comme 杯, on dit 两 et non 二 : 两杯咖啡 (deux cafés). »
- Proposé : fr « Devant un classificateur comme 杯, on dit 两 et non 二 : 两杯咖啡 (deux cafés). Mais dans un nombre comme 二十 (vingt), on garde 二 : 二十块. » / en « Before a measure word like 杯, say 两 and not 二: 两杯咖啡 (two coffees). But inside a number like 二十 (twenty), keep 二: 二十块. »
- Pourquoi : le prix de l’unité est 二十块, avec 二 juste devant… un classificateur (après 十). Sans cette précision, l’apprenant croit voir une contradiction avec la règle, ou fabrique « 两十块 ».

### 4. grammar.summary (ligne 3, fr et en) — improvement
- Actuel : « Pour demander « A ou B ? », on dit A 还是 B？ : 咖啡还是茶？ (café ou thé ?) »
- Proposé : fr « Pour demander « A ou B ? », on dit A 还是 B？ : 你要咖啡还是茶？ (Tu veux du café ou du thé ?). 还是 suffit à faire la question : pas de 吗. » / en « To ask "A or B?", say A 还是 B？: 你要咖啡还是茶？ (Do you want coffee or tea?). 还是 is enough to make the question: no 吗. »
- Pourquoi : le vrai piège pour un francophone est d’ajouter 吗 à une question en 还是 (c’est le distracteur b de i06, que le résumé n’explique pas). La phrase complète montre aussi la place de 还是 dans une vraie question. (还是 ne s’emploie que dans une question ; 或者 étant hors vocabulaire, inutile de le citer à ce stade.)

### 5. dialogue.lines d1, conversation c1, keyPhrases k2, i03, i09 — improvement
- Actuel : « 请问你要什么？ »
- Proposé : « 请问你要喝什么？ » (transliteration « Qǐngwèn nǐ yào hē shénme? », fr « Qu’est-ce que vous prenez comme boisson ? », en « What would you like to drink? ») ; i09 tokens `["什么", "喝", "要", "请问", "你"]`, answer « 请问 你 要 喝 什么 » ; ajouter une gloss 喝 (hē — boire, isNew: true).
- Pourquoi : dans un café, la serveuse dit naturellement « 要喝什么？ » ; 喝 est dans le vocabulaire autorisé de la spec mais n’apparaît nulle part dans l’unité. « 请问你要什么？ » reste correct : c’est une amélioration, pas une faute.

### 6. i16.explain — improvement
- Actuel : « 咖啡 (kāfēi) : tu entends le mot café. 一 se prononce yì devant le 1er ton de 杯. »
- Proposé : fr « Tu entends 我 (wǒ) au début, 咖啡 (kāfēi) et pas de 吗 à la fin : 我要一杯咖啡。 » / en « You hear 我 (wǒ) at the start, 咖啡 (kāfēi), and no 吗 at the end: 我要一杯咖啡。 »
- Pourquoi : l’option c (你要一杯咖啡吗？) contient aussi 咖啡 ; l’explication actuelle ne dit pas ce qui l’exclut.

### 7. i21.explain — improvement
- Actuel : « Pour Wang Li : 王丽要一杯茶. Devant 杯, on ne dit pas 二 : ici un seul thé, donc 一杯茶. »
- Proposé : fr « Pour Wang Li : 王丽要一杯茶。 Un seul thé, donc 一杯. 二杯 est doublement faux : ce serait deux thés, et « deux » devant 杯 se dit 两 (两杯). » / en « For Wang Li: 王丽要一杯茶. Only one tea, so 一杯. 二杯 is wrong twice: it would mean two teas, and "two" before 杯 is 两 (两杯). »
- Pourquoi : la formulation actuelle mêle les deux raisons dans un raisonnement bancal (« on ne dit pas 二 : ici un seul thé »). La version fr met aussi un point français après une phrase chinoise.

### 8. dialogue.glosses — improvement
- Actuel : aucune gloss pour 服务员 (affiché comme nom du locuteur) ni pour 水 (option de i01).
- Proposé : ajouter `{ form: "服务员", lemma: "服务员", meaning: { fr: "serveur, serveuse", en: "waiter, waitress" }, note: { fr: "fúwùyuán : mot à mot « personne qui fait le service ».", en: "fúwùyuán: literally \"service person\"." }, isNew: true }` ; pour 水, soit une gloss (« shuǐ — eau »), soit remplacer l’option c de i01 par « 两杯咖啡 ».
- Pourquoi : la spec impose une gloss pour tout mot nouveau ; 服务员 est visible à chaque réplique, et 水 apparaît sans aucune aide.

### 9. dialogue.glosses[欢迎光临].note — nit
- Actuel : « Mot à mot « accueillir, venir honorer ». » / en « Literally "welcome, come and honour us". »
- Proposé : fr « Mot à mot « (nous) accueillons (votre) honorable venue ». On le dit au client qui entre. » / en « Literally "(we) welcome (your) honourable presence". Said to a customer who comes in. »
- Pourquoi : 光临 est un verbe honorifique « honorer de sa présence » ; « venir honorer » est un contresens léger.

### 10. dialogue.glosses[咖啡].note — nit
- Actuel : « Mot emprunté à l’anglais (coffee) : kāfēi. »
- Proposé : fr « Emprunt d’après le son, comme « café » en français : kāfēi. » / en « A sound loan, like "coffee" in English: kāfēi. »
- Pourquoi : l’origine exacte (anglais, français, malais…) est discutée ; inutile d’affirmer, et le rapprochement avec « café » parle plus au francophone.

### 11. dialogue.glosses[一杯].note — nit
- Actuel : « 一 se lit yì devant un 1er ton : yì bēi. »
- Proposé : « 一 se lit yì devant les 1er, 2e et 3e tons (yì bēi), et yí devant un 4e ton. »
- Pourquoi : la formulation actuelle laisse croire que la règle ne vaut que devant le 1er ton.

### 12. d1, c1, k2, i03 — traduction française — nit
- Actuel : « Qu’est-ce que vous voulez ? »
- Proposé : « Qu’est-ce que je vous sers ? » (ou « Vous prenez quoi ? »)
- Pourquoi : dans la bouche d’une serveuse, « Qu’est-ce que vous voulez ? » sonne sec en français, alors que 请问 adoucit la question chinoise. (Sans objet si la remarque 5 est retenue.)

### 13. d5, c5, i02, i17 — vraisemblance du prix — nit
- Actuel : un café + un thé = 二十块.
- Proposé : garder, ou passer à 五十块 si 五 + 十 suffisent (« Wǔshí kuài », « Cinquante yuans »), en adaptant les distracteurs (十五块, 五块).
- Pourquoi : dans un café de Pékin, un café seul coûte souvent 25 à 35 yuans ; 20 yuans pour deux boissons correspond à une chaîne bon marché. Acceptable, mais 五十块 est plus réaliste et reste dans le vocabulaire.

## Doutes

- 你 vs 您 : une serveuse pékinoise dirait volontiers 您 à un client ; 你 reste courant dans les chaînes jeunes (Luckin, Manner). 您 n’est pas dans le vocabulaire autorisé : je ne le signale pas comme faute.
- duōshao (ton neutre) vs duōshǎo : la notation neutre suit le dictionnaire (现代汉语词典) ; beaucoup de locuteurs prononcent un 3e ton plein. Le distracteur de i15 ne joue pas sur ce point, donc pas d’ambiguïté.
- Remarque 2 : utiliser 还 seul (sens « encore ») respecte la lettre de la spec (caractère autorisé) mais pas forcément son esprit (mot nouveau) ; à trancher par l’arbitre.

## Décompte

- error : 1
- improvement : 7
- nit : 5
- Total : 13 remarques, portant sur 16 éléments distincts : d1, d5, c1, c3, c5, k2, i01, i02, i03, i09, i13, i16, i17, i21, grammar.summary, dialogue.glosses.
