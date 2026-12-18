# Adresse Cloudflare Pages

Le dossier `pages` contient le point d’entrée de la billetterie. Seul ce dossier est publié. L’application et ses données restent sur le service d’origine. Garder cette application en ligne.

Depuis le Mac du projet, ouvrir `Publier Culture Parc.command` et autoriser Cloudflare Pages dans le navigateur. Utiliser un compte sur le forfait gratuit. Le lanceur crée le projet, déploie le dossier et vérifie les pages. L’adresse définitive est attribuée par Cloudflare à la création. Les fichiers locaux de suivi sont dans `.wrangler` et ne doivent pas être publiés.

La billetterie, le programme et la page de connexion utilisent la nouvelle adresse. Le bouton de connexion de l’administration ouvre le service d’origine pour l’authentification et le tableau de bord privé. Aucun cookie, en-tête d’identité ou code de connexion de l’administration n’est transmis par l’intermédiaire du nouveau site. Les billets invités restent consultables depuis le navigateur et l’adresse utilisés pour leur achat. Les clients connectés peuvent retrouver leurs achats sur plusieurs appareils. La route POST `/api/compte` permet de demander et de vérifier un code à usage unique envoyé sur Gmail. La configuration de l’expéditeur est réservée à la rubrique Gmail du tableau de bord privé.

Le site reste en démonstration. Avant toute activation de paiements réels, configurer et tester le domaine de retour du prestataire et la récupération des billets sur le même domaine. Sur le forfait gratuit, la disponibilité dépend des quotas Cloudflare Workers et Pages.
