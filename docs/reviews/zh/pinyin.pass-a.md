# Relecture pinyin et tons — zh — passe A

Fichier : src/lib/pinyin/zh.ts · Date : 2026-12-08 · Relecteur : agent relecteur-natif (claude-opus-5-5)

## Synthèse

Module juste dans l’ensemble. Relus : 101 syllabes (caractère porteur), 41 mots, 8 groupes (37 notes, 8 astuces, 30 jeux de contraste, listes `tones` et `words`).

- **Caractères porteurs** : les 101 ont bien la lecture annoncée (au moins une lecture standard). Aucun faux porteur. 疵 cī est rare mais correct.
- **Contrastes** : tous les jeux sont au même ton, comme l’exige le schéma, et opposent de vraies paires minimales.
- **Mots** : pinyin, tons neutres (mā ma, xiè xie, míng zi, xué sheng, duō shao, bú kè qi) et traductions justes.
- **Sandhi** : index et tons corrects : nǐ hǎo, hěn hǎo, kě yǐ → 2e ton sur la syllabe 0 ; bú shì, bú yào, yí gè → 2 ; bù hǎo, yì tiān, yì bēi → 4.
- **Phonétique** : globalement exacte pour un francophone. Trois explications méritent d’être précisées (b d g, e, un). Aucune erreur bloquante.

## Remarques

1. **groups[zh-alphabet-2].notes[« b d g »].fr** — amélioration
   - Actuel : « Pas de vibration de la gorge : ils sonnent presque comme p, t, k en français, mais sans aucun souffle. »
   - Proposé : « Pas de vibration de la gorge et pas de souffle : ce sont presque les p, t, k du français (« papa », « tata »), qui n’ont déjà pas de souffle. »
   - Pourquoi : le « mais » laisse croire que les p, t, k français sont aspirés. Ils ne le sont pas, et c’est précisément l’atout du francophone : son p français ≈ b chinois.

2. **groups[zh-alphabet-3].notes[« e »].fr** — amélioration
   - Actuel : « Ni « é » ni « e » : un « eu » de « peur » dit au fond de la gorge, bouche peu ouverte. »
   - Proposé : « Ni « é » ni « e » : un « eu » dit au fond de la gorge, mais lèvres détendues, pas arrondies (comme un « o » sans arrondir). »
   - Pourquoi : le e pinyin [ɤ] est **non arrondi**. Or le « eu » de « peur » est arrondi et antérieur : un francophone qui suit la consigne arrondit les lèvres, ce qui est l’erreur la plus fréquente sur 饿 è, 喝 hē, 哥 gē.

3. **groups[zh-alphabet-6].notes[« iu ui un »].fr** — amélioration
   - Actuel : « Des formes abrégées : iu = « iou » (liù), ui = « ouei » (guì), un = « ouen ». »
   - Proposé : « Des formes abrégées : iu = « iou » (liù), ui = « ouei » (guì), un = « ouen » (dūn), mais après j, q, x, y, un = ün (jūn). »
   - Pourquoi : la règle du ü caché (groupe 4) s’applique aussi à un. Sans cette précision, jūn et yún seront lus « djouen », « youen ».

4. **groups[zh-alphabet-7].notes[« 一 yī »].fr** — nit
   - Actuel : « Seul ou en fin de mot : yī. Devant un 4e ton : yí (yí gè). Devant les autres tons : yì (yì tiān, yì bēi). On écrit le ton entendu. »
   - Proposé : « Seul, en fin de mot ou pour compter (dates, numéros) : yī. Devant un 4e ton : yí (yí gè). Devant les autres tons : yì (yì tiān, yì bēi). On écrit le ton entendu. »
   - Pourquoi : les nombres et les ordinaux (一月, 第一, 十一) gardent yī même au milieu d’un mot, et l’apprenant les croisera dès les premières unités.

5. **groups[zh-alphabet-7].notes[« 3e + 3e »].examples** — nit
   - Actuel : `["hao3"]`
   - Proposé : `[]`, ou garder `["hao3"]` en sachant que c’est un simple rappel du 3e ton.
   - Pourquoi : le clip joue hǎo seul, donc sans changement de ton : il n’illustre pas la règle. Les mots nihao et henhao du même groupe le font.

6. **groups[zh-alphabet-5].notes[« sh »].fr** — nit
   - Actuel : « Proche du « ch » français, langue recourbée. »
   - Proposé : « Proche du « ch » français, mais langue recourbée et lèvres non arrondies. »
   - Pourquoi : le « ch » français s’accompagne d’un arrondi des lèvres, absent en mandarin. Même remarque, moins importante, pour zh et ch.

7. **groups[zh-alphabet-3].notes[« ai ei ao ou »].fr** — nit
   - Actuel : « … ao = « ao » glissé, … »
   - Proposé : « … ao = « a » qui glisse vers « o » (« aô »), … »
   - Pourquoi : « ao » glissé ne dit rien à un francophone, pour qui « ao » se lit souvent « o » (Saône, paon) ; la formule de ou, juste après, est plus parlante.

8. **words[buyao].translation** — nit
   - Actuel : « ne pas vouloir »
   - Proposé : « ne pas vouloir ; ne… pas ! (défense) »
   - Pourquoi : 不要 + verbe (« 不要说 ! ») est l’emploi le plus fréquent ; l’apprenant le rencontrera vite.

9. **words[yitian].translation** — nit
   - Actuel : « un jour »
   - Proposé : « un jour, une journée »
   - Pourquoi : 一天 désigne surtout une durée (« une journée », « par jour »). « un jour » seul évoque « un jour, je… », qui se dit plutôt 有一天.

## Points vérifiés sans remarque (pour l’arbitre)

- Tons (groupe 1), aspiration p t k, f m n l, h, -n / -ng, ong, er, j q x, ju qu xu, zh ch r, z c s, voyelle « bourdonnée » de zhi…si, ian = « iène », w y, uo uai uan, sandhi du 3e ton et de 不 : explications exactes.
- Résumés et astuces : justes ; les textes français respectent le tutoiement et la typographie.

## Doutes

- La séparation des syllabes par une espace (« mā ma », « fǎ guó rén ») est imposée par le schéma. Elle diffère de l’orthographe standard (māma, Fǎguórén), mais elle est cohérente dans le module ; pas de changement demandé.
- 一个 : « yí gè » est la notation des manuels ; à l’oral, 个 est le plus souvent atone (yí ge). La règle de sandhi reste juste, car elle se fonde sur le ton d’origine.
- La note sur zh (« un « dj » sans souffle ») suggère une consonne voisée, alors que zh est sourd non aspiré. C’est une approximation pédagogique courante et acceptable pour un débutant.

## Décompte

- error : 0
- improvement : 3 (1, 2, 3)
- nit : 6 (4, 5, 6, 7, 8, 9)
- Éléments distincts signalés : 9 (notes b d g, e, iu ui un, 一 yī, 3e + 3e examples, sh, ai ei ao ou ; mots buyao, yitian)
