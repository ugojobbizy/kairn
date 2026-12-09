import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, dateFr, dateHeure } from '../espace/db.js';
import { siretValide } from './contrat.js';

// CRM de l'apporteur (/apporteur/crm, Ugo, 09/12/2026 : « un espace dédié pour traiter un max d'entreprises avec un crm dédié
// a lui pour sa gestion et qu'il puisse meme onboarder des clients depuis ça »). Choix cliqués : pipeline complet ;
// onboarding « pré-remplit, tu valides ».
// Données : table apporteur_prospects (une ligne par entreprise) et apporteur_prospect_notes, écrites seulement par les
// fonctions SQL de supabase/2026-12-09-apporteur-crm.sql. Une « piste » n'est pas déclarée à Kairn : la déclaration
// (date qui fait foi, contrat art. 3) est un geste à part, limité à 50 par jour. L'onboarding passe par api/apporteur.js
// (action onboarder) pour alerter Ugo, qui valide dans Kairn Admin.

export const ETAPES_CRM = [
  ['a_contacter', 'À contacter'],
  ['contacte', 'Contacté'],
  ['rdv', 'RDV'],
  ['onboarding', 'Onboarding'],
  ['signe', 'Client signé'],
  ['perdu', 'Perdu'],
];
const NOM_ETAPE = Object.fromEntries(ETAPES_CRM);
const KAIRN = {
  piste: ['Non déclarée', 'is-terminee'],
  declare: ['Déclarée, en attente', 'is-en_attente'],
  accepte: ['Acceptée par Kairn', 'is-ouverte'],
  refuse: ['Non retenue', 'is-refusee'],
};
const ONB = { a_valider: ['Onboarding envoyé, Kairn valide', 'is-en_attente'], valide: ['Espace client ouvert', 'is-ouverte'], refuse: ['Onboarding refusé', 'is-refusee'] };
const METIERS = [['PAC', 'Pompe à chaleur'], ['ITE', 'Isolation extérieure'], ['COMBLES', 'Isolation des combles'], ['PPV', 'Photovoltaïque'], ['AUTRE', 'Autre']];

const jour = (d) => (d ? new Date(d).toDateString() : '');
const enRetard = (p) => p.rappel_le && new Date(p.rappel_le) < new Date() && !['signe', 'perdu'].includes(p.etape);
const aujourdhui = (p) => p.rappel_le && (jour(p.rappel_le) === new Date().toDateString() || enRetard(p)) && !['signe', 'perdu'].includes(p.etape);
const pourInput = (d) => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
function dans(jours, heure = 9) { const d = new Date(); d.setDate(d.getDate() + jours); d.setHours(heure, 0, 0, 0); return d.toISOString(); }
function lundi() { const d = new Date(); const n = ((8 - d.getDay()) % 7) || 7; return dans(n); }
const deptDe = (cp) => { const s = String(cp || '').trim(); return /^97/.test(s) ? s.slice(0, 3) : /^20/.test(s) ? '2A' : s.slice(0, 2); };
const erreurSql = (e) => {
  const m = String(e?.message || e || '');
  if (/trop_de_declarations/.test(m)) return 'Limite de 50 déclarations par jour atteinte : reprenez demain.';
  if (/trop_de_pistes|trop_de_lignes/.test(m)) return 'Trop d’entreprises d’un coup : importez par fichiers de 500 lignes, 2 000 par jour au plus.';
  if (/siret_invalide/.test(m)) return 'SIRET invalide (14 chiffres).';
  if (/non_autorise/.test(m)) return 'Votre espace n’est pas actif : écrivez-nous.';
  return 'L’enregistrement n’a pas abouti. Réessayez.';
};

// Aperçu de développement : fausses lignes, rien n'est écrit.
function apercuCrm() {
  const j = (n) => new Date(Date.now() + n * 864e5).toISOString();
  return [
    { id: 'a1', societe: 'Exemple Isolation', siret: '55203253400703', ville: 'Bordeaux', departement: '33', contact: 'Paul D., gérant', telephone: '06 00 00 00 01', email: 'paul@exemple.fr', metier: 'ITE', etape: 'rdv', statut: 'declare', declare_le: j(-2), rappel_le: j(0), cree_le: j(-5), maj_le: j(-1) },
    { id: 'a2', societe: 'Sud Chauffage', ville: 'Mérignac', departement: '33', contact: 'Marc', telephone: '06 00 00 00 02', metier: 'PAC', etape: 'a_contacter', statut: 'piste', cree_le: j(-1), maj_le: j(-1) },
    { id: 'a3', societe: 'Landes Énergie', ville: 'Mont-de-Marsan', departement: '40', etape: 'contacte', statut: 'piste', rappel_le: j(-1), cree_le: j(-6), maj_le: j(-3) },
    { id: 'a4', societe: 'Atlantique Combles', ville: 'Pessac', departement: '33', contact: 'Sophie', etape: 'onboarding', statut: 'declare', onb_statut: 'a_valider', declare_le: j(-1), cree_le: j(-9), maj_le: j(0) },
    { id: 'a5', societe: 'ED Rénov', ville: 'Libourne', departement: '33', etape: 'signe', statut: 'accepte', onb_statut: 'valide', cree_le: j(-20), maj_le: j(-4) },
  ];
}

