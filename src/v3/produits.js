// Catalogue Kairn Leads. Prix donnés par Ugo le 28/10/2026 (PAC 28 €, ITE 27 €, PPV 35 €), affichés HT.
// Ce que contient chaque contact (formulaire de la campagne ITE, à confirmer pour PAC et PPV).
export const CONTENU_CONTACT = ['Nom, téléphone, e-mail et code postal', 'Propriétaire ou non, type de logement', 'Chauffage et surface'];

export const PRODUITS = [
  {
    code: 'PAC',
    nom: 'Pompe à chaleur',
    prix: 28,
    // Ugo, 04/12/2026 (choix cliqué) : « 25 € dès 100 leads », 28 € en dessous.
    palier: { des: 100, prix: 25 },
    // Ugo, 05/12/2026 : « promo première commande leads a 25€ ».
    premiere: 25,
    accroche: 'Des particuliers qui ont demandé à être rappelés pour installer une pompe à chaleur.',
  },
  {
    code: 'ITE',
    nom: 'Isolation par l’extérieur',
    prix: 27,
    // Ugo, 06/12/2026 (choix cliqué) : « 25 € HT, puis 27 € ».
    premiere: 25,
    accroche: 'Des particuliers qui ont demandé à être rappelés pour isoler leurs murs par l’extérieur.',
  },
  {
    code: 'COMBLES',
    nom: 'Isolation des combles',
    prix: 25,
    // Ugo, 04/12/2026 : « 23 euros le lead pour la première commande Ensuite c'est 25 ».
    premiere: 23,
    accroche: 'Des propriétaires qui ont demandé à être rappelés pour isoler leurs combles.',
  },
  {
    code: 'TOITURE',
    nom: 'Toiture',
    prix: 30, // Ugo, 05/12/2026, au clic : « 30 € HT » (comparatif toiture : Kairn sur devis perdait le critère du prix publié).
    accroche: 'Des propriétaires qui ont demandé un couvreur pour leur toiture.',
  },
  {
    code: 'MENUISERIE',
    nom: 'Fenêtres et menuiserie',
    prix: 25, // Ugo, 05/12/2026, au clic : « 25 € HT ».
    accroche: 'Des propriétaires qui ont demandé à être rappelés pour changer leurs fenêtres, portes ou volets.',
  },
  {
    code: 'PPV',
    nom: 'Photovoltaïque',
    prix: 35,
    accroche: 'Des particuliers qui ont demandé à être rappelés pour poser des panneaux solaires.',
  },
];

// Ce qui vaut pour tous les produits (bible de copy Kairn, 27/10/2026).
export const GARANTIES = [
  'Chaque contact est envoyé à un seul installateur',
  // Ugo, 29/10/2026 : « je ne remplace pas les faux numéros, je remplace que les doublons et les hors zone ».
  'Doublon ou hors zone : remplacé',
  // Ugo, 04/12/2026 : preuve datée du consentement et RGPD jointe à chaque lead ; 3 ans = minimum du décret n° 2026-662.
  'Preuve de consentement jointe, conservée 3 ans',
  'Sans engagement : vous arrêtez quand vous voulez',
];

export const prixHT = (n) => `${n} € HT`;
// Prix le plus bas réellement accessible (première commande ou palier) : c'est lui qu'on écrit en premier, avec ses conditions.
export const prixMin = (p) => Math.min(p.prix, p.premiere || p.prix, p.palier ? p.palier.prix : p.prix);
export const prixCourt = (p) => `${prixMin(p) < p.prix ? 'dès ' : ''}${prixHT(prixMin(p))}`;
// Prix dégressif : « 25 € HT dès 100 contacts » (null si le produit n'en a pas).
// Ou prix de première commande : « 23 € HT à la première commande ».
export const palierTexte = (p) => {
  if (p && p.palier && p.premiere === p.palier.prix) return `${p.premiere} € HT à la première commande ou dès ${p.palier.des} contacts`;
  if (p && p.palier) return `${p.palier.prix} € HT dès ${p.palier.des} contacts`;
  if (p && p.premiere) return `${p.premiere} € HT à la première commande`;
  return null;
};
