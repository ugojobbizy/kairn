// POST /api/apporteur : apporteurs d'affaires (Ugo, 13/11/2026). Une seule fonction pour toutes les actions
// (candidature, ouvrir, signer, pdf, releve, relancer, onboarder ; les quatre dernières sont décrites plus bas)
// (le forfait Vercel limite le nombre de fonctions serveur) :
//   { action: 'candidature', prenom, nom, societe?, email, telephone, siret?, message?, website }
//     page publique /devenir-apporteur : enregistrée par la fonction SQL site_candidature_apporteur
//     (table illisible avec la clé publique), puis alerte Telegram à Ugo, qui valide dans Kairn Admin.
//   { action: 'ouvrir', id } ou { action: 'ouvrir', email, nom, prenom?, societe?, telephone?, siret? }
//     Kairn Admin, avec l'en-tête Authorization: Bearer <jeton admin> : valide une candidature (ou renvoie l'accès),
//     ou crée directement un apporteur. Même schéma que api/client-ouvrir.js : crée le compte de connexion s'il
//     n'existe pas, relie la fiche apporteurs (user_id, statut actif) et envoie l'e-mail où il choisit son mot de passe.
//     Rend aussi le lien, à copier si l'e-mail ne part pas.
import { send, readJson } from './_calendar.js';
import { telegram } from './_telegram.js';
import { SUPABASE_URL, SUPABASE_KEY, serviceKey, adminFetch, lienAcces, envoyerEmail } from './_auth-admin.js';
import { emailAcces } from './_email-kairn.js';
import { pdfContrat, dateParis } from './_contrat-pdf.js';
import { pdfReleve } from './_releve-pdf.js';
import { texteContrat, manquesApporteur, manquesKairn, VERSION_CONTRAT } from '../src/apporteur/contrat.js';
import { createHash } from 'node:crypto';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const clean = (v, max) => { const s = String(v ?? '').trim(); return s ? s.slice(0, max) : null; };

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  let body;
  // La signature tracée (image) dépasse la petite limite par défaut.
  try { body = await readJson(req, 400000); } catch { return send(res, 400, { error: 'bad_body' }); }
  if (body.action === 'candidature') return candidature(req, res, body);
  if (body.action === 'ouvrir') return ouvrir(req, res, body);
  if (body.action === 'signer') return signer(req, res, body);
  if (body.action === 'pdf') return pdf(req, res, body);
  if (body.action === 'releve') return releve(req, res, body);
  if (body.action === 'relancer') return relancer(req, res);
  if (body.action === 'onboarder') return onboarder(req, res, body);
  return send(res, 400, { error: 'bad_action' });
}

