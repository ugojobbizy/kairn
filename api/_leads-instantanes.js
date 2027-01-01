// Envoi automatique des leads (15/12/2026, Ugo : « Dès que le lead tombe, il faut qu'il soit instantanément envoyé »).
// Passe par /api/livraison (limite de 12 fonctions Vercel) :
//   { leadsInstantanes: true }                        tâche pg_cron, toutes les 20 secondes s'il existe un lien actif
//   { lierFormulaire: { form_id, commande, confirme } } Kairn Admin : sans confirme, lit seulement le formulaire chez Meta
// Un formulaire est relié à une commande (table campagne_liens). Chaque nouveau lead entre par lead_instantane(), qui le livre
// et continue au-delà du volume commandé jusqu'à « Terminer » (Ugo, 15/12/2026) ; le client est ensuite alerté. Un lead non livré est gardé au stock et signalé à Ugo.
import crypto from 'node:crypto';
import { send } from './_calendar.js';
import { adminFetch, serviceKey } from './_auth-admin.js';
import { estAdmin, texteConsentement } from './_preuve-meta.js';
import { reglage } from './_trafic.js';
import { telegram } from './_telegram.js';

const VERSION = process.env.META_API_VERSION || 'v23.0';
const jetonMeta = () => process.env.META_LEADS_TOKEN || process.env.META_LEAD_TPKEN;
const FORM = 'id,name,page_id,status,leads_count,privacy_policy_url,questions{key,label,type},legal_content{id,privacy_policy{url,link_text},custom_disclaimer{title{text},body{text},checkboxes{key,text,is_required,is_checked_by_default}}}';
const LEAD = 'id,created_time,ad_id,ad_name,campaign_name,form_id,is_organic,platform,custom_disclaimer_responses,field_data';
const UUID = /^[0-9a-f-]{36}$/i;
// Codes Meta « trop d'appels » : on attend 10 minutes.
const RALENTIR = new Set([4, 17, 32, 613, 80005]);

