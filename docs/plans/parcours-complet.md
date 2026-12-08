# Plan — du vrai débutant au bilingue : jalons J1 à J5

Date : 2026-12-08. Statut : **J1 (pilote chinois) en cours**, J2 à J5 sont la feuille de route convenue.
Les jalons « J » de ce document n'ont rien à voir avec la phase J (révision du vocabulaire) de
[learning-paths.md](learning-paths.md).

## 1. Objectif et constat

Objectif du propriétaire : n'importe quel utilisateur, à n'importe quel niveau, dans n'importe quelle langue,
peut progresser jusqu'au bilinguisme.

Constat du 2026-12-08 :

- Le parcours débutant guidé (10 unités de situation + 1 bilan A1, `src/lib/units/{it,ru}`, schéma
  `src/lib/schemas/unit.ts`, routage `src/lib/units/path.ts`, audio Azure dans `public/unit-audio/`) n'existe
  qu'en italien et en russe, au niveau A1.
- Le chinois n'a que 18 points de grammaire A1–B1 (`src/lib/grammar/courses/zh.ts`), une banque de test de
  niveau non relue et des contenus authentiques : **rien pour apprendre le pinyin, les tons ou les caractères**.
  Un vrai débutant (le propriétaire écrit « chong wen » pour *zhōngwén* : zh/ch et les tons ne sont pas acquis)
  n'a aucune porte d'entrée.
- Le bilan A1 est seulement affiché : il ne fait pas monter de niveau.

Contraintes : budget API à l'usage ≤ 10 €/mois (Haiku 5.5 à l'exécution, Batch autorisé, tokens journalisés) ;
pas de relecteur humain : tout contenu passe deux relectures `relecteur-natif` indépendantes puis
`arbitre-relecture` (statut « relu par IA ») ; on ne pose jamais `reviewedOn` / `checkedOn` humains.
On construit sur l'ancienne application (`src/`, pas `apps/web`). Écrans aérés, une action principale.

## 2. Feuille de route

| Jalon | Contenu | Condition de passage |
|---|---|---|
| **J1** — pilote chinois | Module pinyin et tons ; stratégie caractères ; unités zh A1 01 et 02 écrites par **deux méthodes** (à la main / Haiku 5.5 en Batch) ; mesures | Méthode d'écriture choisie sur des chiffres (coût, taux de rejet des relecteurs, rappel à 3 jours) |
| **J2** — fin du A1 chinois | Unités 03 à 10 avec la méthode retenue ; **bilan qui fait vraiment monter le niveau** (réussite → objectif passe à A2) | Bilan zh réussi par le propriétaire |
| **J3** — A1 des autres langues | Une **ossature commune par niveau** (situations, fonctions, grammaire visée) adaptée à chaque langue ; modules d'écriture manquants (pinyin → cantonais/japonais kanji…) | Les 19 langues ont un A1 guidé |
| **J4** — A2, B1, B2 | Même ossature, niveau par niveau ; bilans de passage | Bilans B2 |
| **J5** — immersion guidée au-delà de B2 | Contenus authentiques accompagnés (missions, production corrigée, conversation) ; **formulation honnête** dans l'interface : l'application seule ne rend pas bilingue, elle organise la pratique | — |

Décision de méthode (avocat du diable, 2026-12-08) : ne pas s'engager d'emblée sur ~850 unités écrites à la
main (coût en tokens du forfait Pro, format non éprouvé). J1 compare deux méthodes d'écriture avant de passer
à l'échelle.

## 3. Conception de J1

### 3.1 Module « pinyin et tons »

