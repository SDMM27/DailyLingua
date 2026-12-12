# Relecture unité — chinois (zh) — passe A

Fichier : `src/lib/units/zh/02-cafe.ts` · Date : 2026-12-08 · Relecteur : agent relecteur-natif (claude-opus-5-5)

## Synthèse

Unité globalement saine : chinois correct et naturel pour un A1, pinyin juste partout (yì bēi, bú kèqi, xièxie, duōshao, hǎo de ; sandhi du 3e ton non écrit), un seul `audioText` par `listen_mcq` qui correspond à la bonne option, chaque QCM a une seule bonne réponse, la répartition des 22 items et la spec sont respectées (pas de `type`/`cloze`, 4 items de lecture pinyin, 2 d’écoute). Une erreur factuelle (i13), et surtout des manques pédagogiques : le piège 二十 / 两 n’est pas expliqué alors que 二十块 est au cœur de l’unité, 还是 « seulement en question » n’est pas dit, et ni 两 ni 还是 n’apparaissent dans le dialogue.

16 remarques sur 14 éléments distincts : 1 error, 7 improvement, 8 nit.

## Remarques

### 1. dialogue.lines[d1].translation.fr (et k2, i03, c1) — nit
- Actuel : « Bienvenue ! Qu’est-ce que vous voulez ? »
- Proposé : « Bienvenue ! Qu’est-ce que vous prenez ? »
- Pourquoi : dans la bouche d’une serveuse, « Qu’est-ce que vous voulez ? » sonne sec en français ; « Qu’est-ce que vous prenez ? » est la formule naturelle au café. Garder la même traduction dans k2, i03 (pair 2) et c1. (`en` « What would you like? » est bon.)

### 2. dialogue.lines[d5] (+ keyPhrases k7, glosses) — improvement
- Actuel : `text: "二十块。"`, `transliteration: "Èrshí kuài."`, fr « Vingt yuans. »
- Proposé : `text: "两杯，二十块。"`, `transliteration: "Liǎng bēi, èrshí kuài."`, fr « Les deux, ça fait vingt yuans. », en « That’s twenty yuan for the two. » ; ajouter une glose `{ form: "两杯", lemma: "两", meaning: { fr: "deux (verres, tasses)", en: "two (cups)" }, note: { fr: "Devant 杯, deux se dit 两 (liǎng), pas 二. Mais vingt reste 二十.", en: "Before 杯, two is 两 (liǎng), not 二. But twenty stays 二十." }, isNew: true }`.
- Pourquoi : le point de grammaire de l’unité (两 devant un classificateur) n’apparaît jamais dans le dialogue ni dans la conversation, seulement dans le résumé et i05. « 两杯，二十块 » est une annonce de prix tout à fait naturelle et met côte à côte 两 et 二十, exactement le contraste à faire voir. k7 peut rester « 二十块。 » ou devenir la ligne entière.

### 3. dialogue.glosses[一杯].note — nit
- Actuel : « 杯 se met entre le nombre et la boisson. 一 se lit yì devant un 1er ton : yì bēi. »
- Proposé : « 杯 se met entre le nombre et la boisson. 一 se lit yì devant les tons 1, 2 et 3 (yì bēi), et yí devant un 4e ton. »
- Pourquoi : la formulation actuelle peut laisser croire que yì est réservé au 1er ton ; la règle complète tient en une ligne et servira dès les unités suivantes (一个 yí ge). Idem en anglais.

### 4. dialogue.glosses[咖啡].note — nit
- Actuel : « Mot emprunté à l’anglais (coffee) : kāfēi. »
- Proposé : « Mot emprunté (comme « café ») : on l’écrit avec des caractères choisis pour leur son, kāfēi. »
- Pourquoi : l’origine exacte de l’emprunt (anglais, français, autre langue européenne) n’est pas tranchée ; pour un francophone, le rapprochement avec « café » est plus parlant et l’idée d’emprunt phonétique est plus utile que l’étymologie.

### 5. dialogue.speakers[fuwuyuan] / glosses — nit
- Actuel : 服务员 apparaît comme nom de locuteur, sans glose.
- Proposé : ajouter `{ form: "服务员", lemma: "服务员", meaning: { fr: "serveur, serveuse", en: "waiter, waitress" }, note: null, isNew: true }` si l’interface affiche le nom du locuteur en caractères.
- Pourquoi : la spec demande une glose pour chaque mot nouveau ; 服务员 est dans le vocabulaire de l’unité et visible à chaque réplique.

