// GET /api/livraison : clé publique des notifications mobiles.
// POST /api/livraison avec l'en-tête Authorization: Bearer <jeton>
//   { commande, depuis }   Kairn Admin, juste après admin_livrer : alerte le client des contacts livrés depuis « depuis ».
//   { preuvesMeta: true, ids? } Kairn Admin : preuves de consentement lues chez Meta (_preuve-meta.js).
//   { crmMeta: true }      CRM de Kairn Admin, ou sa tâche pg_cron : contacts des pubs Kairn (_crm-meta.js).
//   { crmPubs: [...] }     Mac d'Ugo : dépense de chaque pub Kairn (_crm-meta.js).
//   { leadsInstantanes: true } pg_cron, toutes les 20 s : leads Meta livrés seuls (_leads-instantanes.js).
//   { lierFormulaire: {…} }    Kairn Admin : relie un formulaire Meta à une commande.
//   { test: true }         Le client lui-même, depuis Mon compte : un faux contact envoyé sur ses propres canaux.
// Canaux (lot 3 de la refonte de l'espace, 30/10/2026) : e-mail (Zoho), notification mobile (Web Push), webhook du client.
// Tout est relu avec le jeton de l'appelant : l'admin lit tout, un client ne lit que ses propres préférences (RLS).
// Variables Vercel : ZOHO_SMTP_USER, ZOHO_SMTP_PASS (e-mail) ; VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (push).
// Un canal non configuré est sauté et dit dans la réponse ; un canal qui échoue n'empêche pas les autres.
import nodemailer from 'nodemailer';
import webpush from 'web-push';
import { send, readJson } from './_calendar.js';
import { emailLeads } from './_email-leads.js';
import { preuvesMeta } from './_preuve-meta.js';
import { crmMeta, crmPubs } from './_crm-meta.js';
import { leadsInstantanes, lierFormulaire } from './_leads-instantanes.js';
import { adminFetch } from './_auth-admin.js';
import { LOGO_EMAIL_PNG } from './_logo-email.js';

const SUPABASE_URL = 'https://bmqvlwdbwfnafuovzzhi.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xyIez0a8masZaN3RM_GQIw_e4KyILCV';
const SITE = 'https://www.kairnagency.com';
const THEMES = { PAC: 'Pompe à chaleur', ITE: 'Isolation extérieure', PPV: 'Photovoltaïque', COMBLES: 'Isolation des combles', TOITURE: 'Toiture', MENUISERIE: 'Fenêtres et menuiserie' };
const UUID = /^[0-9a-f-]{36}$/i;

// auth = { jwt, appareil } : jeton de l'appelant et clé d'appareil admin (api/admin-code.js), relayée telle quelle
// (sans elle, is_admin() est faux). Rien de propre à une requête n'est gardé hors de la requête.
async function rest(path, auth, init = {}) {
  // auth.service : appel du serveur lui-même (envoi automatique), sans session.
  if (auth.service) { const s = await adminFetch(`/rest/v1/${path}`, init); if (!s.ok) throw new Error(`supabase_${s.status}`); return s.body; }
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${auth.jwt}`, 'Content-Type': 'application/json', ...(auth.appareil ? { 'x-kairn-appareil': auth.appareil } : {}), ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`supabase_${r.status}`);
  return r.status === 204 ? null : r.json();
}

// Contenu commun aux trois canaux.
export function resume(leads) {
  const n = leads.length;
  const t = THEMES[leads[0]?.thematique] || 'votre thématique';
  return {
    titre: n === 1 ? 'Nouveau contact à appeler' : `${n} nouveaux contacts à appeler`,
    corps: n === 1 ? `${[leads[0].prenom, leads[0].nom].filter(Boolean).join(' ') || 'Un particulier'} · ${t} · ${leads[0].code_postal || ''}`.trim() : `${t} : rappelez-les pendant qu'ils attendent votre appel.`,
  };
}

