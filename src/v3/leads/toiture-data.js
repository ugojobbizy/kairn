// Axe toiture (refonte du 29/12/2026) : la page /leads-toiture et ses quatre pages par chantier.
// Bâti sur ce que les couvreurs demandent (réponses d'Ugo du 29/12 : les quatre familles de chantiers ; prix et minimum,
// exclusivité, qualité des contacts, preuves et délai ; cible : artisan seul ou à deux).
// Délai « 24 h ouvrées après réception du paiement » et 30 € pour tous ces chantiers : Ugo, 29/12/2026.
// Règles : seuls doublon et hors zone sont remplacés ; aucune promesse de signature ; toute règle de droit porte sa source.
import { RENOV_LEGAL_DEMARCHAGE, LEGAL_RGPD, LEGAL_RESPONSABLE } from './legal-commun.js';

export const DELAI = '24 h ouvrées';
export const HUB = 'leads-toiture';

// Un chantier = un onglet de la page principale, et la fiche d'exemple (fictive) qui va avec.
const CHANTIERS_BRUT = [
  {
    id: 'fuite', nom: 'Fuite et réparation', slug: 'leads-reparation-toiture', code: 'Fuite et réparation',
    titre: 'Ça goutte dans la chambre.',
    texte: 'Tuile cassée, solin fissuré, faîtage qui a bougé. Le propriétaire veut quelqu’un vite. C’est la demande à rappeler avant toutes les autres.',
    alerte: 'Fuite près de la cheminée',
    fiche: { init: 'MD', nom: 'Monique D.', ville: 'Évreux · 27000', mail: 'm•••••@orange.fr', reponses: [['Travaux', 'Réparation, fuite'], ['Couverture', 'Tuiles'], ['Urgence', 'L’eau entre'], ['Statut', 'Propriétaire']] },
  },
  {
    id: 'refection', nom: 'Réfection complète', code: 'Réfection de couverture',
    titre: 'Le toit a fait son temps.',
    texte: 'Tuiles poreuses, ardoises qui glissent, couverture à refaire en entier. Le plus gros devis, et celui qui se gagne sur place, photos en main.',
    alerte: 'Toit en ardoise à refaire',
    fiche: { init: 'PG', nom: 'Patrick G.', ville: 'Vannes · 56000', mail: 'p•••••@orange.fr', reponses: [['Travaux', 'Réfection complète'], ['Couverture', 'Ardoise'], ['Urgence', 'Sous 3 mois'], ['Statut', 'Propriétaire']] },
  },
  {
    id: 'etancheite', nom: 'Étanchéité', slug: 'leads-etancheite-toiture', code: 'Étanchéité',
    titre: 'L’eau reste sur le toit plat.',
    texte: 'Toit-terrasse, garage, extension : la membrane cloque ou le relevé se décolle. Tous les couvreurs ne font pas ce travail : si vous le faites, dites-le.',
    alerte: 'Toit-terrasse qui prend l’eau',
    fiche: { init: 'SL', nom: 'Sylvie L.', ville: 'Massy · 91300', mail: 's•••••@gmail.com', reponses: [['Travaux', 'Étanchéité'], ['Support', 'Toit-terrasse'], ['Urgence', 'Traces au plafond'], ['Statut', 'Propriétaire']] },
  },
  {
    id: 'charpente', nom: 'Charpente', code: 'Charpente',
    titre: 'Une poutre travaille.',
    texte: 'Bois attaqué, toit qui s’affaisse, renfort avant une réfection. À prendre seulement si vous faites la structure et que votre assurance la couvre.',
    alerte: 'Charpente à renforcer',
    fiche: { init: 'JB', nom: 'Jean B.', ville: 'Orléans · 45000', mail: 'j•••••@free.fr', reponses: [['Travaux', 'Charpente'], ['Problème', 'Toit qui s’affaisse'], ['Urgence', 'Sous 1 mois'], ['Statut', 'Propriétaire']] },
  },
  {
    id: 'demoussage', nom: 'Démoussage', slug: 'leads-demoussage-toiture', code: 'Démoussage',
    titre: 'Le toit est vert.',
    texte: 'Mousse, lichen, gouttières pleines. Un chantier court, qui remplit un trou de planning et vous fait connaître dans le quartier.',
    alerte: 'Mousse sur toute la pente nord',
    fiche: { init: 'CR', nom: 'Christian R.', ville: 'Limoges · 87000', mail: 'c•••••@orange.fr', reponses: [['Travaux', 'Démoussage'], ['Couverture', 'Tuiles'], ['Accès', 'Maison à un étage'], ['Statut', 'Propriétaire']] },
  },
  {
    id: 'ravalement', nom: 'Ravalement', slug: 'leads-ravalement-facade', code: 'Ravalement',
    titre: 'La façade fait peur aux voisins.',
    texte: 'Enduit qui se fissure, peinture qui cloque, façade noircie. Si vous avez déjà l’échafaudage, c’est du chantier en plus sur la même maison.',
    alerte: 'Façade fissurée à reprendre',
    fiche: { init: 'NV', nom: 'Nathalie V.', ville: 'Melun · 77000', mail: 'n•••••@gmail.com', reponses: [['Travaux', 'Ravalement'], ['Façade', 'Enduit fissuré'], ['Logement', 'Maison'], ['Statut', 'Propriétaire']] },
  },
];
// Espaces insécables devant : ; ? ! € » et dans « 24 h », pour ne jamais commencer une ligne par un signe.
const typo = (v) => {
  if (typeof v === 'string') return /^https?:/.test(v) ? v : v.replace(/ ([:;?!€»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (h|HT|contacts)\b/g, '$1\u00a0$2').replace(/€ HT/g, '€\u00a0HT');
  if (Array.isArray(v)) return v.map(typo);
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'code' ? x : typo(x)])) : v;
};
export const CHANTIERS = typo(CHANTIERS_BRUT);
export const chantierDe = (slug) => CHANTIERS.find((c) => c.slug === slug);

