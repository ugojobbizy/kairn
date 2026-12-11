// Articles d'aide de l'espace client et de l'espace apporteur. Module sans React : affiché dans la bulle
// (src/support/bulle.jsx) et lu par l'assistant automatique (api/_bot.js). Une seule source pour les deux :
// à mettre à jour à chaque évolution d'un écran, sinon l'assistant répond faux.
export const ARTICLES_CLIENT = [
  { id: 'demarrer', route: null, titre: 'Bien démarrer', resume: 'Comment fonctionne votre espace, en 1 minute.', corps: [
    ['p', 'Votre espace Kairn sert à trois choses : recevoir vos contacts, les suivre jusqu’à la signature, et gérer vos commandes.'],
    ['ol', ['Vous commandez des contacts (thématique, zone, volume) depuis « Mes commandes » ou « Commander des contacts ».', 'Nous validons votre zone et votre volume, puis le bon de commande arrive dans « Mes commandes ».', 'Les contacts arrivent dans « Mes contacts », chacun envoyé à vous seul.', 'Vous les appelez, vous notez où vous en êtes, et le tableau de bord suit vos résultats.']],
    ['tip', 'Rappelez vite : un contact qui vient de faire sa demande décroche beaucoup plus souvent.'],
  ] },
  { id: 'tableau', route: '/espace', exact: true, titre: 'Le tableau de bord', resume: 'Ce qu’il y a à faire maintenant, et vos résultats.', corps: [
    ['h', 'À faire maintenant'],
    ['p', 'Trois cases : les nouveaux contacts à appeler, les rappels prévus aujourd’hui (dont ceux en retard) et les rendez-vous du jour. Chaque case ouvre la bonne vue de « Mes contacts ».'],
    ['h', 'Vos résultats'],
    ['ul', ['Contacts reçus sur la période choisie (7 jours, 30 jours ou depuis le début), et leur montant HT.', 'Traités : contacts dont vous avez changé l’étape.', 'Premier suivi en : temps médian entre la réception d’un contact et votre premier changement d’étape.', 'RDV pris, Signés, et coût par signature (montant des contacts de la période divisé par le nombre de signés).']],
    ['tip', 'Ces chiffres viennent des étapes que vous donnez à vos contacts : plus votre suivi est à jour, plus ils sont justes.'],
  ] },
  { id: 'contacts', route: '/espace/prospects', titre: 'Mes contacts : le pipeline', resume: 'Classer vos contacts par étape, en les faisant glisser.', corps: [
    ['p', 'Chaque contact est une carte rangée dans une colonne : Nouveau, NRP (ne répond pas), À rappeler, RDV pris, Devis envoyé, Signé, Perdu.'],
    ['ul', ['Sur ordinateur, faites glisser une carte d’une colonne à l’autre pour changer son étape.', 'Sur téléphone, faites défiler les colonnes de côté, ou choisissez l’étape dans le menu au-dessus.', 'Une carte bordée de vert est arrivée il y a moins d’une heure.', 'Les pastilles indiquent un rendez-vous, un rappel (en rouge s’il est en retard) ou un litige.']],
    ['p', 'La recherche trouve un contact par nom, téléphone ou code postal. Les vues Liste, Rappels et Agenda présentent les mêmes contacts autrement.'],
  ] },
  { id: 'fiche', route: '/espace/prospects', titre: 'La fiche d’un contact', resume: 'Appeler, noter, programmer un rappel ou un rendez-vous.', corps: [
    ['p', 'Cliquez sur une carte pour ouvrir sa fiche.'],
    ['ul', ['Appeler, SMS (un message prêt à envoyer, que vous pouvez modifier) ou E-mail.', 'Étape : un clic pour la changer. En « Perdu », choisissez le motif.', 'Rendez-vous : date et heure, puis « Ajouter à Google Agenda ». Fixer un rendez-vous passe le contact en « RDV pris ».', 'Rappel programmé : une date, ou un raccourci (dans 1 h, demain 9 h…). Il apparaît dans la vue Rappels et sur le tableau de bord.', 'Notes : ajoutez ce que le contact vous a dit. Elles s’affichent dans l’activité, avec chaque changement d’étape.']],
  ] },
  { id: 'export', route: '/espace/prospects', titre: 'Exporter vos contacts', resume: 'Vers Excel, Google Sheets ou votre CRM.', corps: [
    ['p', 'Le bouton « Exporter » de « Mes contacts » propose trois choix : un fichier pour Excel, un fichier CSV standard (Google Sheets, la plupart des CRM), ou « Copier le tableau » à coller directement dans un tableur.'],
    ['p', 'L’export reprend les contacts affichés (recherche et filtres compris), avec leur étape, rendez-vous, rappel, motif de perte et dernière note.'],
    ['tip', 'Pour envoyer chaque nouveau contact automatiquement vers votre CRM, renseignez un webhook dans « Compte et alertes ».'],
  ] },
  { id: 'commander', route: '/espace/precommande', titre: 'Commander ou relancer une campagne', resume: 'Thématique, zone, volume, et bon de commande.', corps: [
    ['ol', ['Choisissez la thématique et le nombre de contacts : 50, 100, 200 ou 500. Pour une première commande plus petite (dès 10 contacts), écrivez-nous ici.', 'Choisissez la zone sur la carte : France entière, régions, départements (3 au moins) ou zones climatiques H1, H2, H3.', 'Envoyez la demande. Nous validons la zone et le volume, puis le bon de commande arrive dans « Mes commandes ».']],
    ['p', 'Le bouton « Relancer une campagne » de « Mes contacts » reprend votre dernière campagne (thématique, zone) : changez le volume si besoin et envoyez en un clic.'],
    ['p', 'Le règlement se fait par virement à réception du bon de commande.'],
  ] },
  { id: 'commandes', route: '/espace/commandes', titre: 'Mes commandes', resume: 'Suivre la livraison de vos contacts.', corps: [
    ['p', 'Chaque commande ouverte montre les contacts livrés sur le total commandé. Quand une commande touche à sa fin, le bouton « Reconduire » prépare la suivante, déjà remplie.'],
    ['p', 'Les étapes d’une campagne : demande reçue, en préparation, campagne lancée, terminée.'],
  ] },
  { id: 'shop', route: '/espace/shop', titre: 'Le Leads Shop', resume: 'Des contacts disponibles tout de suite, 5 € moins chers.', corps: [
    ['p', 'Le Leads Shop propose des contacts qu’un autre installateur a signalés hors de sa zone. Ils sont remis en vente 5 € moins chers ; la réduction est affichée sur chaque ligne.'],
    ['ul', ['Filtrez par date, thématique, département, code postal ou prix.', 'Cochez les contacts voulus, puis « Acheter » : leurs coordonnées apparaissent aussitôt dans « Mes contacts » et un bon de commande est créé.', 'Les coordonnées ne sont visibles qu’après l’achat.']],
  ] },
  { id: 'litiges', route: '/espace/litiges', titre: 'Signaler un doublon ou un hors zone', resume: 'Faire remplacer un contact.', corps: [
    ['p', 'Depuis la fiche d’un contact, « Signaler un doublon ou un hors zone ». Choisissez le motif et ajoutez une précision si besoin.'],
    ['p', 'Nous vérifions chaque signalement. Accepté, le contact est remplacé par un contact neuf. Vous suivez la réponse dans « Mes litiges ».'],
    ['tip', 'Seuls les doublons et les contacts hors de votre zone sont remplacés.'],
  ] },
  { id: 'compta', route: '/espace/comptabilite', titre: 'Comptabilité et règlement', resume: 'Vos bons de commande et ce qui reste à régler.', corps: [
    ['p', 'Tous vos bons de commande approuvés, avec leur montant HT et TTC, et leur état : réglé ou à régler. Le règlement se fait par virement à réception du bon de commande.'],
  ] },
  { id: 'alertes', route: '/espace/compte', titre: 'Être prévenu d’un nouveau contact', resume: 'E-mail, notification sur le téléphone, webhook.', corps: [
    ['ul', ['Par e-mail : activé d’office, sur l’adresse de votre choix.', 'Notification sur le téléphone : à activer sur chaque appareil. Sur iPhone, ajoutez d’abord l’espace à l’écran d’accueil (Partager, puis « Sur l’écran d’accueil »), ouvrez-le depuis l’icône, puis activez.', 'Webhook (facultatif) : chaque contact livré part aussitôt vers l’adresse indiquée, par exemple Zapier ou Make, pour arriver dans votre CRM ou votre Google Sheet.']],
    ['p', '« Envoyer un test » envoie un faux contact sur vos canaux et vous dit ce qui est parti.'],
  ] },
  { id: 'contact', route: null, titre: 'Nous écrire', resume: 'Une question, un bug, une erreur, une suggestion.', corps: [
    ['p', 'Dans cette bulle, onglet « Messages » : posez votre question, ou signalez un bug, une erreur ou une idée.'],
    ['p', 'La réponse arrive au même endroit (une pastille rouge vous le signale). « Urgent » prévient Kairn tout de suite.'],
  ] },
];