export function useCrm(apercu) {
  const [liste, setListe] = useState(null);
  const charger = useCallback(async () => {
    if (apercu) { setListe((l) => l || apercuCrm()); return; }
    const { data } = await db.from('apporteur_prospects').select('*').order('maj_le', { ascending: false }).limit(5000);
    setListe(data || []);
  }, [apercu]);
  useEffect(() => { charger(); }, [charger]);
  return [liste, charger, setListe];
}

// ─ Recherche dans l'annuaire public des entreprises (nom ou SIRET) ─
async function annuaire(q) {
  const s = q.replace(/\s/g, '');
  const r = await fetch(`https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(siretValide(s) ? s : q)}&per_page=6`).then((x) => x.json());
  return (r.results || []).map((e) => {
    const et = (siretValide(s) && (e.matching_etablissements || []).find((m) => m.siret === s)) || e.siege || {};
    const d0 = (e.dirigeants || []).find((d) => d.type_dirigeant !== 'personne morale' && (d.prenoms || d.nom));
    const cap = (t) => String(t || '').toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase());
    return {
      societe: e.nom_complet || e.nom_raison_sociale, siret: et.siret || null, ville: cap(et.libelle_commune), departement: deptDe(et.code_postal),
      contact: d0 ? `${cap((d0.prenoms || '').split(' ')[0])} ${cap(d0.nom)}${d0.qualite ? `, ${d0.qualite.toLowerCase()}` : ''}`.trim() : '',
      ferme: e.etat_administratif === 'C',
    };
  });
}