async function meta(chemin, params) {
  let url = `https://graph.facebook.com/${VERSION}/${chemin}?${new URLSearchParams(params)}`;
  const out = [];
  for (let i = 0; url && i < 20; i += 1) {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${jetonMeta()}` }, signal: AbortSignal.timeout(12000) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok || b.error) throw Object.assign(new Error(b.error?.message || `meta_${r.status}`), { code: b.error?.code });
    if (!Array.isArray(b.data)) return b;
    out.push(...b.data);
    url = b.paging?.next || null;
  }
  return out;
}
async function base(path, init) {
  const r = await adminFetch(path, init);
  if (!r.ok) throw new Error(`base_${r.status} ${String(r.body?.message || '').slice(0, 150)}`);
  return r.body;
}
const patch = (path, champs, rendre = false) => base(path, { method: 'PATCH', headers: { Prefer: `return=${rendre ? 'representation' : 'minimal'}` }, body: JSON.stringify(champs) });

const COLONNES = [
  [/propri[ée]taire|locataire|occup/i, 'statut_occupation'], [/type de (logement|bien|maison)|maison ou|appartement|quel logement/i, 'type_logement'],
  [/chauff/i, 'chauffage'], [/surface|m²|\bm2\b/i, 'surface'],
];
const propre = (v) => { const s = String(v).replace(/_/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

// Lead Meta → ligne de la table leads. Les champs connus se lisent par le type de la question, les autres par son libellé ;
// rien n'est perdu : une réponse sans colonne va dans « reponses », affichée sur la fiche du client.
export function versLead(lead, form) {
  const questions = new Map((form?.questions || []).map((q) => [q.key, q]));
  const champ = {}; const col = {}; const reponses = {};
  for (const f of lead.field_data || []) {
    const v = (f.values || []).join(', ').trim();
    if (!v) continue;
    const q = questions.get(f.name);
    if (q && q.type !== 'CUSTOM') { champ[q.type] = v; continue; }
    const label = q?.label || propre(f.name);
    const c = COLONNES.find(([re]) => re.test(label))?.[1];
    if (/code postal/i.test(label)) champ.POST_CODE = v;
    else if (c && !col[c]) col[c] = propre(v);
    else reponses[label] = propre(v);
  }
  const cd = form?.legal_content?.custom_disclaimer;
  const { field_data: _f, ...preuve } = lead;
  return {
    meta_lead_id: lead.id, form_id: form.id, recu_le: lead.created_time,
    prenom: champ.FIRST_NAME || null, nom: champ.LAST_NAME || champ.FULL_NAME || null,
    telephone: champ.PHONE || null, email: champ.EMAIL || null,
    code_postal: champ.POST_CODE || champ.ZIP || null, ville: champ.CITY || null,
    ...col, reponses: Object.keys(reponses).length ? reponses : null,
    pub: lead.ad_name || null, campagne: lead.campaign_name || null,
    consentement_texte: texteConsentement(lead, form),
    rgpd_texte: [cd?.title?.text, cd?.body?.text].filter(Boolean).join(' : ') || null,
    politique_url: form.legal_content?.privacy_policy?.url || form.privacy_policy_url || null,
    preuve_meta: { lu_le: new Date().toISOString(), version: VERSION, lead: preuve, formulaire: form },
  };
}
const estTest = (l) => (l.field_data || []).some((f) => (f.values || []).some((v) => /<test lead/i.test(v)));

async function lireLien(lien, bilan) {
  const ligne = `/rest/v1/campagne_liens?form_id=eq.${lien.form_id}`;
  try {
    const depart = new Date().toISOString();
    // Deux jours de marge sur la dernière lecture réussie ; tout ce que Meta garde à la première.
    const depuis = Math.floor((lien.ok_le ? new Date(lien.ok_le).getTime() - 2 * 86400000 : Date.now() - 90 * 86400000) / 1000);
    const lus = await meta(`${lien.form_id}/leads`, { fields: LEAD, limit: 100, filtering: JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: depuis }]) });
    const vus = new Set();
    for (let i = 0; i < lus.length; i += 100) (await base(`/rest/v1/leads?select=meta_lead_id&meta_lead_id=in.(${lus.slice(i, i + 100).map((l) => l.id).join(',')})`)).forEach((x) => vus.add(x.meta_lead_id));
    const neufs = lus.filter((l) => !vus.has(l.id) && !estTest(l)).sort((a, b) => new Date(a.created_time) - new Date(b.created_time));
    for (const l of neufs) {
      const r = await base('/rest/v1/rpc/lead_instantane', { method: 'POST', body: JSON.stringify({ p: versLead(l, lien.formulaire) }) });
      if (r.etat === 'livre') {
        bilan.livres += 1;
        // Ugo, 15/12/2026 : pas de Telegram à chaque lead, seulement à l'avant-dernier (19/20) et au dernier (20/20) de la commande.
        if (r.n === r.plafond - 1) bilan.messages.push(`⏳ Plus qu'un lead pour ${r.societe || 'ton client'} : ${r.n}/${r.plafond} livrés. Prépare-toi à couper la campagne dans Meta.\nFormulaire : ${lien.nom || lien.form_id}`);
        if (r.n >= r.plafond) bilan.messages.push(`🏁 COUPE LA CAMPAGNE de ${r.societe || 'ton client'} dans Meta : ${r.n}/${r.plafond} leads livrés. Les suivants partent quand même chez lui.\nUn hors zone ? Kairn Admin > Leads > Livrés > « Hors zone », et laisse tourner.\nFormulaire : ${lien.nom || lien.form_id}`);
      } else if (r.etat === 'garde') {
        bilan.gardes += 1;
        const motif = { commande_pleine: 'sa commande est terminée : coupe la campagne dans Meta', sans_telephone: 'il n’a pas de téléphone', commande_fermee: 'sa commande n’est pas ouverte' }[r.motif];
        // Envoi direct du formulaire vers le CRM du client (crm_direct_depuis) : le lead part quand même chez lui, hors commande.
        const direct = lien.crm_direct_depuis && new Date() >= new Date(lien.crm_direct_depuis);
        bilan.messages.push(direct
          ? `⚠️ Lead hors commande pour ${r.societe || 'un client'} : ${motif}. Il part quand même dans son CRM, sans être compté ni facturé.`
          : `⚠️ Lead NON envoyé à ${r.societe || 'un client'} : ${motif}. Il est gardé dans ton stock.`);
      }
    }
    await patch(ligne, { ok_le: depart, erreur: null, erreur_depuis: null, erreur_alertee: false, pause_jusqu: null });
  } catch (e) {
    console.error('[leads-instantanes]', lien.form_id, e.message);
    bilan.erreurs += 1;
    const depuis = lien.erreur_depuis || new Date().toISOString();
    const maj = { erreur: String(e.message).slice(0, 300), erreur_depuis: depuis, ...(RALENTIR.has(e.code) ? { pause_jusqu: new Date(Date.now() + 600000).toISOString() } : {}) };
    // Panne de plus de 5 minutes : Ugo est prévenu une fois.
    if (!lien.erreur_alertee && Date.now() - new Date(depuis).getTime() > 300000) maj.erreur_alertee = Boolean(await telegram(`🔴 Les leads du formulaire « ${lien.nom || lien.form_id} » ne partent plus chez le client depuis plus de 5 min.\nCause : ${maj.erreur}`));
    await patch(ligne, maj).catch((x) => console.error('[leads-instantanes] panne non notée :', x.message));
  }
}

