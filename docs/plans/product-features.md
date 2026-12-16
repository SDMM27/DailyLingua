# Plan de fonctionnalités — six idées

Statut : **en cours**. Phase A (teaser et accès sans compte) implémentée le 2026-10-19, en attente de validation : page `/decouvrir`, comptes anonymes Supabase, essai de 3 jours de mission puis compte requis (`/creer-mon-compte`), nettoyage automatique des invités inactifs depuis 30 jours. Durcissement anti-abus ajouté le 2026-10-19 (voir « Phase A — protection contre les créations en masse » plus bas). À faire avant publication : activer les connexions anonymes (*Anonymous sign-ins*) dans le projet Supabase hébergé, puis la protection CAPTCHA (étapes plus bas). Phase 1 (C, tests de niveau) implémentée le 2026-10-19, en attente de validation : banques de 60 questions pour les 19 langues, blocs de 5 questions par niveau (30 au plus), tirage aléatoire équilibré entre compétences, plus de variante courant / pro. Reste à faire avant publication : relecture native des banques.

Lot 1 de « Mission qui fait progresser chaque jour » implémenté le 2026-12-16, en attente de validation : conception dans `docs/superpowers/specs/2026-12-16-mission-quatre-competences-design.md`, plan dans `docs/superpowers/plans/2026-12-16-lot-1-mission-en-blocs.md`. La production a une longueur et une durée selon le niveau (environ 150 mots en B2, consigne argumentée à partir de B2) ; la mission s'ouvre par un quiz de vocabulaire tapé (nouveau type d'activité `recall`, migration `20261216000100_activity_kind_recall.sql`). À faire avant publication : appliquer la migration sur le projet hébergé (`supabase db push`), contrôle visuel du quiz sur iPhone. Lots suivants : « Pour aller plus loin » et musique, puis oral enregistré et corrigé.

Phase 3 (D, revue des productions) implémentée le 2026-10-20, en attente de validation : conception ci-dessous (« Phase D — conception retenue »). Bouton « À réviser » sur `/productions` seulement (pas sur l'écran mission). À faire : `npm run feedback:eval` (nouvelle version du prompt), contrôle visuel de `/productions` sur iPhone. Bug de la phase A trouvé en chemin et corrigé : `list_due_mission_users` lisait `auth.users` sans en avoir le droit quand `service_role` l'appelait (tâche horaire des missions en échec) ; elle s'exécute désormais avec les droits de son propriétaire (migration `20261020000200_list_due_users_definer.sql`), et le test pgTAP l'appelle en `service_role`.

Phase 4 (B, vocabulaire personnel) implémentée et validée le 2026-10-20 : conception ci-dessous (« Phase B — conception retenue »). À faire avant publication : appliquer la migration `20261020000300_vocabulary_lists.sql` sur le projet Supabase hébergé (`supabase db push`), vérifier avec une vraie clé `ANTHROPIC_API_KEY` la traduction automatique d'une liste réelle (qualité, mots marqués « incertain »), contrôle visuel de `/vocabulaire` (listes, import) sur iPhone. Précisions d'implémentation : quand une ligne du collage contient plusieurs sortes de séparateurs, la première trouvée dans l'ordre tabulation, `;`, `=`, tiret entouré d'espaces la découpe (un collage de tableur garde donc ses colonnes) ; le reste de la ligne après le deuxième séparateur est l'exemple. L'import ignore sans erreur un mot déjà présent, y compris si un autre import l'a ajouté entre-temps (insertion sans effet en cas de conflit).

Phase 5 (F, regarder / écouter) implémentée le 2026-10-20, en attente de validation : conception ci-dessous (« Phase F — conception retenue »). Cette phase couvre YouTube ; les podcasts lus dans l'app (fichier audio du flux) et les sites d'information viendront ensuite. 73 chaînes pour les 19 langues, de A1 à C1 : chaînes pour apprenants et chaînes de natifs (radiotélévisions publiques, vulgarisation, documentaires). Une vidéo reste proposée 180 jours (`maxAgeDays`, 45 jours pour les articles). Le niveau est celui de la chaîne, sauf quand le titre de la vidéo l'indique (`levelRules`). Chaînes écartées et raisons dans le commentaire du catalogue. Ajout du 2026-10-20 (décision de l'utilisateur : viser tous les niveaux, A1 à C2, dans chaque langue) : pour A1–A2, sont aussi acceptées les chaînes qui expliquent en français, les contenus jeunesse dans la langue, et en dernier recours les chaînes qui expliquent en anglais (seulement pour une case sans autre option). Un niveau C2 est ajouté (débats, entretiens longs, conférences, satire). Étiquettes « Expliqué en français / en anglais » et « Jeunesse », lues dans le catalogue côté serveur (`instructionLanguage`, `audience`). Les directs (« 🔴 », « LIVE », « 24/7 ») sont écartés ; `titleFilter` garde seulement les vidéos utiles d'une chaîne mixte. `npm run content:coverage` affiche la matrice langues × niveaux (catalogue et base). Couverture : 111 cases sur 114 ; restent vides ukrainien C2, arabe B1, chinois C2. À relire : le choix éditorial de quelques chaînes C2 (vDud pour le russe, Arab Center pour l'arabe). À faire avant publication : contrôle visuel de `/lire` et du lecteur dans une mission sur iPhone ; relire les chaînes dont les titres ou accroches sont en anglais (Real Russian Club, Swedishpod).