function Ajouter({ onAjoute, apercu, fermer }) {
  const vide = { societe: '', siret: '', ville: '', departement: '', contact: '', telephone: '', email: '', metier: '', note: '' };
  const [f, setF] = useState(vide);
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function chercher(e) {
    e.preventDefault();
    if (q.trim().length < 3) return;
    setRes('…');
    try { setRes(await annuaire(q.trim())); } catch { setRes([]); }
  }
  async function enregistrer(e) {
    e.preventDefault();
    setErr('');
    if (!f.societe.trim()) { setErr('Indiquez le nom de l’entreprise.'); return; }
    if (f.siret.trim() && !siretValide(f.siret)) { setErr('SIRET invalide (14 chiffres) : corrigez-le ou laissez-le vide.'); return; }
    if (apercu) { onAjoute([{ ...f, id: `n${Date.now()}`, etape: 'a_contacter', statut: 'piste', cree_le: new Date().toISOString(), maj_le: new Date().toISOString() }]); fermer(); return; }
    setBusy(true);
    const { data, error } = await db.rpc('apporteur_ajouter_pistes', { p: [f] });
    setBusy(false);
    if (error) { setErr(erreurSql(error)); return; }
    if (!data) { setErr('Cette entreprise est déjà dans votre CRM.'); return; }
    onAjoute(); fermer();
  }
  return (
    <div className="ec-card ap-crm-ajout">
      <form className="ap-crm-annuaire" onSubmit={chercher}>
        <label className="ec-field"><span>Chercher dans l’annuaire des entreprises (nom, ville ou SIRET)</span>
          <div className="ap-crm-inline"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex. isolation bordeaux, ou 552 032 534 00703" /><button type="submit" className="ec-btn-ghost">Chercher</button></div>
        </label>
        {res === '…' && <p className="ec-muted">Recherche…</p>}
        {Array.isArray(res) && (res.length ? (
          <ul className="ap-crm-res">{res.map((r, i) => (
            <li key={i}><button type="button" onClick={() => { setF((x) => ({ ...x, ...Object.fromEntries(Object.entries(r).filter(([k, v]) => k !== 'ferme' && v)) })); setRes(null); }}>
              <b>{r.societe}</b><small>{[r.ville, r.departement, r.siret, r.contact].filter(Boolean).join(' · ')}{r.ferme ? ' · fermée' : ''}</small>
            </button></li>
          ))}</ul>
        ) : <p className="ec-muted">Aucun résultat : remplissez à la main.</p>)}
      </form>
      <form className="ec-form ec-form-grid" onSubmit={enregistrer}>
        <label className="ec-field"><span>Entreprise *</span><input value={f.societe} onChange={set('societe')} maxLength={160} /></label>
        <label className="ec-field"><span>SIRET</span><input value={f.siret} onChange={set('siret')} inputMode="numeric" /></label>
        <label className="ec-field"><span>Ville</span><input value={f.ville} onChange={set('ville')} /></label>
        <label className="ec-field"><span>Département</span><input value={f.departement} onChange={set('departement')} maxLength={3} placeholder="33" /></label>
        <label className="ec-field"><span>Contact</span><input value={f.contact} onChange={set('contact')} placeholder="Prénom, nom, fonction" /></label>
        <label className="ec-field"><span>Téléphone</span><input value={f.telephone} onChange={set('telephone')} inputMode="tel" /></label>
        <label className="ec-field"><span>E-mail</span><input value={f.email} onChange={set('email')} type="email" /></label>
        <label className="ec-field"><span>Métier</span><select value={f.metier} onChange={set('metier')}><option value="">·</option>{METIERS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="ec-field ap-crm-large"><span>Note</span><input value={f.note} onChange={set('note')} placeholder="Taille, besoin, comment vous le connaissez" /></label>
        <div className="ec-field ap-crm-actions"><button type="submit" className="ec-btn" disabled={busy}>{busy ? 'Ajout…' : 'Ajouter au CRM'}</button><button type="button" className="ec-btn-ghost" onClick={fermer}>Annuler</button></div>
        {err && <p className="ec-err">{err}</p>}
      </form>
    </div>
  );
}

// ─ Import d'un fichier CSV (export Excel, Google Sheets, liste RGE…) ─
const COLONNES = {
  societe: /^(entreprise|soci[ée]t[ée]|raison.?sociale|nom.?(de l.?)?entreprise|d[ée]nomination|nom|company)$/i,
  siret: /^siret$/i, ville: /^(ville|commune|city)$/i, contact: /^(contact|dirigeant|g[ée]rant|interlocuteur)$/i,
  telephone: /^(t[ée]l[ée]phone|t[ée]l|portable|mobile|phone)$/i, email: /^(e-?mail|mail|courriel)$/i,
  metier: /^(m[ée]tier|activit[ée]|domaine)$/i, departement: /^(d[ée]partement|d[ée]pt?)$/i, cp: /^(code.?postal|cp)$/i, note: /^(note|commentaire|remarque)s?$/i,
};
function lireCsv(texte) {
  const premiere = texte.split(/\r?\n/)[0] || '';
  const sep = (premiere.match(/;/g) || []).length >= (premiere.match(/,/g) || []).length ? ';' : ',';
  const lignes = []; let cell = ''; let ligne = []; let guil = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guil) { if (c === '"' && texte[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') guil = false; else cell += c; }
    else if (c === '"') guil = true;
    else if (c === sep) { ligne.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texte[i + 1] === '\n') i++; ligne.push(cell); lignes.push(ligne); ligne = []; cell = ''; }
    else cell += c;
  }
  if (cell || ligne.length) { ligne.push(cell); lignes.push(ligne); }
  const tete = (lignes.shift() || []).map((h) => h.trim().replace(/^﻿/, ''));
  const idx = {};
  for (const [k, re] of Object.entries(COLONNES)) { const i = tete.findIndex((h) => re.test(h)); if (i >= 0) idx[k] = i; }
  const rows = lignes.filter((l) => l.some((c) => c.trim())).map((l) => {
    const o = {};
    for (const [k, i] of Object.entries(idx)) o[k] = (l[i] || '').trim();
    if (!o.departement && o.cp) o.departement = deptDe(o.cp);
    delete o.cp;
    return o;
  }).filter((o) => o.societe);
  return { rows, reconnues: Object.keys(idx), tete };
}

function Importer({ onAjoute, apercu, fermer }) {
  const [lu, setLu] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  async function fichier(e) {
    setErr(''); setMsg('');
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/\.(csv|txt)$/i.test(f.name)) { setErr('Enregistrez votre fichier au format CSV (dans Excel : Fichier, Enregistrer sous, CSV).'); return; }
    let t = await f.text();
    if (t.includes('�')) t = new TextDecoder('windows-1252').decode(await f.arrayBuffer());
    const r = lireCsv(t);
    if (!r.reconnues.includes('societe')) { setErr(`Colonne du nom d’entreprise introuvable. Colonnes lues : ${r.tete.join(', ') || 'aucune'}. Nommez-la « Entreprise ».`); return; }
    setLu(r);
  }
  async function importer() {
    setErr(''); setMsg('');
    if (apercu) { setMsg(`Aperçu : ${lu.rows.length} entreprises lues, rien n’est enregistré.`); return; }
    setBusy(true);
    let n = 0;
    for (let i = 0; i < lu.rows.length; i += 500) {
      const { data, error } = await db.rpc('apporteur_ajouter_pistes', { p: lu.rows.slice(i, i + 500) });
      if (error) { setErr(`${erreurSql(error)} ${n} ajoutées avant l’arrêt.`); setBusy(false); onAjoute(); return; }
      n += data || 0;
    }
    setBusy(false);
    setMsg(`${n} entreprises ajoutées${lu.rows.length - n ? `, ${lu.rows.length - n} déjà dans votre CRM ou sans nom` : ''}.`);
    setLu(null); onAjoute();
  }
  return (
    <div className="ec-card ap-crm-ajout">
      <p style={{ marginTop: 0 }}><b>Importer une liste d’entreprises</b></p>
      <p className="ec-muted">Fichier CSV avec une ligne de titres. Colonnes reconnues : Entreprise (obligatoire), SIRET, Ville, Code postal ou Département, Contact, Téléphone, E-mail, Métier, Note. Les entreprises déjà dans votre CRM sont ignorées. Importer ne les déclare pas à Kairn.</p>
      <input type="file" accept=".csv,.txt,text/csv" onChange={fichier} />
      {lu && (
        <div style={{ marginTop: 12 }}>
          <p><b>{lu.rows.length} entreprises lues.</b> Colonnes reconnues : {lu.reconnues.join(', ')}.</p>
          <div className="ap-crm-actions"><button type="button" className="ec-btn" disabled={busy || !lu.rows.length} onClick={importer}>{busy ? 'Import…' : `Importer ${lu.rows.length} entreprises`}</button><button type="button" className="ec-btn-ghost" onClick={fermer}>Fermer</button></div>
        </div>
      )}
      {!lu && <div className="ap-crm-actions" style={{ marginTop: 12 }}><button type="button" className="ec-btn-ghost" onClick={fermer}>Fermer</button></div>}
      {err && <p className="ec-err">{err}</p>}{msg && <p className="ec-ok">{msg}</p>}
    </div>
  );
}

