# Recette M4 — nouvelle app sur l'aperçu de `dev`

Où : `https://dailylingua-git-dev-sdmms-projects.vercel.app` (connexion Vercel). Même base Supabase que la production : les comptes de test sont de vrais comptes.

Rappel : les liens des e-mails (confirmation, mot de passe oublié) ouvrent la production ; ils confirment quand même le compte, il suffit ensuite de se connecter sur l'aperçu.

Grille de la spec : [j8-bascule §4](specs/j8-bascule.md#4-les-deux-conditions-avant-la-bascule-générale).

## Comptes et écrans

- [ ] Un compte **repris** de l'ancienne app (tes données doivent apparaître)
- [ ] Un compte **neuf**
- [ ] Téléphone (390 px), PC (1280 px), grand écran (1440 px)
- [ ] Mode clair et mode sombre

## Parcours à tester

### Démarrage
- [ ] Création de compte, confirmation de l'e-mail, connexion
- [ ] Installation : langue maternelle, langue apprise, niveau, temps par jour
- [ ] Test de niveau (`/placement`) : arrêter en cours, puis aller au bout

### Aujourd'hui
- [ ] Débutant : le parcours s'affiche, « Commencer le parcours » sous la leçon 1
- [ ] Avec des révisions dues : l'étape « Révisions du jour » et son bouton
- [ ] La séance du jour reste accessible depuis son étape
- [ ] Anneau d'objectif et XP
- [ ] « Pour aller plus loin » : quêtes, À voix haute, texte du jour, parcours, historique
- [ ] État « Tout est fait pour aujourd'hui »

### Apprendre
- [ ] Une leçon d'unité en entier (dialogue, phrases-clés, grammaire, exercices, test)
- [ ] Le bilan d'une unité
- [ ] La séance du jour : lecture, atelier, expression écrite et orale, réveil, bilan
- [ ] À voix haute (répétition, dictée)
- [ ] Jeu de rôle

### Lire et mots
- [ ] Bibliothèque (`/library`) et lecteur : un texte, sa source, l'ajout d'un mot
- [ ] Mots (`/library/words`) : à réviser, listes, recherche, ajout, modification
- [ ] Grammaire (`/grammar`) : fiches par niveau, révision
- [ ] Alphabet (`/alphabet`) : grille, entraînement, mention « relu par une IA » (russe)

### Suivi et réglages
- [ ] Progrès : niveaux (dont « Repris de l'ancienne app »), immersion
- [ ] Historique (`/history`) : activité par jour, productions et corrections, missions archivées
- [ ] Réglages : langue maternelle, langue de l'interface, temps par jour, jeu (anneau, quêtes, série), mot de passe, déconnexion

### Technique
- [ ] Installation sur l'écran d'accueil de l'iPhone (PWA)
- [ ] Hors ligne : la séance se charge et la progression se synchronise au retour du réseau
- [ ] Navigation PC : barre latérale à partir de 1024 px

## Retours en cours

| # | Retour | État |
|---|---|---|
| 1 | Langue maternelle : présélection d'après le navigateur, aide plus claire (l'interface reste en français ou en anglais) | Fait : la langue devinée est en tête de liste, l'aide le précise |
| 2 | Aujourd'hui : un débutant ne savait pas où aller | Fait (PR #86, #87) |
| 3 | Leçon, 1re erreur : titre « À revoir » sans explication ; proposer « Pas tout à fait » et « Tu as droit à un second essai. » | Fait |
| 4 | Aujourd'hui : nombre de cartes affiché deux fois en mode révisions ; parcours aligné à gauche sur grand écran | Fait : bouton « Commencer les révisions », bloc du parcours centré à partir de 1024 px |
| 5 | Test de niveau : l'écran d'accueil affichait « Non mesuré » partout, même après un test | Fait (cette PR) |
| 6 | Progrès › Jours d'étude : les jours de l'ancienne app (compte repris) n'apparaissaient pas, alors que l'historique les montre | Fait (cette PR) |
| 7 | Leçon des lettres : consigne « Associe chaque phrase à sa traduction » pour des lettres et des sons | Fait (cette PR) |
| 8 | Leçon des lettres : « Lettre suivante » changeait de place dès la 2e lettre (risque de toucher « précédente ») | Fait (cette PR) |
| 9 | Test de niveau presque tout en « Je ne sais pas » : Lire A1, généreux | Fait : bloc A1 échoué → « Tu débutes », A0 enregistré si l'apprenant garde ce niveau |
| 10 | Séance réduite aux révisions (pas de texte du jour) : la quête « Termine ta séance » reste à 0/1 | Fait : une séance `review_only` terminée rapporte `session.complete` (toujours 1/jour), ce qui fait évoluer la décision D6 de `specs/j2-pr1-lot-w.md` |
| 11 | Page 404 en anglais brut ; pages Lire sans titre d'onglet ; « Outils de test » visibles dans les réglages | Fait : 404 traduite, titres « Bibliothèque » et titre du texte, outils de test visibles seulement sur l'aperçu étiqueté |

Recette locale du 2026-11-30 (Claude, pile Supabase jetable, compte neuf et compte démo repris, 390/1280/1440 px, clair et sombre ; E2E 21/28 réussis, 2 échecs propres à WebKit sous Windows). Reste à faire sur l'aperçu par le propriétaire : vrai compte repris, installation iPhone, corrections IA, source d'un article, étapes lecture/atelier/expression de la séance, bilan d'unité, alphabet russe, mot de passe.

## Après la recette

M3 (reprise et contrôle en production), puis la bascule M5, chacune sur accord explicite (voir la spec §3).
