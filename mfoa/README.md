# Culture Parc Mfoa — Billetterie

Le site reprend le programme fourni pour Brazzaville et Pointe-Noire du 15 au 20 décembre 2026. Les tarifs et le programme initial se trouvent dans `lib/programme.ts`. Le programme publié depuis le tableau de bord est enregistré dans D1. Les images d’origine sont dans `public/` et les sources des affiches dans `public/posters/sources.txt`.

## Tableau de bord

La billetterie reste à la racine. L’adresse `/connexion` ouvre l’espace de gestion et `/connexion/ventes` donne accès aux ventes. Le compte connecté doit correspondre au secret serveur `MANAGER_EMAIL`. Les pages et les actions du gestionnaire vérifient cette identité côté serveur. Le site de gestion indépendant reste privé et utilise des requêtes signées avec `CINEMA_LINK_SECRET`. Ces deux accès utilisent les mêmes données D1 et R2.

La rubrique « Ventes » lit les achats de la billetterie à l’ouverture, au retour dans l’onglet et toutes les dix secondes tant que la page est visible. Les filtres restent actifs pendant les mises à jour.

La vue ouverte par défaut suit le mode de la billetterie. Les simulations et les paiements de test restent séparés des encaissements réels. La fiche indique aussi la remise fidélité éventuelle. Seuls les paiements confirmés entrent dans les ventes. En mode de paiement connecté, la rubrique « Ventes » vérifie également auprès du prestataire les paiements en attente, par lots de trois, même si le client a fermé la page de retour. Les données personnelles et les clés des acheteurs restent exclues du rapport.

Depuis ce dossier, lancer `node scripts/sync-admin.mjs` après une modification des composants de gestion dans le dossier voisin `gestion`. Seuls les composants d’interface et la préparation des images sont synchronisés. Pour la prévisualisation locale uniquement, définir `MANAGER_EMAIL=seedy@sites.test` dans le fichier `.dev.vars` ignoré par Git.

Sélectionner une ville, puis cliquer sur « Ajouter un film » ou sur une fiche existante. Le navigateur adapte les affiches avant l’envoi au stockage R2. Les heures et les minutes se choisissent séparément de 00 h 00 à 23 h 59. Une case vide crée une séance, un horaire ouvre sa fiche. Le bouton « Ajouter une séance » permet aussi d’en ajouter plusieurs le même jour. Une fiche sans séance reste disponible dans le tableau de bord.

Cliquer sur la période pour choisir de 1 à 7 jours. Les séances suivent la nouvelle date de début. Une période plus courte qui supprimerait des séances est refusée. Les modifications sont locales à la page jusqu’au clic sur « Publier le programme ». Chaque ville a une période publiée indépendante. La publication remplace le calendrier actif de cette ville. Si une autre fenêtre a déjà publié, recharger avant de modifier à nouveau. Les achats conservent le film, la date et le tarif d’origine.

## Paiement

Par défaut, le site simule les achats. Aucune opération bancaire et aucun appel au prestataire n’ont lieu dans ce mode. Les billets d’essai portent la mention « Non valable à l’entrée ». En invité, « Mes billets » utilise une clé aléatoire propre au navigateur et au domaine de l’achat. Effacer les données du navigateur retire cet accès. Les billets invités restent séparés des comptes personnels.

### Comptes clients

Pour le déploiement initial, la configuration du relais est enregistrée dans le secret serveur `GMAIL_RELAY`. Exécuter `autoriserCultureParc` dans le projet Google du cinéma. À la première vérification réussie du quota Google, le site enregistre la configuration chiffrée dans D1. Cette vérification n’envoie aucun e-mail. Une configuration enregistrée par le gestionnaire prime sur le relais initial.

Pour changer d’expéditeur, dans l’administration, ouvrir « Gmail » et suivre les instructions pour autoriser le compte Google du cinéma à envoyer les codes via Google Apps Script. Conserver le projet et sa clé de signature privés. Une fois le déploiement Google terminé, indiquer son URL dans la même fenêtre d’administration et cliquer sur « Tester et activer ». Le serveur vérifie que Google accepte le message destiné au gestionnaire. Contrôler la réception et les quotas Google avant le lancement. En cas de remplacement, supprimer l’ancien déploiement Google après activation du nouveau.

Un client saisit son adresse Gmail puis le code à six chiffres reçu. Un code est utilisable une fois pendant dix minutes, avec cinq essais maximum. Chaque renvoi remplace le code précédent. Le compte est créé après vérification. Les achats connectés apparaissent dans « Mes billets ». L’accès dure jusqu’à douze heures dans l’onglet. Sur un appareil partagé, utiliser « Se déconnecter ».