### 6. grammar.summary.fr[0] (et en[0]) — improvement
- Actuel : « Nombre + 杯 + boisson : 一杯咖啡 (un café), 一杯茶 (un thé). 杯 se met entre le nombre et la boisson. »
- Proposé : « En chinois, entre un nombre et un nom, il faut un classificateur. Pour les boissons, c’est 杯 (tasse, verre) : 一杯咖啡 (un café), 一杯茶 (un thé). On ne dit jamais 一咖啡. »
- Pourquoi : la ligne 2 parle de « classificateur » sans l’avoir défini, et le vrai piège pour un francophone (le classificateur est obligatoire, « un café » ≠ 一咖啡) n’est pas nommé alors que i05 (option c 两咖啡) le teste. EN : « In Chinese, a number needs a measure word before the noun. For drinks it is 杯 (cup, glass): 一杯咖啡 (a coffee), 一杯茶 (a tea). Never 一咖啡. »

### 7. grammar.summary.fr[1] (et en[1]) — improvement
- Actuel : « Devant un classificateur comme 杯, on dit 两 et non 二 : 两杯咖啡 (deux cafés). »
- Proposé : « Devant un classificateur comme 杯, « deux » se dit 两 (liǎng) et non 二 : 两杯咖啡 (deux cafés). Mais pour compter, et dans les nombres comme 二十 (vingt), on garde 二 : 二十块. »
- Pourquoi : l’unité fait entendre et lire 二十块 partout ; sans cette précision, l’apprenant qui vient d’apprendre « 两 et non 二 » croit voir une contradiction (ou dira 两十). EN : « Before a measure word like 杯, "two" is 两 (liǎng), not 二: 两杯咖啡 (two coffees). But in counting and in numbers like 二十 (twenty), keep 二: 二十块. »

### 8. grammar.summary.fr[2] (et en[2]) + items[i06].explain — improvement
- Actuel (résumé) : « Pour demander « A ou B ? », on dit A 还是 B？ : 咖啡还是茶？ (café ou thé ?) » ; (i06) « 还是 relie les deux choix : A 还是 B ? »
- Proposé (résumé) : « Pour demander « A ou B ? », on dit A 还是 B？ : 你要咖啡还是茶？ (Tu veux du café ou du thé ?) 还是 ne s’emploie que dans une question, et cette question n’a pas de 吗. » ; (i06) « 还是 se place entre les deux choix : A 还是 B ? La question est déjà posée par 还是 : on n’ajoute pas 吗. »
- Pourquoi : 还是 = « ou » uniquement en question (en affirmation on dit 或者, à voir plus tard) ; c’est la différence clé avec le « ou » français. Le distracteur b de i06 (咖啡吗还是茶) teste précisément l’ajout de 吗, mais l’explication ne dit pas pourquoi c’est faux. EN résumé : « … 你要咖啡还是茶？ (Do you want coffee or tea?) 还是 is only used in questions, and such a question takes no 吗. » ; EN i06 : « 还是 goes between the two choices: A 还是 B? 还是 already makes it a question, so no 吗. »

### 9. grammar.summary.fr[2] — exemple — nit
- Actuel : « 咖啡还是茶？ (café ou thé ?) »
- Proposé : « 你要咖啡还是茶？ (Tu veux du café ou du thé ?) » (déjà inclus dans la remarque 8)
- Pourquoi : la forme elliptique se dit à l’oral, mais une phrase complète montre où se place la structure (sujet + 要 + A 还是 B).

### 10. items[i11] — nit
- Actuel : tokens « 谢谢 », « 好的 », distracteur « 不客气 ».
- Proposé : garder, ou remplacer par un ordre plus formateur, p. ex. « Remets dans l’ordre : « Tu veux un café ou un thé ? » » — tokens `["还是", "茶", "你", "咖啡", "要"]`, distractors `["吗"]`, answer `"你 要 咖啡 还是 茶"`, accept `[]`.
- Pourquoi : deux jetons dans l’ordre de la consigne, c’est un exercice sans enjeu ; 还是 n’est par ailleurs pratiqué qu’une fois (i06).

### 11. items[i13].explain — error
- Actuel : « sh : langue recourbée. s seul donne sí (quatre), et x donne xí. » / en « s alone gives sí (four), and x gives xí. »
- Proposé : fr « sh : langue recourbée vers l’arrière. s (langue contre les dents) donnerait sí, et x (langue à plat, lèvres étirées) donnerait xí : aucun des deux n’est 十. » ; en « sh: tongue curled back. s (tongue against the teeth) would give sí, and x (tongue flat, lips spread) would give xí: neither is 十. »
- Pourquoi : « quatre » se dit 四 sì (4e ton), pas sí : l’explication est fausse et apprend un mauvais ton. 四 n’est d’ailleurs pas au programme de l’unité.

### 12. items[i14].options[b] — nit
- Actuel : « zá »
- Proposé : « zhá »
- Pourquoi : la spec vise les sons confusables zh/ch/z ; zh vs ch (non aspiré vs aspiré, même position de langue) est la confusion la plus fréquente pour 茶 ; c (cá) couvre déjà la série dentale. Adapter l’explication : « zh : langue recourbée, sans souffle. »

