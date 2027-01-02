import { cleTel, dansJours, demandeEnAttente } from './crm-db.js';

// CRM fictif de l'aperçu de développement (/gestion/crm?apercu) : mêmes fonctions que la vraie base, en mémoire.
// Aucune personne réelle. Suit les règles de supabase/2026-12-11-crm-rappel-clients.sql (crm_noter, crm_changer_statut, crm_changer_etape).
const il = (j, h = 0) => new Date(Date.now() - j * 864e5 - h * 36e5).toISOString();
const base = { metiers: [], ne_plus_contacter: false, statut: 'nouveau', origine: 'autre', rge: null, leads_voulus: {} };

export function apercuCrm() {
  let n = 0;
  const id = () => `c${(n += 1)}`;
  let contacts = [
    { entreprise: 'Façades Exemple', nom: 'Exemple Durand', telephone: '+33600000042', metiers: ['ITE'], origine: 'meta', campagne: 'KAIRN - ITE', pub: 'S2-Un-ITE', ad_id: 'a1', demande_le: il(0, 1), created_at: il(0, 1) },
    { prenom: 'Paul', telephone: '+33600000003', origine: 'site', demande_le: il(0, 5), created_at: il(0, 5) },
    { entreprise: 'Chauffage Modèle', type_entreprise: 'PME', activite: 'Chauffage et climatisation', prenom: 'Luc', nom: 'Martin', fonction: 'Gérant', telephone: '0600000005', email: 'luc@exemple.fr', metiers: ['PAC'], effectif: '10 à 19', rge: true, ville: 'Bordeaux', code_postal: '33000', departements: '33, 40', origine: 'appel_froid', statut: 'discussion', relance_le: dansJours(0), dernier_contact_le: il(7), dernier_echange: 'Intéressé par 10 demandes, attend la fin de son chantier à Arcachon.', created_at: il(30) },
    { entreprise: 'Isolation Témoin', prenom: 'Karim', telephone: '0600000006', metiers: ['COMBLES', 'ITE'], origine: 'whatsapp', statut: 'contacte', relance_le: dansJours(-3), dernier_contact_le: il(10), dernier_echange: 'Pas de réponse au premier message.', created_at: il(12) },
    { entreprise: 'Combles Démo', nom: 'Petit', telephone: '0600000007', metiers: ['COMBLES'], origine: 'meta', campagne: 'KAIRN - ISO 1€', pub: 'N1-Noir', ad_id: 'a2', statut: 'rdv', rdv_le: new Date(Date.now() + 36e5).toISOString(), demande_le: il(2), traite_le: il(1), dernier_contact_le: il(1), created_at: il(2) },
    { entreprise: 'Exemple Chauffage', prenom: 'Julien', telephone: '0600000001', metiers: ['ITE'], origine: 'meta', campagne: 'KAIRN - ITE', pub: 'S2-Un-ITE', ad_id: 'a1', statut: 'client', client_id: 'apercu', etape_client: 'en_ligne', demande_le: il(20), traite_le: il(19), created_at: il(20) },
    { entreprise: 'Solaire Maquette', prenom: 'Nadia', telephone: '0600000010', metiers: ['PPV'], origine: 'recommandation', statut: 'client', a_rappeler_le: il(0, 2), dernier_echange: 'Veut doubler son budget en janvier.', dernier_contact_le: il(4), created_at: il(60) },
    { prenom: 'Samir', telephone: '0600000011', activite: 'Pompe à chaleur', origine: 'site', statut: 'discussion', a_rappeler_le: il(0, 3), dernier_echange: 'À relancer dès que possible.', created_at: il(1) },
    { entreprise: 'Toiture Essai', telephone: '0600000008', origine: 'linkedin', statut: 'perdu', motif_perte: 'Trop cher', created_at: il(40) },
    { entreprise: 'Stop Exemple', telephone: '0600000009', origine: 'whatsapp', statut: 'perdu', ne_plus_contacter: true, created_at: il(15) },
  ].map((c) => ({ ...base, ...c, id: id() }));
  let etapes = [];
  let journal = [
    { contact_id: 'c1', le: il(0, 1), type: 'demande', texte: 'Formulaire Meta « Installateurs ITE v2 »', source_table: 'meta', details: { Téléphone: '+33600000042', 'Qui rappelle les nouvelles demandes chez vous ?': 'moi', 'Combien de chantiers en plus pourriez-vous prendre par mois ?': '3 à 5', Campagne: 'KAIRN - ITE', Pub: 'S2-Un-ITE' } },
    { contact_id: 'c2', le: il(0, 5), type: 'demande', texte: 'Numéro laissé sur le site', source_table: 'leads_site', details: { Téléphone: '+33600000003', Page: '/leads', 'Arrivé par': 'Google → /leads' } },
    { contact_id: 'c3', le: il(7), type: 'appel', texte: 'Intéressé par 10 demandes, attend la fin de son chantier à Arcachon.', details: { relance_le: dansJours(0) } },
    { contact_id: 'c3', le: il(7), type: 'statut', texte: null, details: { de: 'contacte', vers: 'discussion' } },
    { contact_id: 'c3', le: il(30), type: 'nrp', texte: null, details: {} },
    { contact_id: 'c6', le: il(18), type: 'client', texte: 'Espace client ouvert', source_table: 'clients', details: {} },
  ].map((j, i) => ({ ...j, id: `j${i}` }));
  const maj = (cid, f) => { contacts = contacts.map((c) => (c.id === cid ? { ...c, ...f } : c)); };
  const ecrire = (j) => { journal = [{ id: `j${Math.random()}`, le: new Date().toISOString(), details: {}, ...j }, ...journal]; };
  const dernier = (cid) => maj(cid, { dernier_echange: journal.filter((j) => j.contact_id === cid && !['statut', 'demande', 'client'].includes(j.type) && j.texte).sort((a, b) => b.le.localeCompare(a.le))[0]?.texte || null });
  return {
    charger: async () => ({ contacts, etapes, rejets: [], etat: { ok_le: il(0), pubs_le: il(0) }, pubs: [
      { ad_id: 'a1', pub: 'S2-Un-ITE', campagne: 'KAIRN - ITE', campaign_id: 'k1', depense: 84.5 }, { ad_id: 'a2', pub: 'N1-Noir', campagne: 'KAIRN - ISO 1€', campaign_id: 'k2', depense: 41.2 }, { ad_id: 'a3', pub: 'C1-Recherche-ITE', campagne: 'KAIRN - ITE', campaign_id: 'k1', depense: 22 }] }),
    journal: async (cid) => ({ data: journal.filter((j) => j.contact_id === cid).sort((a, b) => b.le.localeCompare(a.le)) }),
    async creer(f) {
      const x = cleTel(f.telephone) && contacts.find((c) => cleTel(c.telephone) === cleTel(f.telephone));
      if (x) return { error: 'Cette personne a déjà une fiche.', existe: x.id };
      const c = { ...base, created_at: new Date().toISOString(), ...f, id: id() };
      contacts = [c, ...contacts];
      return { ok: true, id: c.id };
    },
    modifier: async (cid, f) => { maj(cid, f); return { ok: true }; },
    async noter(cid, type, texte, relance, rdv) {
      const c = contacts.find((x) => x.id === cid); const now = new Date().toISOString();
      if (type === 'note') { if (relance) maj(cid, { relance_le: relance }); } else maj(cid, { dernier_contact_le: now, traite_le: now, a_rappeler_le: ['appel', 'rdv'].includes(type) || relance ? null : type === 'nrp' && demandeEnAttente(c) ? now : c.a_rappeler_le, relance_le: relance || null, ...(type === 'rdv' ? { rdv_le: rdv } : {}), statut: type === 'rdv' && !['client', 'offre'].includes(c.statut) ? 'rdv' : c.statut === 'nouveau' ? 'contacte' : c.statut });
      ecrire({ contact_id: cid, type, texte, details: { ...(relance ? { relance_le: relance } : {}), ...(rdv ? { rdv_le: rdv } : {}) } }); dernier(cid);
      return { ok: true };
    },
    async statut(cid, statut, motif) {
      const c = contacts.find((x) => x.id === cid);
      if (c.statut === statut) return { ok: true };
      ecrire({ contact_id: cid, type: 'statut', texte: motif, details: { de: c.statut, vers: statut } });
      maj(cid, { statut, traite_le: new Date().toISOString(), motif_perte: statut === 'perdu' ? motif : null, ...(statut === 'perdu' ? { relance_le: null, a_rappeler_le: null } : {}) });
      return { ok: true };
    },
    async etape(cid, etape) {
      const c = contacts.find((x) => x.id === cid);
      ecrire({ contact_id: cid, type: 'statut', texte: null, details: { de: c.etape_client || 'onboarding', vers: etape } });
      maj(cid, { etape_client: etape });
      return { ok: true };
    },
    enregistrerEtapes: async (l) => { etapes = [...etapes.filter((e) => !l.some((x) => x.cle === e.cle)), ...l]; return { ok: true }; },
    async supprimerEtape(cle) {
      if (contacts.some((c) => c.statut === cle || c.etape_client === cle)) return { error: 'Cette colonne contient encore des fiches : déplacez-les d’abord.' };
      etapes = etapes.filter((e) => e.cle !== cle);
      return { ok: true };
    },
    rappeler: async (cid, oui) => { const le = new Date().toISOString(); maj(cid, oui ? { a_rappeler_le: le } : { a_rappeler_le: null, traite_le: le }); return { ok: true }; },
    supprimer: async (cid) => { contacts = contacts.filter((c) => c.id !== cid); return { ok: true }; },
    supprimerClient: async (uid) => { contacts = contacts.filter((c) => c.client_id !== uid); return { ok: true, garde: false }; },
    modifierNote: async (jid, texte) => { const j = journal.find((x) => x.id === jid); j.texte = texte; dernier(j.contact_id); return { ok: true }; },
    supprimerNote: async (jid) => { const j = journal.find((x) => x.id === jid); journal = journal.filter((x) => x.id !== jid); dernier(j.contact_id); return { ok: true }; },
    actualiserMeta: async () => ({ ok: true, ajoutes: 0 }),
  };
}