Avant l’activation, les inscriptions sont suspendues et les clients existants peuvent ouvrir leurs anciens comptes avec leur mot de passe Culture Parc. Après activation, un code est requis à chaque connexion. Pour les anciens comptes, y compris les adresses hors Gmail, le mot de passe Culture Parc sert une dernière fois à déchiffrer la clé locale après le premier code valide. Les billets invités restent séparés.

La migration `0003_mail_codes` ajoute les demandes de vérification et la configuration d’envoi. Le secret serveur `CUSTOMER_MASTER` doit être une valeur aléatoire de 32 octets encodée en hexadécimal, distincte des secrets de gestion. Conserver cette valeur de façon durable. La modifier sans rechiffrer la configuration et les clés des clients rendrait les historiques inaccessibles. Aucun code, mot de passe ou adresse Gmail en clair n’est conservé en base par la billetterie.

### Profil, reçus et fidélité

La migration `0004_customer_profiles` conserve le profil chiffré avec le secret serveur et l’identifiant du portefeuille. « Mon compte » réunit la photo, les coordonnées, les préférences, la fidélité et l’historique. « Mes billets » ouvre directement les billets et leurs reçus. Le navigateur recadre en carré les photos JPG, PNG ou WebP de 5 Mo maximum. Seule la miniature est transmise et chiffrée avec le profil. Elle peut être remplacée ou supprimée en enregistrant la fiche. Le nom du reçu est figé au paiement. Seuls les numéros compatibles avec le paiement Mobile Money congolais préremplissent le formulaire de règlement.

Les achats confirmés sont comptés par compte et par mode. Plusieurs billets ou achats pour le même film, dans la même salle, à la même date et heure comptent pour une séance. Après cinq séances distinctes, la sixième bénéficie de 50 % sur la place la plus chère. Les frais sont recalculés après remise. Une réservation de remise en attente empêche le double usage et est libérée en cas d’échec du paiement. Aucune présence physique en salle n’est mesurée.

### Abonnements

Le compte qui accepte l’abonnement reçoit le programme disponible une fois par semaine civile, avec les séances des sept prochains jours. Aucun programme périmé n’est envoyé. La relance est unique après 14 jours sans achat réel, à compter de l’abonnement ou du dernier achat confirmé. Si les deux messages sont dus ensemble, ils sont regroupés. Désinscription par lien avec confirmation ou depuis le profil. Les codes de connexion restent disponibles.

Chaque matin, le site privé de gestion appelle la diffusion par lots de trois au moyen de la liaison serveur signée. Le script Google réserve les vingt derniers envois du quota quotidien aux codes de connexion. En cas de réponse incertaine, vérifier le statut « unconfirmed » avant toute intervention pour éviter un double envoi. Les journaux ne contiennent ni le corps du message ni l’adresse du destinataire.

### Sources géographiques

