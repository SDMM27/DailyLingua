# Conception — une mission qui fait progresser chaque jour, sur les quatre compétences

Date : 2026-12-16. Base : l'application actuelle (`src/`, branches `main` / `dev`), pas la refonte en monorepo (branches `refonte/*` inactives depuis mi-novembre).

## 1. Intention

Constat de l'utilisateur (russe, niveau B2) : il a lu un court article, écrit son texte, et sa mission était finie en 5 minutes. Il est resté sur sa faim. Ce qui l'a fait progresser dans la vraie vie : **produire pour de vrai et se tromper** (à l'écrit et à l'oral), et **baigner dans la langue** tous les jours (films, vidéos, musique).

Ce que l'app doit faire : guider chaque utilisateur pour qu'il progresse chaque jour. La mission remplit le temps qu'il a choisi avec un vrai travail, dosé selon son niveau, qui couvre lire, écouter, écrire et parler. Elle n'est finie que quand ce travail est fait.

Pourquoi la mission est trop légère aujourd'hui (`src/lib/generation/plan-activities.ts`) :
- le temps qui dépasse les plafonds (écrire : 15 min, dire : 10 min) est laissé non planifié ;
- la longueur demandée (`productionTargetLength`) ne dépend que des minutes, à 8–12 mots par minute quel que soit le niveau : « 25–35 mots » pour 3 minutes, même en B2 ;
- les questions de compréhension portent sur l'accroche, pas sur le contenu (seules les métadonnées sont stockées, pour des raisons de licence) ;
- la révision du vocabulaire (`/vocabulaire`) est hors mission, et ses premières boîtes passent par des cartes auto-évaluées (`flip`) ou par la traduction vers le français (`translate`) ;
- l'oral (« écrire puis dire ») n'a aucun retour sur ce qui est vraiment dit.

## 2. Buts, non-buts, anti-buts

**Buts**
- Une mission qui occupe le budget du jour de la langue avec du travail utile, dosé selon le niveau.
- Un quiz de vocabulaire quotidien dans la mission : chaque mot est retrouvé et **tapé en entier**, sans proposition.
- Une production orale enregistrée, transcrite et corrigée (voie « B »).
- Après la mission, un bloc « Pour aller plus loin » : d'autres contenus du niveau, des révisions, et une suggestion de musique dans les styles choisis.

