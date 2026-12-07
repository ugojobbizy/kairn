// Appelé par POST /api/livraison { crmMeta: true } (limite de 12 fonctions Vercel : pas de fonction à part).
// Range dans le CRM de Kairn Admin les pros qui ont rempli un formulaire des pubs Kairn, et la dépense de ces pubs (07/12/2026).
// Appelants : la tâche pg_cron de Supabase toutes les 5 minutes (jeton dont l'empreinte sha256 est dans reglages_serveur,
// clé crm_cron_sha256) et le bouton « Actualiser » du CRM (session d'un admin sur un appareil connu).
// Tous les formulaires de la page Kairn sont lus : un nouveau formulaire est pris sans réglage. Cette page ne porte que des
// formulaires pour les pros (relevé du 07/12/2026) ; un formulaire pour particuliers est à ajouter à FORMULAIRES_EXCLUS.
// Le compte publicitaire porte aussi d'autres campagnes : seules celles dont le nom commence par « KAIRN » comptent.
// Jeton : META_KAIRN_TOKEN s'il existe, sinon celui des preuves (META_LEADS_TOKEN). Droits : leads_retrieval, ads_read, accès à la page.
import crypto from 'node:crypto';
import { send } from './_calendar.js';
import { adminFetch, serviceKey } from './_auth-admin.js';
import { estAdmin } from './_preuve-meta.js';
import { reglage } from './_trafic.js';
import { telegram } from './_telegram.js';

const VERSION = process.env.META_API_VERSION || 'v23.0';
const PAGE = '525774440628968';
const COMPTE = 'act_1302214887746328';
const FORMULAIRES_EXCLUS = [];
const JOUR = 86400000;
const METIERS = [[/\bPAC\b|pompe/i, 'PAC'], [/\bITE\b|fa[cç]ade/i, 'ITE'], [/combles|\bISO\b/i, 'COMBLES'], [/solaire|\bPPV\b|photovolta/i, 'PPV'], [/toiture/i, 'TOITURE'], [/fen[eê]tre|menuiserie/i, 'MENUISERIE']];

async function lire(chemin, params, token) {
  let url = `https://graph.facebook.com/${VERSION}/${chemin}?${new URLSearchParams(params)}`;
  const out = [];
  for (let page = 0; url && page < 50; page += 1) {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok || b.error) throw new Error(b.error?.message || `meta_${r.status}`);
    if (!Array.isArray(b.data)) return b;
    out.push(...b.data);
    url = b.paging?.next || null;
  }
  return out;
}

export function metierDe(...noms) {
  for (const n of noms) for (const [re, code] of METIERS) if (n && re.test(n)) return code;
  return null;
}

// Réponses d'un contact : les champs connus par le type de la question (leur clé change avec la langue du formulaire).
export function versCrm(lead, form) {
  const type = new Map((form.questions || []).map((q) => [q.key, q]));
  const champ = {}; const details = {};
  for (const f of lead.field_data || []) {
    const q = type.get(f.name);
    const v = (f.values || []).join(', ').trim();
    if (!v) continue;
    if (q && q.type !== 'CUSTOM') champ[q.type] = v;
    else details[q?.label || f.name.replace(/_/g, ' ')] = v.replace(/_/g, ' ');
  }
  const activite = Object.entries(details).find(([k]) => /activité/i.test(k))?.[1];
  return {
    source_table: 'meta', source_id: lead.id, le: lead.created_time, origine: 'meta',
    telephone: champ.PHONE || champ.WORK_PHONE_NUMBER || null,
    email: champ.EMAIL || champ.WORK_EMAIL || null,
    prenom: champ.FIRST_NAME || null,
    nom: champ.LAST_NAME || champ.FULL_NAME || null,
    entreprise: champ.COMPANY_NAME || null,
    metier: metierDe(lead.campaign_name, form.name, activite),
    campagne: lead.campaign_name || null, campaign_id: lead.campaign_id || null, pub: lead.ad_name || null, ad_id: lead.ad_id || null,
    texte: `Formulaire Meta « ${form.name} »`,
    details: { ...(champ.PHONE ? { Téléphone: champ.PHONE } : {}), ...details, ...(lead.campaign_name ? { Campagne: lead.campaign_name } : {}), ...(lead.ad_name ? { Pub: lead.ad_name } : {}) },
  };
}

const estTest = (lead) => (lead.field_data || []).some((f) => (f.values || []).some((v) => /<test lead/i.test(v)));
const etat = (champs) => adminFetch('/rest/v1/crm_etat?on_conflict=cle', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ cle: 'meta', ...champs }) });
async function base(path, init) {
  const r = await adminFetch(path, init);
  if (!r.ok) throw new Error(`base_${r.status} ${String(r.body?.message || '').slice(0, 150)}`);
  return r.body;
}
const rpc = (nom, args) => base(`/rest/v1/rpc/${nom}`, { method: 'POST', body: JSON.stringify(args) });

// Demandes déjà rangées, supprimées ou écartées comme tests : pas relues. Une erreur passée, elle, est retentée.
async function connus(ids) {
  const vus = new Set();
  for (let i = 0; i < ids.length; i += 100) {
    const f = `select=source_id&source_table=eq.meta&source_id=in.(${ids.slice(i, i + 100).join(',')})`;
    const l = await Promise.all([base(`/rest/v1/crm_journal?${f}`), base(`/rest/v1/crm_effaces?${f}`), base(`/rest/v1/crm_rejets?${f}&motif=eq.test_meta`)]);
    l.flat().forEach((x) => vus.add(x.source_id));
  }
  return vus;
}

