// GET /api/cockpit-veille : appelé toutes les 10 minutes par Vercel (vercel.json, « crons »).
// Le cockpit d'Ugo (https://kairn-cockpit.vercel.app) fait tourner ses agents sur son Mac, qui envoie un battement
// chaque minute dans la base « kairn ». Si le Mac se tait depuis 10 minutes (éteint, débranché, sans internet),
// la panne est notée dans la base (fonction cockpit_veille, réservée à la clé secrète) et visible dans le cockpit.
// Aucun message Telegram : coupé le 29/12/2026 à la demande d'Ugo (« retire-moi les messages pour dire que mon Mac ne répond plus »).
// La route vit ici parce que la clé secrète Supabase est dans ce projet Vercel (SUPABASE_SERVICE_ROLE_KEY).
import { send } from './_calendar.js';
import { serviceKey, adminFetch } from './_auth-admin.js';

export default async function handler(req, res) {
  if (!serviceKey()) return send(res, 503, { error: 'service_non_configure' });
  try {
    const r = await adminFetch('/rest/v1/rpc/cockpit_veille', { method: 'POST', body: '{}' });
    if (!r.ok) {
      console.error('[cockpit-veille] base :', r.status, JSON.stringify(r.body).slice(0, 200));
      return send(res, 502, { error: 'veille_impossible' });
    }
    const v = r.body || {};
    if (!v.alerter) return send(res, 200, { alerte: false, minutes: v.minutes ?? null });
    return send(res, 200, { alerte: true, minutes: v.minutes });
  } catch (err) {
    console.error('[cockpit-veille]', err.message);
    return send(res, 502, { error: err.message });
  }
}
