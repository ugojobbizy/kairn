// Appelé par POST /api/livraison { preuvesMeta: true, ids? } (limite de 12 fonctions Vercel : pas de fonction à part),
// avec l'en-tête Authorization: Bearer <jeton de session d'un admin Kairn>.
//   ids?: [uuid]  Va chercher chez Meta la preuve de consentement des leads qui ont un meta_lead_id et pas encore de preuve
//                     (ou seulement ceux de `ids`), puis l'écrit sur le lead. 200 leads au plus par appel.
// Ce que Meta rend (Graph API, lead et formulaire) : date et heure, pub, campagne, formulaire, réponses aux cases de
// consentement (custom_disclaimer_responses), texte de la case et mentions légales du formulaire (legal_content),
// lien de la politique de confidentialité. La réponse brute est gardée dans leads.preuve_meta (preuve telle que Meta l'a rendue).
// Décision d'Ugo (04/12/2026) : preuve tirée directement de Meta pour ses propres campagnes ; conservation 3 ans (décret n° 2026-662).
// Variables Vercel : META_LEADS_TOKEN (utilisateur système « kairn-preuves », portefeuille Gianeselli Ugo, leads_retrieval),
// SUPABASE_SERVICE_ROLE_KEY. META_API_VERSION facultatif.
import { send } from './_calendar.js';
import { SUPABASE_URL, SUPABASE_KEY, adminFetch, serviceKey } from './_auth-admin.js';

const VERSION = process.env.META_API_VERSION || 'v23.0';
const GRAPH = `https://graph.facebook.com/${VERSION}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEAD_FIELDS = 'id,created_time,ad_id,ad_name,adset_name,campaign_name,form_id,is_organic,platform,custom_disclaimer_responses';
const FORM_FIELDS = 'id,name,locale,status,privacy_policy_url,legal_content{id,privacy_policy{url,link_text},custom_disclaimer{title{text},body{text},checkboxes{key,text,is_required,is_checked_by_default}}}';

// is_admin() exige aussi la clé d'un appareil admin connu (en-tête x-kairn-appareil), comme le reste de Kairn Admin.
export async function estAdmin(jwt, appareil) {
  if (!jwt) return false;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json', ...(appareil ? { 'x-kairn-appareil': appareil } : {}) }, body: '{}' });
  return r.ok && (await r.json()) === true;
}

async function graph(path, fields, token) {
  const u = new URL(`${GRAPH}/${encodeURIComponent(path)}`);
  u.searchParams.set('fields', fields);
  u.searchParams.set('access_token', token);
  const r = await fetch(u);
  const b = await r.json().catch(() => ({}));
  if (!r.ok || b.error) throw new Error(b.error?.message || `meta_${r.status}`);
  return b;
}

// Texte de la case de consentement et réponse du particulier, assemblés en une phrase lisible pour la fiche du lead.
export function texteConsentement(lead, form) {
  const cases = form?.legal_content?.custom_disclaimer?.checkboxes || [];
  const reps = lead?.custom_disclaimer_responses || [];
  const lignes = cases.map((c) => {
    const rep = reps.find((x) => x.checkbox_key === c.key);
    const coche = rep ? rep.is_checked === '1' || rep.is_checked === true || rep.is_checked === 'true' : null;
    return `${c.text}${coche === true ? ' (cochée)' : coche === false ? ' (non cochée)' : c.is_required ? ' (case obligatoire pour envoyer la demande)' : ''}`;
  });
  return lignes.join(' ; ') || null;
}

export async function preuvesMeta(req, res, body) {
  // Posé dans Vercel le 04/12/2026 sous le nom META_LEAD_TPKEN (faute de frappe) ; Vercel ne permet pas de renommer
  // une variable sensible : les deux noms sont lus.
  const token = process.env.META_LEADS_TOKEN || process.env.META_LEAD_TPKEN;
  if (!token) return send(res, 503, { error: 'META_LEADS_TOKEN absent : jeton de l’utilisateur système kairn-preuves à poser dans Vercel' });
  if (!serviceKey()) return send(res, 503, { error: 'SUPABASE_SERVICE_ROLE_KEY absent' });
  const jwt = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!(await estAdmin(jwt, String(req.headers['x-kairn-appareil'] || '')))) return send(res, 403, { error: 'admin' });

  const ids = Array.isArray(body?.ids) ? body.ids.filter((x) => UUID.test(x)).slice(0, 200) : null;
  const filtre = ids?.length ? `id=in.(${ids.join(',')})` : 'preuve_meta=is.null';
  const r = await adminFetch(`/rest/v1/leads?select=id,meta_lead_id&meta_lead_id=not.is.null&${filtre}&limit=200`);
  if (!r.ok) return send(res, 502, { error: 'lecture_leads' });

  const formulaires = new Map();
  const faits = []; const erreurs = [];
  for (const l of r.body || []) {
    try {
      const lead = await graph(l.meta_lead_id, LEAD_FIELDS, token);
      if (lead.form_id && !formulaires.has(lead.form_id)) formulaires.set(lead.form_id, await graph(lead.form_id, FORM_FIELDS, token));
      const form = formulaires.get(lead.form_id) || null;
      const cd = form?.legal_content?.custom_disclaimer;
      const patch = {
        recu_le: lead.created_time ? new Date(lead.created_time).toISOString() : undefined,
        form_id: lead.form_id || undefined,
        form_nom: form?.name || undefined,
        pub: lead.ad_name || undefined,
        campagne: lead.campaign_name || undefined,
        consentement_texte: texteConsentement(lead, form) || undefined,
        rgpd_texte: [cd?.title?.text, cd?.body?.text].filter(Boolean).join(' : ') || undefined,
        politique_url: form?.legal_content?.privacy_policy?.url || form?.privacy_policy_url || undefined,
        preuve_meta: { lu_le: new Date().toISOString(), version: VERSION, lead, formulaire: form },
      };
      const w = await adminFetch(`/rest/v1/leads?id=eq.${l.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(JSON.parse(JSON.stringify(patch))) });
      if (!w.ok) throw new Error(`ecriture_${w.status}`);
      faits.push(l.id);
    } catch (e) {
      erreurs.push({ id: l.id, erreur: String(e.message || e).slice(0, 200) });
    }
  }
  return send(res, 200, { lus: (r.body || []).length, completes: faits.length, erreurs });
}
