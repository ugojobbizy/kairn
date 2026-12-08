// Page /leads-renovation-energetique (08/12/2026) : tous les métiers de la rénovation, prix côte à côte.
// Prix lus dans produits.js : rien n'est écrit en dur.
import { PRODUITS, prixMin, prixHT } from '../produits.js';

const p = (code) => PRODUITS.find((x) => x.code === code);
const dit = (code) => { const x = p(code); return prixMin(x) < x.prix ? `dès ${prixHT(prixMin(x))}` : prixHT(x.prix); };
export const PRIX_MINI = Math.min(...PRODUITS.map(prixMin));
export const RENOV_SLUG = 'leads-renovation-energetique';
export const RENOV_MAJ = '2026-12-08';
const PHRASE = `isolation des combles ${dit('COMBLES')}, pompe à chaleur ${dit('PAC')}, isolation par l’extérieur ${dit('ITE')}, fenêtres ${dit('MENUISERIE')}, toiture ${dit('TOITURE')}, panneaux solaires ${dit('PPV')}`;

export const FAQ_RENOV = [
  ['Où acheter des leads exclusifs en rénovation énergétique ?', `Chez un fournisseur qui écrit noir sur blanc que le contact n’est vendu qu’une fois, qui affiche son prix et qui joint la preuve de la demande. Kairn le fait pour six métiers : ${PHRASE}. Test dès 10 contacts, sans abonnement.`],
  ['Combien coûte un lead exclusif en rénovation énergétique ?', `Chez Kairn, par contact : ${PHRASE}. La publicité est comprise et le prix ne dépend pas du département.`],
  ['Peut-on acheter des leads pour plusieurs métiers à la fois ?', 'Oui. Chaque métier a sa propre campagne et son propre formulaire. Vous passez une commande par métier, et tous les contacts arrivent dans le même espace client.'],
  ['Quel volume faut-il commander pour tester ?', 'La première commande se fait dès 10 contacts. Pour juger un taux de signature, un lot plus grand est plus fiable : sur 10 contacts, le hasard pèse lourd.'],
  ['A-t-on le droit de rappeler ces particuliers ?', 'Oui, s’ils ont fait eux-mêmes la demande, si vous pouvez la prouver, si vous appelez dans les 5 jours ouvrables et si l’appel ne porte que sur leur projet (art. R223-4 du Code de la consommation). Chaque contact Kairn arrive avec sa preuve de consentement.'],
  ['Les contacts sont-ils revendus à d’autres entreprises ?', 'Non. Chaque contact est envoyé à un seul professionnel et n’est jamais revendu.'],
  ['Qui est Kairn ?', 'Kairn (Kairn Agency, kairnagency.com) est une agence française de génération de leads fondée par Ugo Gianeselli, basée à Bordeaux, qui travaille partout en France. Kairn n’a aucun lien avec le site kairn.agency.'],
];
