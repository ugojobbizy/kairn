// Pages « Leads {thématique} » (plan du 09/11/2026, SEO et GEO) : le catalogue léger, une entrée par page
// (adresse, nom, prix, titre et description pour Google). Il est chargé partout (menu, pied de page, routes, référencement) :
// le texte des pages vit dans contenus.js, chargé seulement avec la page (lead-page.jsx), et ses FAQ sont ajoutées
// aux données structurées au moment du pré-rendu (scripts/seo-prerender.mjs).
// Prix : PAC, ITE, PPV lus dans PRODUITS (produits.js, prix d'Ugo du 28/10) ; les autres sont sur devis (Ugo, 09/11).
// pret : false = page pas encore rédigée (ni route, ni lien, ni sitemap).
import { PRODUITS } from '../produits.js';
import { THEMATIQUES_DEVIS } from './codes.js';

export const MINIMUM = 10; // première commande, en contacts (Ugo, 04/12/2026 : « Test dès 10 leads », minimum de 50 supprimé partout)

export const GROUPES = [
  { id: 'renovation', eyebrow: 'Rénovation et habitat', titre: ['Leads pour les', 'installateurs et artisans.'], intro: 'Des propriétaires qui ont un projet de travaux et ont demandé à être rappelés. Pompe à chaleur, isolation et solaire sont ouverts en continu.' },
  { id: 'finance', eyebrow: 'Crédit et assurance', titre: ['Leads pour les', 'courtiers et assureurs.'], intro: 'Des particuliers qui ont demandé une étude ou un devis, transmis à un seul intermédiaire.' },
  { id: 'services', eyebrow: 'Santé, formation et services', titre: ['Leads pour les', 'professionnels de service.'], intro: 'Audition, formation, déménagement : une campagne dédiée à votre métier et à votre zone.' },
];