**Non-buts**
- Conversation orale en direct avec une IA (voie « C ») : réservée à une éventuelle offre payante future, hors de ce chantier.
- Espace en quatre onglets par langue (Lire / Écouter / Écrire / Parler) : écarté, il range sans régler la dose.
- Paroles de chansons (droits d'auteur) ; exercices sur la musique.
- Reprise de la refonte en monorepo.

**Anti-buts** (échec même si ça marche techniquement)
- Une mission plus longue mais remplie de travail facile (cases à cocher, questions triviales, relectures passives).
- Un quiz à choix multiples ou avec indices.
- Garder la voix de l'utilisateur sur nos serveurs, ou l'envoyer à un tiers sans son accord explicite.
- Des chansons inventées par une IA (titres inexistants).

**Réussite** : pour un B2 en russe avec 30 minutes, la mission prend environ 30 minutes de vrai travail : quiz tapé, contenu, production longue et corrigée, à l'écrit ou à l'oral selon le jour.

## 3. Approches envisagées

1. **Refaire d'abord la mission en blocs, puis brancher le reste** — retenue par l'utilisateur le 2026-12-16. Dès la première livraison, la mission n'est plus finie en 5 minutes ; le premier lot touche au cœur de la génération, donc demande une revue poussée.
2. Ajouter les fonctions une par une sur la mission actuelle : livraisons plus petites, mais mission mal dosée jusqu'au bout, et le planificateur serait à refaire de toute façon.
3. Un espace en quatre onglets par langue : range l'existant sans régler la dose ni la progression.

Oral : voie B (enregistrement → transcription → correction) retenue ; voie C (conversation en direct) réservée à une offre payante future. Musique : immersion libre hors mission, validée par l'utilisateur.

## 4. Découpage en lots (dans cet ordre)

### Lot 1 — Mission en blocs, à la mesure du niveau, avec le quiz tapé

Une session de langue devient une suite de blocs qui remplit `minutes` :

```
1. Quiz de vocabulaire tapé   — mots dus de la langue, aucune proposition
2. Contenu                     — lire / regarder / écouter (existant)
3. Compréhension               — questions (existant)
4. Production                  — écrire, ou dire (lot 3), longueur selon le niveau
```

Règles :
- **Plus de temps laissé vide.** Le temps restant, après les plafonds, va d'abord à la production (plafond relevé selon le niveau), puis au quiz.
- **Longueur selon le niveau.** `productionTargetLength` prend le niveau de production (`productionLevel`) en plus des minutes : un rythme d'écriture et une longueur minimale par niveau CECR. Ordre de grandeur visé : environ 150 mots à l'écrit en B2. *Valeurs exactes : appel du constructeur, à justifier (descripteurs CECR de production écrite).* Le prompt de génération et le modèle de repli reçoivent cette longueur ; consigne exigeante au niveau B2 et au-dessus (argumenter, nuancer, réagir au contenu).
- **Quiz tapé.** Mots dus de la langue (`dueToday`), modes tapés seulement, en allant vers la langue étudiée : `produce` (traduction → mot), `listen` (si une voix locale existe), `cloze` (si l'exemple contient le mot). Jamais `flip`, jamais `translate` dans la mission. Correction et notes : celles de `/vocabulaire` (normalisation, « presque » = Difficile). Nombre de mots : selon les minutes du bloc et le nombre de mots dus. Le bloc est fait quand chaque mot a reçu une réponse.
- **Pas assez de mots dus** (nouvel utilisateur, liste vide) : le bloc est complété par des expressions des missions précédentes pas encore apprises ; s'il n'y en a toujours pas, il disparaît et son temps va à la production. *Appel du constructeur si une autre source de mots s'avère plus simple.*
- **Mission finie** = tous les blocs faits (inchangé dans le principe : chaque activité se coche).
- Les révisions faites dans la mission comptent comme les autres (journal `vocabulary_reviews`, série de jours, mesure de rétention par mode).

Points ouverts pour le constructeur :
- Type d'activité du quiz : un nouveau type (par exemple `recall`) demande une migration de la contrainte `mission_activities.kind` ; réutiliser `vocabulary` (aujourd'hui « expressions à retenir ») est possible mais ambigu. Proposition : nouveau type, avec migration.
- Les missions déjà enregistrées restent lisibles.

### Lot 2 — « Pour aller plus loin » et musique

- Sur l'écran de mission, une fois la mission finie (et accessible avant, plus discret) : d'autres contenus de la langue au niveau de l'utilisateur (la même sélection que `/lire`), les révisions encore dues, et la musique du jour. Rien n'y est compté comme activité de mission.
- **Musique** (décidé le 2026-12-17) : l'utilisateur choisit ses styles une fois, **dans la carte musique** du bloc (pas dans la page des préférences, pour ne pas réécrire la fonction `save_preferences`), une liste commune à toutes les langues, modifiable à tout moment. Chaque jour, par langue, une **playlist d'une dizaine de chansons** du style du jour, composée par l'app et jouée dans l'app (lecteur YouTube existant, liste de vidéos passée au lecteur, sans compte), la première étant la « chanson du jour ». Tirage déterministe (graine `langue:jour`). Un style vide pour une langue cède la place à un autre style choisi, puis à n'importe quel style de la langue. Pas de paroles, pas de niveau CECR. YouTube seulement : Spotify ne peut pas être vérifié sans compte développeur.
- **Catalogue maison**, dans le code : par langue × style, des chansons (artiste, titre, identifiant de la vidéo officielle). Un script de curation, avec une clé d'API YouTube Data créée par l'utilisateur (`YOUTUBE_API_KEY` dans `.env.local`, jamais commitée), transforme « artiste – titre » en vidéo officielle (chaîne de l'artiste, « - Topic », VEVO ou label) et vérifie qu'elle peut s'intégrer. Un script de contrôle, sans clé (oEmbed), vérifie que chaque vidéo existe et s'intègre toujours. Jamais d'identifiant non vérifié. Démarrage modeste : 5 styles × environ 8 chansons, d'abord pour les langues de l'utilisateur, puis les autres au rythme du quota gratuit (environ 100 recherches par jour) ; langues sans catalogue : la carte musique ne s'affiche pas.
- Confidentialité : comme pour YouTube, rien n'est chargé chez un tiers avant le clic.

### Lot 3 — Oral enregistré et corrigé (voie B) — niveau Sensible

- Le jour « parler », la production devient : s'enregistrer (durée selon le niveau, 1 à 3 minutes), puis recevoir la transcription corrigée.
- Enregistrement dans la PWA (`MediaRecorder`), réécoute locale de son enregistrement. Envoi au serveur, transcription par un service tiers, **audio supprimé dès la transcription** ; seul le texte est gardé.
- Correction : la correction écrite existante (`requestWritingFeedback`), qui accepte de nouveau un texte issu de l'oral, avec la consigne de registre parlé déjà écrite pour `spoken`. La version du natif peut être lue par la voix de l'appareil (existant).
- Accord explicite au premier enregistrement ; politique de confidentialité mise à jour (sous-traitant, finalité, durée).
- Plafond par jour (nombre d'enregistrements et durée), pour maîtriser le coût.
- Repli : sans micro, sans accord, quota atteint ou service indisponible → « écrire puis dire » actuel.
- Fournisseur de transcription (décidé le 2026-12-17, à la demande de l'utilisateur qui a délégué le choix) : **AssemblyAI**, point d'accès européen (`api.eu.assemblyai.com`, données gardées dans l'UE), transcription supprimée par l'API juste après lecture. Raisons : le moins cher (≈ 0,0025 $/min), données en Europe, suppression à la demande, modèle acoustique moins enclin qu'un modèle de langage à « corriger » les fautes de l'apprenant. Risque restant : qu'il normalise quand même certaines fautes ; à vérifier sur la voix de l'utilisateur avant la fusion. Clé `ASSEMBLYAI_API_KEY`, créée par l'utilisateur.
- Ce lot touche aux données personnelles et ajoute un fournisseur : revue Sensible et validation de l'utilisateur avant la fusion. Prototype d'enregistrement à tester sur l'iPhone de l'utilisateur avant de construire le reste.

## 5. Contraintes

- Règles du projet : mobile d'abord, `src/lib/domain` et `src/lib/schemas` sans import Next.js/React, données lues par `getRepository()`, aucune langue codée en dur (registre `languages.ts`), `npm run check` et `npm run build` avant de finir.
- Textes d'interface en français.
- Les contenus restent des métadonnées et des liens (licences).
- Chaque lot est livré séparément (branche, PR vers `dev`).

## 6. Décisions de détail (appels de conception, à contester si besoin)

Issues de la relecture du 2026-12-16 :

1. **Mots du quiz.** La mission fixe à sa génération le *nombre* de mots visé ; les mots sont pris parmi ceux qui sont dus au moment où l'utilisateur ouvre le bloc. Le bloc est fait quand ce nombre de réponses est atteint (ou quand il ne reste plus de mot dû). Une fois fait, il le reste, même si les dates de révision ont avancé.
2. **Une réponse = un essai tapé.** Un mot faux est montré avec la bonne réponse, puis représenté une fois à la fin du quiz, sans que cela conditionne la fin du bloc.
3. **Migration additive.** Le nouveau type d'activité s'ajoute à la contrainte ; les missions existantes s'affichent et se terminent comme avant ; la mission déjà générée du jour n'est pas régénérée.
4. **Révision complète.** Une réponse du quiz est une vraie révision (boîte avancée ou reculée, journal `vocabulary_reviews` avec son mode). Le mot n'est donc plus dû sur `/vocabulaire` le même jour.
5. **Plafonds par niveau.** Les longueurs de production ont un plafond par niveau, même avec un gros budget (pas de 400 mots demandés à un A1). Le temps qui reste au-delà de tous les plafonds va au quiz, puis peut rester libre : « Pour aller plus loin » (lot 2) prend le relais.
6. **Styles musicaux.** Une liste de styles commune à toutes les langues, enregistrée avec les préférences (colonne de profil, migration additive).
7. **Audio sans stockage.** L'enregistrement est envoyé à une route serveur qui le transmet au service de transcription, sans l'écrire ni sur disque ni dans un stockage. Ordre de grandeur : 3 minutes compressées font de l'ordre de 1 à 2 Mo, sous la limite de 4,5 Mo par requête des fonctions Vercel.
8. **Jours « parler ».** L'alternance actuelle (`chooseProductionMode`) est gardée. Jusqu'au lot 3, ces jours restent en « écrire puis dire » ; le lot 3 les remplace par l'enregistrement.

## 7. Laissé au constructeur

Valeurs numériques (rythmes, longueurs, nombre de mots du quiz), détail de l'interface des blocs, nom du nouveau type d'activité, format du catalogue musical, choix du fournisseur de transcription (lot 3) — chacun justifié dans la PR.