// Charge utile du webhook : un objet par contact, champs stables (clés en anglais pour Zapier, Make et les CRM).
export function payload(leads, test = false) {
  return {
    event: test ? 'test' : 'leads.delivered',
    sent_at: new Date().toISOString(),
    leads: leads.map((l) => ({
      id: l.id, delivered_at: l.livre_le, topic: l.thematique, topic_label: THEMES[l.thematique] || l.thematique,
      first_name: l.prenom, last_name: l.nom, phone: l.telephone, email: l.email, postal_code: l.code_postal, city: l.ville,
      occupancy: l.statut_occupation, housing: l.type_logement, heating: l.chauffage, surface: l.surface,
      // Réponses du formulaire sans colonne dédiée et accord du prospect (01/01/2027) : lus par les CRM clients (api/kairn/leads).
      answers: l.reponses || null, consent_text: l.consentement_texte || null, consent_at: l.recu_le || null,
    })),
  };
}

async function viaEmail(prefs, leads, r) {
  const user = process.env.ZOHO_SMTP_USER;
  const pass = process.env.ZOHO_SMTP_PASS;
  if (!user || !pass) return 'non_configure';
  const { titre } = resume(leads);
  // Adresse principale + l'équipe (patron, commercial, secrétariat : client_prefs.emails_sup, 12/11/2026).
  const dest = [...new Set([prefs.email, ...(prefs.emails_sup || [])].filter(Boolean))];
  if (!dest.length) return 'aucun';
  const { sujet, html, texte } = emailLeads({ titre: r.test ? `Test · ${titre}` : titre, leads, site: SITE, test: r.test });
  const transport = nodemailer.createTransport({ host: process.env.ZOHO_SMTP_HOST || 'smtp.zoho.eu', port: 465, secure: true, auth: { user, pass } });
  await transport.sendMail({ from: `Kairn <${user}>`, to: dest.join(', '), subject: sujet, text: texte, html,
    attachments: [{ filename: 'kairn.png', content: Buffer.from(LOGO_EMAIL_PNG, 'base64'), contentType: 'image/png', cid: 'logo-kairn' }] });
  return dest.length > 1 ? `envoye_${dest.length}` : 'envoye';
}

async function viaPush(subs, leads, auth, r) {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return 'non_configure';
  if (!subs.length) return 'aucun_appareil';
  webpush.setVapidDetails('mailto:contact@kairnagency.com', pub, priv);
  const { titre, corps } = resume(leads);
  const msg = JSON.stringify({ title: r.test ? `Test · ${titre}` : titre, body: corps, url: '/espace' });
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, msg, { TTL: 3600, urgency: 'high' });
      ok += 1;
    } catch (err) {
      // Abonnement expiré : on le retire pour ne plus le tenter.
      if (err.statusCode === 404 || err.statusCode === 410) await rest(`push_abonnements?id=eq.${s.id}`, auth, { method: 'DELETE' }).catch(() => {});
      else console.error('[livraison] push refusé :', err.statusCode, String(err.body || '').slice(0, 200));
    }
  }
  return ok ? `envoye_${ok}` : 'echec';
}

async function viaWebhook(prefs, leads, r) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const w = await fetch(prefs.webhook_url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Kairn-Webhook/1' }, body: JSON.stringify(payload(leads, r.test)), signal: ctrl.signal, redirect: 'error' });
    return w.ok ? 'envoye' : `refuse_${w.status}`;
  } finally { clearTimeout(t); }
}