async function candidature(req, res, body) {
  // Champ piège invisible : un humain le laisse vide.
  if (body.website) return send(res, 200, { ok: true });

  const nom = clean(body.nom, 120);
  const prenom = clean(body.prenom, 100);
  if (!nom || !prenom) return send(res, 400, { error: 'missing_fields' });
  const email = clean(body.email, 200)?.toLowerCase();
  if (!email || !EMAIL.test(email)) return send(res, 400, { error: 'bad_email' });
  const telephone = String(body.telephone || '').replace(/[^\d+]/g, '');
  if (telephone.replace(/\D/g, '').length < 8 || telephone.length > 20) return send(res, 400, { error: 'bad_phone' });
  const siret = clean(String(body.siret || '').replace(/\s/g, ''), 20);
  if (siret && !/^\d{14}$/.test(siret)) return send(res, 400, { error: 'bad_siret' });
  const societe = clean(body.societe, 120);
  const message = clean(body.message, 1000);

  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/site_candidature_apporteur`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_prenom: prenom, p_nom: nom, p_societe: societe, p_email: email, p_telephone: telephone, p_siret: siret, p_message: message }),
    });
    if (!r.ok) { console.error('[apporteur-candidature]', r.status, (await r.text()).slice(0, 200)); return send(res, 502, { error: 'save_failed' }); }
  } catch (err) {
    console.error('[apporteur-candidature]', err.message);
    return send(res, 502, { error: 'save_failed' });
  }

  try {
    await telegram([
      '🤝 Candidature apporteur d’affaires',
      `${prenom} ${nom}${societe ? ` · ${societe}` : ''}`,
      `${telephone} · ${email}`,
      message ? `« ${message.slice(0, 300)} »` : null,
      'À valider : kairnagency.com/gestion/apporteurs',
    ].filter(Boolean).join('\n'));
  } catch (err) { console.error('[apporteur-candidature] telegram :', err.message); }
  return send(res, 200, { ok: true });
}

async function ouvrir(req, res, body) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return send(res, 401, { error: 'no_token' });
  if (!serviceKey()) return send(res, 503, { error: 'service_non_configure' });
  try {
    const a = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-kairn-appareil': String(req.headers['x-kairn-appareil'] || '') }, body: '{}' });
    if (!a.ok || (await a.json()) !== true) return send(res, 403, { error: 'forbidden' });

    // La fiche : existante (candidature) ou créée ici.
    let fiche;
    if (body.id) {
      if (!UUID.test(String(body.id))) return send(res, 400, { error: 'bad_params' });
      const f = await adminFetch(`/rest/v1/apporteurs?select=*&id=eq.${body.id}`);
      fiche = Array.isArray(f.body) ? f.body[0] : null;
      if (!fiche) return send(res, 404, { error: 'introuvable' });
    } else {
      const email = clean(body.email, 200)?.toLowerCase();
      const nom = clean(body.nom, 120);
      if (!email || !EMAIL.test(email) || !nom) return send(res, 400, { error: 'bad_params' });
      const deja = await adminFetch(`/rest/v1/apporteurs?select=*&email=eq.${encodeURIComponent(email)}`);
      fiche = Array.isArray(deja.body) ? deja.body[0] : null;
      if (!fiche) {
        const c = await adminFetch('/rest/v1/apporteurs', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ email, nom, prenom: clean(body.prenom, 100), societe: clean(body.societe, 120), telephone: clean(body.telephone, 40), siret: clean(body.siret, 20) }) });
        fiche = Array.isArray(c.body) ? c.body[0] : null;
        if (!c.ok || !fiche) { console.error('[apporteur-ouvrir] fiche :', c.status, JSON.stringify(c.body).slice(0, 200)); return send(res, 502, { error: 'fiche_impossible' }); }
      }
    }
    const email = String(fiche.email).toLowerCase();
    if (!EMAIL.test(email)) return send(res, 400, { error: 'bad_params' });

    // Compte : invitation (création) ; inscriptions fermées : création par l'API admin puis lien ; compte existant : lien.
    let l = await lienAcces(email, 'invite');
    let nouveau = true;
    if (!l.ok && /signup/i.test(String(l.code))) {
      const u = await adminFetch('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, email_confirm: true }) });
      if (u.ok || u.status === 422) { l = await lienAcces(email, 'recovery'); nouveau = u.ok; }
    } else if (!l.ok && (l.status === 422 || /exist|registered/i.test(String(l.code)))) { l = await lienAcces(email, 'recovery'); nouveau = false; }
    if (!l.ok || !l.userId) { console.error('[apporteur-ouvrir] lien :', l.status, l.code); return send(res, 502, { error: 'compte_impossible' }); }

    // Un compte déjà client garde son espace client et voit en plus l'espace apporteur (Ugo, 09/12/2026, choix cliqué
    // « Même compte, 2 espaces », pour Jules) : les deux espaces se lient l'un à l'autre dans leur menu.

    const maj = await adminFetch(`/rest/v1/apporteurs?id=eq.${fiche.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: l.userId, statut: 'actif', valide_le: fiche.valide_le || new Date().toISOString() }) });
    if (!maj.ok) { console.error('[apporteur-ouvrir] maj :', maj.status, JSON.stringify(maj.body).slice(0, 200)); return send(res, 502, { error: 'fiche_impossible' }); }

    let envoye = false;
    try {
      const m = emailAcces({ mode: 'invite', espace: 'apporteur', prenom: fiche.prenom, lien: l.lien });
      envoye = await envoyerEmail(email, m.sujet, m.texte, m.html);
    } catch (err) { console.error('[apporteur-ouvrir] e-mail :', err.message); }
    return send(res, 200, { ok: true, id: fiche.id, nouveau, email_envoye: envoye, lien: l.lien });
  } catch (err) {
    console.error('[apporteur-ouvrir]', err.message);
    return send(res, 502, { error: 'ouverture_impossible' });
  }
}