Phase F (suite, podcasts et sites d'information) implémentée le 2026-10-21, en attente de validation : conception ci-dessous (« Phase F (suite) »). 51 sources ajoutées (33 podcasts lisibles dans l'app, 18 sites d'information) ; chaque langue a au moins deux sites d'information et, sauf l'arabe, un podcast lisible dans l'app. France Médias Monde (RFI, MCD) écarté sur ses conditions (collecte et stockage interdits sans autorisation, fouille de textes exclue), décision de l'utilisateur du 2026-10-21. À faire avant publication : appliquer la migration `20261020000400_content_audio_url.sql` sur le projet hébergé (`supabase db push`), contrôle visuel du lecteur audio sur iPhone (lecture, écran verrouillé, vitesses), Licences relues le 2026-10-21 : KBS écarté (« 무단 전재, 재배포 및 이용(AI 학습 포함) 금지 » sur son site et ses chaînes YouTube : podcast 오늘 세계는, KBS News, KBS 다큐) ; règlement de Polskie Radio lu (usage personnel, pas de clause sur l'IA) ; Podcast Italiano et Italiano Automatico n'ont qu'une politique de confidentialité ; créateurs indépendants : flux RSS publié volontairement pour les applications de podcasts. Tous les flux du catalogue passés au crible d'une mention « pas d'IA » : seul KBS en porte une. Restent à couvrir : un podcast arabe, des sites d'information en langue simple pour 13 langues.

Phase E (audio) **reportée** le 2026-10-21, décision de l'utilisateur : pas d'enregistrement ni de transcription pour l'instant (voir « E. Enregistrement audio et revue », estimations de coût). À la place, phase G (« écrire puis dire ») : la production orale sans retour est remplacée par une production écrite pensée pour être dite, corrigée, puis dite à voix haute par l'utilisateur, seul. Conception ci-dessous (« Phase G — conception proposée »), validée le 2026-10-21 ; implémentée le même jour, en attente de validation. Ajout en cours de route : le registre peut restreindre les régions des voix de synthèse (`speechRegions`, pour le chinois : CN, TW, SG, car une voix `zh-HK` parle cantonais).

Ce plan suit la règle du projet : une phase à la fois, chacune validée avant la suivante. Chaque phase se termine par la liste des fichiers modifiés, les commandes lancées, les tests réellement exécutés et leurs résultats.

## Phase G — écrire puis dire, conception proposée

Constat : un jour sur deux et par langue, la production est orale (`chooseProductionMode`). L'utilisateur parle seul, sans enregistrement (l'écran renvoie au dictaphone du téléphone) et sans aucun retour : le retour écrit refuse les tâches orales (`not-writing`). La phase garde l'alternance, mais l'oral passe par l'écrit, donc par la correction. **Aucune migration**, aucun nouveau fournisseur, aucun coût en plus de la correction écrite existante.

1. **Nouveau mode `spoken`.** `productionModeSchema` et `productionTaskSchema.mode` deviennent `writing | spoken | speaking`. `speaking` reste lisible (missions déjà enregistrées) mais n'est plus jamais produit : `chooseProductionMode` alterne `writing` et `spoken`. L'activité garde le type `writing` (c'est une production écrite) : la case se coche comme aujourd'hui quand la correction est demandée, sans toucher à la contrainte `mission_activities.kind`. Titre : « Écrire puis dire à voix haute ». Une fonction `productionActivityKind(mode)` remplace la comparaison directe `a.kind === mode` de `planSession`.
2. **Durée et longueur.** Plafond de 10 minutes (au lieu de 8). Environ la moitié du temps sert à écrire, l'autre à dire : `productionTargetLength("spoken", m)` vaut la fourchette de mots de l'écrit pour `m / 2` minutes (« 30–50 mots » pour 8 minutes), soit à peu près une minute de parole.
3. **Génération.** Le prompt de mission décrit le mode `spoken` : ce que l'apprenant dirait dans une situation orale liée au contenu (réagir, raconter, donner son avis à quelqu'un, prendre la parole en réunion, monologue d'examen oral selon l'objectif), dans le registre **parlé** de cet objectif, en phrases faciles à dire ; les conseils (`hints_fr`) ne parlent ni d'enregistrement ni de réécoute. Nouvelle version du prompt. Le modèle de repli (`template-generator.ts`) gagne une consigne `spoken` : « En <langue>, écris ce que tu dirais à quelqu'un pour lui raconter « <titre> » et donner ton avis, puis dis-le à voix haute. »
4. **Correction.** `requestWritingFeedback` accepte `writing` et `spoken` (seul `speaking` reste refusé). La demande transmet le mode ; le prompt de correction précise que, pour un texte `spoken`, le texte est destiné à être dit : le registre attendu est celui de l'oral et `native_version` doit sonner naturel à voix haute (pas de prose écrite). Nouvelle version du prompt ; `npm run feedback:eval` gagne au moins deux cas `spoken`. Le format stocké ne change pas.
5. **Écran.** Pour `spoken`, l'en-tête indique « Écrire puis dire » (icône micro) et la zone de texte est la même que pour l'écrit. Après la correction, un bloc « À voix haute » propose trois étapes, sans rien enregistrer :
   1. lis la version du natif à voix haute, deux fois ;
   2. masque-la (bouton « Masquer ») et redis ton texte de mémoire, en reprenant les corrections ;
   3. réponds de nouveau à la consigne à voix haute, sans rien regarder.
   Sans correction (mode démo, correction indisponible ou limite atteinte), les mêmes étapes portent sur le texte de l'utilisateur. Le bouton « Écouter » lit la version du natif avec la synthèse vocale de l'appareil (`speechSynthesis`), seulement si une voix **locale** (`localService`) existe pour la langue : rien n'est envoyé à un tiers ; sinon le bouton n'apparaît pas. Les anciennes tâches `speaking` affichent « Parle à voix haute, même seul·e » à la place du renvoi au dictaphone.
