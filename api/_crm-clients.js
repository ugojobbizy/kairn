// CRM des clients (30/12/2026) : compteurs et ouverture en un clic, appelés par /api/client-ouvrir ({ crm: 'liste' | 'ouvrir' }).
// Logé là car le nombre de fonctions Vercel est limité. L'appelant est déjà vérifié (is_admin : mot de passe et appareil connu).
// Kairn signe chaque jeton avec sa clé privée (KAIRN_CRM_CLE_PRIVEE, pkcs8 en base64) ; chaque CRM ne détient que la clé
// publique. Un jeton vaut pour un CRM, un usage et 60 secondes ; à l'ouverture, le CRM ne l'accepte qu'une fois.
import crypto from 'node:crypto';
import { SUPABASE_URL, SUPABASE_KEY } from './_auth-admin.js';

const ATTENTE_MS = 8000;

export function signerJeton(crm, usage, par, clePrivee = process.env.KAIRN_CRM_CLE_PRIVEE) {
  const cle = crypto.createPrivateKey({ key: Buffer.from(clePrivee, 'base64'), format: 'der', type: 'pkcs8' });
  const corps = Buffer.from(JSON.stringify({ crm, usage, par, id: crypto.randomUUID(), exp: Date.now() + 60_000 })).toString('base64url');
  return `${corps}.${crypto.sign(null, Buffer.from(corps), cle).toString('base64url')}`;
}

async function lireCrms(entetes, cle) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/crm_clients?select=cle,nom,modele,adresse,logo&order=ordre,nom${cle ? `&cle=eq.${encodeURIComponent(cle)}` : ''}`, { headers: entetes });
  if (!r.ok) throw new Error(`crm_clients_${r.status}`);
  return r.json();
}

// Un CRM en panne n'empêche pas d'afficher les autres : son état le dit, et le motif est journalisé.
async function compteurs(c, par) {
  try {
    const r = await fetch(`${c.adresse}/api/kairn/compteurs`, { headers: { Authorization: `Bearer ${signerJeton(c.cle, 'compteurs', par)}` }, redirect: 'error', signal: AbortSignal.timeout(ATTENTE_MS) });
    if (!r.ok) throw new Error(`http_${r.status}`);
    const b = await r.json();
    return { etat: 'ok', aujourdhui: Number(b.aujourdhui) || 0, aTraiter: Number(b.aTraiter) || 0, total: Number(b.total) || 0, dernier: typeof b.dernier === 'string' ? b.dernier : null };
  } catch (err) {
    console.error('[crm-clients]', c.cle, err.message);
    return { etat: /^http_40[14]$/.test(err.message) ? 'non_relie' : 'injoignable' };
  }
}

// Rend [statut, corps].
export async function crmClients(body, token, appareil) {
  if (!process.env.KAIRN_CRM_CLE_PRIVEE) return [503, { error: 'service_non_configure' }];
  const entetes = { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'x-kairn-appareil': appareil };
  const par = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).email || 'admin';
  if (body.crm === 'liste') {
    const crms = await lireCrms(entetes);
    return [200, { crms: await Promise.all(crms.map(async (c) => ({ ...c, ...(await compteurs(c, par)) }))) }];
  }
  if (body.crm === 'ouvrir') {
    const [c] = await lireCrms(entetes, String(body.cle || ''));
    if (!c) return [404, { error: 'introuvable' }];
    return [200, { url: `${c.adresse}/api/kairn/ouvrir`, jeton: signerJeton(c.cle, 'ouvrir', par) }];
  }
  return [400, { error: 'bad_params' }];
}
