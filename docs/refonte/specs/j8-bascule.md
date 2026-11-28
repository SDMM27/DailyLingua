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
| 8.2 | Navigation sur PC (barre latérale à partir de 1024 px, écrans plus larges, lecteur à longueur de ligne bornée) | Code de l'app seulement (mise en ligne par Vercel) |
| 8.3 | `migration:rehearse` (répétition complète, PR #72) et `migration:rollback` (script inverse), à blanc par défaut, refusant tout hôte non local | Non |
| 8.4 | Écrans manquants pour les usages essentiels (voir §4) | Code de l'app ; **nouveaux écrans : maquettes à choisir par le propriétaire** |
| 8.5 | Squelette Expo sur les paquets partagés | Non (après la bascule) |

## 3. Étapes de la bascule

**Situation réelle (2026-11-28).** Le domaine a déjà basculé : depuis le 2026-11-25, le projet Vercel de production construit `apps/web` depuis `dev` (décision du propriétaire, l'ancienne app n'avait pas d'utilisateur actif, 9 comptes). L'ancienne app n'est donc plus servie ; ses données restent dans `public`, et chaque compte est copié dans `app` à sa première connexion (`app.claim_legacy_data`). Les étapes M4 (préversion) et le changement de domaine de M5 sont sans objet ; la lecture seule de l'ancienne app aussi, puisqu'elle n'écrit plus. Ce qui reste :

| Étape | Où | Ce qui est fait | Qui décide |
|---|---|---|---|
| R0 | Local | `npm run migration:rehearse` sur le jeu d'exemple : deux passages, aucune différence, `public` intact (fait, PR #72) | Session |
| R1 | Local, **copie de la production** | Le propriétaire produit une sauvegarde (`supabase db dump --data-only` ou export du tableau de bord) et la restaure dans une pile locale **jetable** ; `migration:rehearse` ; rapport joint (fait le 2026-11-28 : copie des données du jour restaurée dans une pile jetable ; deux passages, 0 écart, 9 comptes déjà repris dont 1 actif, `public` intact (28 tables) ; copie supprimée ensuite) | **Accord** pour faire la sauvegarde ; le fichier ne quitte pas la machine et n'est jamais commité |
| R2 | Local, copie | `npm run migration:rollback -- --since 2026-11-24` (la veille de la bascule, pour couvrir les fuseaux) après des écritures simulées dans la nouvelle app (fait le 2026-11-28 sur la même copie : vert, 0 révision à rejouer, 0 carte et 0 production créées dans la nouvelle app depuis le 2026-11-24) | Session |
| M3 | Production, schéma `app` | `migrate_all` pour les comptes qui ne se sont pas encore reconnectés, puis `verify_migration` vide (d'après R1, sans objet à ce jour : tous les comptes de la production sont déjà repris) | **Accord explicite** |
| M6 | +90 jours | `public` conservé 90 jours après la bascule (jusqu'au 2027-02-23 au plus tôt), puis export et archive | **Accord explicite** avant toute suppression |

### Retour arrière

| Moment | Action |
|---|---|
| Jusqu'à 30 jours après la bascule | Vercel repointé sur `main` (ancienne app : racine vide, préréglage « Other », redéploiement). Puis le script inverse sur une copie locale d'abord (`migration:rollback --since 2026-11-24 --export productions.jsonl`, la veille pour couvrir les fuseaux), puis en production : l'outil refusant tout hôte distant, c'est le propriétaire qui lance `scripts/migration-rollback.sql` avec psql (`-v since=… -v apply=1`), sur accord, après un passage à blanc : les révisions faites dans la nouvelle app sur des cartes venues de l'ancienne sont rejouées avec les règles Leitner dans `public` (mots, grammaire, alphabet, corrections ; journal `vocabulary_reviews` pour les mots). |
| Ce qui ne revient pas | Les cartes créées dans la nouvelle app (comptées dans le rapport) et les productions : `production_entries` est rattachée à une séance de mission que la nouvelle app ne crée pas. Les productions sont **exportées** en JSON lines (texte, consigne, dernière correction) pour être rendues à l'apprenant. |
| Au-delà | Restauration depuis la sauvegarde. |

Le script est rejouable : seules les révisions d'un jour local postérieur au `last_reviewed_on` de la carte sont rejouées. Testé sur une pile locale jetable (révisions bonnes, faciles, à revoir ; révision antérieure ignorée ; second passage sans effet ; reste de `public` intact).

## 4. Les deux conditions avant la bascule générale

Audit du 2026-11-28 de `apps/web` (dev, après le jalon 7) contre la grille §6.1.

| Usage | Ancienne app | Nouvelle app | État |
|---|---|---|---|
| Grammaire et alphabet | `/grammaire`, `/alphabet` | `/grammar` (fiches par niveau, révision espacée à partir de 60 %) et `/alphabet` (grille, entraînement), PR #77 ; l'alphabet russe reste masqué en production jusqu'à la relecture d'un natif, comme dans l'ancienne app | Couvert (à recetter) |
| Vocabulaire | `/vocabulaire` (mots, listes, ajout, révision) | Lire › Mots (`/library/words`) : mots à réviser, listes en pause ou actives, recherche, ajout et modification, PR #75 | Couvert (à recetter) |
| Historique et productions | `/historique`, `/productions` | `/history` (activité par jour, productions avec leur correction, missions archivées en lecture seule), PR #76 | Couvert (à recetter) |
| Niveau et bilan | `/niveau` | Test de niveau refondu (`/placement/[lang]`, PR #73), niveaux repris affichés dans Progrès (« Repris de l'ancienne app »), bilan d'unité dans le parcours | Couvert (à recetter) |
| Lecture et sources | `/lire` | `/library`, `/library/[id]` avec source | Couvert (à recetter) |
| Navigation sur PC | — | Barre latérale à partir de 1024 px, contenu à 672 px (PR #71) | Couvert (à recetter) |

Mise à jour du 2026-11-28 : les trois usages qui manquaient (vocabulaire, historique et productions, grammaire et alphabet) ont désormais un écran en production, en direction B choisie par le propriétaire (PR #75 à #77). Tous les usages de la grille ont un écran ; reste la recette ci-dessous.

Recette (dès que les écrans existent) : un compte repris et un compte neuf, à 390, 1280 et 1440 px ; captures jointes au rapport de bascule.

## 5. Suivi des indicateurs à trois mois

- Sur la copie R1 : figer la rétention Leitner d'avant la bascule et le J7 de l'ancienne app (référence de comparaison).
- Chaque mois pendant trois mois : `metrics:report` et `metrics:report -- --drift` ; lecture des critères de réussite du document h §5 (aucune perte, achèvement > 75 %, J7 ≥ ancienne app, rétention ≥ actuelle pour moins de temps, 60 % des actifs progressent, < 10 €/mois, AA).
- Les chiffres restent indicatifs avec quelques dizaines d'utilisateurs.

## 6. Décisions attendues du propriétaire

1. Faire la sauvegarde de production pour R1 (et où la restaurer).
2. Choisir les maquettes des trois écrans manquants.
3. Puis seulement : M3 et M6, chacune sur accord.
