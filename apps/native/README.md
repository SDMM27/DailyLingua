# Daily Lingua – application native (squelette)

Squelette Expo (SDK 58, Expo Router, TypeScript). Un seul écran : la liste des langues, lue dans
`@dailylingua/core`, pour prouver que le code du domaine est partagé avec le web.

## Particularités

- `apps/native` est **hors des workspaces npm** de la racine : elle a son propre `package.json`, son
  propre `package-lock.json` et son propre React (19.3.0, imposé par l'SDK 58), distinct de celui du
  web (19.2.8). Les scripts `--workspaces` de la CI ne la lancent donc pas.
- Les packages partagés (`packages/core`, `packages/schemas`) sont lus depuis leurs sources :
  `metro.config.js` (Metro) et `tsconfig.json` (`paths`, TypeScript) les déclarent. Pour en partager
  un autre, l'ajouter aux deux, puis ajouter ses dépendances à ce `package.json`.

## Lancer l'application avec Expo Go

1. Installer **Expo Go** sur le téléphone (App Store ou Google Play).
2. Depuis ce dossier : `npm install`, puis `npm start`.
3. Scanner le QR code affiché (appareil photo sur iPhone, Expo Go sur Android). Le téléphone et
   l'ordinateur doivent être sur le même réseau ; sinon, `npx expo start --tunnel`.

## Vérifications

- `npm run typecheck` : TypeScript.
- `npm run doctor` : `expo-doctor` (cohérence des versions de l'SDK).