// Les quatre questions que les couvreurs posent avant d'acheter, avec la réponse telle quelle.
const FRANCHISE_BRUT = [
  ['Combien, et combien au minimum ?', '30 € HT le contact, quel que soit le chantier. La première commande commence à 10 contacts, soit 300 € HT. Pas d’abonnement, pas de frais de lancement : la publicité est comprise. Si on ne peut pas livrer tous vos contacts, on vous rembourse ceux qui manquent.'],
  ['C’est vraiment que pour moi ?', 'Oui. Le contact part chez un seul professionnel, et on ne le revend pas. Le formulaire porte le nom de votre entreprise. On ne peut pas empêcher la personne d’avoir appelé un voisin couvreur de son côté : rappelez vite.'],
  ['Et si le contact est mauvais ?', 'Un doublon ou un contact hors de votre zone est remplacé après vérification, si vous le signalez sous 72 h. Ce sont les deux seuls cas. Un faux numéro, un locataire, quelqu’un qui ne décroche pas ou qui change d’avis : pas remplacé. On préfère vous le dire avant.'],
  ['Je les reçois quand ?', 'Les premiers contacts arrivent sous 24 h ouvrées après réception de votre paiement. Ensuite, ils tombent au fil des demandes, dans votre espace client, avec un e-mail à chaque contact. Vous pouvez aussi activer la notification sur votre téléphone.'],
];

