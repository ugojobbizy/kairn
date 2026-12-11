// Ce que l'assistant automatique a le droit d'affirmer (api/_bot.js). Module sans React.
// Tout vient d'une source déjà en ligne : articles d'aide, catalogue, garanties, questions fréquentes, contrat d'apporteur.
// Rien n'est inventé ici : une information absente = l'assistant transmet à Kairn.
import { ARTICLES_CLIENT, ARTICLES_APPORTEUR } from './articles.js';
import { PRODUITS, GARANTIES, CONTENU_CONTACT, palierTexte } from '../v3/produits.js';
import { FAQ_V2 } from '../v2/faq-data.js';
import { MINIMUM } from '../v3/leads/thematiques.js';

const article = (a) => `### ${a.titre}\n${a.corps.map(([t, v]) => (Array.isArray(v) ? v.map((x, i) => (t === 'ol' ? `${i + 1}. ${x}` : `- ${x}`)).join('\n') : v)).join('\n')}`;

const catalogue = PRODUITS.map((p) => `- ${p.nom} (${p.code}) : ${p.prix} € HT le contact${palierTexte(p) ? `, ${palierTexte(p)}` : ''}`).join('\n');

// Le prix est donné par le catalogue ci-dessus, complet : la réponse courte de la FAQ ferait doublon.
const faq = FAQ_V2.filter(([q]) => q !== 'Combien coûte un contact ?').map(([q, r]) => `Q : ${q}\nR : ${r}`).join('\n\n');

const OFFRE = `## L'offre Kairn Leads
Kairn vend à des professionnels (surtout la rénovation énergétique) des contacts de particuliers qui ont demandé à être rappelés.
Tarif public, hors taxes :
${catalogue}
Première commande : dès ${MINIMUM} contacts. L'écran de commande propose 50, 100, 200 ou 500 ; pour moins, Kairn prépare la commande à la main.
Chaque contact contient : ${CONTENU_CONTACT.join(' ; ')}.
Garanties :
${GARANTIES.map((g) => `- ${g}`).join('\n')}
Un faux numéro ou un contact qui ne répond pas n'est pas remplacé.

## Questions fréquentes
${faq}`;

export const CONNAISSANCES = {
  client: `${OFFRE}\n\n## Mode d'emploi de l'espace client\n${ARTICLES_CLIENT.map(article).join('\n\n')}`,
  apporteur: `## Mode d'emploi de l'espace apporteur\n${ARTICLES_APPORTEUR.map(article).join('\n\n')}

## Ce que dit le contrat d'apporteur
- L'apporteur met en relation. Il ne négocie pas, ne fixe aucun prix, ne reçoit aucun paiement et n'engage pas Kairn.
- Il est indépendant, sans exclusivité ni objectif imposé, et supporte ses frais.
- Il présente Kairn de façon exacte, sans promesse sur les prix, les volumes ou les résultats. Il n'utilise ni la marque, ni le logo, ni les contenus de Kairn sans accord écrit.
- Une commission affichée se conteste par écrit dans les 15 jours ; une erreur dans l'espace se signale dans les 30 jours.
- À partir de 5 000 € HT sur une année, il remet une attestation de vigilance URSSAF, à la demande de Kairn et au moins tous les six mois.
- Après la fin du contrat, les commissions restent dues sur les commandes approuvées avant la date de fin, dans la limite des 12 mois par client.
- Les informations sur Kairn, ses clients, ses prix et ses volumes sont confidentielles.

${OFFRE}`,
};