// Aide de l'espace apporteur (11/12/2026), écrite d'après les écrans de src/apporteur et le contrat (contrat.js).
export const ARTICLES_APPORTEUR = [
  { id: 'a-demarrer', route: '/apporteur', exact: true, titre: 'Bien démarrer', resume: 'Votre rôle et votre espace, en 1 minute.', corps: [
    ['p', 'Vous présentez à Kairn des entreprises qui peuvent acheter des contacts. Kairn négocie, vend et livre. Vous touchez une commission par contact livré.'],
    ['ol', ['Ajoutez une entreprise dans « Mon CRM ».', 'Déclarez-la à Kairn, ou envoyez directement son onboarding.', 'Kairn valide et ouvre son espace client.', 'Quand elle commande, la commande et votre commission apparaissent dans « Mes commissions ».']],
  ] },
  { id: 'a-crm', route: '/apporteur/crm', titre: 'Mon CRM', resume: 'Ajouter, importer et suivre vos entreprises.', corps: [
    ['ul', ['Ajouter : cherchez l’entreprise dans l’annuaire (nom, ville ou SIRET) ou remplissez à la main.', 'Importer : un fichier CSV avec une ligne de titres ; seule la colonne « Entreprise » est obligatoire. 500 lignes par envoi et 2 000 par jour au plus.', 'Étapes : À contacter, Contacté, RDV, Onboarding, Client signé, Perdu.', 'Rappel : posez une date dans la fiche, il remonte sur le tableau de bord le jour venu.']],
    ['tip', 'Importer ou ajouter une entreprise ne la déclare pas à Kairn : la déclaration est un geste à part.'],
  ] },
  { id: 'a-declarer', route: '/apporteur/crm', titre: 'Déclarer une entreprise à Kairn', resume: 'La date de déclaration fait foi.', corps: [
    ['p', 'Dans la fiche, « Déclarer à Kairn ». La date du jour fait foi si un autre apporteur présente la même entreprise : elle revient au premier qui l’a déclarée. Le nom et le SIRET ne sont plus modifiables ensuite.'],
    ['p', 'Limite : 50 déclarations par jour. Kairn accepte ou non chaque entreprise, et la réponse s’affiche dans la fiche.'],
    ['p', 'Une entreprise déjà cliente de Kairn, ou en discussion avec Kairn dans les six mois qui précèdent, ne peut pas vous être rattachée.'],
  ] },
  { id: 'a-onboarding', route: '/apporteur/crm', titre: 'Onboarder un client', resume: 'Vous remplissez, Kairn valide et ouvre son espace.', corps: [
    ['p', 'Dans la fiche, « Onboarder ce client » : dirigeant, e-mail, téléphone, métiers, départements et volume souhaité. Demandez d’abord l’accord du client.'],
    ['p', 'Kairn vérifie sous 24 h ouvrées, puis le client reçoit son accès par e-mail. Il vous est rattaché dès l’ouverture.'],
  ] },
  { id: 'a-commissions', route: '/apporteur/commissions', titre: 'Comment sont calculées mes commissions', resume: 'En cours, à payer, versée.', corps: [
    ['p', 'Commission d’une commande = contacts livrés et non annulés × votre commission par contact, fixée client par client et affichée dans « Mes clients ».'],
    ['ul', ['En cours : la livraison, le règlement du client ou un litige n’est pas terminé.', 'À payer : la commande est entièrement livrée, réglée par le client, sans litige en cours.', 'Versée : le virement est fait.']],
    ['p', 'Un contact annulé après un litige ne compte pas ; celui qui le remplace compte une fois.'],
    ['p', 'La commission porte sur les commandes approuvées pendant les 12 mois qui suivent la première commande approuvée du client.'],
  ] },
  { id: 'a-payer', route: '/apporteur/commissions', titre: 'Être payé', resume: 'Relevé, facture, virement sous 30 jours.', corps: [
    ['ol', ['Dans « Mes commissions », téléchargez le relevé à facturer.', 'Établissez votre facture du montant « À payer » (une par mois au plus).', 'Envoyez-la à contact@kairnagency.com.', 'Kairn la règle par virement dans les 30 jours de sa réception.']],
  ] },
  { id: 'a-compte', route: '/apporteur/compte', titre: 'Mon compte et mon contrat', resume: 'Vos informations et le PDF signé.', corps: [
    ['p', '« Mon compte » affiche vos informations et le contrat signé, à télécharger en PDF. Pour changer une information (adresse, compte bancaire), écrivez à contact@kairnagency.com.'],
    ['p', 'Le contrat n’a pas de durée fixée. Chacun peut y mettre fin par écrit, avec un mois de préavis.'],
  ] },
];