// ─ Onboarding : l'apporteur pré-remplit, Kairn valide et ouvre l'espace client ─
function Onboarder({ p, session, apercu, fermer, onEnvoye }) {
  const [prenom0, ...reste] = String(p.contact || '').split(',')[0].trim().split(/\s+/);
  const [f, setF] = useState({ prenom: p.onb?.prenom || prenom0 || '', nom: p.onb?.nom || reste.join(' '), email: p.onb?.email || p.email || '', telephone: p.onb?.telephone || p.telephone || '', thematiques: p.onb?.thematiques || (p.metier ? [p.metier] : []), departements: p.onb?.departements || p.departement || '', volume: p.onb?.volume || '', message: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const coche = (k) => setF((x) => ({ ...x, thematiques: x.thematiques.includes(k) ? x.thematiques.filter((t) => t !== k) : [...x.thematiques, k] }));
  async function envoyer(e) {
    e.preventDefault();
    setErr('');
    if (!f.prenom.trim()) { setErr('Prénom du dirigeant obligatoire.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) { setErr('E-mail invalide : c’est l’adresse où le client recevra son accès.'); return; }
    if (f.telephone.replace(/\D/g, '').length < 9) { setErr('Téléphone invalide.'); return; }
    if (!f.thematiques.length) { setErr('Cochez au moins un métier.'); return; }
    if (apercu) { onEnvoye({ ...f }); return; }
    setBusy(true);
    const r = await fetch('/api/apporteur', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify({ action: 'onboarder', id: p.id, ...f }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r || !r.ok) {
      setErr({ deja_envoye: 'Onboarding déjà envoyé pour cette entreprise.', prospect_refuse: 'Entreprise non retenue par Kairn : onboarding impossible.', trop_de_declarations: 'Limite de 50 déclarations par jour atteinte.', email_invalide: 'E-mail invalide.', telephone_invalide: 'Téléphone invalide.' }[j.error] || 'L’envoi n’a pas abouti. Réessayez.');
      return;
    }
    onEnvoye(f);
  }
  return (
    <div className="ap-crm-modal" role="dialog" aria-modal="true" aria-label={`Onboarder ${p.societe}`}>
      <form className="ec-card ec-form" onSubmit={envoyer}>
        <h2 style={{ margin: 0, fontSize: 20 }}>Onboarder {p.societe}</h2>
        <p className="ec-muted" style={{ margin: '4px 0 12px' }}>Vous remplissez, Kairn vérifie sous 24 h ouvrées puis ouvre l’espace client : le client reçoit son accès par e-mail et commande ses leads. Il est rattaché à vous dès l’ouverture.</p>
        <div className="ec-form-grid">
          <label className="ec-field"><span>Prénom du dirigeant *</span><input value={f.prenom} onChange={set('prenom')} /></label>
          <label className="ec-field"><span>Nom</span><input value={f.nom} onChange={set('nom')} /></label>
          <label className="ec-field"><span>E-mail du client * (son identifiant)</span><input type="email" value={f.email} onChange={set('email')} /></label>
          <label className="ec-field"><span>Téléphone *</span><input value={f.telephone} onChange={set('telephone')} inputMode="tel" /></label>
          <label className="ec-field"><span>Départements où il travaille</span><input value={f.departements} onChange={set('departements')} placeholder="33, 40, 47" /></label>
          <label className="ec-field"><span>Volume de demandes souhaité</span><select value={f.volume} onChange={set('volume')}><option value="">À définir avec Kairn</option><option>Moins de 20 par mois</option><option>20 à 50 par mois</option><option>50 à 100 par mois</option><option>Plus de 100 par mois</option></select></label>
        </div>
        <fieldset className="ap-crm-metiers"><legend>Métiers pour lesquels il veut des demandes *</legend>
          {METIERS.map(([k, t]) => <label key={k}><input type="checkbox" checked={f.thematiques.includes(k)} onChange={() => coche(k)} /> {t}</label>)}
        </fieldset>
        <label className="ec-field"><span>Ce que Kairn doit savoir</span><textarea rows={3} value={f.message} onChange={set('message')} placeholder="Taille de l’équipe, budget évoqué, déjà acheteur de leads ailleurs, meilleur moment pour l’appeler…" /></label>
        <p className="ec-small">En envoyant, vous confirmez que le client est d’accord pour être recontacté par Kairn et recevoir son accès.</p>
        {err && <p className="ec-err">{err}</p>}
        <div className="ap-crm-actions"><button type="submit" className="ec-btn" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer à Kairn'}</button><button type="button" className="ec-btn-ghost" onClick={fermer}>Annuler</button></div>
      </form>
    </div>
  );
}

// ─ Fiche d'une entreprise (panneau latéral) ─
function Fiche({ p, apercu, fermer, maj, recharger, onboarder, msgOnb }) {
  const [f, setF] = useState(p);
  const [notes, setNotes] = useState(null);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { setF(p); setErr(''); setMsg(''); }, [p]);
  useEffect(() => { if (msgOnb) setMsg(msgOnb); }, [msgOnb]);
  useEffect(() => {
    if (apercu) { setNotes([{ id: 'n1', texte: 'Premier appel : intéressé, rappeler après le chantier en cours.', cree_le: new Date(Date.now() - 864e5).toISOString() }]); return; }
    db.from('apporteur_prospect_notes').select('*').eq('prospect_id', p.id).order('cree_le', { ascending: false }).then(({ data }) => setNotes(data || []));
  }, [p.id, apercu]);
  const fige = p.statut !== 'piste';
  async function sauver(champs) {
    setErr('');
    maj(p.id, champs);
    if (apercu) return;
    const { error } = await db.rpc('apporteur_maj_prospect', { p_id: p.id, p: champs });
    if (error) { setErr(erreurSql(error)); recharger(); }
  }
  const champ = (k, label, props = {}) => (
    <label className="ec-field"><span>{label}</span>
      <input value={f[k] || ''} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} onBlur={() => { if ((f[k] || '') !== (p[k] || '')) sauver({ [k]: f[k] || '' }); }} {...props} />
    </label>
  );
  async function ajouterNote(e) {
    e.preventDefault();
    const t = note.trim();
    if (!t) return;
    setNote('');
    setNotes((n) => [{ id: `t${Date.now()}`, texte: t, cree_le: new Date().toISOString() }, ...(n || [])]);
    if (apercu) return;
    const { error } = await db.rpc('apporteur_noter_prospect', { p_id: p.id, p_texte: t });
    if (error) setErr(erreurSql(error));
  }
  async function declarer() {
    setErr(''); setMsg('');
    if (!window.confirm(`Déclarer ${p.societe} à Kairn ? La date d’aujourd’hui fera foi si un autre apporteur la présente aussi. Le nom et le SIRET ne seront plus modifiables.`)) return;
    if (apercu) { maj(p.id, { statut: 'declare', declare_le: new Date().toISOString() }); return; }
    const { error } = await db.rpc('apporteur_declarer_piste', { p_id: p.id });
    if (error) { setErr(erreurSql(error)); return; }
    setMsg('Déclarée. Kairn vous répond ici.'); recharger();
  }
  const [kt, kc] = KAIRN[p.statut] || KAIRN.piste;
  const peutOnboarder = p.statut !== 'refuse' && !['a_valider', 'valide'].includes(p.onb_statut);
  return (
    <aside className="ap-crm-fiche" aria-label={`Fiche ${p.societe}`}>
      <div className="ap-crm-fiche-tete">
        <div><h2>{p.societe}</h2><small>{[p.ville, p.departement, p.siret].filter(Boolean).join(' · ') || 'Ajoutez ville et SIRET'}</small></div>
        <button type="button" className="ap-crm-x" onClick={fermer} aria-label="Fermer la fiche">×</button>
      </div>
      <div className="ap-crm-badges">
        <span className={`ec-status ${kc}`}>{kt}{p.declare_le ? ` le ${dateFr(p.declare_le)}` : ''}</span>
        {p.onb_statut && <span className={`ec-status ${ONB[p.onb_statut][1]}`}>{ONB[p.onb_statut][0]}</span>}
      </div>
      {p.motif && <p className="ec-small">Kairn : {p.motif}</p>}
      {p.onb_motif && <p className="ec-small">Onboarding : {p.onb_motif}</p>}
      <div className="ap-crm-gestes">
        {p.telephone && <a className="ec-btn" href={`tel:${p.telephone.replace(/\s/g, '')}`}>Appeler</a>}
        {p.email && <a className="ec-btn-ghost" href={`mailto:${p.email}`}>E-mail</a>}
        {peutOnboarder && <button type="button" className="ec-btn ap-crm-onb" onClick={onboarder}>Onboarder ce client</button>}
        {p.statut === 'piste' && <button type="button" className="ec-btn-ghost" onClick={declarer}>Déclarer à Kairn</button>}
      </div>
      {err && <p className="ec-err">{err}</p>}{msg && <p className="ec-ok">{msg}</p>}

      <p className="ap-crm-titre">Étape</p>
      <div className="ap-crm-etapes">{ETAPES_CRM.map(([k, t]) => (
        <button type="button" key={k} className={p.etape === k ? 'is-on' : ''} onClick={() => sauver({ etape: k })}>{t}</button>
      ))}</div>

      <p className="ap-crm-titre">Prochain rappel</p>
      <div className="ap-crm-rappel">
        <input type="datetime-local" value={pourInput(p.rappel_le)} onChange={(e) => sauver({ rappel_le: e.target.value ? new Date(e.target.value).toISOString() : '' })} />
        <div className="ap-crm-raccourcis">
          <button type="button" onClick={() => sauver({ rappel_le: dans(0, Math.min(new Date().getHours() + 2, 19)) })}>Dans 2 h</button>
          <button type="button" onClick={() => sauver({ rappel_le: dans(1) })}>Demain 9 h</button>
          <button type="button" onClick={() => sauver({ rappel_le: dans(3) })}>Dans 3 jours</button>
          <button type="button" onClick={() => sauver({ rappel_le: lundi() })}>Lundi</button>
          {p.rappel_le && <button type="button" onClick={() => sauver({ rappel_le: '' })}>Aucun</button>}
        </div>
      </div>

      <p className="ap-crm-titre">Coordonnées</p>
      <div className="ap-crm-champs">
        {!fige && champ('societe', 'Entreprise')}
        {!fige && champ('siret', 'SIRET', { inputMode: 'numeric' })}
        {champ('contact', 'Contact')}
        {champ('telephone', 'Téléphone', { inputMode: 'tel' })}
        {champ('email', 'E-mail', { type: 'email' })}
        {champ('ville', 'Ville')}
        {champ('departement', 'Département', { maxLength: 3 })}
        <label className="ec-field"><span>Métier</span><select value={p.metier || ''} onChange={(e) => sauver({ metier: e.target.value })}><option value="">·</option>{METIERS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
      </div>

      <p className="ap-crm-titre">Notes</p>
      <form className="ap-crm-note" onSubmit={ajouterNote}>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Compte rendu d’appel, objection, prochaine étape…" />
        <button type="submit" className="ec-btn-ghost" disabled={!note.trim()}>Ajouter</button>
      </form>
      {p.note && <p className="ap-crm-n"><small>Note de départ</small>{p.note}</p>}
      {notes === null ? <div className="ec-loading" aria-busy="true" /> : notes.map((n) => <p key={n.id} className="ap-crm-n"><small>{dateHeure(n.cree_le)}</small>{n.texte}</p>)}
      <p className="ec-small">Ajoutée le {dateFr(p.cree_le)}.</p>

    </aside>
  );
}

export default function Crm({ apercu, session }) {
  const [liste, recharger, setListe] = useCrm(apercu);
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState('tout');
  const [vue, setVue] = useState('tableau');
  const [ouvert, setOuvert] = useState(null);
  const [panneau, setPanneau] = useState('');
  const [err, setErr] = useState('');
  const [onb, setOnb] = useState(null);
  const [msgOnb, setMsgOnb] = useState('');
  const glisse = useRef(null);
  const maj = useCallback((id, champs) => setListe((l) => (l || []).map((x) => (x.id === id ? { ...x, ...champs, rappel_le: 'rappel_le' in champs ? (champs.rappel_le || null) : x.rappel_le, maj_le: new Date().toISOString() } : x))), [setListe]);
  const vues = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (liste || []).filter((p) => (!t || [p.societe, p.ville, p.contact, p.siret, p.departement, p.telephone].some((v) => String(v || '').toLowerCase().includes(t)))
      && (filtre === 'tout' || (filtre === 'rappel' && aujourdhui(p)) || (filtre === 'declarees' && p.statut !== 'piste') || (filtre === 'pistes' && p.statut === 'piste')));
  }, [liste, q, filtre]);
  const nb = (fn) => (liste || []).filter(fn).length;
  const fiche = ouvert && (liste || []).find((p) => p.id === ouvert);

  async function deplacer(id, etape) {
    const p = (liste || []).find((x) => x.id === id);
    if (!p || p.etape === etape) return;
    if (etape === 'onboarding' && !p.onb_statut) { setOuvert(id); setErr('Pour passer en Onboarding, ouvrez la fiche et cliquez « Onboarder ce client ».'); return; }
    setErr('');
    maj(id, { etape });
    if (apercu) return;
    const { error } = await db.rpc('apporteur_maj_prospect', { p_id: id, p: { etape } });
    if (error) { setErr(erreurSql(error)); recharger(); }
  }

  const carte = (p) => (
    <button type="button" key={p.id} className={`ap-crm-carte${ouvert === p.id ? ' is-on' : ''}`} draggable onDragStart={() => { glisse.current = p.id; }} onClick={() => setOuvert(p.id)}>
      <b>{p.societe}</b>
      <small>{[p.ville, p.departement].filter(Boolean).join(' · ') || ' '}</small>
      {p.contact && <small>{p.contact}</small>}
      <span className="ap-crm-pied">
        {p.rappel_le && !['signe', 'perdu'].includes(p.etape) && <span className={enRetard(p) ? 'ap-crm-retard' : jour(p.rappel_le) === new Date().toDateString() ? 'ap-crm-jour' : ''}>⏰ {dateHeure(p.rappel_le).replace(/:00$/, '')}</span>}
        {p.statut !== 'piste' && <span className={`ap-crm-pastille ${(KAIRN[p.statut] || [])[1]}`}>{p.onb_statut ? ONB[p.onb_statut][0].split(',')[0] : (KAIRN[p.statut] || [])[0]}</span>}
      </span>
    </button>
  );

  return (
    <div className={`ap-crm${fiche ? ' has-fiche' : ''}`}>
      <header className="ec-head ec-head-row">
        <div><h1>Mon CRM</h1><p>Toutes les entreprises que vous travaillez. Glissez une carte pour changer d’étape, cliquez pour la fiche.</p></div>
        <div className="ap-crm-actions">
          <button type="button" className="ec-btn" onClick={() => setPanneau(panneau === 'ajout' ? '' : 'ajout')}>+ Ajouter une entreprise</button>
          <button type="button" className="ec-btn-ghost" onClick={() => setPanneau(panneau === 'import' ? '' : 'import')}>Importer une liste</button>
        </div>
      </header>
      {panneau === 'ajout' && <Ajouter apercu={apercu} fermer={() => setPanneau('')} onAjoute={(x) => (x ? setListe((l) => [...x, ...(l || [])]) : recharger())} />}
      {panneau === 'import' && <Importer apercu={apercu} fermer={() => setPanneau('')} onAjoute={recharger} />}

      <div className="ec-kpis ec-kpis-4">
        <div className={`ec-kpi${nb(aujourdhui) ? ' is-alert' : ''}`}><b>À rappeler aujourd’hui</b><span>Dont {nb(enRetard)} en retard</span><strong>{nb(aujourdhui)}</strong></div>
        <div className="ec-kpi"><b>Entreprises</b><span>{nb((p) => p.statut === 'piste')} non déclarées</span><strong>{(liste || []).length}</strong></div>
        <div className="ec-kpi"><b>RDV et onboarding</b><span>{nb((p) => p.onb_statut === 'a_valider')} en validation chez Kairn</span><strong>{nb((p) => ['rdv', 'onboarding'].includes(p.etape))}</strong></div>
        <div className="ec-kpi"><b>Clients signés</b><span>Espaces client ouverts</span><strong>{nb((p) => p.onb_statut === 'valide' || p.etape === 'signe')}</strong></div>
      </div>

      <div className="ap-crm-barre">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher : nom, ville, contact, SIRET, téléphone" aria-label="Rechercher" />
        <div className="ec-tabs">{[['tout', 'Toutes'], ['rappel', `À rappeler (${nb(aujourdhui)})`], ['pistes', 'Non déclarées'], ['declarees', 'Déclarées']].map(([k, t]) => <button type="button" key={k} className={filtre === k ? 'is-on' : ''} onClick={() => setFiltre(k)}>{t}</button>)}</div>
        <div className="ec-tabs">{[['tableau', 'Tableau'], ['liste', 'Liste']].map(([k, t]) => <button type="button" key={k} className={vue === k ? 'is-on' : ''} onClick={() => setVue(k)}>{t}</button>)}</div>
      </div>
      {err && <p className="ec-err">{err}</p>}

      {liste === null ? <div className="ec-loading" aria-busy="true" /> : !liste.length ? (
        <div className="ec-card ec-empty"><p>Votre CRM est vide. Ajoutez une entreprise (l’annuaire public remplit la fiche) ou importez une liste.</p></div>
      ) : vue === 'tableau' ? (
        <div className="ap-crm-board">
          {ETAPES_CRM.map(([k, t]) => {
            const cartes = vues.filter((p) => p.etape === k);
            return (
              <section key={k} className={`ap-crm-col ap-crm-col-${k}`} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (glisse.current) deplacer(glisse.current, k); glisse.current = null; }}>
                <h3>{t}<span>{cartes.length}</span></h3>
                <div className="ap-crm-cartes">{cartes.slice(0, 200).map(carte)}{cartes.length > 200 && <p className="ec-small">+ {cartes.length - 200} : utilisez la recherche.</p>}</div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="ec-card ec-table-wrap">
          <table className="ec-table">
            <thead><tr><th>Entreprise</th><th>Contact</th><th>Étape</th><th>Rappel</th><th>Kairn</th></tr></thead>
            <tbody>{vues.slice(0, 500).map((p) => (
              <tr key={p.id} onClick={() => setOuvert(p.id)} style={{ cursor: 'pointer' }}>
                <td><b>{p.societe}</b><small className="ec-block">{[p.ville, p.departement].filter(Boolean).join(' · ')}</small></td>
                <td>{p.contact || '·'}{p.telephone && <small className="ec-block">{p.telephone}</small>}</td>
                <td>{NOM_ETAPE[p.etape]}</td>
                <td className={enRetard(p) ? 'ap-crm-retard' : ''}>{p.rappel_le ? dateHeure(p.rappel_le) : '·'}</td>
                <td><span className={`ec-status ${(KAIRN[p.statut] || [])[1]}`}>{p.onb_statut ? ONB[p.onb_statut][0] : (KAIRN[p.statut] || [])[0]}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="ec-note">« Déclarer à Kairn » date votre présentation : si un autre apporteur présente la même entreprise, la première déclaration gagne (contrat, article 3). Une entreprise déjà cliente ou en discussion avec Kairn depuis moins de six mois n’est pas retenue. Ne saisissez les coordonnées d’une personne que pour la contacter au titre de son entreprise.</p>
      {fiche && <Fiche p={fiche} apercu={apercu} fermer={() => { setOuvert(null); setMsgOnb(''); }} maj={maj} recharger={recharger} onboarder={() => setOnb(fiche)} msgOnb={msgOnb} />}
      {onb && <Onboarder p={onb} session={session} apercu={apercu} fermer={() => setOnb(null)} onEnvoye={(o) => {
        const p = onb;
        setOnb(null);
        maj(p.id, { onb_statut: 'a_valider', onb: o, etape: 'onboarding', statut: p.statut === 'piste' ? 'declare' : p.statut, declare_le: p.declare_le || new Date().toISOString() });
        setMsgOnb('Envoyé à Kairn. Vous verrez ici quand l’espace client sera ouvert.');
        if (!apercu) recharger();
      }} />}
    </div>
  );
}
