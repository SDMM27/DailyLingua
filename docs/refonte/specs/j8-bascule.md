# Jalon 8 — Bascule, puis natif

Sources : [jalons suivants](../i-jalons-suivants.md) (« Jalon 8 »), [plan de migration](../f-plan-de-migration.md), [indicateurs](../h-indicateurs.md).

**Livrable** : tous les utilisateurs sont sur la nouvelle application, sans perte. **Règle absolue** : aucune étape qui lit ou écrit les données de production, rend l'ancienne application en lecture seule ou change le domaine n'est lancée sans l'accord explicite du propriétaire, donné dans la conversation, étape par étape.

## 1. Ce qui existe déjà (jalon 1 et suivants)

- Schéma `app` en production (migrations additives), `public` intact.
- `app.migrate_user(uuid)`, `app.migrate_all()` : reprise rejouable, inscrite dans `app.legacy_map`, resynchronisation complète tant que `profile.app_active_since` est nul.
- `app.verify_migration()` : contrôles de non-perte du §6 du plan (comptes, sommes de contrôle, échéances, lignes sans correspondance).
- `npm run migration:verify` : migration et contrôle sur la base **locale** seulement (refuse tout autre hôte).
- `app.claim_legacy_data` : reprise à la demande d'un compte qui se connecte à la nouvelle app.
- Tests pgTAP : `app_migration`, `app_resync`, `app_claim_legacy_data`.

## 2. Ce que ce jalon ajoute (sans toucher la production)