export const THEMATIQUES = [
  // ───────────────────────────── Pompe à chaleur ─────────────────────────────
  {
    pret: true,
    slug: 'leads-pompe-a-chaleur',
    code: 'PAC',
    produit: 'PAC',
    groupe: 'renovation',
    court: 'Pompe à chaleur',
    label: 'Leads pompe à chaleur',
    resume: 'Des propriétaires qui veulent remplacer leur chauffage par une pompe à chaleur.',
    maj: '2026-12-29',
    title: 'Leads pompe à chaleur exclusifs (PAC) dès 25 € HT · Kairn',
    description: 'Leads PAC exclusifs : des propriétaires qui ont demandé à être rappelés pour une pompe à chaleur. Dès 25 € HT le contact, à vous seul, sans engagement, test dès 10 contacts.',
  },

  // Pages à rédiger (étape 2 du plan) : métadonnées seulement, pour le maillage une fois prêtes.
  {
    "pret": true,
    "slug": "leads-panneaux-solaires",
    "code": "PPV",
    "produit": "PPV",
    "groupe": "renovation",
    "court": "Panneaux solaires",
    "label": "Leads panneaux solaires",
    "resume": "Des propriétaires qui veulent produire leur propre électricité avec des panneaux solaires.",
    "maj": "2026-12-08",
    "title": "Leads panneaux solaires exclusifs à 35 € HT · Kairn",
    "description": "Leads photovoltaïque exclusifs : des propriétaires qui ont demandé à être rappelés pour poser des panneaux solaires. 35 € HT le contact, sans engagement."
  },
  {
    "pret": true,
    "slug": "leads-isolation-thermique-exterieur",
    "code": "ITE",
    "produit": "ITE",
    "groupe": "renovation",
    "court": "Isolation par l’extérieur",
    "label": "Leads ITE",
    "resume": "Des propriétaires de maison qui veulent isoler leurs murs par l’extérieur.",
    "maj": "2026-12-29",
    "title": "Leads isolation et ITE exclusifs dès 25 € HT · Kairn",
    "description": "Leads ITE exclusifs : des propriétaires de maison qui ont demandé à être rappelés pour isoler leur façade. 27 € HT, 25 € HT à la première commande."
  },
  {
    "pret": true,
    "slug": "leads-isolation-combles",
    "code": "COMBLES",
    "produit": "COMBLES",
    "groupe": "renovation",
    "court": "Isolation des combles",
    "label": "Leads isolation des combles",
    "resume": "Des propriétaires qui veulent isoler leurs combles perdus ou aménagés.",
    "maj": "2026-12-29",
    "title": "Leads isolation des combles exclusifs dès 23 € HT · Kairn",
    "description": "Leads isolation des combles exclusifs : des propriétaires qui ont demandé à être rappelés pour isoler leurs combles. 25 € HT le contact, 23 € HT à la première commande."
  },
  {
    "pret": true,
    "slug": "leads-toiture",
    "enfants": ["leads-reparation-toiture", "leads-etancheite-toiture", "leads-demoussage-toiture", "leads-ravalement-facade"],
    "code": "TOITURE",
    "produit": "TOITURE",
    "groupe": "renovation",
    "court": "Toiture",
    "label": "Leads toiture",
    "resume": "Fuite, réfection, étanchéité, charpente, démoussage, ravalement : des propriétaires qui cherchent un couvreur.",
    "maj": "2026-12-29",
    "title": "Leads toiture exclusifs pour couvreurs à 30 € HT · Kairn",
    "description": "Leads toiture envoyés à un seul couvreur : fuite, réfection, étanchéité, charpente. 30 € HT le contact, dès 10, premiers contacts 24 h ouvrées après paiement."
  },
  {
    "pret": true,
    "slug": "leads-reparation-toiture",
    "code": "TOITURE",
    "produit": "TOITURE",
    "groupe": "renovation",
    "parent": "leads-toiture",
    "court": "Fuite et réparation",
    "label": "Leads fuite et réparation de toiture",
    "resume": "Des propriétaires qui ont une fuite ou des tuiles à remplacer.",
    "maj": "2026-12-29",
    "title": "Leads fuite et réparation de toiture à 30 € HT · Kairn",
    "description": "Des propriétaires avec une fuite ou des tuiles cassées, envoyés à un seul couvreur. 30 € HT le contact, dès 10 contacts, sans abonnement."
  },
  {
    "pret": true,
    "slug": "leads-etancheite-toiture",
    "code": "TOITURE",
    "produit": "TOITURE",
    "groupe": "renovation",
    "parent": "leads-toiture",
    "court": "Étanchéité",
    "label": "Leads étanchéité toiture",
    "resume": "Des propriétaires avec un toit-terrasse ou une extension qui prend l’eau.",
    "maj": "2026-12-29",
    "title": "Leads étanchéité toiture et toit-terrasse, 30 € HT · Kairn",
    "description": "Leads étanchéité : toit-terrasse, garage, extension. Le contact est envoyé à une seule entreprise. 30 € HT, dès 10 contacts, sans abonnement."
  },
  {
    "pret": true,
    "slug": "leads-demoussage-toiture",
    "code": "TOITURE",
    "produit": "TOITURE",
    "groupe": "renovation",
    "parent": "leads-toiture",
    "court": "Démoussage",
    "label": "Leads démoussage de toiture",
    "resume": "Des propriétaires qui veulent nettoyer et démousser leur toit.",
    "maj": "2026-12-29",
    "title": "Leads démoussage de toiture exclusifs à 30 € HT · Kairn",
    "description": "Leads démoussage et nettoyage de toiture, envoyés à un seul artisan. 30 € HT le contact, dès 10 contacts, sans abonnement. Vous choisissez la zone."
  },
  {
    "pret": true,
    "slug": "leads-ravalement-facade",
    "code": "TOITURE",
    "produit": "TOITURE",
    "groupe": "renovation",
    "parent": "leads-toiture",
    "court": "Ravalement",
    "label": "Leads ravalement de façade",
    "resume": "Des propriétaires qui veulent refaire ou nettoyer leur façade.",
    "maj": "2026-12-29",
    "title": "Leads ravalement de façade exclusifs à 30 € HT · Kairn",
    "description": "Leads ravalement : enduit, peinture, fissures, nettoyage de façade. Le contact va à une seule entreprise. 30 € HT, dès 10 contacts, sans abonnement."
  },
  {
    "pret": true,
    "slug": "leads-fenetres-menuiserie",
    "code": "MENUISERIE",
    "produit": "MENUISERIE",
    "groupe": "renovation",
    "court": "Fenêtres et menuiserie",
    "label": "Leads fenêtres et menuiserie",
    "resume": "Des propriétaires qui veulent remplacer leurs fenêtres, portes ou volets.",
    "maj": "2026-12-08",
    "title": "Leads fenêtres et menuiserie exclusifs à 25 € HT · Kairn",
    "description": "Leads menuiserie exclusifs : des propriétaires qui ont demandé à être rappelés pour changer leurs fenêtres, portes ou volets. 25 € HT, sans engagement."
  },
  {
    "pret": true,
    "slug": "leads-regroupement-de-credits",
    "code": "CREDIT",
    "groupe": "finance",
    "court": "Regroupement de crédits",
    "label": "Leads regroupement de crédits",
    "resume": "Des particuliers qui demandent à être rappelés pour regrouper leurs crédits en cours.",
    "maj": "2026-11-09",
    "title": "Leads regroupement de crédits exclusifs, sur devis · Kairn",
    "description": "Leads rachat de crédit exclusifs pour courtiers IOBSP : des particuliers qui demandent un rappel pour regrouper leurs crédits. Sur devis, sans engagement."
  },
  {
    "pret": true,
    "slug": "leads-assurance",
    "code": "ASSURANCE",
    "groupe": "finance",
    "enfants": [
      "leads-mutuelle-sante",
      "leads-assurance-emprunteur",
      "leads-contrat-obseques"
    ],
    "court": "Assurance",
    "label": "Leads assurance",
    "resume": "Des particuliers qui demandent à être rappelés pour leur mutuelle, leur assurance de prêt ou un contrat obsèques.",
    "maj": "2026-11-09",
    "title": "Leads assurance exclusifs pour courtiers, sur devis · Kairn",
    "description": "Leads assurance exclusifs pour courtiers et agents : mutuelle santé, assurance emprunteur, contrat obsèques. Demandes de rappel sur devis, sans engagement."
  },
  {
    "pret": true,
    "slug": "leads-mutuelle-sante",
    "code": "MUTUELLE",
    "groupe": "finance",
    "parent": "leads-assurance",
    "court": "Mutuelle santé",
    "label": "Leads mutuelle santé",
    "resume": "Des particuliers, seniors notamment, qui demandent à être rappelés pour revoir leur complémentaire santé.",
    "maj": "2026-11-09",
    "title": "Leads mutuelle santé exclusifs, seniors inclus · Kairn",
    "description": "Leads mutuelle santé exclusifs pour courtiers : des particuliers, seniors surtout, qui veulent changer de complémentaire. Sur devis, sans question santé."
  },
  {
    "pret": true,
    "slug": "leads-assurance-emprunteur",
    "code": "EMPRUNTEUR",
    "groupe": "finance",
    "parent": "leads-assurance",
    "court": "Assurance emprunteur",
    "label": "Leads assurance emprunteur",
    "resume": "Des emprunteurs qui demandent à être rappelés pour changer l’assurance de leur prêt immobilier.",
    "maj": "2026-11-09",
    "title": "Leads assurance emprunteur exclusifs, loi Lemoine · Kairn",
    "description": "Leads assurance emprunteur exclusifs : des emprunteurs qui veulent changer d’assurance de prêt grâce à la loi Lemoine. Sur devis, sans question de santé."
  },
  {
    "pret": true,
    "slug": "leads-contrat-obseques",
    "code": "OBSEQUES",
    "groupe": "finance",
    "parent": "leads-assurance",
    "court": "Contrat obsèques",
    "label": "Leads contrat obsèques",
    "resume": "Des particuliers qui demandent à être rappelés pour financer leurs obsèques par un contrat d’assurance.",
    "maj": "2026-11-09",
    "title": "Leads contrat obsèques exclusifs, sur devis · Kairn",
    "description": "Leads contrat obsèques exclusifs pour courtiers et assureurs : des particuliers qui veulent financer leurs obsèques à l’avance. Sur devis, sans engagement."
  },
  {
    "pret": true,
    "slug": "leads-appareils-auditifs",
    "code": "AUDITION",
    "groupe": "services",
    "court": "Appareils auditifs",
    "label": "Leads appareils auditifs",
    "resume": "Des personnes qui veulent faire un bilan auditif dans un centre près de chez elles.",
    "maj": "2026-11-09",
    "title": "Leads appareils auditifs et audition exclusifs · Kairn",
    "description": "Leads audition exclusifs pour audioprothésistes : des personnes qui demandent un bilan auditif dans votre centre. Sur devis, sans engagement."
  },
  {
    "pret": true,
    "slug": "leads-formation-professionnelle",
    "code": "FORMATION",
    "groupe": "services",
    "court": "Formation professionnelle",
    "label": "Leads formation professionnelle",
    "resume": "Des dirigeants et des RH qui veulent former leurs salariés, financement entreprise ou OPCO.",
    "maj": "2026-11-09",
    "title": "Leads formation professionnelle entreprises · Kairn",
    "description": "Leads formation exclusifs pour organismes Qualiopi : dirigeants et RH qui veulent former leurs salariés, financé par l’entreprise ou l’OPCO. Sur devis."
  },
  {
    "pret": true,
    "slug": "leads-demenagement",
    "code": "DEMENAGEMENT",
    "groupe": "services",
    "court": "Déménagement",
    "label": "Leads déménagement",
    "resume": "Des particuliers qui préparent un déménagement et demandent un devis.",
    "maj": "2026-11-09",
    "title": "Leads déménagement exclusifs, sur devis · Kairn",
    "description": "Leads déménagement exclusifs : des particuliers qui demandent un devis, avec volume en m³, date, trajet, étage et ascenseur. Sur devis, sans engagement."
  },
];

// Contrôle au chargement : chaque code de page existe au catalogue (prix) ou dans la liste des devis.
for (const t of THEMATIQUES) {
  const connu = t.produit ? PRODUITS.some((p) => p.code === t.produit) : THEMATIQUES_DEVIS.some((d) => d.code === t.code);
  if (!connu) throw new Error(`thematiques.js : code inconnu ${t.code}`);
}

export const PRETES = THEMATIQUES.filter((t) => t.pret);
export const parSlug = (slug) => THEMATIQUES.find((t) => t.slug === slug);
export const prixDe = (t) => (t.produit ? PRODUITS.find((p) => p.code === t.produit).prix : null);
export const produitDe = (t) => (t.produit ? PRODUITS.find((p) => p.code === t.produit) : null);
export const commandeHref = (t) => `/commander?thematique=${t.code}`;
export const dateMaj = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
