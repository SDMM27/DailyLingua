# Relecture module pinyin et tons — chinois (zh) — passe B

Fichier : src/lib/pinyin/zh.ts · Date : 2026-12-08 · Relecteur : agent relecteur-natif (claude-opus-5-5)

## Synthèse

Relu : 106 syllabes porteuses, 41 mots (dont 9 entrées sandhi), 8 groupes (notes, contrastes, astuces).
Tous les caractères porteurs ont bien la lecture et le ton indiqués (vérifiés un par un : 麻 má, 拔 bá, 姨 yí, 踏 tà, 铺 pù, 喇 lǎ, 萌 méng, 疵 cī, 宗 zōng, 慌 huāng, etc.). Le pinyin et les traductions des mots sont justes. Les 9 entrées sandhi ont le bon index et le bon ton (你好, 很好, 可以 → 2 ; 不是, 不要 → bú ; 不好 → bù ; 一个 → yí ; 一天, 一杯 → yì). Les paires de contraste sont pertinentes.

8 remarques : 0 erreur, 5 améliorations, 3 détails (nit). 8 éléments distincts signalés.

## Remarques

1. **groups[zh-alphabet-3].notes[e].fr** — amélioration
   - Actuel : « Ni « é » ni « e » : un « eu » de « peur » dit au fond de la gorge, bouche peu ouverte. »
   - Proposé : « Ni « é » ni « eu » : dis « o », puis étire les lèvres comme pour sourire sans bouger la langue. Le son vient du fond de la bouche, lèvres non arrondies. »
   - Pourquoi : le e du pinyin [ɤ] est une voyelle d’arrière **non arrondie**. Le « eu » de « peur » est une voyelle d’avant arrondie : en suivant la note, l’apprenant arrondit les lèvres et produit le mauvais son. De plus, « ni « e » » puis « un « eu » » se contredisent, puisque le e français se prononce justement « eu ».

2. **groups[zh-alphabet-3].notes[u / ü].fr** — amélioration
   - Actuel : « u se dit « ou » (wǔ). ü se dit comme le « u » français (yú) : un son que les Français ont déjà. »
   - Proposé : « u se dit « ou » (wǔ). ü se dit comme le « u » français : un son que tu as déjà. Après y, on l’écrit sans points : yú (鱼) se dit « yu » à la française, pas « you ». »
   - Pourquoi : l’exemple yú montre un u sans tréma et rien n’explique qu’il se lit ü. Le piège n’est expliqué qu’au groupe 4, pour j, q, x. Un francophone qui vient de lire « u = ou » lira yú « you ».

3. **groups[zh-alphabet-2].notes[b d g].fr** — amélioration
   - Actuel : « Pas de vibration de la gorge : ils sonnent presque comme p, t, k en français, mais sans aucun souffle. »
   - Proposé : « Pas de vibration de la gorge : ils sonnent presque comme p, t, k en français, qui n’ont pas de souffle non plus. »
   - Pourquoi : « mais » laisse croire que les p, t, k français ont un souffle. En réalité, ils sont déjà non aspirés, et c’est justement ce qui en fait un bon repère pour b, d, g.

4. **groups[zh-alphabet-5].notes[zh].fr** — amélioration
   - Actuel : « … zhōng (中) n’est pas « chong ». »
   - Proposé : « … zhōng (中) n’est pas chōng (avec souffle). »
   - Pourquoi : entre guillemets français, « chong » se lit [ʃɔ̃]. La confusion visée oppose zh et le ch aspiré du pinyin : il faut l’écrire en pinyin, comme dans le summary et le tip du groupe.

5. **groups[zh-alphabet-7].notes[3e ton dans une phrase].fr** — amélioration
   - Actuel : « Devant un autre ton, le 3e ton ne remonte pas : on dit seulement la partie basse. »
   - Proposé : « Devant un 1er, un 2e, un 4e ton ou un ton neutre, le 3e ton ne remonte pas : on dit seulement la partie basse (hěn gāo, nǐ ne). »
   - Pourquoi : « un autre ton » peut se lire « un autre ton quelconque », 3e ton compris, ce qui contredit la note 3e + 3e juste au-dessus.

6. **groups[zh-alphabet-7].notes[一 yī].fr** — amélioration
   - Actuel : « Seul ou en fin de mot : yī. Devant un 4e ton : yí (yí gè). Devant les autres tons : yì (yì tiān, yì bēi). »
   - Proposé : « Seul, en fin de mot ou quand on compte (un, deux, trois ; le premier) : yī. Devant un 4e ton : yí (yí gè). Devant les autres tons : yì (yì tiān, yì bēi). »
   - Pourquoi : les nombres et les ordinaux gardent yī même devant un 4e ton : 一月 yī yuè, 第一 dì yī. Sans cette précision, l’apprenant dira « yí yuè » dès que les dates arriveront.

7. **groups[zh-alphabet-2].notes[h].fr** — nit
   - Actuel : « Un « h » raclé au fond de la gorge, comme la jota espagnole, en plus doux. »
   - Proposé : « Un « h » frotté au fond de la bouche (contre le palais mou), comme la jota espagnole, en plus doux. »
   - Pourquoi : le h mandarin [x] est vélaire. « Gorge » et « raclé » orientent vers un r français raclé ou un son pharyngal.

8. **groups[zh-alphabet-6].notes[iu ui un].fr** — nit
   - Actuel : « … un = « ouen ». »
   - Proposé : « … un = « ouen » (dùn), mais après j, q, x, y, un se dit « un » avec le u français : jūn, yún. »
   - Pourquoi : la règle est vraie pour dun, lun, kun, mais fausse pour jun, qun, xun, yun, que l’apprenant croisera tôt (云 yún). Elle prolonge naturellement la note ju, qu, xu du groupe 4.

## Doutes

- words[yige].pinyin « yí gè » : les dictionnaires (Xiandai Hanyu cidian) et de nombreux manuels écrivent « yí ge », 个 étant souvent neutre. « yí gè » reste défendable, puisque le sandhi suit le ton de base 4. À l’arbitre de choisir selon la convention du projet.
- syllables[ci1] avec le porteur 疵 cī : la lecture est exacte, mais le caractère est rare. Sans conséquence s’il ne sert qu’à forcer la synthèse vocale ; si le porteur s’affiche, 呲 cī n’est pas meilleur, donc on peut garder 疵.
- notes[z c s] « z = « dz » sans souffle » : comme b/p, z est sourd ([ts] non aspiré) ; « dz » est l’approximation courante pour un francophone, cohérente avec j = « dj ». Je la garde.
- words[qing].translation « s’il vous plaît, je vous en prie » : correct pour 请 en formule (请坐, 请进). On pourrait ajouter « inviter », mais ce n’est pas nécessaire au niveau visé.