| Lot | Contenu | Touche la prod ? |
|---|---|---|
| 8.1 | Cette spec | Non |
| 8.2 | Navigation sur PC (barre latérale à partir de 1024 px, écrans plus larges, lecteur à longueur de ligne bornée) | Code de l'app seulement (aperçu de `dev`) |
| 8.3 | `migration:rehearse` (répétition complète, PR #72) et `migration:rollback` (script inverse), à blanc par défaut, refusant tout hôte non local | Non |
| 8.4 | Écrans manquants pour les usages essentiels (voir §4) | Code de l'app ; **nouveaux écrans : maquettes à choisir par le propriétaire** |
| 8.5 | Squelette Expo sur les paquets partagés (`apps/native`, hors des workspaces npm, PR #80) | Non |

## 3. Étapes de la bascule

**Situation réelle (2026-11-28, corrigée).** La bascule n'est **pas** faite. La production (`https://dailylingua-ashen.vercel.app`) est branchée sur `main` et sert toujours l'ancienne app, qui écrit dans `public`. La nouvelle app est l'aperçu Vercel de `dev` (`https://dailylingua-git-dev-sdmms-projects.vercel.app`, protégé par la connexion Vercel) ; elle utilise la même base Supabase de production, schéma `app` (migrations additives appliquées). Chaque compte est copié dans `app` à sa première connexion à la nouvelle app (`app.claim_legacy_data`) et resynchronisé depuis `public` tant qu'il n'y a pas agi (`profile.app_active_since`). Une fusion dans `dev` ne change rien pour les utilisateurs de la production ; la promotion de `dev` vers `main` les fait basculer. Étapes :

| Étape | Où | Ce qui est fait | Qui décide |
|---|---|---|---|
| R0 | Local | `npm run migration:rehearse` sur le jeu d'exemple : deux passages, aucune différence, `public` intact (fait, PR #72) | Session |
| R1 | Local, **copie de la production** | Le propriétaire produit une sauvegarde (`supabase db dump --data-only` ou export du tableau de bord) et la restaure dans une pile locale **jetable** ; `migration:rehearse` ; rapport joint (fait le 2026-11-28 : copie des données du jour restaurée dans une pile jetable ; deux passages, 0 écart, 9 comptes déjà repris dont 1 actif, `public` intact (28 tables) ; copie supprimée ensuite) | **Accord** pour faire la sauvegarde ; le fichier ne quitte pas la machine et n'est jamais commité |
| R2 | Local, copie | `npm run migration:rollback -- --since <veille de la bascule>` après des écritures simulées dans la nouvelle app. Outil validé sur données réelles le 2026-11-28 (même copie, `--since 2026-11-24` : vert, 0 révision à rejouer, 0 carte et 0 production créées dans la nouvelle app) ; à rejouer avec la vraie date | Session |
| M3 | Production, schéma `app` | Juste avant M5 : `migrate_all` pour les comptes repris, puis `verify_migration` vide (le 2026-11-28 sur la copie R1 : 9 comptes déjà repris, 0 écart, rien à créer) | **Accord explicite** |
| M4 | Aperçu de `dev` | Recette du propriétaire sur l'aperçu (grille du §4) | Propriétaire |
| M5 | Production | Bascule : promotion de `dev` vers `main` et réglages du projet Vercel de production (racine `apps/web`, préréglage Next.js) ; l'ancienne app cesse d'être servie | **Accord explicite** |
| M6 | +90 jours | `public` conservé 90 jours après la bascule (M5), puis export et archive | **Accord explicite** avant toute suppression |

### Retour arrière

| Moment | Action |
|---|---|
| Jusqu'à 30 jours après la bascule | Vercel de production remis sur l'ancienne app (dernier déploiement de l'ancienne app, racine vide, préréglage « Other »). Puis le script inverse sur une copie locale d'abord (`migration:rollback --since <veille de M5> --export productions.jsonl`, la veille pour couvrir les fuseaux), puis en production : l'outil refusant tout hôte distant, c'est le propriétaire qui lance `scripts/migration-rollback.sql` avec psql (`-v since=… -v apply=1`), sur accord, après un passage à blanc : les révisions faites dans la nouvelle app sur des cartes venues de l'ancienne sont rejouées avec les règles Leitner dans `public` (mots, grammaire, alphabet, corrections ; journal `vocabulary_reviews` pour les mots). |
| Ce qui ne revient pas | Les cartes créées dans la nouvelle app (comptées dans le rapport) et les productions : `production_entries` est rattachée à une séance de mission que la nouvelle app ne crée pas. Les productions sont **exportées** en JSON lines (texte, consigne, dernière correction) pour être rendues à l'apprenant. |
| Au-delà | Restauration depuis la sauvegarde. |

Le script est rejouable : seules les révisions d'un jour local postérieur au `last_reviewed_on` de la carte sont rejouées. Testé sur une pile locale jetable (révisions bonnes, faciles, à revoir ; révision antérieure ignorée ; second passage sans effet ; reste de `public` intact).

## 4. Les deux conditions avant la bascule générale

Audit du 2026-11-28 de `apps/web` (dev, après le jalon 7) contre la grille §6.1.

| Usage | Ancienne app | Nouvelle app | État |
|---|---|---|---|
| Grammaire et alphabet | `/grammaire`, `/alphabet` | `/grammar` (fiches par niveau, révision espacée à partir de 60 %) et `/alphabet` (grille, entraînement), PR #77 ; l'alphabet russe, relu par IA (PR #79), est visible avec la mention « relu par une IA » | Couvert (à recetter) |
| Vocabulaire | `/vocabulaire` (mots, listes, ajout, révision) | Lire › Mots (`/library/words`) : mots à réviser, listes en pause ou actives, recherche, ajout et modification, PR #75 | Couvert (à recetter) |
| Historique et productions | `/historique`, `/productions` | `/history` (activité par jour, productions avec leur correction, missions archivées en lecture seule), PR #76 | Couvert (à recetter) |
| Niveau et bilan | `/niveau` | Test de niveau refondu (`/placement/[lang]`, PR #73), niveaux repris affichés dans Progrès (« Repris de l'ancienne app »), bilan d'unité dans le parcours | Couvert (à recetter) |
| Lecture et sources | `/lire` | `/library`, `/library/[id]` avec source | Couvert (à recetter) |
| Navigation sur PC | — | Barre latérale à partir de 1024 px, contenu à 672 px (PR #71) | Couvert (à recetter) |

Mise à jour du 2026-11-28 : les trois usages qui manquaient (vocabulaire, historique et productions, grammaire et alphabet) ont désormais un écran sur l'aperçu de `dev`, en direction B choisie par le propriétaire (PR #75 à #77) ; l'alphabet russe y est visible depuis sa relecture IA (PR #79). Tous les usages de la grille ont un écran ; reste la recette (M4).

Recette (dès que les écrans existent) : un compte repris et un compte neuf, à 390, 1280 et 1440 px ; captures jointes au rapport de bascule.

## 5. Suivi des indicateurs à trois mois

- Sur la copie R1 : figer la rétention Leitner d'avant la bascule et le J7 de l'ancienne app (référence de comparaison).
- Chaque mois pendant trois mois : `metrics:report` et `metrics:report -- --drift` ; lecture des critères de réussite du document h §5 (aucune perte, achèvement > 75 %, J7 ≥ ancienne app, rétention ≥ actuelle pour moins de temps, 60 % des actifs progressent, < 10 €/mois, AA).
- Les chiffres restent indicatifs avec quelques dizaines d'utilisateurs.

## 6. Décisions attendues du propriétaire

1. ~~Sauvegarde de production pour R1~~ (faite le 2026-11-28, copie supprimée).
2. ~~Maquettes des trois écrans manquants~~ (direction B).
3. Recette sur l'aperçu (M4), puis M3, la bascule M5 et, 90 jours après, M6 : chacune sur accord.

## 7. Après la recette : langues de l'interface

Décision du propriétaire (2026-11-30). L'interface n'existe qu'en français et en anglais ; la langue maternelle choisie à l'installation sert aux explications et aux traductions, pas à l'interface.

1. Une fois la recette (M4) faite, ajouter l'espagnol, l'italien et le russe (environ 1 100 textes par langue, un fichier `packages/i18n/messages/xx.json` chacun).
2. Avant ces langues, le circuit qui garde l'entretien bon marché : traduction par IA des seuls textes manquants, au moins une relecture IA par langue, contrôle en CI des textes absents, anglais par défaut.
3. Les langues suivantes à la demande, selon les langues maternelles des utilisateurs réels, plutôt que toutes d'un coup.
4. Petite correction de l'installation, utile dès maintenant : langue maternelle présélectionnée d'après le navigateur, aide qui précise que l'interface reste en français ou en anglais.