// ─ Signature du contrat (13/11/2026) ─
// { action: 'signer', empreinte, signature (image PNG en data URL), nom_signataire, accepte: true }, jeton de l'apporteur.
// Le serveur refait le texte à partir de la fiche en base et de l'identité de Kairn : il doit avoir exactement l'empreinte
// du texte affiché à l'apporteur, sinon rien n'est signé (le contrat a changé entre-temps).

async function utilisateur(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const u = await r.json().catch(() => null);
  return u?.id ? { id: u.id, email: u.email, token } : null;
}
const normaliser = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

async function signer(req, res, body) {
  if (!serviceKey()) return send(res, 503, { error: 'service_non_configure' });
  const u = await utilisateur(req);
  if (!u) return send(res, 401, { error: 'no_token' });
  if (body.accepte !== true) return send(res, 400, { error: 'non_accepte' });
  const sig = String(body.signature || '');
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) || sig.length < 1500 || sig.length > 350000) return send(res, 400, { error: 'signature_invalide' });
  try {
    const f = await adminFetch(`/rest/v1/apporteurs?select=*&user_id=eq.${u.id}`);
    const a = Array.isArray(f.body) ? f.body[0] : null;
    if (!a || a.statut !== 'actif') return send(res, 403, { error: 'forbidden' });
    // Déjà signé dans la version en vigueur. Une version plus ancienne se re-signe (modèle changé, 14/11/2026).
    if (a.contrat_signe_le && a.contrat_version === VERSION_CONTRAT) return send(res, 409, { error: 'deja_signe' });
    const kf = await adminFetch('/rest/v1/kairn_parametres?select=*&id=eq.1');
    const k = Array.isArray(kf.body) ? kf.body[0] : null;
    if (manquesKairn(k).length) return send(res, 409, { error: 'kairn_incomplet' });
    if (manquesApporteur(a).length) return send(res, 400, { error: 'fiche_incomplete', manques: manquesApporteur(a) });
    if (normaliser(body.nom_signataire) !== normaliser(`${a.prenom} ${a.nom}`)) return send(res, 400, { error: 'nom_different' });
    const texte = texteContrat(k, a);
    const empreinte = createHash('sha256').update(texte, 'utf8').digest('hex');
    if (empreinte !== String(body.empreinte || '')) return send(res, 409, { error: 'contrat_change' });

    const ligne = {
      apporteur_id: a.id, version: VERSION_CONTRAT, texte, empreinte, signe_le: new Date().toISOString(),
      nom_signataire: `${a.prenom} ${a.nom}`.trim(),
      ip: String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim().slice(0, 64),
      user_agent: String(req.headers['user-agent'] || '').slice(0, 300),
      signature_png: sig,
      kairn_signataire: `${k.signataire}, ${k.qualite}, pour ${k.nom_legal}`,
      kairn_signature_png: k.signature_png || null,
    };
    // Verrou : la date n'est posée que si l'apporteur n'a pas déjà signé cette version (deux clics simultanés ne signent qu'une fois).
    const pasCetteVersion = encodeURIComponent(`(contrat_signe_le.is.null,contrat_version.is.null,contrat_version.neq."${VERSION_CONTRAT}")`);
    const v = await adminFetch(`/rest/v1/apporteurs?id=eq.${a.id}&or=${pasCetteVersion}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ contrat_signe_le: ligne.signe_le, contrat_version: VERSION_CONTRAT }) });
    if (!v.ok || !Array.isArray(v.body) || !v.body.length) return send(res, 409, { error: 'deja_signe' });
    const c = await adminFetch('/rest/v1/apporteur_contrats', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(ligne) });
    if (!c.ok) {
      console.error('[apporteur] contrat :', c.status, JSON.stringify(c.body).slice(0, 200));
      await adminFetch(`/rest/v1/apporteurs?id=eq.${a.id}`, { method: 'PATCH', body: JSON.stringify({ contrat_signe_le: a.contrat_signe_le || null, contrat_version: a.contrat_version || null }) });
      return send(res, 502, { error: 'signature_impossible' });
    }

    // Exemplaire PDF aux deux Parties, puis alerte Telegram. Un envoi raté ne défait pas la signature.
    let envoye = false;
    try {
      const fichier = await pdfContrat(ligne);
      const piece = [{ filename: `contrat-apporteur-kairn-${(a.raison_sociale || a.nom).replace(/[^\w-]+/g, '-').toLowerCase()}.pdf`, content: fichier, contentType: 'application/pdf' }];
      const texteMail = [`Bonjour ${a.prenom || ''},`, '', `Votre contrat d’apporteur d’affaires avec Kairn est signé (${dateParis(ligne.signe_le)}, heure de Paris). Vous le trouverez en pièce jointe ; il reste téléchargeable dans votre espace : https://www.kairnagency.com/apporteur/compte`, '', 'Kairn · kairnagency.com'];
      envoye = await envoyerEmail(a.email, 'Votre contrat d’apporteur d’affaires Kairn (signé)', texteMail, null, piece);
      const ugo = process.env.LEAD_NOTIFY_TO || process.env.ZOHO_SMTP_USER;
      if (ugo) await envoyerEmail(ugo, `Contrat apporteur signé : ${a.prenom} ${a.nom}${a.raison_sociale ? ` (${a.raison_sociale})` : ''}`, [`${a.prenom} ${a.nom} a signé son contrat d’apporteur d’affaires le ${dateParis(ligne.signe_le)}.`, `Empreinte SHA-256 : ${empreinte}`, 'Exemplaire PDF joint.'], null, piece);
    } catch (err) { console.error('[apporteur] e-mail contrat :', err.message); }
    try { await telegram(`✍️ Contrat apporteur signé : ${a.prenom} ${a.nom}${a.raison_sociale ? ` · ${a.raison_sociale}` : ''}\nkairnagency.com/gestion/apporteurs/${a.id}`); } catch { /* alerte facultative */ }
    return send(res, 200, { ok: true, email_envoye: envoye });
  } catch (err) {
    console.error('[apporteur] signer :', err.message);
    return send(res, 502, { error: 'signature_impossible' });
  }
}