const etancheite = {
  alerte2: ['Garage : l’eau stagne', 'Angers · 49000'],
  h1: ['Leads étanchéité toiture,', 'à vous seul.'],
  chapo: 'Des propriétaires avec un toit-terrasse, un garage ou une extension qui prend l’eau. Ils ont demandé eux-mêmes à être rappelés. 30 € HT le contact, dès 10 contacts, sans abonnement.',
  sujet: 'étanchéité',
  definition: 'Un particulier qui a rempli une demande de rappel pour l’étanchéité d’un toit plat, d’une terrasse ou d’une extension : coordonnées, type de support, signe visible (cloque, eau qui stagne, trace au plafond) et urgence.',
  qualif: 'Avant d’appeler, vous savez si c’est un toit-terrasse, un garage ou une extension, et si l’eau entre déjà.',
  champs: [['Support', 'Toit-terrasse, garage, extension, balcon'], ['Problème', 'Eau qui stagne, cloque, trace au plafond'], ['Urgence', 'L’eau entre, ou projet'], ['Statut', 'Propriétaire ou locataire']],
  casTitre: ['Ce qu’on vous', 'demande sur un toit plat.'],
  cas: [
    ['Toit-terrasse à reprendre', 'La membrane a vieilli, elle cloque ou se déchire. Le propriétaire a souvent déjà fait poser une rustine qui n’a pas tenu.'],
    ['Extension ou garage', 'Petite surface, accès facile. Un bon chantier pour un artisan seul ou à deux.'],
    ['Fuite dont on ne trouve pas l’origine', 'L’eau ressort loin du trou. La demande commence par une recherche de fuite : faites-la payer ou annoncez-la dans le devis.'],
  ],
  appel: [
    ['Le toit est-il accessible à pied ?', 'Une terrasse où l’on marche, un toit technique et un toit végétalisé ne se traitent pas pareil.'],
    ['Qu’y a-t-il par-dessus : gravier, dalles, rien ?', 'Tout ce qu’il faut enlever avant de voir la membrane entre dans le prix.'],
    ['Où l’eau apparaît-elle, et quand ?', 'Après chaque pluie, près d’un mur ou d’une évacuation : vous arrivez avec une idée.'],
    ['Pouvez-vous m’envoyer deux photos ?', 'Une vue d’ensemble et le relevé contre le mur suffisent souvent à savoir si vous vous déplacez.'],
  ],
  faq: [
    ['Combien coûte un lead étanchéité ?', '30 € HT le contact, publicité comprise, dès 10 contacts. Le prix est le même que pour les autres chantiers de toiture.'],
    ['Puis-je recevoir seulement de l’étanchéité ?', 'Oui. Vous choisissez les chantiers avant le lancement, et le formulaire est réglé dessus. Prévoyez une zone large.'],
    ['Recevez-vous aussi des demandes de copropriétés ?', 'La campagne vise des particuliers propriétaires. Un copropriétaire peut répondre, mais il ne décide pas seul des travaux sur un toit commun : dites-nous si vous préférez écarter les appartements.'],
    ['Que se passe-t-il si le contact est hors de ma zone ?', 'Vous le signalez sous 72 h depuis votre espace client. Après vérification, il est remplacé.'],
  ],
};

const ravalement = {
  alerte2: ['Peinture qui cloque', 'Dijon · 21000'],
  h1: ['Leads ravalement de façade,', 'à vous seul.'],
  chapo: 'Des propriétaires qui veulent refaire leur façade et ont demandé à être rappelés. Enduit, peinture, fissures, nettoyage : vous dites ce que vous faites. 30 € HT le contact, dès 10 contacts, sans abonnement.',
  sujet: 'ravalement',
  definition: 'Un particulier qui a rempli une demande de rappel pour le ravalement de sa maison : coordonnées, état de la façade, type de travaux voulu et délai.',
  qualif: 'Avant d’appeler, vous savez si la façade est à nettoyer, à repeindre ou à reprendre, et sur quel type de maison.',
  champs: [['Façade', 'Enduit, peinture, pierre, brique'], ['Problème', 'Fissures, peinture qui cloque, saletés'], ['Logement', 'Maison ou appartement'], ['Statut', 'Propriétaire ou locataire']],
  casTitre: ['Trois façades,', 'trois devis différents.'],
  cas: [
    ['Façade sale', 'Traces noires, mousse, coulures. Le propriétaire veut un nettoyage et souvent une protection derrière.'],
    ['Façade abîmée', 'Fissures, enduit qui sonne creux, peinture qui part. Il faut venir voir avant de donner un prix.'],
    ['Façade et toit ensemble', 'L’échafaudage est là : gouttières, débords et rives se regardent en même temps.'],
  ],
  appel: [
    ['Depuis quand voyez-vous ces fissures ?', 'Une fissure qui s’ouvre n’est pas un travail de peinture. Voyez-la avant de promettre quoi que ce soit.'],
    ['Combien de côtés voulez-vous refaire ?', 'Une façade sur rue ou la maison entière : la surface change tout.'],
    ['Peut-on poser un échafaudage tout autour ?', 'Trottoir, véranda, terrain du voisin : l’accès pèse lourd dans le prix.'],
    ['La façade a-t-elle déjà été refaite ?', 'Une vieille peinture ou un ancien enduit change la préparation, donc le prix. Restez sur la façade : l’appel porte sur ce que la personne a demandé.'],
  ],
  faq: [
    ['Combien coûte un lead ravalement ?', '30 € HT le contact, publicité comprise, dès 10 contacts.'],
    ['Ravalement ou isolation par l’extérieur : est-ce le même lead ?', 'Non. Le ravalement refait la peau de la maison. L’isolation par l’extérieur ajoute un isolant dessous, et c’est une campagne à part chez Kairn. Dites-nous si vous faites les deux.'],
    ['Un ravalement peut-il obliger à isoler ?', 'Oui, dans certains cas : quand on refait l’enduit ou le parement sur au moins 50 % d’une façade de locaux chauffés, en béton, ciment, terre cuite ou métal. Il y a des exceptions, par exemple un bâtiment construit après 2001 ou un coût disproportionné. Vérifiez avant de faire le devis (Code de la construction, art. R173-1 à R173-7 ; fiche justice.fr mise à jour le 29/07/2025).'],
    ['Je suis couvreur, puis-je prendre aussi du ravalement ?', 'Oui, si vous le faites vraiment et que votre assurance le couvre. Vous pouvez mélanger toiture et ravalement dans la même commande : c’est le même prix.'],
    ['Le contact est-il envoyé à d’autres entreprises ?', 'Non. Il part chez un seul professionnel et n’est pas revendu.'],
  ],
  liens: ['leads-isolation-thermique-exterieur'],
};

