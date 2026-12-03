// POST /api/lead { id, phone, first_name?, company?, email?, slot?, utm_*?, website }
// Capture du prospect pendant la réservation, à la manière d'iClosed :
// étape 1 = numéro seul, étape 2 = prénom, société, e-mail, étape 3 = créneau.
// Chaque appel complète la même ligne (id tiré au hasard par le navigateur) dans la table leads_site
// de la base Supabase « kairn », via la fonction SQL site_lead_upsert (la table n'est pas lisible avec la clé publique).
// Un seul message (e-mail et Telegram) par prospect : voir la fin du fichier.
import nodemailer from 'nodemailer';
import { waitUntil } from '@vercel/functions';
import { send, readJson } from './_calendar.js';
import { telegram } from './_telegram.js';
import { adminFetch } from './_auth-admin.js';

// Délai avant d'annoncer un prospect qui n'a pas (encore) réservé : le parcours complet prend 1 à 3 minutes.
// Plafonné par maxDuration (vercel.json, 300 s).
const ATTENTE = Number(process.env.LEAD_ATTENTE_MS) || 270e3;

const SUPABASE_URL = 'https://bmqvlwdbwfnafuovzzhi.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xyIez0a8masZaN3RM_GQIw_e4KyILCV';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const clean = (v, max) => {
  const s = String(v ?? '').trim();
  return s ? s.slice(0, max) : null;
};

async function upsert(row) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/site_lead_upsert`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(Object.entries(row).map(([k, v]) => [`p_${k}`, v]))),
  });
  if (!r.ok) throw new Error(`supabase_${r.status}: ${(await r.text()).slice(0, 200)}`);
}

async function notify(subject, lines) {
  const user = process.env.ZOHO_SMTP_USER;
  const pass = process.env.ZOHO_SMTP_PASS;
  if (!user || !pass) {
    console.warn('[lead] e-mail non envoyé : ZOHO_SMTP_USER ou ZOHO_SMTP_PASS absent');
    return false;
  }
  const transport = nodemailer.createTransport({ host: process.env.ZOHO_SMTP_HOST || 'smtp.zoho.eu', port: 465, secure: true, auth: { user, pass } });
  await transport.sendMail({ from: `Site Kairn <${user}>`, to: process.env.LEAD_NOTIFY_TO || user, subject, text: lines.filter(Boolean).join('\n') });
  return true;
}

const creneau = (d) => new Date(d).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

async function prevenir(r) {
  const qui = [r.first_name, r.company && `(${r.company})`].filter(Boolean).join(' ') || r.phone;
  const titre = r.slot ? `📅 RDV réservé : ${qui}` : `📞 Numéro laissé, pas de RDV : ${qui}`;
  const lignes = [
    r.slot ? `Créneau : ${creneau(r.slot)}` : (r.first_name || r.company ? 'A donné ses coordonnées, n’a pas choisi de créneau.' : 'A laissé son numéro seul, sans aller plus loin.'),
    '',
    `Téléphone : ${r.phone}`,
    r.first_name && `Prénom : ${r.first_name}`,
    r.company && `Société : ${r.company}`,
    r.email && `E-mail : ${r.email}`,
    r.page && `Page de la demande : ${r.page}`,
    r.source && `Arrivé par : ${r.source}`,
    r.utm_source && `UTM : ${[r.utm_source, r.utm_campaign, r.utm_content].filter(Boolean).join(' / ')}`,
  ];
  const [mail, tg] = await Promise.allSettled([notify(titre, lignes), telegram([titre, ...lignes].filter((l) => l !== null && l !== undefined && l !== false).join('\n'))]);
  if (mail.status === 'rejected') console.error('[lead] e-mail en échec :', mail.reason?.message);
  if (tg.status === 'rejected') console.error('[lead] Telegram en échec :', tg.reason?.message);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { error: 'bad_body' }); }
  // Champ piège invisible : un humain le laisse vide.
  if (body.website) return send(res, 200, { ok: true });

  const id = String(body.id || '');
  const phone = String(body.phone || '').replace(/[^\d+]/g, '');
  if (!UUID.test(id)) return send(res, 400, { error: 'bad_id' });
  if (phone.replace(/\D/g, '').length < 8 || phone.length > 20) return send(res, 400, { error: 'bad_phone' });
  const email = clean(body.email, 120);
  if (email && !EMAIL.test(email)) return send(res, 400, { error: 'bad_email' });
  const slot = body.slot ? new Date(body.slot) : null;
  if (slot && Number.isNaN(slot.getTime())) return send(res, 400, { error: 'bad_slot' });

  const row = {
    id,
    phone,
    first_name: clean(body.first_name, 80),
    company: clean(body.company, 120),
    email,
    slot: slot ? slot.toISOString() : null,
    utm_source: clean(body.utm_source, 120),
    utm_campaign: clean(body.utm_campaign, 120),
    utm_content: clean(body.utm_content, 120),
    page: clean(body.page, 200),
    source: clean(body.source, 300),
  };

  try {
    await upsert(row);
  } catch (err) {
    console.error('[lead] enregistrement refusé :', err.message);
    return send(res, 502, { error: 'store_failed' });
  }

  // Un seul message par prospect (Ugo, 03/12/2026 : « arrête de m'envoyer deux mails à chaque fois je veux un seul mail »),
  // par e-mail et sur Telegram : tout de suite s'il réserve un créneau, sinon ATTENTE après le numéro,
  // avec ce qu'il a rempli entre-temps (rien si un créneau a été réservé dans l'intervalle).
  if (row.slot) await prevenir(row).catch((err) => console.error('[lead] alerte en échec :', err.message));
  else if (!(row.first_name || row.company || row.email)) {
    waitUntil(new Promise((r) => setTimeout(r, ATTENTE)).then(async () => {
      const lu = await adminFetch(`/rest/v1/leads_site?select=*&id=eq.${id}`).catch(() => null);
      const actuel = lu?.ok && lu.body?.[0] ? lu.body[0] : row;
      if (actuel.slot) return; // déjà annoncé à la réservation
      await prevenir(actuel);
    }).catch((err) => console.error('[lead] alerte différée en échec :', err.message)));
  }
  return send(res, 200, { ok: true });
}
