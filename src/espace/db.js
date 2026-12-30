import { createClient } from '@supabase/supabase-js';

// Client Supabase commun à l'espace client (/espace) et à Kairn Admin (/gestion) : base « kairn », clé publique.
// Même clé de session des deux côtés : Ugo se connecte une fois.
// VITE_KAIRN_SUPABASE_* : base locale des essais, absentes en production.
const URL = import.meta.env.VITE_KAIRN_SUPABASE_URL || 'https://bmqvlwdbwfnafuovzzhi.supabase.co';
const KEY = import.meta.env.VITE_KAIRN_SUPABASE_KEY || 'sb_publishable_xyIez0a8masZaN3RM_GQIw_e4KyILCV';
// Clé d'appareil connu de Kairn Admin (api/admin-code.js) : jointe à chaque appel à la base et aux fonctions admin
// (en-tête x-kairn-appareil), la base n'accorde les droits admin qu'avec elle. Absente chez les clients : sans effet.
export const CLE_APPAREIL = 'kairn-admin-appareil';
export function cleAppareil() { try { return localStorage.getItem(CLE_APPAREIL) || ''; } catch { return ''; } }
export function appareilHeaders() { const c = cleAppareil(); return c ? { 'x-kairn-appareil': c } : {}; }
function fetchAvecAppareil(input, init = {}) {
  const c = cleAppareil();
  if (!c) return fetch(input, init);
  const headers = new Headers(init.headers);
  headers.set('x-kairn-appareil', c);
  return fetch(input, { ...init, headers });
}
export const db = createClient(URL, KEY, { auth: { storageKey: 'kairn-espace-auth' }, global: { fetch: fetchAvecAppareil } });

export const THEMES = { PAC: 'Pompe à chaleur', ITE: 'Isolation extérieure', PPV: 'Photovoltaïque', COMBLES: 'Isolation des combles', TOITURE: 'Toiture', MENUISERIE: 'Fenêtres et menuiserie' };
export const MOTIFS = { doublon: 'Doublon', hors_zone: 'Hors zone' };
// Étapes du CRM client (table lead_suivi), sur le modèle des CRM ETXE et Isolation d'Aquitaine (30/10/2026).
// Pas de ligne = « nouveau ». L'ordre est celui des colonnes du pipeline.
export const SUIVI = { a_appeler: 'Nouveau', nrp: 'NRP', a_rappeler: 'À rappeler', rdv: 'RDV pris', devis: 'Devis envoyé', signe: 'Signé', perdu: 'Perdu' };
// Motifs de perte (choix de Claude du 30/10/2026, à valider par Ugo), adaptés de la liste ETXE validée le 12/10.
export const MOTIFS_PERTE = { injoignable: 'Injoignable', plus_interesse: 'Plus intéressé', hors_conditions: 'Hors conditions ou non finançable', deja_equipe: 'Déjà équipé ou travaux faits', trop_cher: 'Trop cher', concurrent: 'Parti chez un concurrent', mefiance: 'Méfiance', locataire: 'Locataire sans accord', autre: 'Autre' };
export const LITIGE_STATUTS = { en_attente: 'En attente', accepte: 'Accepté', refuse: 'Refusé' };
export const TVA = 0.2;

// Étapes de campagne (décision d'Ugo du 29/10/2026) : le client les voit dans Mes commandes, Ugo les change dans Kairn Admin.
export const ETAPES = [['recue', 'Demande reçue'], ['preparation', 'En préparation'], ['lancee', 'Campagne lancée'], ['terminee', 'Terminée']];

// Alerte Telegram d'Ugo (api/notif.js). Sans effet bloquant : une alerte ratée ne casse jamais l'action du client.
export async function notifier(type, id) {
  try {
    const { data } = await db.auth.getSession();
    const token = data.session?.access_token;
    if (!token || !id) return;
    await fetch('/api/notif', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ type, id }) });
  } catch { /* alerte facultative */ }
}

// Alertes du client après une livraison (api/livraison.js : e-mail, notification mobile, webhook selon ses préférences).
// « depuis » prend deux minutes de marge : l'horloge du navigateur peut avancer sur celle de la base.
// Sans effet bloquant, comme notifier : une alerte ratée ne casse jamais la livraison.
// Preuves de consentement tirées de Meta (04/12/2026) : voir api/_preuve-meta.js (passe par /api/livraison). Rend { lus, completes, erreurs } ou { error }.
export async function preuvesMeta(ids) {
  try {
    const { data } = await db.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { error: 'session' };
    const r = await fetch('/api/livraison', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...appareilHeaders() }, body: JSON.stringify({ preuvesMeta: true, ...(ids ? { ids } : {}) }) });
    return await r.json().catch(() => ({ error: `http_${r.status}` }));
  } catch (e) { return { error: String(e.message || e) }; }
}

// Kairn Admin : relie un formulaire Meta à une commande (api/_leads-instantanes.js). Sans « confirme », lit seulement le formulaire.
export async function lierFormulaire(form_id, commande, confirme) {
  try {
    const { data } = await db.auth.getSession();
    const r = await fetch('/api/livraison', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}`, ...appareilHeaders() }, body: JSON.stringify({ lierFormulaire: { form_id, commande, confirme } }) });
    return await r.json().catch(() => ({ error: `http_${r.status}` }));
  } catch (e) { return { error: String(e.message || e) }; }
}

export async function alerterLivraison(commande, depart) {
  try {
    const { data } = await db.auth.getSession();
    const token = data.session?.access_token;
    if (!token || !commande) return null;
    const r = await fetch('/api/livraison', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...appareilHeaders() }, body: JSON.stringify({ commande, depuis: new Date(depart - 120000).toISOString() }) });
    return r.ok ? r.json() : null;
  } catch { return null; }
}

export const euro = (n) => `${Number(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
export const dateFr = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '·');
export const dateHeure = (d) => (d ? new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '·');

// Messages lisibles pour les erreurs levées par les fonctions SQL.
export function errMsg(e) {
  const m = String(e?.message || e || '');
  if (m.includes('plus_disponible')) return 'Ces leads viennent d’être achetés par quelqu’un d’autre. Rechargez la liste.';
  if (m.includes('pas_client')) return 'Votre espace n’est pas encore ouvert.';
  if (m.includes('compte_introuvable')) return 'Aucun compte Supabase avec cet e-mail : créez-le d’abord (Authentication, Add user).';
  if (m.includes('litige_deja_traite')) return 'Ce litige a déjà été tranché.';
  if (m.includes('duplicate key') && m.includes('litiges')) return 'Un litige existe déjà pour ce lead.';
  if (m.includes('interdit')) return 'Accès réservé à l’administration Kairn.';
  return 'L’opération n’a pas abouti. Réessayez dans un instant.';
}

// Export CSV : point-virgule par défaut (lu tel quel par Excel en français), virgule pour Google Sheets et les CRM.
export function downloadCsv(name, cols, rows, sep = ';') {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.map((c) => esc(c[1])).join(sep), ...rows.map((r) => cols.map((c) => esc(typeof c[0] === 'function' ? c[0](r) : r[c[0]])).join(sep))].join('\r\n');
  const url = URL_.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL_.revokeObjectURL(url), 1000);
}
const URL_ = typeof window !== 'undefined' ? window.URL : null;