const demoussage = {
  alerte2: ['Gouttières bouchées', 'Brive · 19100'],
  h1: ['Leads démoussage de toiture,', 'à vous seul.'],
  chapo: 'Des propriétaires qui voient leur toit verdir et ont demandé à être rappelés. Des chantiers courts, pour remplir les trous du planning. 30 € HT le contact, dès 10 contacts, sans abonnement.',
  sujet: 'démoussage',
  definition: 'Un particulier qui a rempli une demande de rappel pour nettoyer ou démousser son toit : coordonnées, type de couverture, hauteur de la maison et délai.',
  qualif: 'Avant d’appeler, vous savez en quoi est le toit et combien la maison a d’étages.',
  champs: [['Couverture', 'Tuiles, ardoise, autre'], ['Hauteur', 'Plain-pied, un étage, deux et plus'], ['Travaux', 'Nettoyage, traitement, gouttières'], ['Statut', 'Propriétaire ou locataire']],
  casTitre: ['Un chantier court,', 'un client qui vous connaît.'],
  cas: [
    ['Le toit vert', 'Mousse et lichen sur la pente à l’ombre. Nettoyage, traitement, et vous repartez.'],
    ['Les gouttières qui débordent', 'La mousse tombe et bouche tout. Le nettoyage des gouttières se vend avec.'],
    ['La tuile cassée au passage', 'Vous en voyez une ? Montrez la photo, sans pousser : le propriétaire décide.'],
  ],
  calculNote: 'Un démoussage rapporte moins qu’une réfection : faites ce calcul avec votre vrai prix moyen avant de commander. Si le compte n’y est pas, prenez plutôt des fuites ou des réfections.',
  appel: [
    ['Quand le toit a-t-il été nettoyé pour la dernière fois ?', 'Jamais, ou il y a vingt ans : prévoyez du temps et regardez l’état des tuiles.'],
    ['En quoi est la couverture ?', 'Une ardoise fragile ou une plaque ancienne ne se nettoie pas comme une tuile. Au moindre doute sur de l’amiante, on n’y touche pas.'],
    ['Avez-vous vu de l’eau à l’intérieur ?', 'Si oui, ce n’est plus un nettoyage : c’est une réparation à voir d’abord.'],
    ['Qu’y a-t-il au pied des murs ?', 'Potager, bassin, voiture : à protéger, et à dire avant.'],
  ],
  faq: [
    ['Combien coûte un lead démoussage ?', '30 € HT le contact, publicité comprise, dès 10 contacts.'],
    ['Est-ce rentable d’acheter des leads pour du démoussage ?', 'Cela dépend de votre prix et de la part des contacts que vous signez. Divisez ce que vous payez en contacts par le nombre de chantiers signés, puis comparez à ce qu’il vous reste sur un chantier. Notre calculateur gratuit le fait pour vous.'],
    ['À quelle période lancer une campagne ?', 'Quand vous avez des trous dans le planning. Vous fixez le nombre de contacts, et vous ne recommandez que si vous voulez continuer.'],
    ['Puis-je refuser le démoussage et garder le reste ?', 'Oui. Vous choisissez les chantiers avant le lancement. Ceux que vous ne faites pas ne sont pas dans la campagne.'],
  ],
};

