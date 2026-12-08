// Guides des pages leads de la rénovation (08/12/2026) : premier appel, calcul de rentabilité, objections, erreurs.
// Raison : les moteurs de réponse citent les pages d'offre les plus complètes (mesure ChatGPT du 08/12/2026).
// Conseils de métier seulement : aucun chiffre de marché, aucune aide chiffrée, aucune relance par SMS (art. L223-8).
// Le calcul est un exemple annoncé comme tel, tiré du prix de produits.js.
export const GUIDES = {
  'leads-pompe-a-chaleur': {
    appel: [
      ['Quel chauffage avez-vous aujourd’hui, et de quand date-t-il ?', 'Une chaudière en panne ou en fin de vie donne un projet à court terme. Un chauffage récent annonce souvent une simple recherche d’informations.'],
      ['Avez-vous des radiateurs à eau, un plancher chauffant ou des convecteurs ?', 'La réponse oriente tout de suite vers une PAC air-eau ou air-air, et vers le bon chiffrage.'],
      ['Quelle surface chauffez-vous, et la maison est-elle isolée ?', 'C’est la base du dimensionnement. Une maison mal isolée appelle une visite plus longue, parfois d’autres travaux avant.'],
      ['Où pourrait se placer l’unité extérieure ?', 'Voisin proche, copropriété, façade sur rue : mieux vaut connaître l’obstacle avant de se déplacer.'],
      ['Qui décide avec vous ?', 'Un rendez-vous sans l’autre propriétaire se termine souvent par « on va en parler ».'],
    ],
    objections: [
      ['« Une PAC ne chauffe pas quand il gèle »', 'Parlez du dimensionnement, pas de la marque : puissance calculée à la température de base de la commune, et appoint prévu si la maison le demande.'],
      ['« C’est bruyant »', 'Donnez le niveau sonore de la fiche technique et montrez l’emplacement prévu sur place, loin des chambres et des voisins.'],
      ['« J’attends d’autres devis »', 'Proposez de les comparer ligne à ligne : puissance, marque, ballon, dépose de l’ancienne chaudière, mise en service, entretien.'],
    ],
    erreurs: ['Donner un prix au téléphone sans connaître les émetteurs ni l’isolation.', 'Parler des aides avant le projet, sans avoir vérifié les revenus et le logement.', 'Laisser passer le week-end : une demande du vendredi soir se rappelle dès que les horaires d’appel le permettent.'],
  },
  'leads-panneaux-solaires': {
    appel: [
      ['Combien payez-vous d’électricité par mois ?', 'C’est la base de la puissance à proposer, et le seul chiffre que le client connaît déjà.'],
      ['Êtes-vous chez vous en journée ?', 'Plus la consommation tombe aux heures de soleil, plus l’autoconsommation a du sens.'],
      ['Comment est orienté votre toit, et y a-t-il de l’ombre ?', 'Arbre, cheminée, immeuble voisin : une image aérienne pendant l’appel évite un déplacement inutile.'],
      ['De quand date votre couverture ?', 'Un toit à refaire dans cinq ans se traite avant les panneaux, pas après.'],
      ['Avez-vous un ballon électrique, une piscine, une voiture électrique ?', 'Ce sont des consommations que l’on peut déplacer en journée.'],
    ],
    objections: [
      ['« J’ai entendu parler d’arnaques »', 'Ne minimisez pas : donnez votre numéro RGE, votre assurance décennale et des chantiers proches, et laissez le devis sans pression.'],
      ['« La revente ne rapporte plus rien »', 'C’est vrai que le surplus est peu payé. Dimensionnez donc sur la consommation du foyer, pas sur la surface du toit.'],
      ['« Il me faut une batterie »', 'Comparez les deux devis, avec et sans, sur la consommation réelle du soir. Le client décide sur ses chiffres.'],
    ],
    erreurs: ['Promettre une facture à zéro.', 'Proposer la puissance maximale du toit au lieu de celle du foyer.', 'Oublier l’autorisation d’urbanisme et le raccordement dans le calendrier annoncé.'],
  },
  'leads-isolation-thermique-exterieur': {
    appel: [
      ['Pourquoi maintenant : froid, façade abîmée, facture ?', 'Un ravalement à faire de toute façon est le meilleur moment pour isoler : l’échafaudage ne se paie qu’une fois.'],
      ['Maison individuelle ou mitoyenne ?', 'La mitoyenneté change la surface, l’accès et parfois l’accord à demander au voisin.'],
      ['En quoi sont faits les murs ?', 'La pierre et les murs humides demandent un système adapté, à voir sur place avant tout prix.'],
      ['Êtes-vous près d’un monument ou dans un lotissement avec règlement ?', 'L’aspect de la façade change : l’urbanisme peut décider de la finition.'],
      ['Avez-vous prévu un budget, ou demandé un financement ?', 'L’ITE est un gros chantier. La question se pose au premier appel, calmement.'],
    ],
    objections: [
      ['« C’est trop cher »', 'Séparez le coût du ravalement, qu’il faudrait payer de toute façon, et celui de l’isolation.'],
      ['« Il n’y a plus d’aides »', 'Dites franchement ce qui reste et ce qui n’existe plus, puis revenez au confort et à la façade neuve.'],
      ['« Je vais perdre le charme de ma façade »', 'Apportez des échantillons d’enduit et des photos de maisons du même type que la sienne.'],
    ],
    erreurs: ['Chiffrer au mètre carré par téléphone sans compter les ouvertures et les débords de toit.', 'Oublier les appuis de fenêtre, les descentes d’eau et les volets dans le devis.', 'Attendre plusieurs semaines entre la visite et le devis.'],
  },
  'leads-isolation-combles': {
    appel: [
      ['Vos combles sont-ils perdus ou aménagés ?', 'Soufflage ou isolation des rampants : deux métiers, deux prix, deux durées de chantier.'],
      ['Comment y accède-t-on ?', 'Trappe, escalier ou aucun accès : cela décide du matériel et parfois d’une ouverture à créer.'],
      ['Y a-t-il déjà un isolant ?', 'Ancienne laine tassée ou humide : il faut peut-être la retirer avant de souffler.'],
      ['Quelle surface au sol fait la maison ?', 'Elle donne un premier ordre de grandeur de la surface à isoler.'],
      ['Avez-vous des spots encastrés, un conduit de cheminée, une VMC ?', 'Ces points se protègent avant la pose et doivent figurer au devis.'],
    ],
    objections: [
      ['« On m’a déjà appelé dix fois pour ça »', 'Rappelez sa demande : date, heure, formulaire rempli. Vous répondez à une demande, vous ne démarchez pas.'],
      ['« C’est trop beau pour être vrai »', 'Montrez le devis complet, la prime déduite ligne par ligne et votre qualification RGE.'],
      ['« Mes combles sont déjà isolés »', 'Proposez de mesurer l’épaisseur en place : quelques photos suffisent souvent à décider.'],
    ],
    erreurs: ['Envoyer l’équipe sans photo de la trappe et des combles.', 'Oublier de vérifier l’état de la toiture avant de souffler.', 'Grouper les poses trop loin dans le temps : le client a le temps de changer d’avis.'],
  },
  'leads-toiture': {
    appel: [
      ['Y a-t-il une fuite en ce moment ?', 'Une fuite active passe avant tout le reste : proposez une mise hors d’eau, puis le devis de fond.'],
      ['De quand date la couverture, et en quoi est-elle faite ?', 'Tuiles, ardoise, zinc ou bac acier : vous savez si le chantier est pour vous.'],
      ['Avez-vous déclaré un sinistre à votre assurance ?', 'Le calendrier dépend alors de l’expert, et le devis doit suivre son format.'],
      ['Quelle est la hauteur de la maison, et l’accès pour un échafaudage ?', 'Rue étroite, véranda, jardin clos : c’est un poste important du prix.'],
      ['Souhaitez-vous isoler en même temps ?', 'Toit ouvert, c’est le moment le moins coûteux pour y penser.'],
    ],
    objections: [
      ['« Je veux juste réparer »', 'Chiffrez la réparation honnêtement, et à côté la réfection, avec les photos qui justifient l’une ou l’autre.'],
      ['« J’ai peur des faux couvreurs »', 'Envoyez d’emblée votre assurance décennale et votre SIRET, et des adresses de chantiers visibles depuis la rue.'],
      ['« C’est plus cher que l’autre devis »', 'Comparez l’écran sous toiture, la zinguerie, l’évacuation des gravats et l’échafaudage, souvent absents du devis le moins cher.'],
    ],
    erreurs: ['Traiter une fuite et une réfection dans le même ordre de rappel.', 'Faire un devis sans photos prises sur le toit.', 'Ne pas donner de date de passage ferme à la fin de l’appel.'],
  },
  'leads-fenetres-menuiserie': {
    appel: [
      ['Combien d’ouvertures voulez-vous changer ?', 'Une fenêtre cassée et une maison entière ne méritent pas le même déplacement.'],
      ['Qu’est-ce qui vous gêne : froid, bruit, sécurité, aspect ?', 'La réponse choisit le vitrage et le matériau à votre place.'],
      ['Maison ou copropriété ?', 'En copropriété, l’aspect extérieur se valide souvent avant de commander.'],
      ['Faut-il garder les cadres existants ?', 'Pose en rénovation ou dépose totale : le prix, la lumière et la durée changent.'],
      ['Voulez-vous aussi des volets ou une porte ?', 'Tout mesurer en une visite évite un second déplacement.'],
    ],
    objections: [
      ['« J’ai vu moins cher en grande surface »', 'Comparez le prix posé : dépose, habillage, étanchéité, évacuation, garantie de pose.'],
      ['« Le PVC ou l’aluminium, je ne sais pas »', 'Apportez un angle de chaque profil au rendez-vous. Le choix se fait en main, pas sur catalogue.'],
      ['« Le délai est trop long »', 'Donnez la date de prise de cotes, la date de fabrication et la date de pose, par écrit.'],
    ],
    erreurs: ['Annoncer un prix par fenêtre sans connaître les dimensions ni le type de pose.', 'Oublier les volets roulants et leurs coffres.', 'Prendre les cotes avant d’avoir l’accord de la copropriété.'],
  },
};

// Exemple de calcul : hypothèses fixes, écrites à l'écran, jamais présentées comme une moyenne ou une promesse.
export const EXEMPLE_CALCUL = { contacts: 50, joints: 35, rdv: 15, signes: 4 };