// Prévient le client sur ses canaux. Rend l'état de chacun.
async function alerter({ clientId, leads, auth, r, secours }) {
  let [prefs] = await rest(`client_prefs?select=*&user_id=eq.${clientId}`, auth);
  const out = { leads: leads.length, email: 'desactive', push: 'desactive', webhook: 'aucun' };
  // Sans réglage enregistré, l'alerte part quand même par e-mail (12/11/2026) : à l'adresse de connexion pour un test,
  // à l'adresse de la commande pour une livraison. Avant, un client qui n'avait jamais ouvert Mon compte n'était pas prévenu.
  if (!prefs) {
    const email = await secours();
    if (!email) return { ...out, prefs: 'aucune' };
    prefs = { alerte_email: true, email, emails_sup: [], alerte_push: false, webhook_url: null };
  }
  const subs = prefs.alerte_push ? await rest(`push_abonnements?select=id,endpoint,p256dh,auth&user_id=eq.${clientId}`, auth) : [];
  const canal = (k, run) => run().then((v) => { out[k] = v; }, (err) => { out[k] = 'echec'; console.error(`[livraison] ${k} :`, err.message); });
  await Promise.all([
    prefs.alerte_email && prefs.email && canal('email', () => viaEmail(prefs, leads, r)),
    prefs.alerte_push && canal('push', () => viaPush(subs, leads, auth, r)),
    prefs.webhook_url && canal('webhook', () => viaWebhook(prefs, leads, r)),
  ]);
  return out;
}
async function alerterCommande(commande, leads) {
  const auth = { service: true };
  const [c] = await rest(`commandes?select=user_id,email&id=eq.${commande}`, auth);
  if (!c?.user_id) throw new Error('commande_sans_client');
  return alerter({ clientId: c.user_id, leads, auth, r: { test: false }, secours: async () => c.email });
}

export default async function handler(req, res) {
  // GET : clé publique VAPID, lue par l'espace client pour abonner un appareil aux notifications.
  if (req.method === 'GET') return send(res, 200, { vapid: process.env.VAPID_PUBLIC_KEY || null });
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return send(res, 401, { error: 'no_token' });
  const auth = { jwt: token, appareil: String(req.headers['x-kairn-appareil'] || '') };
  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { error: 'bad_body' }); }
  // Preuves de consentement tirées de Meta (Kairn Admin, 04/12/2026) : voir _preuve-meta.js.
  if (body?.preuvesMeta) return preuvesMeta(req, res, body);
  // Contacts et dépense des pubs Kairn pour le CRM (07/12/2026) : voir _crm-meta.js.
  if (body?.crmMeta) return crmMeta(req, res);
  if (body?.crmPubs) return crmPubs(req, res, body);
  if (body?.leadsInstantanes) return leadsInstantanes(req, res, alerterCommande);
  if (body?.lierFormulaire) return lierFormulaire(req, res, body.lierFormulaire);

  try {
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
    if (!u.ok) return send(res, 401, { error: 'bad_token' });
    const me = await u.json();

    let clientId; let leads; const r = { test: Boolean(body.test) };
    if (r.test) {
      clientId = me.id;
      leads = [{ id: '00000000-0000-0000-0000-000000000000', livre_le: new Date().toISOString(), thematique: 'PAC', prenom: 'Contact', nom: 'Test', telephone: '06 00 00 00 00', email: 'test@exemple.fr', code_postal: '33000', ville: 'Bordeaux', statut_occupation: 'Propriétaire', type_logement: 'Maison', chauffage: 'Gaz', surface: '110 à 150 m²' }];
    } else {
      const admin = await rest('rpc/is_admin', auth, { method: 'POST', body: '{}' });
      if (admin !== true) return send(res, 403, { error: 'forbidden' });
      const commande = String(body.commande || '');
      const depuis = new Date(body.depuis || 0);
      if (!UUID.test(commande) || Number.isNaN(depuis.getTime())) return send(res, 400, { error: 'bad_params' });
      const [c] = await rest(`commandes?select=user_id&id=eq.${commande}`, auth);
      if (!c?.user_id) return send(res, 404, { error: 'not_found' });
      clientId = c.user_id;
      leads = await rest(`leads?select=*&commande_id=eq.${commande}&livre_le=gte.${encodeURIComponent(depuis.toISOString())}&order=livre_le.desc`, auth);
      if (!leads.length) return send(res, 200, { ok: true, leads: 0 });
    }

    const out = await alerter({ clientId, leads, auth, r, secours: async () => {
      if (r.test) return me.email;
      const [c] = await rest(`commandes?select=email&id=eq.${body.commande}`, auth);
      return c?.email || null;
    } });
    return send(res, 200, { ok: true, ...out });
  } catch (err) {
    console.error('[livraison]', err.message);
    return send(res, 502, { error: 'livraison_failed' });
  }
}
