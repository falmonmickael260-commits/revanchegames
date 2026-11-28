# Test iPhone Revanche Games
Le prototype ouvre exclusivement la plateforme officielle dans la vue principale (les jeux HTTPS intégrés restent autorisés en sous-frames). Les identifiants Revanche Games habituels sont saisis sur le site officiel, jamais dans le code Expo. Les actions effectuées sur le site sont réelles : ne pas tester les achats. Les redirections externes, dont les paiements et certains modes OAuth, sont volontairement bloquées dans ce prototype. Notifications push, microphone et jeux intégrés restent à vérifier sur appareil.

## Démarrage
Installer Node.js 20.19.4+ compatible avec l'ordinateur, puis depuis mobile-expo :
```sh
npm install
npx expo install --fix
npx expo install --check
npx expo login
npx expo start --tunnel
```
Le projet cible SDK 54, compatible avec Expo Go distribué sur l’App Store selon la documentation Expo. Vérifier la version dans l’application. Pour un serveur de développement iOS, Expo Go et Expo CLI doivent utiliser le même compte Expo, distinct du compte Revanche Games. Laisser le serveur de développement ouvert. Ne pas partager les identifiants d'un compte personnel.

Aucun serveur Expo, QR code, binaire ni test iPhone n'a été exécuté. Aucun déploiement Railway ou changement Supabase requis.