const reparation = {
  alerte2: ['Tuiles envolées', 'Dieppe · 76200'],
  h1: ['Leads fuite et réparation de toiture,', 'à vous seul.'],
  chapo: 'Des propriétaires qui ont une fuite ou des tuiles à remplacer, et qui ont demandé à être rappelés. 30 € HT le contact, dès 10 contacts, sans abonnement.',
  sujet: 'réparation',
  definition: 'Un particulier qui a rempli une demande de rappel pour une fuite ou une réparation de toit : coordonnées, type de couverture, ce qu’il voit (tache, tuile cassée, eau qui entre) et urgence.',
  qualif: 'Avant d’appeler, vous savez si l’eau entre en ce moment ou si c’est une réparation à prévoir.',
  champs: [['Problème', 'Fuite, tuiles cassées, faîtage, gouttière'], ['Urgence', 'L’eau entre, ou à prévoir'], ['Couverture', 'Tuiles, ardoise, zinc, bac acier'], ['Statut', 'Propriétaire ou locataire']],
  casTitre: ['Celui qui rappelle', 'le premier a l’avantage.'],
  cas: [
    ['L’eau entre', 'Le propriétaire a mis une bassine. Il lui faut une date, même pour une bâche. Rappelez dès que vous descendez du toit, même le soir.'],
    ['Après un coup de vent', 'Tuiles envolées, faîtage déplacé. Demandez tout de suite s’il a prévenu son assurance et pris des photos.'],
    ['La petite reprise', 'Trois tuiles, un solin. Peu d’argent sur le moment, mais un client qui vous connaît pour la suite.'],
  ],
  appel: [
    ['L’eau entre-t-elle en ce moment ?', 'Si oui, donnez une heure de passage avant de parler prix.'],
    ['Où est la tache, et sous quoi ?', 'Cheminée, fenêtre de toit, noue : trois endroits à regarder en premier.'],
    ['Avez-vous prévenu votre assurance ?', 'Si un dossier est ouvert, votre devis et vos photos vont lui servir.'],
    ['De quand date la couverture ?', 'Un toit en fin de vie se répare une fois, pas trois. Dites-le, photos à l’appui.'],
  ],
  faq: [
    ['Combien coûte un lead fuite de toiture ?', '30 € HT le contact, publicité comprise, dès 10 contacts.'],
    ['Est-ce un service d’urgence en direct ?', 'Non. Vous recevez une demande de rappel, pas un appel en direct. La fiche dit si l’eau entre : c’est à vous de rappeler vite. Un e-mail part à chaque contact, et vous pouvez activer la notification sur votre téléphone.'],
    ['Je travaille seul, et si je reçois trop de demandes ?', 'Vous fixez le nombre total de contacts à la commande, dès 10. Une fois livrés, tout s’arrête : vous ne recommandez que si vous en voulez d’autres.'],
    ['Puis-je recevoir des fuites et des réfections ?', 'Oui, dans la même commande et au même prix. La fiche indique lequel des deux, pour que vous sachiez qui rappeler d’abord.'],
  ],
};

const LEGAL_NOM = ['Votre nom est dans le formulaire', [
  ['Depuis le 11/08/2026, appeler un particulier exige son accord préalable, et cet accord doit nommer le professionnel qui appellera (Code de la consommation, '],
  ['art. L223-1', 'https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006069565/LEGISCTA000032221441'],
  [' et '],
  ['art. R223-1', 'https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000054483939'],
  ['). Le formulaire de votre campagne porte donc le nom de votre entreprise. Cet accord vaut un an au plus.'],
]];