### 13. items[i15].explain — nit
- Actuel : « … qiān (1er ton) = mille (千). … »
- Proposé : « qián (2e ton) = l’argent ; avec le 1er ton (qiān), c’est un autre mot. Dans duōshao, shao est au ton neutre. »
- Pourquoi : 千 n’est pas dans le vocabulaire autorisé ; inutile de l’introduire ici. Idem en anglais.

### 14. items[i16].explain — improvement
- Actuel : « 咖啡 (kāfēi) : tu entends le mot café. 一 se prononce yì devant le 1er ton de 杯. »
- Proposé : « Tu entends 我 (wǒ) au début et pas de 吗 à la fin : c’est « je voudrais », pas une question. Et 咖啡 (kāfēi), pas 茶 (chá). » ; en « You hear 我 (wǒ) at the start and no 吗 at the end: it is "I’d like", not a question. And 咖啡 (kāfēi), not 茶 (chá). »
- Pourquoi : l’option c (你要一杯咖啡吗？) contient aussi 咖啡 ; l’explication actuelle n’aide pas à l’écarter.

### 15. items[i21].explain — improvement
- Actuel : « Pour Wang Li : 王丽要一杯茶. Devant 杯, on ne dit pas 二 : ici un seul thé, donc 一杯茶. »
- Proposé : « Wang Li prend un seul thé : 王丽要一杯茶。 二杯 est doublement faux : ce n’est pas la quantité, et devant 杯 « deux » se dit 两. 我要一杯茶 parlerait de toi. » ; en « Wang Li has one tea: 王丽要一杯茶。 二杯 is wrong twice: wrong number, and before 杯 "two" is 两. 我要一杯茶 would be about you. »
- Pourquoi : l’explication actuelle mêle deux idées et laisse entendre qu’on dirait 二 pour plusieurs ; elle ignore l’option c. Le point final ASCII après les caractères (« 一杯茶. ») devient 。.

### 16. conversation.turns[c3] (+ items[i21].prompt) — improvement
- Actuel : `text: "好的。王丽要什么？"`, `transliteration: "Hǎo de. Wáng Lì yào shénme?"`, fr « D’accord. Et pour Wang Li, qu’est-ce qu’elle veut ? » ; i21 prompt « Elle demande ce que Wang Li veut. Tu réponds : »
- Proposé : `text: "好的。还要什么？"`, `transliteration: "Hǎo de. Hái yào shénme?"`, fr « D’accord. Et avec ceci ? », en « Alright. Anything else? » ; i21 prompt fr « Elle demande si tu veux autre chose. Tu commandes un thé pour Wang Li : », en « She asks if you want anything else. You order a tea for Wang Li: ».
- Pourquoi : une serveuse ne connaît pas le nom de l’amie du client ; « 王丽要什么？ » n’est pas plausible tant que Martin ne l’a pas nommée. « 还要什么？ » est la relance naturelle au comptoir ; 还 est déjà vu dans 还是 (à gloser : 还 hái — encore, en plus).

## Doutes

- **你 / 您** : au comptoir à Pékin, le personnel dit plutôt 您 (« 请问您要点什么？ / 您喝点什么？ »). 您 et 点 ne sont pas au vocabulaire autorisé ; 你 reste acceptable dans un café jeune et décontracté. À introduire dans une unité ultérieure.
- **请问你要什么？** : correct et courant ; « 请问你要喝什么？ » (喝 est autorisé et non utilisé) serait un peu plus typé « café ». Changement facultatif, avec cascade sur k2, i03, i09 (ajouter le jeton 喝), c1.
- **Prix** : 20 yuans pour un café et un thé est bas mais plausible (chaînes type Luckin, petits cafés) ; dans un café de quartier ou un Starbucks, ce serait plutôt 50–60 yuans. Sans gravité pour un A1.
- **i19 / i22, option 再见** : en sortant, on peut dire 再见 après avoir remercié ; mais la question porte sur la réponse à 谢谢 (i19) et le remerciement (i22), donc 不客气 et 谢谢 restent les seules réponses défendables.
- **Note 茶** : la partie basse de 茶 est 朩 et non exactement 木 ; la décomposition « 人 entre 艹 et 木 » est la mnémotechnique classique, acceptable pour un débutant.
- **Absence de 还是 dans le dialogue** : si la remarque 16 n’est pas retenue, on peut aussi faire dire à la serveuse en c3 « 王丽要咖啡还是茶？ » une fois que Martin l’a nommée ; à arbitrer selon la place disponible.

## Totaux

- error : 1
- improvement : 7
- nit : 8
- Éléments distincts signalés : 14 (d1, d5, glose 一杯, glose 咖啡, locuteur 服务员, grammar.summary, i06, i11, i13, i14, i15, i16, i21, c3)