async function contacts(token, avant) {
  const page = await lire(PAGE, { fields: 'access_token' }, token);
  if (!page.access_token) throw new Error('Le jeton Meta n’a pas accès à la page Kairn');
  const forms = (await lire(`${PAGE}/leadgen_forms`, { fields: 'id,name,leads_count,questions{key,label,type}', limit: 100 }, page.access_token))
    .filter((f) => f.leads_count > 0 && !FORMULAIRES_EXCLUS.includes(f.id));
  // Deux jours de marge sur la dernière lecture réussie ; tout ce que Meta garde (90 jours) à la première.
  const depuis = Math.floor((avant?.ok_le ? new Date(avant.ok_le).getTime() - 2 * JOUR : Date.now() - 90 * JOUR) / 1000);
  const bilan = { lus: 0, ajoutes: 0, tests: 0, erreurs: 0 };
  for (const form of forms) {
    const leads = await lire(`${form.id}/leads`, { fields: 'id,created_time,ad_id,ad_name,campaign_id,campaign_name,field_data', limit: 100, filtering: JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: depuis }]) }, page.access_token);
    bilan.lus += leads.length;
    const vus = await connus(leads.map((l) => l.id));
    for (const lead of leads.filter((l) => !vus.has(l.id)).reverse()) {
      if (estTest(lead)) { await rpc('crm_rejeter', { p_table: 'meta', p_id: lead.id, p_motif: 'test_meta' }); bilan.tests += 1; continue; }
      const p = versCrm(lead, form);
      try {
        const r = await rpc('crm_recevoir', { p });
        if (!r?.nouveau) continue;
        bilan.ajoutes += 1;
        // Alerte comme pour les demandes du site ; pas à la première lecture ni pour un contact ancien.
        if (avant?.ok_le && Date.now() - new Date(lead.created_time).getTime() < JOUR) {
          await telegram([`📣 Demande d’une pub Kairn : ${p.entreprise || p.nom || p.telephone || 'sans nom'}`, [p.nom, p.telephone].filter(Boolean).join(' · '),
            ...Object.entries(p.details).filter(([k]) => k !== 'Téléphone').map(([k, v]) => `${k} : ${v}`), `https://www.kairnagency.com/gestion/crm/${r.id}`].filter(Boolean).join('\n'))
            .catch((e) => console.error('[crm-meta] Telegram :', e.message));
        }
      } catch (e) {
        bilan.erreurs += 1;
        await rpc('crm_rejeter', { p_table: 'meta', p_id: lead.id, p_motif: e.message }).catch((x) => console.error('[crm-meta] rejet non noté :', lead.id, x.message));
      }
    }
  }
  return bilan;
}

async function depenses(token) {
  const lignes = await lire(`${COMPTE}/insights`, { level: 'ad', date_preset: 'maximum', fields: 'ad_id,ad_name,campaign_id,campaign_name,spend', limit: 200 }, token);
  const maj = new Date().toISOString();
  const rows = lignes.filter((l) => /^KAIRN\b/i.test(l.campaign_name || '')).map((l) => ({ ad_id: l.ad_id, pub: l.ad_name, campaign_id: l.campaign_id, campagne: l.campaign_name, depense: Number(l.spend) || 0, maj_le: maj }));
  if (rows.length) await base('/rest/v1/crm_pubs?on_conflict=ad_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) });
  return rows.length;
}

export async function crmMeta(req, res) {
  if (!serviceKey()) return send(res, 503, { error: 'SUPABASE_SERVICE_ROLE_KEY absent' });
  const jeton = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const attendu = await reglage('crm_cron_sha256');
  const cron = Boolean(attendu) && crypto.createHash('sha256').update(jeton).digest('hex') === attendu;
  if (!cron && !(await estAdmin(jeton, String(req.headers['x-kairn-appareil'] || '')))) return send(res, 403, { error: 'admin' });

  const token = process.env.META_KAIRN_TOKEN || process.env.META_LEADS_TOKEN || process.env.META_LEAD_TPKEN;
  const essai = new Date().toISOString();
  try {
    if (!token) throw new Error('Jeton Meta absent de Vercel (META_KAIRN_TOKEN)');
    const [avant] = await base('/rest/v1/crm_etat?cle=eq.meta&select=*');
    const bilan = await contacts(token, avant);
    const champs = { ok_le: essai, essai_le: essai, erreur: null };
    // La dépense ne bloque pas les contacts : lue une fois par heure, ou tout de suite avec le bouton.
    if (!cron || !avant?.pubs_le || Date.now() - new Date(avant.pubs_le).getTime() > 3600000) {
      try { bilan.pubs = await depenses(token); champs.pubs_le = essai; } catch (e) { champs.erreur = `Dépense : ${e.message}`.slice(0, 300); }
    }
    await etat(champs);
    return send(res, 200, { ok: true, ...bilan, ...(champs.erreur ? { avertissement: champs.erreur } : {}) });
  } catch (e) {
    console.error('[crm-meta]', e.message);
    await etat({ essai_le: essai, erreur: String(e.message).slice(0, 300) });
    return send(res, 502, { error: String(e.message).slice(0, 300) });
  }
}