const PAGES_BRUT = {
  [HUB]: {
    h1: ['Leads toiture.', 'Un propriétaire, un seul couvreur :', 'vous.'],
    chapo: 'Fuite, réfection, étanchéité, charpente, démoussage, ravalement : vous choisissez vos chantiers et votre zone. On fait la publicité, on la paie, et vous recevez le nom, le téléphone et le problème. 30 € HT le contact, dès 10 contacts, sans abonnement.',
    sujet: 'toiture',
    definition: 'Un particulier qui a rempli lui-même une demande de rappel pour son toit ou sa façade : coordonnées, statut d’occupation, nature des travaux (fuite, réfection, étanchéité, charpente, démoussage, ravalement), type de couverture et urgence.',
    qualif: 'Avant d’appeler, vous savez de quel chantier il s’agit, sur quelle couverture, et si c’est urgent.',
    champs: [['Travaux', 'Fuite, réfection, étanchéité, charpente, démoussage, ravalement'], ['Couverture', 'Tuiles, ardoise, zinc, bac acier'], ['Urgence', 'L’eau entre, ou projet'], ['Statut', 'Propriétaire ou locataire']],
    legal: [LEGAL_NOM, RENOV_LEGAL_DEMARCHAGE, LEGAL_RGPD, LEGAL_RESPONSABLE],
    faq: [
      ['Combien coûte un lead toiture ?', '30 € HT le contact, publicité comprise, pour tous les chantiers : fuite, réfection, étanchéité, charpente, démoussage et ravalement. Première commande dès 10 contacts, soit 300 € HT, sans abonnement.'],
      ['Où acheter des leads pour couvreur ?', 'Chez un fournisseur qui écrit noir sur blanc trois choses : à combien d’entreprises le contact est envoyé, son prix, et ce qui se passe pour un doublon ou un contact hors zone. Chez Kairn, un lead couvreur est envoyé à une seule entreprise, coûte 30 € HT, et se teste dès 10 contacts sans engagement.'],
      ['Comment avoir des chantiers de couverture quand on est seul ?', 'Le bouche-à-oreille et votre fiche Google restent la base, et ils sont gratuits. Les leads servent à remplir les trous : vous commandez 10 contacts, vous rappelez vite, et vous ne recommandez que si le compte y est.'],
      ['En combien de temps je reçois les premiers contacts ?', 'Sous 24 h ouvrées après réception de votre paiement. Le rythme ensuite dépend de votre zone, de la saison et des chantiers choisis.'],
      ['Puis-je choisir mes chantiers ?', 'Oui, avant le lancement. La publicité et le formulaire sont réglés sur les chantiers que vous faites. Si vous ne faites pas de charpente ou de démoussage, on ne lance pas de campagne dessus.'],
      ['Comment fonctionne la génération de leads pour un couvreur ?', 'Une publicité Facebook ou Instagram sur la toiture est diffusée dans votre zone. Le propriétaire intéressé remplit un formulaire : travaux, type de couverture, urgence, coordonnées. Vous recevez la fiche et vous le rappelez. Kairn crée la campagne, la paie et la règle.'],
      ['Que se passe-t-il si le contact ne répond pas ?', 'Il n’est pas remplacé : seuls le doublon et le contact hors zone le sont. Rappelez dans l’heure si vous pouvez, puis à un autre moment de la journée. Votre espace client garde la trace de chaque essai.'],
      ['Quelle zone puis-je demander ?', 'Toute la France métropolitaine. Vous choisissez au moins trois départements, ou une région, au moment de la commande. Un contact situé dans ces départements compte, même s’il est loin de chez vous.'],
      ['Est-ce que ce sont tous des propriétaires ?', 'La publicité s’adresse aux propriétaires, et la fiche indique le statut. Un locataire peut quand même répondre : posez la question en premier, car il n’est pas remplacé.'],
      ['A-t-on le droit de rappeler un lead toiture ?', 'Oui : la personne a donné son accord sur un formulaire qui nomme votre entreprise, comme l’exige le Code de la consommation depuis le 11/08/2026. Si la demande inclut l’isolation, la règle de la rénovation énergétique s’ajoute : rappel dans les 5 jours ouvrables, sur le seul objet demandé.'],
      ['Faut-il être RGE pour acheter des leads toiture ?', 'Non pour la couverture, la charpente, l’étanchéité, le démoussage et le ravalement. La qualification RGE ne compte que si vous proposez une isolation et que le client veut des aides.'],
      ['Refaire un toit peut-il obliger à isoler ?', 'Oui, dans certains cas : quand on remplace ou recouvre au moins 50 % de la couverture. Il y a des exceptions, par exemple un bâtiment construit après 2001 ou un coût disproportionné. Vérifiez avant de faire le devis (Code de la construction, art. R173-1 à R173-7 ; fiche justice.fr mise à jour le 29/07/2025).'],
      ['Lead toiture ou chantier en sous-traitance : quelle différence ?', 'En sous-traitance, une autre entreprise a signé le client et vous paie la pose. Avec un lead, le propriétaire devient votre client : vous faites la visite, le devis et la facture à votre nom. En échange, la signature dépend de vous.'],
      ['Garantissez-vous des chantiers signés ?', 'Non, et méfiez-vous de ceux qui le font. Kairn s’engage sur le contact : une vraie demande, dans votre zone, envoyée à vous seul. La signature dépend de votre visite et de votre devis.'],
    ],
    proches: ['leads-isolation-combles', 'leads-panneaux-solaires', 'leads-isolation-thermique-exterieur', 'leads-fenetres-menuiserie'],
  },
  'leads-etancheite-toiture': etancheite,
  'leads-ravalement-facade': ravalement,
  'leads-demoussage-toiture': demoussage,
  'leads-reparation-toiture': reparation,
};

export const FRANCHISE = typo(FRANCHISE_BRUT);
export const TOITURE_PAGES = typo(PAGES_BRUT);