// Alerte du client. Réservée avant l'envoi (deux passages ne préviennent pas deux fois), reprise 2 min plus tard si elle échoue.
async function alertes(alerter, bilan) {
  const avant = encodeURIComponent(new Date(Date.now() - 120000).toISOString());
  const hier = encodeURIComponent(new Date(Date.now() - 86400000).toISOString());
  const libre = `alerte_le=is.null&or=(alerte_essai_le.is.null,alerte_essai_le.lt.${avant})`;
  const att = await base(`/rest/v1/leads?select=id,commande_id,alerte_essais&source=eq.instantane&commande_id=not.is.null&livre_le=gte.${hier}&alerte_essais=lt.10&${libre}`);
  for (const commande of new Set(att.map((l) => l.commande_id))) {
    const du = att.filter((l) => l.commande_id === commande);
    const ids = du.map((l) => l.id).join(',');
    const essais = Math.max(...du.map((l) => l.alerte_essais)) + 1;
    const pris = await patch(`/rest/v1/leads?id=in.(${ids})&${libre}`, { alerte_essai_le: new Date().toISOString(), alerte_essais: essais }, true);
    if (!pris.length) continue;
    const out = await alerter(commande, pris).catch((e) => ({ erreur: e.message }));
    const servi = [out.email, out.push, out.webhook].some((v) => /^envoye/.test(String(v || '')));
    const voulu = out.email !== 'desactive' || out.push !== 'desactive' || out.webhook !== 'aucun';
    if (servi || (!out.erreur && !voulu)) { await patch(`/rest/v1/leads?id=in.(${pris.map((l) => l.id).join(',')})`, { alerte_le: new Date().toISOString() }); bilan.alertes += pris.length; } else {
      console.error('[leads-instantanes] alerte client non partie :', JSON.stringify(out));
      if (essais === 3) await telegram('⚠️ Un client n’a pas pu être prévenu de son nouveau lead (3 essais). Le lead est bien dans son espace : appelle-le.');
    }
  }
}

const porteur = (req) => String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');

export async function leadsInstantanes(req, res, alerter) {
  if (!serviceKey()) return send(res, 503, { error: 'SUPABASE_SERVICE_ROLE_KEY absent' });
  const attendu = await reglage('crm_cron_sha256');
  if (!attendu || crypto.createHash('sha256').update(porteur(req)).digest('hex') !== attendu) return send(res, 403, { error: 'cle' });
  const bilan = { livres: 0, gardes: 0, erreurs: 0, alertes: 0, messages: [] };
  try {
    const liens = await base('/rest/v1/campagne_liens?actif=is.true&select=*');
    for (const l of liens) if (!l.pause_jusqu || new Date(l.pause_jusqu) < new Date()) await lireLien(l, bilan);
    // Le client d'abord, Ugo ensuite : un Telegram lent ne retarde pas l'alerte du client.
    await alertes(alerter, bilan);
    for (const m of bilan.messages) await telegram(m);
    return send(res, 200, { ok: true, ...bilan, messages: undefined });
  } catch (e) {
    console.error('[leads-instantanes]', e.message);
    for (const m of bilan.messages) await telegram(m);
    return send(res, 502, { error: 'base', ...bilan, messages: undefined });
  }
}

export async function lierFormulaire(req, res, body) {
  if (!serviceKey()) return send(res, 503, { error: 'SUPABASE_SERVICE_ROLE_KEY absent' });
  if (!(await estAdmin(porteur(req), String(req.headers['x-kairn-appareil'] || '')))) return send(res, 403, { error: 'admin' });
  const form = String(body.form_id || '').replace(/^f:/, '').trim();
  const commande = String(body.commande || '');
  if (!/^\d{5,25}$/.test(form) || !UUID.test(commande)) return send(res, 400, { error: 'Numéro de formulaire ou commande invalide.' });
  try {
    const [c] = await base(`/rest/v1/commandes?id=eq.${commande}&select=id,user_id,plafond,statut`);
    if (!c?.user_id || !c.plafond || c.statut !== 'ouverte') return send(res, 400, { error: 'Émettez d’abord le bon de commande : la commande doit être ouverte.' });
    const [pris] = await base(`/rest/v1/campagne_liens?form_id=eq.${form}&select=commande_id,actif`);
    if (pris?.actif && pris.commande_id !== commande) return send(res, 409, { error: 'Ce formulaire est déjà relié à une autre commande.' });
    let f;
    try {
      f = await meta(form, { fields: FORM });
      await meta(`${form}/leads`, { fields: 'id', limit: 1 });
    } catch (e) { return send(res, 400, { error: `Meta refuse la lecture de ce formulaire : ${e.message}` }); }
    if (!(f.questions || []).some((q) => q.type === 'PHONE')) return send(res, 400, { error: 'Ce formulaire ne demande pas le téléphone.' });
    const vu = { nom: f.name, statut: f.status, deja: f.leads_count || 0 };
    if (!body.confirme) return send(res, 200, { ok: true, ...vu });
    await base('/rest/v1/campagne_liens?on_conflict=form_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ form_id: form, commande_id: commande, page_id: f.page_id, nom: f.name, formulaire: f, actif: true, erreur: null, erreur_depuis: null, erreur_alertee: false, pause_jusqu: null }) });
    return send(res, 200, { ok: true, relie: true, ...vu });
  } catch (e) { console.error('[lier-formulaire]', e.message); return send(res, 502, { error: 'base' }); }
}