**Pourquoi pas le module alphabet tel quel.** Le schéma alphabet (`src/lib/schemas/alphabet.ts`) enseigne des
*lettres* (un graphème chacune, « zh » n'en est pas un) avec des exercices lettre → lecture latine. Le pinyin
*est* déjà en lettres latines : la difficulté est d'**entendre** et de **produire** les sons et les tons. Les
exercices doivent donc partir de l'audio. On garde tout le reste du modèle alphabet :

- **Données** : `src/lib/pinyin/zh.ts` (cours curé, versionné), schéma `src/lib/schemas/pinyin.ts`, logique
  pure `src/lib/domain/pinyin.ts` (tons ↔ chiffres, sandhi, génération des exercices, test). Registre par langue
  (`PINYIN_COURSES`) : aucune langue codée en dur.
- **Cartes de Leitner** : un groupe réussi (≥ 60 %) devient une carte dans la table existante `alphabet_cards`.
  Les identifiants de groupe suivent la convention `zh-alphabet-<n>`, déjà acceptée par la contrainte SQL :
  **aucune migration**.
- **Test « tu lis déjà ? »** : comme pour les alphabets, un test de 90 % marque tous les groupes comme connus.
- **Écrans** : `/pinyin` (liste des groupes, une action principale), `/pinyin/[langue]/[groupe]` (fiche + exercices),
  `/pinyin/[langue]/test`. Le parcours (mission du jour, accueil) envoie un débutant A1 en chinois vers ce
  module avant l'unité 1, comme il envoie un débutant en russe vers l'alphabet.

Groupes (ordre d'enseignement) :

1. Les quatre tons (+ ton neutre) sur *ma*, *ba*, *yi*…
2. Initiales simples ; aspirées / non aspirées (b/p, d/t, g/k).
3. Finales simples et nasales (a o e i u ü, ai ei ao ou, an en ang eng ong, er).
4. j q x et la règle du ü caché (*ju* = jü).
5. **zh ch sh r contre z c s** (le point faible du propriétaire : *zhōng* ≠ *chōng* ≠ *zōng*).
6. Finales en i- et u- (ia ie iao iu ian in iang ing iong ; ua uo uai ui uan un uang).
7. Sandhi : 3e ton + 3e ton (*nǐ hǎo* se dit *ní hǎo*), 不 (*bú shì*), 一 (*yí gè*, *yì tiān*).
8. Lire des mots en pinyin (mots des unités 1 et 2).

Exercices générés (pas écrits à la main, même graine = même série) :

- **écouter → choisir le ton** (sur une syllabe, ou sur une syllabe d'un mot pour le sandhi) ;
- **écouter → choisir la syllabe** parmi des paires minimales (*zhi / zi / ji*, *zhōng / chōng / zōng*) ;
- **lire le pinyin** : un mot écrit en pinyin, trois enregistrements, choisir celui qui correspond.

**Audio.** Le parcours produit déjà son audio avec les voix neuronales natives d'Azure Speech (commit
`146b60d`, script `units:audio` de la réécriture). Pour les tons, `speechSynthesis` du navigateur est exclu
(voix absente ou non native sur beaucoup d'iPhone, tons faux). Le script `scripts/pinyin-audio.mts` synthétise
chaque syllabe avec la voix `zh-CN-XiaoxiaoNeural` et **impose le ton par un phonème SSML** (`sapi`, syllabe +
chiffre du ton) : une syllabe isolée a toujours le ton voulu, même si son caractère support est polyphone. Les
mots sont lus naturellement (sandhi compris). Fichiers MP3 dans `public/pinyin-audio/zh/`.

### 3.2 Stratégie pour les caractères (hanzi)

- **Reconnaître avant d'écrire.** J1 n'a aucun exercice d'écriture manuscrite ni de saisie en caractères (un
  débutant n'a pas de clavier chinois sur son téléphone) : choix, écoute, remise en ordre, appariement.
- **Pinyin affiché, puis estompé.** Un lexique curé (`src/lib/pinyin/zh-lexicon.ts`) donne le pinyin de chaque
  mot ; `pinyinOf()` (domaine pur) segmente une phrase au mot le plus long et produit le pinyin de tout texte
  chinois affiché (dialogue, phrases clés, options, tuiles). Un test bloque le build si un caractère d'une unité
  n'est pas dans le lexique. La politique d'estompage `pinyinShown(numéroUnité)` : affiché d'office dans les
  unités 1 à 3, puis masqué et révélé au toucher (bouton « Pinyin ») ; J2 l'applique.
- **Composants.** Quand c'est utile pour la mémoire, la note du mot (glose) décompose le caractère
  (好 = 女 femme + 子 enfant ; 们 = 亻 personne + 门 porte, qui donne le son).
- Le domaine reste pur : rien de React dans `src/lib/domain` ni `src/lib/schemas`.

### 3.3 Deux unités, deux méthodes

Même spécification pour les deux (situation, objectifs, vocabulaire autorisé, grammaire visée, structure du
schéma `unit.ts`, règles zh : pinyin à tons marqués, pas de saisie en caractères) :

- **Unité 01 « Saluer et se présenter »** (你好, 我叫…, 你是哪国人？, 我是法国人, 老师/学生) : écrite à la main
  dans la session Claude (Opus).
- **Unité 02 « Au café »** (我要…, 一杯咖啡/茶, 多少钱？, 谢谢, 不客气) : générée par **Haiku 5.5 via l'API
  Batch** à partir de la même spécification (script `scripts/unit-generate.mts`, tokens et coût journalisés).

Les deux passent deux relectures `relecteur-natif` indépendantes et un `arbitre-relecture`, puis sont branchées
dans `unitsFor("zh")` après le module pinyin.

### 3.4 Mesures

Pour chaque unité : tokens de la session Claude (estimation) contre tokens API et coût en €, nombre de remarques
des relecteurs et taux de rejet (part des éléments corrigés par l'arbitre), puis **rappel à 3 jours** du
propriétaire (tons + caractères des deux unités). Résultats en §4.

## 4. Mesures et recommandation (2026-12-08)

### 4.1 Coût d'écriture

| | Unité 01 — à la main (Opus, session Claude) | Unité 02 — Haiku 5.5, API Batch |
|---|---|---|
| Essais | 1 | 2 : le 1er s'arrête à `max_tokens` (32 000 tokens, presque tout en réflexion à l'effort `high`) ; le 2e (effort `medium`, plafond 64 000) réussit |
| Tokens | ≈ 13 000 en sortie (fichier de 28,5 Ko) + ≈ 60 000 à 80 000 de contexte relu (estimation : la session ne compte pas les tokens par tâche) | 2 × 17 312 en entrée, 32 000 + 35 510 en sortie (`docs/plans/unit-generation-log.jsonl`) |
| Coût | Quota du forfait Pro ; à titre de comparaison, ≈ 0,30 à 0,60 $ au tarif API d'Opus 5.5 | **0,017 €** au total (0,008 € pour l'essai raté) |
| Validité brute | Schéma, lexique et pinyin OK du premier coup | Schéma OK, aucun caractère hors liste, pinyin conforme au lexique |

### 4.2 Relecture (deux passes `relecteur-natif` + `arbitre-relecture`)

| | Unité 01 | Unité 02 |
|---|---|---|
| Éléments relisibles (répliques, gloses, phrases clés, items, tours, grammaire) | 77 | 68 |
| Remarques (A + B) | 15 (9 + 6) | 29 (16 + 13) |
| dont erreurs | 0 | 1, vue par les deux passes (« sí = quatre » au lieu de sì) |
| Retenues par l'arbitre | 13 | 27 |
| Éléments modifiés | 8 (**10 %**) | 21 (**31 %**) |
| Nature | clarté des notes, formulations | une erreur de fait, une invraisemblance de situation (la serveuse nomme Wang Li), grammaire incomplète (两/二, 还是 sans 吗), explications qui n'écartent pas tous les distracteurs, gloses manquantes |

Le module pinyin (écrit à la main) : 17 remarques, 0 erreur, 13 éléments modifiés (surtout des précisions de phonétique pour francophones : e non arrondi, b/d/g contre p/t/k français).

Le vrai coût, dans les deux méthodes, est la relecture : environ 270 000 tokens de sous-agents par unité (2 passes + arbitre), sur le quota du forfait.

### 4.3 Audio

Azure Speech, voix `zh-CN-XiaoxiaoNeural` / `zh-CN-YunxiNeural`, ton imposé par phonème SSML pour les syllabes isolées : 141 clips pour le module, 27 et 26 pour les unités (offre gratuite F0). Contrôle automatique de la hauteur (autocorrélation) : les 33 syllabes au 1er ton ont une hauteur médiane de 266 à 320 Hz, les 23 au 3e ton de 200 à 231 Hz (bas, comme il se doit) ; 2e ton montant et 4e ton descendant reconnus sur toutes les syllabes. Seul cas douteux : `gu1`, plat avec une petite chute en fin de clip.

### 4.4 Rappel à 3 jours (propriétaire, premier apprenant)

Test de 20 questions publié en artefact privé « Rappel chinois J+3 » (10 mots à l'écoute → pinyin avec tons, dont zhōngwén / chōngwén / zōngwén ; 10 caractères sans pinyin → sens). À faire **le 2026-12-11 ou après, sans réviser**, après avoir fait le module pinyin et les deux unités. Résultat à reporter ici : *en attente*.

### 4.5 Recommandation pour J2

**Passer à l'échelle avec la méthode B** (Haiku 5.5 en Batch, à partir de la spec commune et d'une unité exemplaire écrite à la main), pour trois raisons : coût d'écriture négligeable (≈ 0,01 € l'unité contre plusieurs dizaines de milliers de tokens du forfait), sortie directement valide (schéma, vocabulaire, pinyin), et des défauts **que la relecture attrape** (l'unique erreur a été vue par les deux passes). En contrepartie, l'unité générée demande trois fois plus de corrections : la double relecture + arbitre reste **obligatoire** et c'est elle qui coûte.

Conditions pour J2 :

1. Garder l'effort `medium` et un plafond de 64 000 tokens (l'effort `high` a épuisé 32 000 tokens en réflexion).
2. Ajouter à la spec les défauts vus en 02 : la grammaire doit nommer les pièges (两/二, 还是 sans 吗), chaque explication doit écarter tous les distracteurs, un personnage ne connaît que ce qu'on lui a dit, chaque mot nouveau a sa glose.
3. Décision à prendre avant J2 : faire tourner aussi les relectures par l'API (Batch, Sonnet ou Opus) plutôt que par des sous-agents de session, pour ne plus consommer le quota du forfait ; coût estimé de l'ordre de 0,1 à 0,5 € par unité, hors budget d'exécution de 10 €/mois.
4. Confirmer avec le rappel à 3 jours que les deux unités se retiennent aussi bien ; si l'unité 02 est nettement moins bien retenue, revoir la méthode avant d'écrire les unités 03 à 10.