// { action: 'pdf' } : l'apporteur télécharge son contrat ; { action: 'pdf', id } : Kairn Admin, celui d'un apporteur.
async function pdf(req, res, body) {
  if (!serviceKey()) return send(res, 503, { error: 'service_non_configure' });
  const u = await utilisateur(req);
  if (!u) return send(res, 401, { error: 'no_token' });
  try {
    let filtre;
    if (body.id) {
      if (!UUID.test(String(body.id))) return send(res, 400, { error: 'bad_params' });
      if (!(await estAdmin(req, u.token))) return send(res, 403, { error: 'forbidden' });
      filtre = `apporteur_id=eq.${body.id}`;
    } else {
      const f = await adminFetch(`/rest/v1/apporteurs?select=id&user_id=eq.${u.id}`);
      const a = Array.isArray(f.body) ? f.body[0] : null;
      if (!a) return send(res, 403, { error: 'forbidden' });
      filtre = `apporteur_id=eq.${a.id}`;
    }
    const c = await adminFetch(`/rest/v1/apporteur_contrats?select=*&${filtre}&order=signe_le.desc&limit=1`);
    const ligne = Array.isArray(c.body) ? c.body[0] : null;
    if (!ligne) return send(res, 404, { error: 'aucun_contrat' });
    const fichier = await pdfContrat(ligne);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="contrat-apporteur-kairn.pdf"');
    res.setHeader('Cache-Control', 'no-store');
    return res.end(fichier);
  } catch (err) {
    console.error('[apporteur] pdf :', err.message);
    return send(res, 502, { error: 'pdf_impossible' });
  }
}

async function estAdmin(req, token) {
  const a = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-kairn-appareil': String(req.headers['x-kairn-appareil'] || '') }, body: '{}' });
  return a.ok && (await a.json().catch(() => false)) === true;
}

