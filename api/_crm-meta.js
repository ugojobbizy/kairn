// Appelé par POST /api/livraison { crmMeta: true } (limite de 12 fonctions Vercel : pas de fonction à part).
// Range dans le CRM de Kairn Admin les pros qui ont rempli un formulaire des pubs Kairn (07/12/2026).
// Appelants : la tâche pg_cron de Supabase toutes les 5 minutes (jeton dont l'empreinte sha256 est dans reglages_serveur,
// clé crm_cron_sha256) et le bouton « Actualiser » du CRM (session d'un admin sur un appareil connu).
// Tous les formulaires de la page Kairn sont lus : un nouveau formulaire est pris sans réglage. Cette page ne porte que des
// formulaires pour les pros (relevé du 07/12/2026) ; un formulaire pour particuliers est à ajouter à FORMULAIRES_EXCLUS.
// Jeton : celui des preuves (META_LEADS_TOKEN), qui lit la page mais pas le compte publicitaire.
// La dépense arrive donc du Mac d'Ugo, chaque heure, par { crmPubs: [...] } (scripts/crm-depense-mac.py, seuls les montants
// circulent ; clé propre au Mac, empreinte dans reglages_serveur, crm_mac_sha256). Le compte porte aussi d'autres campagnes :
// seules celles dont le nom commence par « KAIRN » comptent.
import crypto from 'node:crypto';
import { send } from './_calendar.js';
import { adminFetch, envoyerEmail, serviceKey } from './_auth-admin.js';
import { estAdmin } from './_preuve-meta.js';
import { reglage } from './_trafic.js';
import { telegram } from './_telegram.js';

const VERSION = process.env.META_API_VERSION || 'v23.0';
const PAGE = '525774440628968';
const FORMULAIRES_EXCLUS = [];
// Campagne de chaque formulaire. Le jeton du site n'a pas accès au compte publicitaire : Meta ne lui donne ni la campagne ni la pub.
// Chaque formulaire ne sert qu'à une campagne (relevé sur les pubs le 14/12/2026) : nouveau formulaire ou nouvelle campagne = une ligne ici.
const CAMPAGNES = {
  '1212068377814271': { nom: 'KAIRN - ITE', id: '120249979632270578' },
  '1059368170513613': { nom: 'KAIRN - ISO 1€', id: '120249979632290578' },
  // Formulaires recréés le 14/12/2026, reliés aux pubs actives (relu sur Meta le 15/12) ; les anciens restent pour les demandes déjà reçues.
  '1502162501988774': { nom: 'KAIRN - ITE', id: '120249979632270578' },
  '1223444227032854': { nom: 'KAIRN - ISO 1€', id: '120249979632290578' },
  '1642408437926814': { nom: 'KAIRN - PAC', id: null },
};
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
  const secours = CAMPAGNES[form.id];
  const campagne = lead.campaign_name || secours?.nom || null;
  const campaignId = lead.campaign_id || (lead.campaign_name ? null : secours?.id) || null;
  const activite = Object.entries(details).find(([k]) => /activité/i.test(k))?.[1];
  return {
    source_table: 'meta', source_id: lead.id, le: lead.created_time, origine: 'meta',
    telephone: champ.PHONE || champ.WORK_PHONE_NUMBER || null,
    email: champ.EMAIL || champ.WORK_EMAIL || null,
    prenom: champ.FIRST_NAME || null,
    nom: champ.LAST_NAME || champ.FULL_NAME || null,
    entreprise: champ.COMPANY_NAME || null,
    metier: metierDe(campagne, form.name, activite),
    campagne, campaign_id: campaignId, pub: lead.ad_name || null, ad_id: lead.ad_id || null,
    texte: `Formulaire Meta « ${form.name} »`,
    details: { ...(champ.PHONE ? { Téléphone: champ.PHONE } : {}), ...details, ...(campagne ? { Campagne: campagne } : {}), ...(lead.ad_name ? { Pub: lead.ad_name } : {}) },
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

// Alertes à envoyer : une ligne de crm_etat par demande (clé « alerte:<identifiant Meta> »), retirée une fois Telegram servi.
// Tant que Telegram échoue, l'alerte repart au passage suivant (5 min) ; un e-mail part une fois, dès le premier échec.
const noterAlerte = (id) => base('/rest/v1/crm_etat?on_conflict=cle', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ cle: `alerte:${id}`, essai_le: new Date().toISOString() }) });

