// POST /api/client-ouvrir avec l'en-tête Authorization: Bearer <jeton admin>
//   { email, societe, prenom?, telephone?, siret?, prospect_id?, commission_ht? }
// Kairn Admin, écran Clients (Ugo, 30/10/2026 : « je veux onboarder un client en deux clics ») :
// Avec prospect_id (09/12/2026) : valide l'onboarding proposé par un apporteur depuis son CRM ; le client est tagué à cet
// apporteur (date de début : aujourd'hui ; commission par lead si Ugo la donne, sinon à poser plus tard sur la fiche client).
// crée le compte de connexion s'il n'existe pas, ouvre l'espace (table clients), active les alertes par e-mail
// (client_prefs) et envoie l'invitation, où le client choisit son mot de passe. Rend aussi le lien, à copier si l'e-mail ne part pas.
import { send, readJson } from './_calendar.js';
import { SUPABASE_URL, SUPABASE_KEY, serviceKey, adminFetch, lienAcces, envoyerEmail } from './_auth-admin.js';
import { emailAcces } from './_email-kairn.js';
import { crmClients } from './_crm-clients.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = (v, max) => { const s = String(v ?? '').trim(); return s ? s.slice(0, max) : null; };

// L'appelant doit être admin : la question est posée avec son propre jeton (mot de passe et appareil connu).
async function estAdmin(req, token) {
  const a = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-kairn-appareil': String(req.headers['x-kairn-appareil'] || '') }, body: '{}' });
  return a.ok && (await a.json()) === true;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return send(res, 401, { error: 'no_token' });
  // { crm: 'liste' | 'ouvrir', cle? } : page « CRM clients » (30/12/2026), même contrôle d'accès, voir _crm-clients.js.
  if (!serviceKey()) return send(res, 503, { error: 'service_non_configure' });
  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { error: 'bad_body' }); }
  if (body.crm) {
    try {
      if (!(await estAdmin(req, token))) return send(res, 403, { error: 'forbidden' });
      return send(res, ...(await crmClients(body, token, String(req.headers['x-kairn-appareil'] || ''))));
    } catch (err) { console.error('[client-ouvrir/crm]', err.message); return send(res, 502, { error: 'crm_indisponible' }); }
  }
  const email = clean(body.email, 200)?.toLowerCase();
  const societe = clean(body.societe, 200);
  if (!email || !EMAIL.test(email) || !societe) return send(res, 400, { error: 'bad_params' });

  const UUID = /^[0-9a-f-]{36}$/i;
  const prospectId = body.prospect_id ? String(body.prospect_id) : null;
  if (prospectId && !UUID.test(prospectId)) return send(res, 400, { error: 'bad_params' });
  const commission = body.commission_ht === '' || body.commission_ht == null ? null : Number(body.commission_ht);
  if (commission !== null && (!Number.isFinite(commission) || commission < 0 || commission > 1000)) return send(res, 400, { error: 'bad_params' });

  try {
    if (!(await estAdmin(req, token))) return send(res, 403, { error: 'forbidden' });

    // Compte : invitation (création) ; s'il existe déjà, lien pour (re)choisir son mot de passe.
    let l = await lienAcces(email, 'invite');
    let nouveau = true;
    if (!l.ok && /signup/i.test(String(l.code))) {
      // Inscriptions publiques fermées (audit de sécurité du 31/10/2026) : le compte est créé par l'API admin, puis lien de mot de passe.
      const u = await adminFetch('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, email_confirm: true }) });
      if (u.ok || u.status === 422) { l = await lienAcces(email, 'recovery'); nouveau = u.ok; }
    } else if (!l.ok && (l.status === 422 || /exist|registered/i.test(String(l.code)))) { l = await lienAcces(email, 'recovery'); nouveau = false; }
    if (!l.ok || !l.userId) { console.error('[client-ouvrir] lien :', l.status, l.code); return send(res, 502, { error: 'compte_impossible' }); }

    let prospect = null;
    if (prospectId) {
      const pr = await adminFetch(`/rest/v1/apporteur_prospects?select=id,apporteur_id,onb_statut&id=eq.${prospectId}`);
      prospect = Array.isArray(pr.body) ? pr.body[0] : null;
      if (!prospect) return send(res, 404, { error: 'introuvable' });
      // Un compte déjà client n'est pas re-tagué ici : à faire à la main sur sa fiche, en connaissance de cause.
      const deja = await adminFetch(`/rest/v1/clients?select=user_id,apporteur_id&user_id=eq.${l.userId}`);
      if (Array.isArray(deja.body) && deja.body.length) return send(res, 409, { error: 'deja_client' });
    }

    const fiche = { user_id: l.userId, societe, prenom: clean(body.prenom, 100), telephone: clean(body.telephone, 40), siret: clean(body.siret, 20) };
    if (prospect) Object.assign(fiche, { apporteur_id: prospect.apporteur_id, apporteur_depuis: new Date().toISOString().slice(0, 10), commission_ht: commission });
    const c = await adminFetch('/rest/v1/clients?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(fiche) });
    if (!c.ok) { console.error('[client-ouvrir] clients :', c.status, JSON.stringify(c.body).slice(0, 200)); return send(res, 502, { error: 'fiche_impossible' }); }
    // Alertes par e-mail actives d'office, sur l'adresse du compte ; le client les change dans Compte et alertes.
    await adminFetch('/rest/v1/client_prefs?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ user_id: l.userId, alerte_email: true, email }) });

    if (prospect) {
      const m = await adminFetch(`/rest/v1/apporteur_prospects?id=eq.${prospect.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ onb_statut: 'valide', statut: 'accepte', etape: 'signe', client_user_id: l.userId, traite_le: new Date().toISOString(), maj_le: new Date().toISOString() }) });
      if (!m.ok) console.error('[client-ouvrir] prospect :', m.status, JSON.stringify(m.body).slice(0, 200));
    }

    let envoye = false;
    try {
      // Toujours une invitation « première connexion », même pour un compte qui existait déjà.
      const m = emailAcces({ mode: 'invite', prenom: fiche.prenom, societe, lien: l.lien });
      envoye = await envoyerEmail(email, m.sujet, m.texte, m.html);
    } catch (err) { console.error('[client-ouvrir] e-mail :', err.message); }
    return send(res, 200, { ok: true, nouveau, email_envoye: envoye, lien: l.lien });
  } catch (err) {
    console.error('[client-ouvrir]', err.message);
    return send(res, 502, { error: 'ouverture_impossible' });
  }
}