// ─ Relevé des commissions à facturer (14/11/2026) ─
// { action: 'releve' } : l'apporteur, ses lignes « À payer » ; { action: 'releve', id } : Kairn Admin, celles d'un apporteur.
async function releve(req, res, body) {
  if (!serviceKey()) return send(res, 503, { error: 'service_non_configure' });
  const u = await utilisateur(req);
  if (!u) return send(res, 401, { error: 'no_token' });
  try {
    let filtre;
    if (body.id) {
      if (!UUID.test(String(body.id))) return send(res, 400, { error: 'bad_params' });
      if (!(await estAdmin(req, u.token))) return send(res, 403, { error: 'forbidden' });
      filtre = `id=eq.${body.id}`;
    } else filtre = `user_id=eq.${u.id}`;
    const f = await adminFetch(`/rest/v1/apporteurs?select=*&${filtre}`);
    const a = Array.isArray(f.body) ? f.body[0] : null;
    if (!a || !['actif', 'suspendu'].includes(a.statut)) return send(res, 403, { error: 'forbidden' });
    if (!a.contrat_signe_le) return send(res, 409, { error: 'contrat_non_signe' });
    const kf = await adminFetch('/rest/v1/kairn_parametres?select=*&id=eq.1');
    const k = Array.isArray(kf.body) ? kf.body[0] : null;
    if (manquesKairn(k).length) return send(res, 409, { error: 'kairn_incomplet' });
    const l = await adminFetch('/rest/v1/rpc/commission_lignes', { method: 'POST', body: '{}' });
    if (!l.ok || !Array.isArray(l.body)) { console.error('[apporteur] releve :', l.status, JSON.stringify(l.body).slice(0, 200)); return send(res, 502, { error: 'releve_impossible' }); }
    const lignes = l.body.filter((x) => x.apporteur_id === a.id && x.statut === 'a_payer').sort((x, y) => String(x.approuve_le).localeCompare(String(y.approuve_le)));
    if (!lignes.length) return send(res, 404, { error: 'rien_a_facturer' });
    const fichier = await pdfReleve({ a, k, lignes, contratLe: a.contrat_signe_le, contact: 'contact@kairnagency.com' });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="releve-commissions-kairn.pdf"');
    res.setHeader('Cache-Control', 'no-store');
    return res.end(fichier);
  } catch (err) {
    console.error('[apporteur] releve :', err.message);
    return send(res, 502, { error: 'releve_impossible' });
  }
}

// ─ Prévenir les apporteurs qui doivent signer (14/11/2026) ─
// { action: 'relancer' }, Kairn Admin : e-mail à chaque apporteur actif qui n'a pas signé la version en vigueur du contrat
// (identité de Kairn enfin saisie, ou nouveau modèle après relecture). Refusé tant que l'identité de Kairn est incomplète.
async function relancer(req, res) {
  if (!serviceKey()) return send(res, 503, { error: 'service_non_configure' });
  const u = await utilisateur(req);
  if (!u) return send(res, 401, { error: 'no_token' });
  if (!(await estAdmin(req, u.token))) return send(res, 403, { error: 'forbidden' });
  try {
    const kf = await adminFetch('/rest/v1/kairn_parametres?select=*&id=eq.1');
    if (manquesKairn(Array.isArray(kf.body) ? kf.body[0] : null).length) return send(res, 409, { error: 'kairn_incomplet' });
    const f = await adminFetch('/rest/v1/apporteurs?select=*&statut=eq.actif&user_id=not.is.null');
    const cibles = (Array.isArray(f.body) ? f.body : []).filter((a) => a.contrat_version !== VERSION_CONTRAT);
    let envoyes = 0;
    for (const a of cibles) {
      const nouveau = Boolean(a.contrat_signe_le);
      const texte = [
        `Bonjour ${a.prenom || ''},`, '',
        nouveau
          ? 'Kairn a mis à jour son contrat d’apporteur d’affaires. Pour continuer à accéder à votre espace et à vos commissions, relisez et signez la nouvelle version (2 minutes) :'
          : 'Votre contrat d’apporteur d’affaires Kairn est prêt. Relisez-le et signez-le en ligne (2 minutes) pour ouvrir votre espace :',
        'https://www.kairnagency.com/apporteur', '',
        'Kairn · kairnagency.com',
      ];
      try { if (await envoyerEmail(a.email, nouveau ? 'Nouvelle version de votre contrat d’apporteur Kairn' : 'Votre contrat d’apporteur Kairn est prêt à signer', texte, null)) envoyes += 1; }
      catch (err) { console.error('[apporteur] relancer :', a.id, err.message); }
    }
    return send(res, 200, { ok: true, cibles: cibles.length, envoyes });
  } catch (err) {
    console.error('[apporteur] relancer :', err.message);
    return send(res, 502, { error: 'relance_impossible' });
  }
}

