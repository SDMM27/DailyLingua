# Candidats pour le catalogue musical

Un fichier par langue, `<code>.json` (code du registre `src/lib/domain/languages.ts`) :

```json
[{ "style": "rock", "artist": "Земфира", "title": "Хочешь?" }]
```

Styles : `pop`, `rock`, `rap`, `electro`, `acoustique`. Chansons chantées dans la langue, par des
artistes qui la chantent. `npm run music:resolve -- --language <code>` cherche la vidéo officielle de
chaque candidat et n'ajoute au catalogue que ce qu'il a vérifié.
