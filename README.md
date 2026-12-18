# Culture Parc Mfoa

La billetterie et le tableau de bord sont deux applications distinctes, hébergées sur Sites. La billetterie reste en mode démonstration tant que le prestataire de paiement réel n’est pas configuré.

| Application | Code | Hébergement |
| --- | --- | --- |
| Programme et billetterie | [mfoa](./mfoa/) | [Site du cinéma](https://culture-parc-mfoa-cinema.lilac-basil-2353.chatgpt.site/) |
| Programmation et ventes | [gestion](./gestion/) | [Gestion privée](https://culture-parc-gestion.lilac-basil-2353.chatgpt.site/) |

La billetterie répond à la racine du domaine. Les responsables se connectent sous `/connexion` et consultent les ventes sous `/connexion/ventes`. Le site de gestion indépendant reste privé.

## Développement local

Utiliser Node.js 22.13 ou une version plus récente. Exécuter `npm ci` dans chacun des deux dossiers. Les applications utilisent le runtime Cloudflare et les liaisons de stockage D1 et R2 de Sites.

Pour tester la gestion locale, définir une même valeur aléatoire de développement pour `CINEMA_LINK_SECRET` dans chaque fichier `.dev.vars`. Ajouter `MANAGER_EMAIL=seedy@sites.test` dans les deux fichiers pour le compte de prévisualisation local. Ajouter une valeur factice pour `CINEMA_SERVICE_TOKEN` dans celui de `gestion`. Garder ces fichiers hors de Git et utiliser des secrets distincts en production.

Dans le dossier `mfoa`, lancer la billetterie.

```sh
npm run dev -- --hostname 127.0.0.1 --port 5173
```

Dans un second terminal, depuis `gestion`, lancer le tableau de bord.

```sh
npm run dev -- --hostname 127.0.0.1 --port 5182
```

## Vérifications

Exécuter `npx tsc --noEmit` dans chaque application et `node --test tests/*.test.mjs` dans `mfoa` avec Node.js 24.

## Hébergement et données

Les deux sites se déploient séparément depuis leurs dossiers respectifs. Le dépôt contient le code, les migrations et les visuels de départ. Les ventes, les coordonnées des clients, les affiches envoyées depuis la gestion et le calendrier en ligne restent dans les stockages du site. Les modifications envoyées sur GitHub ne déclenchent pas de déploiement automatique.

Consulter les guides de la [billetterie](./mfoa/README.md) et de la [gestion](./gestion/README.md) pour la configuration des accès, du calendrier et des paiements.