Les fichiers de villes par pays regroupent les noms sans doublons de [cities.json](https://github.com/lutangar/cities.json), issus de [GeoNames](https://www.geonames.org/) sous [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), complétés par les capitales et des localités congolaises. La saisie libre prend en charge les lieux absents. Les noms français viennent de Intl.DisplayNames et les indicatifs des métadonnées de [libphonenumber-js](https://github.com/catamphetamine/libphonenumber-js).

Les commandes sont conservées en D1. Le navigateur transmet la séance et les quantités. Le serveur détermine le montant en XAF. Il autorise uniquement les catégories prévues pour chaque film. La limite est fixée à dix entrées par commande.

### Frais et tickets

Le forfait s’applique une fois par commande. Les frais représentent 3,5 % du sous-total, arrondis au franc le plus proche (un demi-franc est arrondi vers le haut), plus 50 FCFA jusqu’à 10 000 FCFA inclus ou 100 FCFA au-delà. Le serveur recalcule le tarif, vérifie le total présenté au client et transmet le total frais compris au prestataire. Les commandes déjà enregistrées gardent leur montant d’origine.

Après confirmation ou simulation, le navigateur prépare le reçu et lance son téléchargement, avec ou sans compte. Le bouton « Télécharger mon reçu PDF » reste accessible si le navigateur bloque le téléchargement automatique. Depuis « Mes billets », le client peut le télécharger de nouveau. Les achats invités restent accessibles dans le navigateur et sur le domaine utilisés pour le paiement tant que les données locales sont conservées. Le reçu d’essai indique le total de la simulation et précise qu’aucun débit n’a eu lieu.

Le QR code affiche en clair le nom facultatif, le numéro de téléphone, l’opérateur, la date et l’heure de création de la commande à Brazzaville ainsi que les détails de la séance et du paiement. Le client en est informé avant confirmation. Les anciennes commandes gardent uniquement les informations disponibles à la date d’achat. Pour le contrôle à l’entrée, le cinéma doit vérifier le statut et l’utilisation du billet dans son système.

### Activation par le cinéma

1. Valider le programme, les catégories et les droits d’utilisation des visuels. Le tarif Première est exclusif. Les lunettes 3D sont indiquées pour information car aucune séance n’est annoncée en 3D. Aucune place numérotée ni jauge de salle n’est configurée. Prévoir un contrôle de capacité et un contrôle des entrées avant la vente publique.
2. Activer la collecte en XAF pour la République du Congo (COG) auprès de pawaPay. Configurer le secret serveur `PAWAPAY_TOKEN` avec un jeton de test et la variable `PAWAPAY_MODE` avec la valeur `sandbox`. Garder le jeton hors du dépôt et du navigateur.
3. Tester sur le domaine définitif le retour du prestataire, une réussite, une annulation et un refus. La [page de paiement hébergée](https://docs.pawapay.io/v2/api-reference/payment-page/deposit-via-payment-page) reçoit le numéro avec l’indicatif 242. Le formulaire détecte MTN MoMo (06) ou Airtel Money (05 et 04) à partir des premiers chiffres. En démonstration, le site transmet le numéro uniquement sous forme chiffrée. En mode test prestataire ou en production, le serveur valide son format avant transmission à pawaPay. Pour permettre le téléchargement ultérieur, le navigateur chiffre les coordonnées dans la commande avec AES-GCM en utilisant la clé d’accès de cet appareil et l’identifiant de la commande comme donnée associée. Le reçu téléchargé affiche le numéro complet. Le site ne demande jamais de code PIN. Le serveur [vérifie le dépôt](https://docs.pawapay.io/v2/api-reference/deposits/check-deposit-status) au retour et à chaque ouverture d’une commande en attente. Un retour seul ne confirme jamais un débit. Si le retour est interrompu, rouvrir la commande dans « Mes billets » avant de payer à nouveau.
4. Après validation, remplacer le secret par un jeton de production et activer `PAWAPAY_MODE=live`. Les séances commencées sont bloquées dans ce mode. L’ouverture au public est une opération distincte. Les ventes réelles exigent des séances à venir.

## Développement

Avec Node 24 et npm, exécuter `npm ci`, puis `npm run build`. Appliquer une seule fois chaque migration de `drizzle/` dans l’ordre avec la commande suivante en précisant le fichier SQL.

    node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/NOM.sql

Lancer `npm run dev` pour l’aperçu. Utiliser `node --test tests/programme.test.mjs` pour contrôler les horaires et le calcul des prix.

## Programme interactif

La page `/programme` utilise les mêmes séances et les mêmes tarifs que l’accueil et le serveur de réservation. Les affiches et horaires ouvrent la fiche du film. Le bouton « Acheter mon ticket » donne accès aux quantités, au récapitulatif puis au paiement. Les fiches utilisent les affiches de `public/posters`. Le tableau utilise les neuf bandeaux restaurés à partir de la capture fournie, dans `public/bandeaux`. Les durées et genres sont affichés en texte.

Le programme BZ & PN a 19 séances communes aux deux villes. Les horaires de départ sont utilisés jusqu’à la première publication pour chaque ville. Les numéros de téléphone proviennent de l’affiche fournie, et le nom du cinéma à Pointe-Noire de [la fiche IciCiné](https://icicine.com/en/cinema/congo/culture-parc-ndjindji). Les billets antérieurs au sélecteur restent rattachés à Brazzaville.

Les résumés ont été rédigés à partir des fiches de [Disney](https://www.disney.fr/films/avengers-doomsday), [Dune](https://www.dunemovie.com/synopsis/), [Répertoire des films classés du Québec pour Le Chat chapeauté](https://repertoire.cinema.mcc.gouv.qc.ca/film/le-chat-chapeaute-446045/), [Wildwood](https://www.allocine.fr/film/fichefilm_gen_cfilm%3D296439.html), [Sony Pictures](https://www.sonypictures.com/movies/spidermanbrandnewday), [Universal Pictures](https://www.universalpictures.co.uk/movies/violent-night-2/synopsis/), [IciCiné](https://icicine.com/movies/la-go-de-yopougon), [Festival de Cannes](https://www.festival-cannes.com/f/congo-boy/) et [Hunger Games](https://www.hungergameslefilm.com/synopsis/). Les durées, catégories, versions et horaires restent ceux du programme fourni.
