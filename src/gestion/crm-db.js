import { useCallback, useEffect, useState } from 'react';
import { db, appareilHeaders } from '../espace/db.js';

// Données du CRM d'Ugo (07/12/2026) : tables crm_* de la base kairn, voir supabase/2026-12-07-crm.sql.
// Toutes les écritures rendent { error } (texte lisible) ou { ok: true, … }. En aperçu de développement, tout vit en mémoire.

export const STATUTS = { nouveau: 'Nouveau', contacte: 'Contacté', discussion: 'En discussion', rdv: 'RDV', offre: 'Offre envoyée', client: 'Client', perdu: 'Perdu' };
// Deux catégories séparées (Ugo, 11/12/2026) : un prospect avance dans ETAPES_PROSPECT, un client dans ETAPES_CLIENT.
export const { client: _client, ...ETAPES_PROSPECT } = STATUTS;
export const ETAPES_CLIENT = { onboarding: 'Onboarding', preparation: 'Pubs en préparation', en_ligne: 'Campagne en ligne', renouveler: 'À renouveler', arrete: 'Arrêté' };
export const estClient = (c) => c.statut === 'client';
// Colonnes réglées par Ugo (29/12/2026), table crm_etapes : noms et ordre des étapes d'origine, et colonnes créées (« col:… »).
export function listeEtapes(rows, client) {
  const cat = client ? 'clients' : 'prospects';
  const r = (rows || []).filter((x) => x.categorie === cat);
  const origine = Object.entries(client ? ETAPES_CLIENT : ETAPES_PROSPECT).map(([cle, nom], i) => { const x = r.find((y) => y.cle === cle); return { cle, nom: x?.nom || nom, ordre: x ? x.ordre : i * 10, perso: false }; });
  return [...origine, ...r.filter((x) => estPerso(x.cle)).map((x) => ({ cle: x.cle, nom: x.nom, ordre: x.ordre, perso: true }))].sort((a, b) => a.ordre - b.ordre);
}
export const nomsEtapes = (rows, client) => Object.fromEntries(listeEtapes(rows, client).map((e) => [e.cle, e.nom]));
export const estPerso = (cle) => String(cle).startsWith('col:');
// Le nom de départ dans la clé la rend lisible en base ; elle ne change plus ensuite.
export const nouvelleCle = (nom) => `col:${`${nom.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${Math.random().toString(36).slice(2, 8)}`.replace(/^-+/, '')}`;
const TEINTES = ['#0D9488', '#DB2777', '#CA8A04', '#7C3AED', '#EA580C', '#0891B2'];
export const teinte = (cle) => (estPerso(cle) ? TEINTES[[...cle].reduce((s, x) => s + x.charCodeAt(0), 0) % TEINTES.length] : undefined);
export const etapeDe = (c) => (estClient(c) ? c.etape_client || 'onboarding' : c.statut);
export const ORIGINES = { site: 'Site', meta: 'Pub Meta', appel_froid: 'Appel à froid', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', email: 'E-mail', recommandation: 'Recommandation', reseau: 'Réseau, salon', autre: 'Autre' };
export const TYPES = ['Artisan', 'PME', 'Réseau ou franchise', 'Régie', 'Agence', 'Courtier', 'Apporteur d’affaires', 'Autre'];
export const METIERS = { PAC: 'Pompe à chaleur', ITE: 'Isolation extérieure', COMBLES: 'Combles', PPV: 'Solaire', TOITURE: 'Toiture', MENUISERIE: 'Fenêtres', AUTRE: 'Autre' };
export const MOTIFS_PERTE = ['Pas intéressé', 'Trop cher', 'A déjà un fournisseur', 'Pas de place au planning', 'Injoignable', 'Hors cible', 'Autre'];
export const ECHANGES = { appel: 'Appelé', nrp: 'Pas de réponse', whatsapp: 'WhatsApp envoyé', email: 'E-mail envoyé', rdv: 'RDV pris' };

// Champs saisis dans la fiche, dans l'ordre d'affichage.
export const CHAMPS_ENTREPRISE = [['entreprise', 'Entreprise'], ['type_entreprise', 'Type d’entreprise'], ['activite', 'Ce qu’elle fait'], ['metiers', 'Métiers'], ['effectif', 'Effectif'], ['rge', 'RGE'], ['departements', 'Départements couverts'], ['code_postal', 'Code postal'], ['ville', 'Ville'], ['site', 'Site internet'], ['siret', 'SIRET']];
export const CHAMPS_CONTACT = [['prenom', 'Prénom'], ['nom', 'Nom'], ['fonction', 'Fonction'], ['telephone', 'Téléphone'], ['email', 'E-mail'], ['origine', 'Origine']];

// Jour local au format AAAA-MM-JJ (pas toISOString : à minuit passé, l'heure UTC donnerait la veille).
export const jourLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dansJours = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return jourLocal(d); };
export const jourFr = (j) => (j ? j.slice(0, 10).split('-').reverse().join('/') : '');

export const cleTel = (t) => { const n = String(t || '').replace(/\D/g, ''); return n.length >= 9 ? n.slice(-9) : null; };
// Recherche dans toutes les fiches : sans accents, mots dans n'importe quel ordre, numéro écrit 06…, +33 6…, 0033… ou en partie.
const sansAccent = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’'-]/g, ' ');
const chiffresTel = (t) => String(t || '').replace(/\D/g, '').replace(/^00/, '').replace(/^330/, '33');
export function chercheFiche(q) {
  const parNumero = !/[\p{L}@]/u.test(q);
  const mots = parNumero ? [chiffresTel(q)].filter(Boolean) : sansAccent(q).split(/\s+/).filter(Boolean);
  return (c) => {
    const cle = cleTel(c.telephone);
    const tel = `${chiffresTel(c.telephone)} ${cle ? `33${cle} 0${cle}` : ''}`;
    const texte = sansAccent([c.entreprise, c.prenom, c.nom, c.email, c.ville, c.code_postal, c.activite, c.siret].join(' '));
    return mots.length > 0 && mots.every((m) => texte.includes(m) || (/^\d{3,}$/.test(m) && tel.includes(m)));
  };
}
// À l'écran : 06 09 09 09 09 (Ugo, 30/12/2026). La base garde le numéro tel quel ; un numéro étranger ou incomplet s'affiche sans changement.
export const telFr = (t) => { const n = String(t || '').replace(/[^\d+]/g, '').replace(/^(\+|00)330?/, '0'); return /^0[1-9]\d{8}$/.test(n) ? n.replace(/(\d\d)(?=\d)/g, '$1 ') : t; };
export const lienTel = (t) => `tel:${String(t).replace(/[^\d+]/g, '')}`;
// Numéro au format international pour wa.me : 06… devient 336…
export const lienWhatsApp = (t) => { const n = String(t).replace(/[^\d+]/g, ''); return `https://wa.me/${n.startsWith('+') ? n.slice(1) : n.startsWith('00') ? n.slice(2) : n.replace(/^0/, '33')}`; };
export const nomContact = (c) => [c.prenom, c.nom].filter(Boolean).join(' ');
export const titreContact = (c) => c.entreprise || nomContact(c) || telFr(c.telephone) || c.email || 'Sans nom';

// À rappeler : demande entrante pas encore traitée, ou bouton « À rappeler » allumé à la main (a_rappeler_le).
export const demandeEnAttente = (c) => Boolean(c.demande_le) && (!c.traite_le || c.traite_le < c.demande_le);
export const aRappeler = (c) => (demandeEnAttente(c) || Boolean(c.a_rappeler_le)) && !c.ne_plus_contacter;
export const aRelancer = (c) => Boolean(c.relance_le) && c.relance_le <= jourLocal() && !c.ne_plus_contacter;
export const rdvDuJour = (c) => Boolean(c.rdv_le) && jourLocal(new Date(c.rdv_le)) === jourLocal();
// Demande confirmation puis supprime. Rend null si annulé.
export async function confirmerSuppressionClient(api, uid, nom) {
  if (!window.confirm(`Supprimer le client « ${nom} » ?\n\nSa fiche, son historique et son espace client disparaissent, et il ne peut plus se connecter à son espace.\nS’il a des bons de commande ou des contacts livrés, ces pièces restent dans Commandes et Leads pour la comptabilité.\n\nC’est irréversible.`)) return null;
  const r = await api.supprimerClient(uid);
  if (r.garde) window.alert(`« ${nom} » est supprimé. Ses bons de commande et contacts livrés sont conservés.`);
  return r;
}
export const nbAFaire = (contacts) => (contacts || []).filter((c) => aRappeler(c) || aRelancer(c) || rdvDuJour(c)).length;

function lisible(error) {
  const m = String(error?.message || error || '');
  if (error?.code === '23505') return 'Ce numéro est déjà sur une autre fiche.';
  if (m.includes('crm_commande_ouverte')) return 'Ce client a une commande en cours de livraison. Terminez-la d’abord, puis supprimez-le.';
  if (m.includes('crm_client')) return 'C’est un client : sa fiche ne se supprime pas, ses commandes doivent rester.';
  if (m.includes('crm_etape_occupee')) return 'Cette colonne contient encore des fiches : déplacez-les d’abord.';
  if (m.includes('crm_etape_inconnue')) return 'Cette colonne n’existe plus : rechargez la page.';
  if (m.includes('interdit')) return 'Fiche introuvable, ou accès expiré : rechargez la page.';
  return `Pas enregistré. Réessayez dans un instant.${m ? ` (${m.slice(0, 120)})` : ''}`;
}
const retour = ({ error }) => (error ? { error: lisible(error) } : { ok: true });

// Supabase rend 1 000 lignes au plus par appel.
async function tout(table, ordre) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await db.from(table).select('*').order(ordre, { ascending: false }).order(table === 'crm_pubs' ? 'ad_id' : 'id').range(i, i + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

const vraie = {
  async charger() {
    const [contacts, pubs, rejets, etat, etapes] = await Promise.all([tout('crm_contacts', 'created_at'), tout('crm_pubs', 'depense'),
      db.from('crm_rejets').select('*').neq('motif', 'test_meta').order('le', { ascending: false }).limit(50),
      db.from('crm_etat').select('*').eq('cle', 'meta').maybeSingle(), db.from('crm_etapes').select('*')]);
    if (rejets.error || etat.error || etapes.error) throw rejets.error || etat.error || etapes.error;
    return { contacts, pubs, rejets: rejets.data, etat: etat.data, etapes: etapes.data };
  },
  journal: async (id) => { const { data, error } = await db.from('crm_journal').select('*').eq('contact_id', id).order('le', { ascending: false }); return error ? { error: lisible(error) } : { data }; },
  async creer(f) {
    const { data, error } = await db.from('crm_contacts').insert(f).select('id').single();
    if (!error) return { ok: true, id: data.id };
    const cle = cleTel(f.telephone);
    if (error.code === '23505' && cle) {
      const { data: x } = await db.from('crm_contacts').select('id').eq('tel_cle', cle).maybeSingle();
      if (x) return { error: 'Cette personne a déjà une fiche.', existe: x.id };
    }
    return { error: lisible(error) };
  },
  // select().single() : sans lui, une mise à jour refusée par les droits passerait pour réussie (0 ligne, aucune erreur).
  modifier: async (id, f) => retour(await db.from('crm_contacts').update({ ...f, maj_le: new Date().toISOString() }).eq('id', id).select('id').single()),
  noter: async (id, type, texte, relance, rdv) => retour(await db.rpc('crm_noter', { p_contact: id, p_type: type, p_texte: texte || null, p_relance: relance || null, p_rdv: rdv || null })),
  statut: async (id, statut, motif) => retour(await db.rpc('crm_changer_statut', { p_contact: id, p_statut: statut, p_motif: motif || null })),
  etape: async (id, etape) => retour(await db.rpc('crm_changer_etape', { p_contact: id, p_etape: etape })),
  enregistrerEtapes: async (lignes) => retour(await db.from('crm_etapes').upsert(lignes, { onConflict: 'cle' })),
  supprimerEtape: async (cle) => retour(await db.from('crm_etapes').delete().eq('cle', cle).select('cle').single()),
  // Éteindre le bouton classe aussi la demande entrante comme traitée, sinon la fiche resterait « à rappeler ».
  async rappeler(id, oui) { const le = new Date().toISOString(); return this.modifier(id, oui ? { a_rappeler_le: le } : { a_rappeler_le: null, traite_le: le }); },
  supprimer: async (id) => retour(await db.rpc('crm_supprimer', { p_contact: id })),
  // Rend aussi garde : true si ses bons de commande et contacts livrés ont été conservés (comptabilité).
  async supprimerClient(uid) { const { data, error } = await db.rpc('crm_supprimer_client', { p_client: uid }); return error ? { error: lisible(error) } : { ok: true, garde: data === 'pieces_gardees' }; },
  modifierNote: async (id, texte) => retour(await db.from('crm_journal').update({ texte }).eq('id', id).select('id').single()),
  supprimerNote: async (id) => retour(await db.from('crm_journal').delete().eq('id', id).select('id').single()),
  async actualiserMeta() {
    try {
      const { data } = await db.auth.getSession();
      const r = await fetch('/api/livraison', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}`, ...appareilHeaders() }, body: JSON.stringify({ crmMeta: true }) });
      const b = await r.json().catch(() => ({}));
      return r.ok ? { ok: true, ...b } : { error: b.error || `http_${r.status}` };
    } catch (e) { return { error: String(e.message || e) }; }
  },
};

export function useCrm(apercu) {
  const [d, setD] = useState({ contacts: null, pubs: [], rejets: [], etat: null, etapes: [] });
  const [error, setError] = useState('');
  const [api, setApi] = useState(apercu ? null : vraie);
  useEffect(() => { if (apercu && import.meta.env.DEV) import('./crm-apercu.js').then((m) => setApi(m.apercuCrm())); }, [apercu]);
  const reload = useCallback(async () => {
    if (!api) return;
    try { setD(await api.charger()); setError(''); } catch (e) { setError(`Le CRM n’a pas pu être chargé. ${String(e?.message || '').slice(0, 120)}`); }
  }, [api]);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) reload(); }, 60000);
    return () => clearInterval(t);
  }, [reload]);
  return { ...d, error, reload, api };
}

// ─ Annuaire public des entreprises (API de l'État, sans clé) ─
const EFFECTIFS = { NN: '0 salarié ou non renseigné', '00': '0 salarié', '01': '1 à 2', '02': '3 à 5', 11: '6 à 9', 12: '10 à 19', 21: '20 à 49', 22: '50 à 99', 31: '100 à 199', 32: '200 à 249', 41: '250 à 499', 42: '500 à 999', 51: '1 000 et plus', 52: '1 000 et plus', 53: '1 000 et plus' };
// Codes d'activité les plus courants chez les installateurs ; les autres restent à écrire à la main.
const NAF = { '43.21A': 'Électricité', '43.22A': 'Plomberie, eau et gaz', '43.22B': 'Chauffage et climatisation', '43.29A': 'Isolation', '43.29B': 'Autres installations', '43.31Z': 'Plâtrerie', '43.32A': 'Menuiserie bois et PVC', '43.32B': 'Menuiserie métallique', '43.33Z': 'Revêtements de sols et murs', '43.34Z': 'Peinture et vitrerie', '43.39Z': 'Autres finitions', '43.91A': 'Charpente', '43.91B': 'Couverture', '43.99B': 'Structures métalliques', '43.99C': 'Maçonnerie', '41.20A': 'Construction de maisons', '41.20B': 'Construction de bâtiments', '71.12B': 'Ingénierie, études techniques', '73.11Z': 'Agence de publicité', '66.22Z': 'Courtage en assurance' };
const capitales = (s) => String(s || '').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

export async function chercherEntreprise(q) {
  const r = await fetch(`https://recherche-entreprises.api.gouv.fr/search?${new URLSearchParams({ q: /^[\d\s]{9,}$/.test(q) ? q.replace(/\s/g, '') : q, per_page: 6, etat_administratif: 'A' })}`);
  if (!r.ok) throw new Error(r.status === 429 ? 'Annuaire occupé, réessayez dans quelques secondes.' : 'Annuaire injoignable.');
  const { results } = await r.json();
  return (results || []).map((e) => {
    const s = e.siege || {};
    const dir = (e.dirigeants || []).find((x) => x.type_dirigeant === 'personne physique');
    return {
      id: e.siren, oppose: e.opposition_diffusion_commerciale === true,
      fiche: {
        entreprise: e.nom_complet, siret: s.siret, code_postal: s.code_postal, ville: capitales(s.libelle_commune), effectif: EFFECTIFS[e.tranche_effectif_salarie] || null,
        activite: NAF[e.activite_principale] || null, rge: e.complements?.est_rge ?? null,
        type_entreprise: e.categorie_entreprise === 'PME' && !['NN', '00', '01', '02', '11', null].includes(e.tranche_effectif_salarie) ? 'PME' : null,
        prenom: dir ? capitales(String(dir.prenoms || '').split(' ')[0]) : null, nom: dir ? capitales(String(dir.nom || '').replace(/\s*\(.*\)/, '')) : null, fonction: dir?.qualite || null,
      },
    };
  });
}