export async function envoyerAlertes() {
  const attente = await base('/rest/v1/crm_etat?cle=like.alerte:*&select=cle,erreur&order=essai_le');
  let coupe = false;
  for (const a of attente) {
    const ligne = `/rest/v1/crm_etat?cle=eq.${encodeURIComponent(a.cle)}`;
    const retirer = () => base(ligne, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    const [j] = await base(`/rest/v1/crm_journal?select=contact_id,texte,details,crm_contacts(entreprise,prenom,nom,telephone)&source_table=eq.meta&source_id=eq.${a.cle.slice(7)}`);
    if (!j) { await retirer(); continue; } // fiche supprimée entre-temps
    const c = j.crm_contacts || {};
    const nom = [c.prenom, c.nom].filter(Boolean).join(' ');
    const titre = `📣 Demande d’une pub Kairn : ${c.entreprise || nom || c.telephone || 'sans nom'}`;
    const d = j.details || {};
    const texte = [titre, `🎯 Campagne : ${d.Campagne || `inconnue (${j.texte || 'formulaire non lu'})`}`, d.Pub && `🖼 Pub : ${d.Pub}`, [nom, c.telephone].filter(Boolean).join(' · '),
      ...Object.entries(d).filter(([k]) => !['Téléphone', 'Campagne', 'Pub'].includes(k)).map(([k, v]) => `${k} : ${v}`), `https://www.kairnagency.com/gestion/crm/${j.contact_id}`].filter(Boolean).join('\n');
    if (!coupe && await telegram(texte)) { await retirer(); continue; }
    coupe = true; // Telegram est coupé : inutile d'insister pour les suivantes pendant ce passage
    if (a.erreur === 'email') continue;
    const mail = await envoyerEmail(process.env.LEAD_NOTIFY_TO || process.env.ZOHO_SMTP_USER, titre, texte).catch((e) => { console.error('[crm-meta] e-mail :', e.message); return false; });
    await base(ligne, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ erreur: mail ? 'email' : 'telegram' }) });
  }
}

async function contacts(token, avant) {
  const page = await lire(PAGE, { fields: 'access_token' }, token);
  if (!page.access_token) throw new Error('Le jeton Meta n’a pas accès à la page Kairn');
  // Formulaires reliés à un client (leads de particuliers, _leads-instantanes.js) : jamais rangés comme des pros.
  const exclus = new Set([...FORMULAIRES_EXCLUS, ...(await base('/rest/v1/campagne_liens?select=form_id')).map((l) => l.form_id)]);
  const forms = (await lire(`${PAGE}/leadgen_forms`, { fields: 'id,name,leads_count,questions{key,label,type}', limit: 100 }, page.access_token))
    .filter((f) => f.leads_count > 0 && !exclus.has(f.id));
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
          await noterAlerte(lead.id);
        }
      } catch (e) {
        bilan.erreurs += 1;
        await rpc('crm_rejeter', { p_table: 'meta', p_id: lead.id, p_motif: e.message }).catch((x) => console.error('[crm-meta] rejet non noté :', lead.id, x.message));
      }
    }
  }
  return bilan;
}

const empreinte = (t) => crypto.createHash('sha256').update(t).digest('hex');
const porteur = (req) => String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');

// Dépense cumulée de chaque pub, envoyée par le Mac. Une liste vide dit seulement « lu, rien dépensé ».
export async function crmPubs(req, res, body) {
  if (!serviceKey()) return send(res, 503, { error: 'SUPABASE_SERVICE_ROLE_KEY absent' });
  const attendu = await reglage('crm_mac_sha256');
  if (!attendu || empreinte(porteur(req)) !== attendu) return send(res, 403, { error: 'cle' });
  const maj = new Date().toISOString();
  const txt = (v) => String(v || '').slice(0, 200);
  const rows = Array.isArray(body.crmPubs) ? body.crmPubs.map((l) => ({ ad_id: txt(l.ad_id), pub: txt(l.pub), campaign_id: txt(l.campaign_id), campagne: txt(l.campagne), depense: Number(l.depense), maj_le: maj })) : null;
  if (!rows || rows.some((l) => !/^\d+$/.test(l.ad_id) || !/^KAIRN\b/i.test(l.campagne) || !(l.depense >= 0 && l.depense < 1e7))) return send(res, 400, { error: 'format' });
  try {
    if (rows.length) await base('/rest/v1/crm_pubs?on_conflict=ad_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) });
    await base('/rest/v1/crm_etat?on_conflict=cle', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ cle: 'meta', pubs_le: maj }) });
    return send(res, 200, { ok: true, pubs: rows.length });
  } catch (e) { console.error('[crm-pubs]', e.message); return send(res, 502, { error: 'base' }); }
}

export async function crmMeta(req, res) {
  if (!serviceKey()) return send(res, 503, { error: 'SUPABASE_SERVICE_ROLE_KEY absent' });
  const jeton = porteur(req);
  const attendu = await reglage('crm_cron_sha256');
  const cron = Boolean(attendu) && empreinte(jeton) === attendu;
  if (!cron && !(await estAdmin(jeton, String(req.headers['x-kairn-appareil'] || '')))) return send(res, 403, { error: 'admin' });

  const token = process.env.META_LEADS_TOKEN || process.env.META_LEAD_TPKEN;
  const essai = new Date().toISOString();
  const alertes = () => envoyerAlertes().catch((e) => console.error('[crm-meta] alertes :', e.message));
  try {
    if (!token) throw new Error('Jeton Meta absent de Vercel (META_LEADS_TOKEN)');
    const [avant] = await base('/rest/v1/crm_etat?cle=eq.meta&select=*');
    const bilan = await contacts(token, avant);
    await etat({ ok_le: essai, essai_le: essai, erreur: null });
    await alertes();
    return send(res, 200, { ok: true, ...bilan });
  } catch (e) {
    console.error('[crm-meta]', e.message);
    await etat({ essai_le: essai, erreur: String(e.message).slice(0, 300) });
    await alertes();
    return send(res, 502, { error: String(e.message).slice(0, 300) });
  }
}