6. **Données d'exemple.** Mode démo (`src/lib/data/mock`) et `supabase/seed.sql` passent à `spoken`. La page `/decouvrir` parle de « production écrite, puis à voix haute ».

Confidentialité : rien à changer (aucun audio ; la synthèse vocale, quand elle est proposée, reste sur l'appareil).

Tests : `chooseProductionMode` ne renvoie plus `speaking` ; `productionTargetLength` et `planActivities` en mode `spoken` ; la correction accepte `spoken` et refuse `speaking` ; validation d'une session générée `spoken` ; composant : bloc « À voix haute » après correction, masquage de la version du natif, bouton « Écouter » absent sans voix locale ; ancienne tâche `speaking` toujours affichée.

À faire avant publication : `npm run feedback:eval` avec une vraie clé, contrôle visuel sur iPhone (bloc « À voix haute », voix disponibles).

## Phase F (suite) — podcasts et sites d'information, conception retenue

Deux volets : écouter un podcast dans l'app, et plus de sources (podcasts, sites d'information) dans toutes les langues et à tous les niveaux.

1. **Fichier audio du flux.** L'analyseur lit `<enclosure url type length>` (RSS) et `link rel="enclosure"` (Atom). Pour une source `podcast`, l'épisode garde son adresse audio si elle est en `https`, de type `audio/*` (ou, sans type, d'extension `.mp3`, `.m4a`, `.aac`, `.ogg`, `.opus`) et sur un hôte de `audioHosts` (nouveau champ du catalogue : CDN de l'éditeur, hébergeur du podcast, redirecteur de mesure qu'il utilise). Sinon l'épisode reste proposé, en lien seulement. Les fichiers vidéo sont ignorés. Quand un épisode n'a pas de lien propre (absent, ou identique à la page d'accueil de l'émission), son adresse audio sert de lien.
2. **Stockage.** Migration : colonne `contents.audio_url` (facultative, `https` seulement). Les épisodes déjà enregistrés ne sont pas modifiés. `audioUrl` facultatif dans les schémas de contenu (liste et mission).
3. **Lecteur, chargé au clic.** Composant client `AudioPlayer` : tant que l'utilisateur n'a pas touché « Écouter ici », rien n'est demandé à l'éditeur. Ensuite, élément `<audio controls>` natif (lecture en arrière-plan et écran verrouillé sur iPhone), vitesse 0,75× / 1× / 1,25×, et message de repli si le fichier ne se lit pas (« Ouvre l'épisode chez l'éditeur »). Le lecteur apparaît dans la carte de contenu de la mission et sur `/lire` sous un podcast. La CSP n'a pas de `media-src` : rien à changer.
4. **Licence.** On fait comme une application de podcasts : le fichier est lu depuis le serveur de l'éditeur, à partir du flux qu'il publie pour cela, et n'est jamais copié. Les sources restent `all-rights-reserved` et `commercialUse: false`, sauf licence ouverte vérifiée.
5. **Sources.** Pour chacune des 19 langues : au moins un podcast lisible dans l'app, des niveaux A2 à C1 quand c'est possible (émissions pour apprenants, puis radios publiques), et au moins deux sites d'information, dont un en langue simple (A2–B1) quand il en existe un. Mêmes critères que pour YouTube (flux officiel, actif depuis moins de 21 jours, ligne éditoriale, licence vérifiée), avec raisons des exclusions dans le commentaire du catalogue.
6. **Outils.** `npm run content:coverage` affiche une matrice par type (articles, vidéos, podcasts). `npm run content:check` indique, pour un podcast, combien d'épisodes ont un fichier audio lisible.

Confidentialité : la politique explique que l'audio n'est chargé qu'au clic, directement depuis le serveur de l'éditeur ou de son hébergeur, qui reçoit alors l'adresse IP.

## Phase F — conception retenue

Constat : le schéma connaît déjà les types `video` et `podcast` (contrainte de `contents.content_type`, libellés, activité « Regarder la vidéo » du planificateur). Il manque des sources vidéo, un lecteur et un filtre par type. **Aucune migration.**

1. **Sources YouTube.** Flux Atom publics des chaînes (`https://www.youtube.com/feeds/videos.xml?channel_id=UC…`, 15 dernières vidéos, sans durée). Nouveau `itemFormat: "youtube"` dans le catalogue :
   - l'analyseur Atom lit `media:group/media:description` quand il n'y a ni `summary` ni `content` ;
   - les *Shorts* (lien `/shorts/…`) sont écartés (nouveau motif de rejet `short`) : trop courts pour une activité ; seul un lien `https://www.youtube.com/watch?v=<id>` est gardé ;
   - l'accroche ne garde que le début de la description, jusqu'à la première ligne qui contient un lien ou un séparateur (`---`, `___`) : le reste est de la promotion ;
   - durée : `defaultMinutes` de la chaîne (le flux n'en donne pas), affichée « ≈ ».
   Licence : `all-rights-reserved`, `commercialUse: false`, conditions de YouTube ; seules les métadonnées et l'accroche sont stockées, la vidéo est lue par le lecteur officiel de YouTube. Chaînes visées : celles qui apprennent la langue avec des natifs (Easy Languages par langue, DW Deutsch lernen, BBC Learning English…), une ou deux par langue quand elles existent, retenues seulement si `npm run content:check` trouve des vidéos (hors *Shorts*) de moins de 45 jours.
2. **Lecteur intégré, chargé au clic.** Fonctions pures dans `src/lib/content/youtube.ts` : identifiant d'une vidéo à partir de son lien (11 caractères `[A-Za-z0-9_-]`, `watch?v=` seulement), adresse du lecteur `https://www.youtube-nocookie.com/embed/<id>` avec `autoplay=1`, `playsinline=1`, `rel=0`, `hl=fr`, sous-titres dans la langue étudiée proposés (`cc_lang_pref=<langue>`, `cc_load_policy=1`). Composant client `YouTubePlayer` : tant que l'utilisateur n'a pas cliqué, rien n'est demandé à Google (pas de miniature, pas d'iframe) ; une façade au format 16:9 montre le bouton lecture, le titre et « Lue depuis YouTube ». Iframe avec `allow="autoplay; encrypted-media; picture-in-picture; fullscreen"` et `referrerPolicy="strict-origin-when-cross-origin"` (YouTube refuse la lecture sans référent). Le lien « Ouvrir sur YouTube » reste toujours présent (chaîne qui interdit l'intégration). La CSP n'a pas de `frame-src` : rien à changer.
   Le lecteur apparaît dans la carte de contenu de la mission et, sur `/lire`, sous une vidéo quand on touche « Regarder ici ».
3. **Écran `/lire`.** Titre « Lire, regarder, écouter ». Second filtre par type, combinable avec la langue : Tout / Lire (articles) / Regarder (vidéos) / Écouter (podcasts), `?type=article|video|podcast`. `listContents` reçoit les types en option. Les entretiens n'apparaissent que sous « Tout ».
4. **Missions.** Les nouveaux comptes ont `video` dans leurs types de contenu par défaut ; les préférences existantes ne changent pas. Les questions d'une vidéo portent sur le titre et l'accroche (pas de transcription), comme pour un podcast.

Confidentialité : la politique explique que le lecteur YouTube n'est chargé qu'au clic, depuis `youtube-nocookie.com`, et qu'à partir de là Google reçoit l'adresse IP et les données de lecture selon ses propres règles.

## Phase B — conception retenue

S'appuie sur `vocabulary_items` et la répétition espacée existantes. Pas d'import de fichier CSV (décision 1 : saisie ou collage) ; un collage depuis un tableur fonctionne (séparateur tabulation).

1. **Listes.** Table `vocabulary_lists` (nom unique par utilisateur, 1 à 80 caractères ; description facultative ≤ 300 ; langue ; `active`). `vocabulary_items.list_id` facultatif, clé étrangère composée `(list_id, user_id, language)` : un mot ne peut entrer que dans une liste du même utilisateur et de la même langue. Supprimer une liste supprime ses mots (confirmation indiquant leur nombre) ; les mots ajoutés depuis les missions n'ont pas de liste. Une liste **en pause** garde ses mots visibles mais les retire de la révision du jour et du compteur de l'accueil.
2. **Collage.** Une ligne = `mot ; traduction ; exemple` (traduction et exemple facultatifs). Séparateurs acceptés : tabulation, `;`, `=`, tiret entouré d'espaces. Lignes vides et lignes commençant par `#` ignorées. 200 mots au plus par import. Analyse pure dans `src/lib/domain/vocabulary-import.ts` : lignes en erreur signalées avec leur numéro (mot trop long, doublon dans le collage…), mots déjà présents (comparaison sans casse ni espaces superflus) décochés. Aperçu modifiable avant enregistrement : chaque mot retenu doit avoir une traduction.
3. **Traduction automatique** (Claude Haiku 5.5, effort `low`) des mots sans traduction, vers le français, affichée « à vérifier » jusqu'à modification ou validation ; rien n'est enregistré sans l'action de l'utilisateur. Limites : 50 mots par demande, 200 par jour et par utilisateur (table `vocabulary_translation_usage`, réservation atomique par `claim_vocabulary_translation`, service role seulement). Réservée aux comptes complets : un invité est invité à créer son compte (coût). Désactivable par `VOCABULARY_TRANSLATION=off`.
4. **Écran.** Section « Mes listes » sur `/vocabulaire` (nombre de mots, à revoir, Réviser, Mettre en pause, Supprimer), bouton « Importer » à côté d'« Ajouter », filtre par liste, et marque « Liste : … » sur les mots et les cartes de révision. Le formulaire d'ajout propose une liste facultative.

Confidentialité : la politique mentionne l'envoi à Anthropic des mots à traduire.

## Phase D — conception retenue

Le retour écrit (`writing_feedback`, PR #11) est fusionné : la phase s'appuie dessus. Quatre volets :

1. **Retour complet.** La correction gagne deux éléments, en plus des quatre notes, des corrections et du point fort :
   - `nativeVersion` : le texte entier réécrit comme l'écrirait un natif, au niveau visé et dans le registre attendu, en gardant les idées de l'apprenant (« Ce qu'un natif écrirait »).
   - `category` sur chaque correction, parmi huit catégories communes à toutes les langues : `verb` (conjugaison, temps, mode, aspect), `agreement` (genre, nombre, cas), `function_word` (articles, prépositions, particules), `word_order`, `word_choice` (lexique, collocations, calques du français), `spelling` (orthographe, accents, ponctuation, écriture), `register`, `other`.
   Les deux champs sont facultatifs dans le format stocké : les corrections déjà enregistrées restent lisibles. Nouvelle version du prompt. Aucune migration : le retour est un `jsonb`.
2. **Page « Mes productions »** (`/productions`) : tous les textes écrits, du plus récent au plus ancien, avec leur correction ; filtre par langue (`?langue=`). Lien depuis l'accueil et l'historique. Pas de recherche plein texte pour l'instant (peu de textes par utilisateur).
3. **Évolution** : en tête de page, par langue, les catégories d'erreurs des 30 derniers jours comparées aux 30 jours précédents, et la moyenne des quatre notes sur les mêmes périodes. Calcul pur dans `src/lib/domain/production-stats.ts`.
4. **Erreurs récurrentes → exercices.** Nouvelle table `correction_cards` (copie de la correction, état de répétition espacée comme le vocabulaire, même `applyReview`). Une correction devient une carte :
   - automatiquement, quand sa catégorie est déjà apparue dans une autre correction de la même langue au cours des 30 derniers jours (erreur récurrente) ;
   - à la demande, bouton « À réviser » sur chaque correction.
   Exercice : la carte montre le passage fautif et sa catégorie ; l'apprenant écrit (facultatif) sa version, affiche la correction et l'explication, puis s'évalue (À revoir / Difficile / Bien / Facile). Section « Mes erreurs à revoir » sur `/productions`, compteur sur l'accueil.

Correctif lié : la politique de confidentialité indique encore qu'Anthropic ne reçoit jamais les productions écrites, ce qui est faux depuis le retour écrit. Elle est mise à jour (texte envoyé pour correction, non utilisé pour l'entraînement selon les conditions de l'API, corrections et cartes conservées avec le compte).

## Phase A — protection contre les créations en masse

Trois protections contre les visiteurs qui créeraient des comptes invités en boucle (chaque mission d'invité appelle le modèle) :

1. **Limite par adresse IP du visiteur.** La connexion anonyme se fait dans le navigateur (`src/components/auth/guest-trial-form.tsx`, client `createBrowserClient` de `@supabase/ssr`), plus depuis le serveur : la limite de Supabase `anonymous_users` (30 par heure et par IP dans `supabase/config.toml`, réglable dans le tableau de bord, *Authentication → Rate Limits*) compte enfin chaque visiteur, et non plus l'IP du serveur Vercel partagée par tous.
2. **CAPTCHA Cloudflare Turnstile (optionnel).** Actif seulement si `NEXT_PUBLIC_TURNSTILE_SITE_KEY` est défini : les formulaires chargent `https://challenges.cloudflare.com/turnstile/v0/api.js` (composant `src/components/auth/turnstile-widget.tsx`) et envoient le jeton : `signInAnonymously({ options: { captchaToken } })` pour l'essai, et `signInWithPassword`, `signUp`, `resetPasswordForEmail` (actions serveur, champ caché `captchaToken`) pour la connexion, l'inscription et le mot de passe oublié. La CSP (`src/lib/security/headers.ts`) n'a ni `script-src`, ni `frame-src`, ni `connect-src` : rien à ajouter tant que c'est le cas (un test le vérifie). Mise en place :
   - Cloudflare → *Turnstile* → ajouter un widget pour le domaine de production (et `localhost` pour les essais), mode *Managed*. Noter la clé de site (publique) et la clé secrète.
   - Vercel : `NEXT_PUBLIC_TURNSTILE_SITE_KEY=<clé de site>` (Production et Preview), puis redéployer.
   - Supabase hébergé : *Authentication → Attack Protection* → activer *Enable Captcha protection*, fournisseur *Turnstile by Cloudflare*, coller la clé **secrète**. Une fois activé, Supabase exige un jeton CAPTCHA aussi pour l'inscription, la connexion par mot de passe et la réinitialisation : ces formulaires l'envoient désormais (dès que la clé de site est définie). Les changements de mot de passe et la conversion d'un invité (`updateUser`) n'en ont pas besoin. Activer d'abord la clé de site côté app, puis la protection côté Supabase.
   - Supabase local (`supabase/config.toml`) : section `[auth.captcha]` avec `enabled = true`, `provider = "turnstile"`, `secret = "env(SUPABASE_AUTH_CAPTCHA_SECRET)"`. Pour les essais, Cloudflare fournit des clés de test (site `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`).
3. **Plafond global de missions d'invités.** Avant d'appeler le modèle, `prepareTodayMission` (`src/lib/data/supabase-repository.ts`) réserve la mission d'un invité avec `reserve_guest_mission` (migration `20261019000400_guest_mission_reservations.sql`, service role seulement) et la refuse si tous les invités ensemble en ont déjà réservé `GUEST_DAILY_MISSION_CAP` sur les dernières 24 h (300 par défaut, `off` pour aucun plafond). Les réservations sont tenues dans une table à part (`guest_mission_reservations`, sans lien vers le compte, purgée après 2 jours) : supprimer son compte d'invité ou le transformer en compte complet ne libère pas de place. La vérification et la réservation se font en une seule opération, sous un verrou, donc des demandes simultanées ne peuvent pas dépasser le plafond. Une mission déjà réservée pour le jour reste accessible ; les comptes complets ne sont pas concernés.

## Vue d'ensemble

| # | Idée | Existant dans le code | Effort estimé | Dépendances |
|---|------|-----------------------|---------------|-------------|
| A | Teaser et accès sans compte | `src/proxy.ts` redirige tout vers `/connexion` sauf une liste de chemins publics ; un mode démo existe déjà quand Supabase n'est pas configuré | Moyen | Aucune |
| B | Vocabulaire personnel (import de listes) | Section « Vocabulaire » avec statuts `learning` / `known` et répétition espacée | Faible à moyen | Aucune |
| C | Vrais tests de niveau | Module « test de niveau » (`/niveau`, `placement`) : la mémoire projet indique une version à 36 questions par langue, adaptative, non encore validée | Moyen (à vérifier) | Aucune |
| D | Revue de ce qui a été produit | Retour écrit (`feedback`) sur une branche non fusionnée ; rien de transverse | Moyen | C (pour la progression), retour écrit fusionné |
| E | Enregistrement audio et revue | Rien | Élevé | D (même écran de revue), choix d'un service de transcription |
| F | Section « Regarder / écouter » | Section « Lire et écouter » (`/lire`) avec sources et contenus par langue | Moyen | Règles de licence des sources |

## A. Teaser et accès sans compte

**Problème.** Aujourd'hui, tout chemin hors de `PUBLIC_PATHS` redirige vers `/connexion`. Un visiteur ne peut rien voir de l'app avant de créer un compte.

**Objectif.** Un visiteur découvre l'app avant de s'inscrire, puis peut en profiter sans compte, sans perdre son travail en cas de changement d'appareil.

**Pistes.**
1. *Page d'accueil publique (teaser)* : présentation, exemples de contenus réels ou fictifs, bouton « Essayer ». Pas de données personnelles. Ajouter `/` et les pages de teaser à `PUBLIC_PATHS`.
2. *Essai sans compte* : deux variantes à trancher.
   - **2a. Connexion anonyme Supabase** : l'utilisateur a un compte « anonyme » persistant. Il peut le transformer en compte complet plus tard sans perte. Les RLS restent valables. Demande l'activation de l'option côté projet Supabase.
   - **2b. Mode invité local** (stockage navigateur) : aucune donnée côté serveur, mais tout disparaît si le navigateur est vidé ou si on change d'appareil. Simple, mais fragile et sans progression fiable.
3. *Mission démo* : une mission d'exemple (sans appel au modèle, à partir du repli « template ») pour montrer le produit sans coût.
4. *Moment d'inscription* : demander le compte seulement quand l'utilisateur veut sauvegarder (fin de test, historique, vocabulaire).

**Points d'attention.**
- Coût : chaque visiteur anonyme peut déclencher une génération de mission (appel au modèle). Il faut une limite (une mission démo gratuite, puis compte requis).
- Abus : les comptes anonymes multiples doivent rester limités (limitation de débit à prévoir).
- Licences : le teaser ne doit montrer que des métadonnées et des extraits autorisés (voir la note de licence des contenus).
- Les pages `/connexion`, `/confidentialite`, etc. restent accessibles.

**Tests.** Un visiteur non connecté voit le teaser et n'est redirigé vers aucune page protégée sauf celles qui exigent des données personnelles. `proxy.test` (à créer) couvre la liste des chemins publics.

## B. Vocabulaire personnel (listes de mots)

**Objectif.** L'utilisateur ajoute ses propres listes (par exemple les mots d'un livre ou d'un cours) et les révise avec le même système de répétition espacée.

**Pistes.**
- Saisie manuelle (mot, traduction, exemple, langue).
- Import par collage (une ligne = `mot ; traduction`) et fichier CSV.
- Une « liste » regroupe les mots (nom, langue, description) : on peut la réviser, la désactiver ou la supprimer.
- Traduction automatique optionnelle via le modèle, avec validation de l'utilisateur avant enregistrement.
- Les mots personnels entrent dans la révision du jour avec un marquage visible (« ma liste »).

**Données.** Table `vocabulary_lists` (une par utilisateur) et lien depuis les entrées existantes. Migration avec RLS par utilisateur.

**Tests.** Import d'un CSV avec erreurs (lignes ignorées et signalées), révision d'une liste, isolation entre utilisateurs (test d'intégration RLS).

## C. Vrais tests de niveau

**Constat.** Le module de test de niveau existe sur une branche (`phase-3-placement-test`, d'après la mémoire projet, à vérifier). Les banques de questions ont été rédigées par le modèle et **doivent être relues par un natif** avant d'être publiées. Le « deux questions » que vous décrivez correspond probablement à la version actuellement en production.

**Objectif.** Un test qui donne un niveau fiable (CECR A1 à C2) par langue, en une dizaine de minutes.

**Pistes.**
- Banque suffisante par langue (36 questions par langue et par variante dans la version actuelle), tirage adaptatif : la difficulté suit les réponses.
- Compétences couvertes : grammaire, vocabulaire, compréhension. La production (écrite ou orale) pourrait être ajoutée via D ou E.
- Résultat : niveau estimé, degré de confiance, points forts et faibles, et recommandation de mission.
- Retest possible tous les X jours, avec historique de progression sur `/niveau`.

**Points d'attention.** Qualité des questions (relecture native, une par langue). Un test « maison » ne vaut pas une certification : le texte doit le dire.

**Tests.** Moteur adaptatif (domaine pur, sans React ni Next) : tests unitaires sur des suites de réponses simulées.

## D. Revue de ce qui a été produit

**Problème.** L'app génère la mission du jour, mais l'utilisateur ne revoit pas ce qu'il a écrit, ni les corrections, ni sa progression.

**Objectif.** Un journal de production : tout ce que l'utilisateur a écrit (et plus tard dit) au fil des missions, avec corrections et évolution.

**Pistes.**
- Page « Mes productions » : liste par date et par langue, texte original, correction, commentaire.
- Filtre par langue, par type d'exercice, recherche.
- Vue « évolution » : erreurs récurrentes (temps, accord, vocabulaire) et leur fréquence dans le temps.
- Transformer les erreurs récurrentes en mini-exercices, ajoutés à la révision.

**Données.** S'appuie sur la table `writing_feedback` de la branche « retour écrit ». À vérifier : la branche n'est pas encore fusionnée.

**Tests.** Affichage d'un historique vide, d'une production avec correction, filtre par langue (test de composant).

## E. Enregistrement audio et revue

**Statut : reporté** (2026-10-21), remplacé pour l'instant par la phase G (« écrire puis dire »). Estimations à reprendre le moment venu, prix publics relevés le 2026-10-21 sur des comparatifs (à vérifier chez chaque fournisseur) : transcription après enregistrement ≈ 0,0025 $/min (AssemblyAI Universal-2), 0,003 $/min (OpenAI gpt-4o-mini-transcribe), 0,0077 $/min (Deepgram Nova-3). Avec une production orale de 3 minutes au plus, un jour sur deux, un utilisateur actif parle environ 45 minutes par mois sur une langue, soit 0,10 à 0,35 $ par mois de transcription, plus la correction (déjà payée pour l'écrit). Le coût n'est donc pas le frein principal ; ce sont l'enregistrement dans la PWA sur iPhone, la vie privée (voix, sous-traitant) et l'ampleur du chantier. Piste pour la reprise : réservé à une offre payante, avec plafond de durée et d'essais par jour.

**Objectif.** L'utilisateur parle dans la langue, réécoute son enregistrement et le compare à un modèle ou à une transcription corrigée.

**Pistes.**
- Enregistrement dans le navigateur (`MediaRecorder`). Sur iPhone, vérifier le support dans la PWA (historiquement limité : à tester tôt, en phase de faisabilité).
- Transcription : Claude ne fournit pas de reconnaissance vocale. Il faut un service dédié (à choisir : coût, langues couvertes, respect de la vie privée).
- Correction : la transcription est envoyée au même flux de correction que D.
- Revue : lecture, marqueurs de temps sur la transcription, réécoute d'un passage précis.

**Points d'attention.**
- Vie privée : la voix est une donnée personnelle sensible. Stockage chiffré, durée de conservation, suppression sur demande, mention dans la politique de confidentialité.
- Stockage : prévoir un bucket Supabase privé et une limite de taille et de durée (par exemple 2 minutes par enregistrement).
- Coût : transcription facturée à la minute, à intégrer dans les limites par utilisateur.

**Tests.** Test manuel sur iPhone (obligatoire), test d'intégration sur le stockage, test unitaire sur les limites de durée.

**Phase de faisabilité recommandée** avant de s'engager : prototype d'enregistrement sur iPhone et une transcription sur 5 minutes de parole, pour mesurer qualité et coût.

## F. Section « Regarder / écouter »

**Objectif.** Même logique que « Lire et écouter » : contenus par langue, filtres, catégories, avec la même présentation.

**Pistes.**
- Sources : flux RSS de podcasts et de chaînes publiques, ou transcriptions. Les vidéos et podcasts sont souvent sous licence : seuls les **métadonnées et extraits** autorisés doivent être affichés, avec un lien vers la source (cohérent avec la politique de contenu du projet).
- Lecture : lecteur intégré ou lien ouvrant la source. Une transcription synchronisée est une option plus lourde.
- Mission : un type de contenu « vidéo / audio » est ajouté au générateur, avec la même licence par source.

**Points d'attention.** La licence de chaque source est à vérifier avant ajout. Ne pas héberger de médias.

**Tests.** Même jeu de tests que `/lire` (liste, filtre par langue, contenu sans licence exclu).

## Ordre proposé

Chaque ligne est une phase, validée avant la suivante.

Ordre décidé (2026-10-19), révisé après les réponses de l'utilisateur :

1. **C — Tests de niveau** : relecture native des banques, fusion. Un test court (une quinzaine de questions) donne un niveau CECR par langue. C'est la base de la personnalisation, donc de l'incitation au compte.
2. **A — Teaser et accès sans compte** : une mission anonyme, puis invitation à créer un compte pour personnaliser (voir décisions ci-dessous).
3. **D — Revue des productions** : retour complet (points forts, points à améliorer, formulation d'un natif) et erreurs récurrentes transformées en exercices.
4. **B — Vocabulaire personnel** : saisie et collage, traduction automatique relue par l'utilisateur.
5. **F — Regarder / écouter** : YouTube en priorité, podcasts et sites d'information ensuite, sous réserve de licence.
6. ~~**E — Audio**~~ : reporté le 2026-10-21 (voir E).
7. **G — Écrire puis dire** : la production orale passe par l'écrit et la correction, puis se dit à voix haute, sans enregistrement.

## Décisions de l'utilisateur

1. **Vocabulaire** : import par saisie ou collage. Traduction automatique oui, avec relecture avant enregistrement.
2. **Tests de niveau** : résultat CECR par langue. Une quinzaine de questions est jugée trop courte ; le plan vise un test adaptatif d'une trentaine de questions (environ 10 minutes), tiré dans une banque d'au moins 60 questions par langue pour limiter les répétitions. La production écrite ou orale reste hors du test initial ; elle viendra via D.
3. **Revue** : retour complet sur tout ce qui est produit (ce qui est bien, ce qui doit être amélioré, ce qu'un natif dirait à la place). Les erreurs récurrentes deviennent des exercices.
4. **Audio** : pas de stockage des voix. Deux options à distinguer :
   - *Réécoute simple* : le fichier reste dans le navigateur le temps de la session, sans envoi à un tiers et sans traitement. Aucune correction du texte.
   - *Transcription* : la voix est envoyée à un service de reconnaissance vocale pour produire un texte corrigeable, sans stockage de l'audio. Le fournisseur est un sous-traitant : il doit être mentionné dans la politique de confidentialité, et sa politique de conservation doit être vérifiée.
   - Choix retenu : transcription éphémère (audio non conservé, texte seul enregistré), suivie d'une correction, et réécoute pendant la session.
   - Contrainte : le fournisseur de transcription doit être choisi sans conservation ni réutilisation des données pour l'entraînement, et mentionné dans la politique de confidentialité.
   - Révision du 2026-10-21 : audio reporté. La production orale devient « écrire puis dire » (phase G) ; la transcription reste une piste pour plus tard.
5. **Regarder / écouter** : YouTube surtout, podcasts éventuellement, sites d'information possibles. Licence à vérifier pour chaque source.
6. **Accès sans compte** : l'utilisateur veut faire une mission sans compte, voir l'ensemble des fonctions, et être invité à créer un compte pour personnaliser. Recommandation : compte anonyme Supabase (2a), pour que la mission faite sans compte soit conservée lors de la création du compte. Une mission par jour pendant quelques jours (nombre à fixer, trois jours proposés), puis création de compte obligatoire, avec limitation d'abus. Préférences par défaut tant que l'utilisateur n'a pas de compte.
7. **Priorité** : ordre ci-dessus, laissé à l'appréciation du plan.

## Questions ouvertes

- ~~Nombre de jours de mission gratuite~~ : tranché, 3 jours distincts (`GUEST_TRIAL_DAYS`).
- Choix du fournisseur de transcription (phase E, reportée).

## Hors périmètre de ce document

- Choix du fournisseur de transcription et tarifs : à faire à la phase E, après le prototype.
- Modèle économique et limites payantes : à traiter avec la politique de contenu et de licence.
