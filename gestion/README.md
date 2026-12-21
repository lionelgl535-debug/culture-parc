# Culture Parc · Administration privée

Ce site doit garder son audience privée. La connexion ChatGPT est gérée par Sites. Le serveur vérifie également le compte propriétaire autorisé pour chaque page de gestion et chaque requête de données. Le bouton de déconnexion est disponible dans la barre du haut.

- La page d’accueil permet de modifier la programmation ville par ville et de publier les changements.
- Les affiches lisibles par le navigateur sont ajustées automatiquement avant l’envoi, sans recadrage. Les sélecteurs de séance couvrent toutes les minutes de 00 h 00 à 23 h 59.
- Dans la fiche du film, choisir « Ajuster » sous « Bandeau du programme ». On peut déplacer l’image, régler le zoom, masquer le titre ou importer un bandeau indépendant de l’affiche. « Image entière » permet de conserver tout le visuel. Vérifier les aperçus, enregistrer le film puis publier le programme.
- La page `/ventes` filtre les ventes payées par date d’achat à Brazzaville, ville, film ou référence. Un clic sur une ligne ouvre le détail. Les totaux correspondent aux filtres sur toutes les pages. Seules les ventes réelles confirmées entrent dans le montant encaissé et les billets vendus. Les essais terminés disposent de leur propre vue, avec des totaux distincts.
- Les dates de vente et les dates de séance sont distinctes. Les coordonnées chiffrées des acheteurs restent dans la billetterie et ne sont pas envoyées à ce site.

L’accueil du tableau de bord affiche le dernier achat, le nombre d’achats, le nombre de billets et le total des deux villes. « Voir les détails » ouvre la rubrique Ventes. Le tableau de bord et la liste lisent la même base que la billetterie à l’ouverture, au retour dans l’onglet et toutes les dix secondes tant que la page est visible. Les filtres restent actifs pendant les mises à jour.

La vue ouverte par défaut suit le mode de la billetterie. Les simulations et les paiements de test restent séparés des encaissements réels. La fiche indique aussi la remise fidélité éventuelle. Seuls les paiements confirmés entrent dans les ventes. En mode de paiement connecté, la consultation du tableau de bord vérifie également auprès du prestataire les paiements en attente, par lots de trois, même si le client a fermé la page de retour. Les données personnelles et les clés des acheteurs restent exclues du rapport.

La billetterie reste la source des données. Son adresse est fixée côté serveur dans `lib/cinema.ts`. Les accès techniques sont limités aux routes de gestion signées et à la consultation des affiches. Les secrets de production CINEMA_SERVICE_TOKEN, CINEMA_LINK_SECRET et MANAGER_EMAIL sont gérés par Sites. Après une rotation de la clé partagée, mettre à jour les deux sites et les redéployer ensemble. Après une rotation du jeton de service de la billetterie, le mettre à jour dans la gestion.

En local, lancer la billetterie sur le port 5173 et la gestion sur 5182. Utiliser uniquement les identités et secrets de test dans les fichiers locaux ignorés. Le compte de prévisualisation Sites est seedy@sites.test.
