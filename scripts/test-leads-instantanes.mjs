// Test de l'envoi automatique (api/livraison.js + _leads-instantanes.js) avec un faux Meta et une fausse base.
// Lancer : node scripts/test-leads-instantanes.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
Object.assign(process.env, { SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_x', META_LEADS_TOKEN: 'm', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '1' });
delete process.env.ZOHO_SMTP_USER;
const { default: handler } = await import('../api/livraison.js');

const CMD = '00000000-0000-0000-0000-0000000000c1';
const form = { id: '11111', name: 'Combles 76', questions: [{ key: 'tel', type: 'PHONE' }, { key: 'nom', type: 'FULL_NAME' }, { key: 'cp', type: 'POST_CODE' }, { key: 'q1', type: 'CUSTOM', label: 'Êtes-vous propriétaire ?' }, { key: 'q2', type: 'CUSTOM', label: 'Vos combles sont-ils perdus ?' }],
  legal_content: { custom_disclaimer: { checkboxes: [{ key: 'ok', text: 'J’accepte d’être rappelé' }] } } };
const lead = (id, extra = {}) => ({ id, created_time: new Date().toISOString(), custom_disclaimer_responses: [{ checkbox_key: 'ok', is_checked: '1' }], field_data: [{ name: 'tel', values: ['+33600000000'] }, { name: 'nom', values: ['Jean Essai'] }, { name: 'cp', values: ['76000'] }, { name: 'q1', values: ['oui,_propriétaire'] }, { name: 'q2', values: ['perdus'] }], ...extra });
const etat = { plafond: 4, meta: [], panne: null, leads: [], liens: [{ form_id: '11111', commande_id: CMD, nom: 'Combles 76', formulaire: form, actif: true, erreur_alertee: false }], tg: [], webhook: [], webhookOk: true };
const rep = (b, status = 200) => new Response(b === null ? null : JSON.stringify(b), { status });

globalThis.fetch = async (u, init = {}) => {
  const url = new URL(u); const p = url.pathname; const q = url.searchParams; const body = init.body ? JSON.parse(init.body) : null;
  if (url.host === 'graph.facebook.com') return etat.panne ? rep({ error: etat.panne }, 400) : rep({ data: etat.meta });
  if (url.host === 'api.telegram.org') { etat.tg.push(body.text); return rep({ result: { message_id: 1 } }); }
  if (url.host === 'client.test') { etat.webhook.push(body); return rep({}, etat.webhookOk ? 200 : 500); }
  if (p.endsWith('/reglages_serveur')) return rep([{ valeur: crypto.createHash('sha256').update('cron').digest('hex') }]);
  if (p.endsWith('/rpc/lead_instantane')) { if (etat.garde) { etat.leads.push({ ...body.p, id: `id-${body.p.meta_lead_id}`, alerte_le: 'x' }); return rep({ etat: 'garde', motif: etat.garde, societe: 'Essai' }); } const l = { ...body.p, id: `id-${body.p.meta_lead_id}`, commande_id: CMD, thematique: 'COMBLES', alerte_essais: 0, alerte_le: null, alerte_essai_le: null, livre_le: new Date().toISOString() }; etat.leads.push(l); return rep({ etat: 'livre', n: etat.leads.length, plafond: etat.plafond, societe: 'Essai' }); }
  if (p.endsWith('/campagne_liens')) { if (init.method === 'PATCH') { Object.assign(etat.liens[0], body); return rep(null, 204); } return rep(etat.liens); }
  if (p.endsWith('/commandes')) return rep([{ user_id: 'u1', email: 'a@b.fr' }]);
  if (p.endsWith('/client_prefs')) return rep([{ alerte_email: false, alerte_push: false, webhook_url: 'https://client.test/' }]);
  if (p.endsWith('/leads')) {
    if (q.get('meta_lead_id')) return rep(etat.leads.filter((l) => q.get('meta_lead_id').includes(l.meta_lead_id)));
    const libres = etat.leads.filter((l) => !l.alerte_le && (!l.alerte_essai_le || Date.now() - new Date(l.alerte_essai_le) > 120000));
    if (init.method !== 'PATCH') return rep(libres);
    const cible = etat.leads.filter((l) => q.get('id').includes(l.id) && (!q.get('or') || libres.includes(l)));
    cible.forEach((l) => Object.assign(l, body)); return rep(cible);
  }
  throw new Error(`appel inattendu ${u}`);
};
async function passage(jeton = 'cron') {
  const r = { setHeader() {}, writeHead(c) { this.statusCode = c; return this; }, status(c) { this.statusCode = c; return this; }, json(b) { this.out = b; return this; }, end(b) { if (b) this.out = JSON.parse(b); } };
  await handler({ method: 'POST', headers: { authorization: `Bearer ${jeton}` }, body: { leadsInstantanes: true } }, r);
  return { code: r.statusCode, ...r.out };
}
let n = 0; const ok = (nom) => { n += 1; console.log('ok', nom); };

assert.equal((await passage('faux')).code, 403); ok('mauvaise clé refusée');
etat.meta = [lead('1'), lead('t', { field_data: [{ name: 'nom', values: ['<test lead: dummy data>'] }] })];
let b = await passage();
assert.deepEqual([b.livres, b.alertes, b.erreurs], [1, 1, 0]);
const l = etat.leads[0];
assert.equal(l.telephone, '+33600000000'); assert.equal(l.code_postal, '76000'); assert.equal(l.nom, 'Jean Essai');
assert.equal(l.statut_occupation, 'Oui, propriétaire'); assert.deepEqual(l.reponses, { 'Vos combles sont-ils perdus ?': 'Perdus' });
assert.match(l.consentement_texte, /cochée/); assert.equal(etat.webhook[0].leads[0].topic_label, 'Isolation des combles'); assert.equal(etat.tg.length, 0); ok('lead livré, client prévenu, pas de Telegram à Ugo');
b = await passage(); assert.deepEqual([b.livres, b.alertes], [0, 0]); assert.equal(etat.webhook.length, 1); ok('pas de doublon au passage suivant');
etat.webhookOk = false; etat.meta.push(lead('2')); b = await passage(); assert.deepEqual([b.livres, b.alertes], [1, 0]);
etat.webhookOk = true; assert.equal((await passage()).alertes, 0);
etat.leads[1].alerte_essai_le = new Date(Date.now() - 130000).toISOString(); assert.equal((await passage()).alertes, 1); ok('alerte ratée, renvoyée 2 min après');
const avant = etat.tg.length;
etat.panne = { message: 'jeton expiré', code: 190 }; await passage(); assert.equal(etat.tg.length, avant);
etat.liens[0].erreur_depuis = new Date(Date.now() - 400000).toISOString(); await passage(); await passage(); assert.equal(etat.tg.length, avant + 1); ok('panne : Ugo prévenu une seule fois');
etat.panne = { message: 'trop', code: 80005 }; await passage(); assert.ok(etat.liens[0].pause_jusqu); etat.liens[0].pause_jusqu = null;
etat.panne = null; etat.meta.push(lead('3')); b = await passage(); assert.equal(b.livres, 1); assert.equal(etat.liens[0].erreur, null); assert.match(etat.tg.at(-1), /Plus qu'un lead pour Essai : 3\/4/); assert.equal(etat.tg.filter((m) => /Plus qu'un lead/.test(m)).length, 1); ok('avant-dernier lead : un Telegram'); ok('reprise après panne, aucun lead perdu');
const tg = etat.tg.length; etat.meta.push(lead('4')); await passage(); await passage();
assert.equal(etat.tg.length, tg + 1); assert.match(etat.tg.at(-1), /COUPE LA CAMPAGNE de Essai.*4\/4/); ok('dernier lead de la commande : un seul Telegram, coupe la campagne');
etat.garde = 'commande_pleine'; etat.meta.push(lead('5')); await passage(); assert.match(etat.tg.at(-1), /Lead NON envoyé à Essai.*gardé dans ton stock/); ok('commande pleine sans envoi direct : gardé au stock');
etat.liens[0].crm_direct_depuis = new Date(Date.now() - 1000).toISOString(); etat.meta.push(lead('6')); await passage(); assert.match(etat.tg.at(-1), /hors commande pour Essai.*part quand même dans son CRM/); ok('commande pleine avec envoi direct : message exact');
assert.deepEqual(etat.webhook[0].leads[0].answers, { 'Vos combles sont-ils perdus ?': 'Perdus' }); ok('réponses du formulaire transmises au CRM');
console.log(`${n} tests passés`);
