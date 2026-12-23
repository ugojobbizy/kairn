// GET /api/cockpit-veille : appelé toutes les 10 minutes par Vercel (vercel.json, « crons »).
// Le cockpit d'Ugo (https://kairn-cockpit.vercel.app) fait tourner ses agents sur son Mac, qui envoie un battement
// chaque minute dans la base « kairn ». Si le Mac se tait depuis 10 minutes (éteint, débranché, sans internet),
// Ugo est prévenu sur Telegram, une seule fois par panne (fonction cockpit_veille de la base, réservée à la clé secrète).
// La route vit ici parce que le jeton Telegram et la clé secrète Supabase sont dans ce projet Vercel.
// Variables Vercel : SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID.
import { send } from './_calendar.js';
import { telegram } from './_telegram.js';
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
    const envoyee = await telegram(
      `🔴 Cockpit Kairn : ton Mac ne répond plus depuis ${v.minutes} minutes.\n` +
      'Les agents sont à l\'arrêt. Vérifie qu\'il est allumé, branché et connecté à internet.'
    );
    if (!envoyee) console.error('[cockpit-veille] alerte Telegram non partie');
    return send(res, 200, { alerte: true, minutes: v.minutes, envoyee: !!envoyee });
  } catch (err) {
    console.error('[cockpit-veille]', err.message);
    return send(res, 502, { error: err.message });
  }
}