// { action: 'onboarder', id, prenom, nom?, email, telephone, thematiques[], departements?, volume?, message? }, jeton de l'apporteur
// (09/12/2026). L'apporteur pré-remplit la fiche d'un futur client depuis son CRM ; la fonction SQL apporteur_onboarder contrôle
// et enregistre (avec le jeton de l'apporteur, donc ses droits) ; Ugo est alerté sur Telegram et valide dans Kairn Admin,
// ce qui ouvre l'espace client et tague le client à l'apporteur (api/client-ouvrir.js).
async function onboarder(req, res, body) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return send(res, 401, { error: 'no_token' });
  if (!UUID.test(String(body.id || ''))) return send(res, 400, { error: 'bad_params' });
  const p = {
    prenom: clean(body.prenom, 100), nom: clean(body.nom, 120), email: clean(body.email, 200), telephone: clean(body.telephone, 30),
    thematiques: Array.isArray(body.thematiques) ? body.thematiques.filter((t) => ['PAC', 'ITE', 'PPV', 'COMBLES', 'AUTRE'].includes(t)) : [],
    departements: clean(body.departements, 200), volume: clean(body.volume, 60), message: clean(body.message, 1500),
  };
  const h = { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/apporteur_onboarder`, { method: 'POST', headers: h, body: JSON.stringify({ p_id: body.id, p }) });
    if (!r.ok) {
      const t = await r.text();
      const code = (t.match(/(non_autorise|introuvable|prospect_refuse|deja_envoye|email_invalide|telephone_invalide|prenom_obligatoire|trop_de_declarations)/) || [])[1];
      if (!code) console.error('[apporteur-onboarder]', r.status, t.slice(0, 200));
      return send(res, code === 'non_autorise' ? 403 : 400, { error: code || 'save_failed' });
    }
    // Pour l'alerte : nom de l'apporteur et de l'entreprise, lus avec le jeton de l'apporteur (ses droits).
    const [ap, pr] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/apporteurs?select=prenom,nom`, { headers: h }).then((x) => x.json()).catch(() => []),
      fetch(`${SUPABASE_URL}/rest/v1/apporteur_prospects?select=societe,ville&id=eq.${body.id}`, { headers: h }).then((x) => x.json()).catch(() => []),
    ]);
    try {
      await telegram([
        '🚀 Onboarding client proposé par un apporteur',
        `${[ap?.[0]?.prenom, ap?.[0]?.nom].filter(Boolean).join(' ') || 'Apporteur'} → ${pr?.[0]?.societe || 'entreprise'}${pr?.[0]?.ville ? ` (${pr[0].ville})` : ''}`,
        `${p.prenom}${p.nom ? ` ${p.nom}` : ''} · ${p.telephone} · ${p.email}`,
        p.thematiques.length ? `Métiers : ${p.thematiques.join(', ')}${p.departements ? ` · ${p.departements}` : ''}` : null,
        'À valider : kairnagency.com/gestion/apporteurs',
      ].filter(Boolean).join('\n'));
    } catch (err) { console.error('[apporteur-onboarder] telegram :', err.message); }
    return send(res, 200, { ok: true });
  } catch (err) {
    console.error('[apporteur-onboarder]', err.message);
    return send(res, 502, { error: 'save_failed' });
  }
}
