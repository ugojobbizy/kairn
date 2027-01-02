import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { dateHeure } from '../espace/db.js';
import { ouvrirCompte } from './clients.jsx';
import { STATUTS, ETAPES_CLIENT, estPerso, nomsEtapes, estClient, etapeDe, demandeEnAttente, ORIGINES, TYPES, METIERS, MOTIFS_PERTE, ECHANGES, CHAMPS_ENTREPRISE, CHAMPS_CONTACT, aRappeler, aRelancer, chercherEntreprise, confirmerSuppressionClient, dansJours, jourFr, jourLocal, lienTel, lienWhatsApp, nomContact, telFr, titreContact } from './crm-db.js';
import { BoutonRappel } from './crm-rappel.jsx';
import { Qualification } from './crm-qualif.jsx';
import './crm.css';

// Fiche d'un contact du CRM : qui il est, ce qu'on s'est dit, quoi faire ensuite (07/12/2026, demande d'Ugo :
// « toutes les informations de base par exemple le type d'entreprise, ce qu'il fait et […] des notes libres »).

const CHAMPS = [...CHAMPS_ENTREPRISE, ...CHAMPS_CONTACT];
const enTexte = (c) => Object.fromEntries(CHAMPS.map(([k]) => [k, k === 'metiers' ? c[k] || [] : k === 'rge' ? (c.rge == null ? '' : c.rge ? 'oui' : 'non') : c[k] || '']));
const enBase = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, k === 'metiers' ? v : k === 'rge' ? (v === '' ? null : v === 'oui') : k === 'origine' ? v || 'autre' : String(v).trim() || null]));
const adresseSite = (s) => (/^https?:\/\//i.test(s) ? s : `https://${s}`);

// ─ Création et modification ─
export function FormulaireFiche({ creation, client, contact, api, onFait, onAnnuler }) {
  const [f, setF] = useState(() => enTexte(contact || { origine: 'appel_froid' }));
  const [note, setNote] = useState('');
  const [q, setQ] = useState('');
  const [trouves, setTrouves] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function chercher() {
    if (q.trim().length < 3) { setErr({ error: 'Tapez au moins 3 caractères.' }); return; }
    setErr(null); setTrouves('attente');
    try { setTrouves(await chercherEntreprise(q.trim())); } catch (e) { setTrouves(null); setErr({ error: e.message || 'Annuaire injoignable.' }); }
  }
  // L'annuaire complète les cases vides : ce qui est déjà écrit reste.
  function prendre(e) {
    const t = enTexte(e.fiche);
    setF((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'metiers' || k === 'origine' || v ? v : t[k]])));
    setTrouves(null);
  }
  async function enregistrer(e) {
    e.preventDefault();
    const b = enBase(f);
    if (!b.entreprise && !b.nom && !b.prenom && !b.telephone) { setErr({ error: 'Il faut au moins un nom, une entreprise ou un téléphone.' }); return; }
    setBusy(true); setErr(null);
    const r = creation ? await api.creer(client ? { ...b, statut: 'client' } : b) : await api.modifier(contact.id, b);
    if (r.error) { setBusy(false); setErr(r); return; }
    if (creation && note.trim()) {
      const n = await api.noter(r.id, 'note', note.trim());
      if (n.error) window.alert(`La fiche est créée, mais pas la note. ${n.error}\n\n${note.trim()}`);
    }
    setBusy(false);
    onFait(creation ? r.id : contact.id);
  }
  const champ = ([k, t]) => {
    if (k === 'metiers') return <div className="ec-field cr-large" key={k}><span>{t}</span><div className="cr-puces">{Object.entries(METIERS).map(([m, l]) => <button type="button" key={m} aria-pressed={f.metiers.includes(m)} className={`cr-puce${f.metiers.includes(m) ? ' is-on' : ''}`} onClick={() => setF((x) => ({ ...x, metiers: x.metiers.includes(m) ? x.metiers.filter((y) => y !== m) : [...x.metiers, m] }))}>{l}</button>)}</div></div>;
    if (k === 'activite') return <label className="ec-field cr-large" key={k}><span>{t}</span><textarea rows={2} value={f[k]} onChange={set(k)} placeholder="Ex. : pose des PAC air-eau, deux équipes, travaille surtout en rénovation" /></label>;
    if (k === 'type_entreprise') return <label className="ec-field" key={k}><span>{t}</span><select value={f[k]} onChange={set(k)}><option value="">À préciser</option>{TYPES.map((x) => <option key={x}>{x}</option>)}</select></label>;
    if (k === 'origine') return <label className="ec-field" key={k}><span>{t}</span><select value={f[k]} onChange={set(k)}>{Object.entries(ORIGINES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
    if (k === 'rge') return <label className="ec-field" key={k}><span>{t}</span><select value={f[k]} onChange={set(k)}><option value="">À préciser</option><option value="oui">Oui</option><option value="non">Non</option></select></label>;
    return <label className="ec-field" key={k}><span>{t}</span><input type={k === 'telephone' ? 'tel' : k === 'email' ? 'email' : 'text'} value={f[k]} onChange={set(k)} /></label>;
  };
  return (
    <form className="ec-card cr-form" onSubmit={enregistrer}>
      <div className="cr-annuaire">
        <label className="ec-field"><span>Remplir depuis l’annuaire des entreprises</span><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); chercher(); } }} placeholder="Nom de la société ou SIRET" /></label>
        <button type="button" className="ec-btn-ghost" onClick={chercher} disabled={trouves === 'attente'}>{trouves === 'attente' ? 'Recherche…' : 'Chercher'}</button>
      </div>
      {Array.isArray(trouves) && (trouves.length === 0 ? <p className="ec-note">Aucune entreprise trouvée. Ajoutez la ville, ou remplissez à la main.</p> : (
        <ul className="cr-trouves">{trouves.map((e) => <li key={e.id}><button type="button" onClick={() => prendre(e)}><b>{e.fiche.entreprise}</b><span>{[e.fiche.activite, `${e.fiche.code_postal || ''} ${e.fiche.ville || ''}`.trim(), e.fiche.rge && 'RGE'].filter(Boolean).join(' · ')}</span>{e.oppose && <em>S’oppose à l’usage commercial de ses données publiques</em>}</button></li>)}</ul>
      ))}
      <h2>Contact</h2><div className="cr-grille">{CHAMPS_CONTACT.map(champ)}</div>
      <h2>Entreprise</h2><div className="cr-grille">{CHAMPS_ENTREPRISE.map(champ)}</div>
      {creation && <label className="ec-field"><span>Première note</span><textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ce que vous savez déjà de lui" /></label>}
      {err && <p className="ec-err" role="alert">{err.error} {err.existe && <Link to={`/gestion/crm/${err.existe}`}>Ouvrir sa fiche</Link>}</p>}
      <div className="cr-form-fin"><button type="submit" className="ec-btn" disabled={busy}>{busy ? 'Enregistrement…' : creation ? 'Créer la fiche' : 'Enregistrer'}</button>{onAnnuler && <button type="button" className="ec-btn-ghost" onClick={onAnnuler}>Annuler</button>}</div>
    </form>
  );
}

// ─ Noter un échange ─
const RELANCES = [['Demain', 1], ['3 jours', 3], ['1 semaine', 7], ['1 mois', 30]];
function Saisie({ contact, api, apres }) {
  const [type, setType] = useState('note');
  const [texte, setTexte] = useState('');
  const [relance, setRelance] = useState('');
  const [rdv, setRdv] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function enregistrer(e) {
    e.preventDefault();
    if (type === 'note' && !texte.trim()) { setErr('Écrivez votre note.'); return; }
    if (type === 'rdv' && !rdv) { setErr('Choisissez la date et l’heure du rendez-vous.'); return; }
    setBusy(true); setErr('');
    const r = await api.noter(contact.id, type, texte.trim(), relance, type === 'rdv' ? new Date(rdv).toISOString() : null);
    setBusy(false);
    if (r.error) { setErr(r.error); return; }
    setType('note'); setTexte(''); setRelance(''); setRdv('');
    apres();
  }
  return (
    <form className="ec-card cr-saisie" onSubmit={enregistrer}>
      <div className="cr-puces" role="group" aria-label="Type d’échange">{[['note', 'Note'], ...Object.entries(ECHANGES)].map(([k, t]) => <button type="button" key={k} aria-pressed={type === k} className={`cr-puce${type === k ? ' is-on' : ''}`} onClick={() => { setType(k); setErr(''); }}>{t}</button>)}</div>
      <div className="ec-field"><textarea rows={4} aria-label="Note" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={type === 'note' ? 'Note libre : ce qu’il fait, ce qu’il veut, ce qui le bloque…' : 'Ce qui s’est dit (facultatif)'} /></div>
      {type === 'rdv' && <label className="ec-field cr-date"><span>Date et heure du rendez-vous</span><input type="datetime-local" value={rdv} onChange={(e) => setRdv(e.target.value)} /></label>}
      <div className="cr-relance"><span>Le relancer</span><div className="cr-puces">{RELANCES.map(([t, n]) => { const j = dansJours(n); return <button type="button" key={n} aria-pressed={relance === j} className={`cr-puce${relance === j ? ' is-on' : ''}`} onClick={() => setRelance(relance === j ? '' : j)}>{t}</button>; })}<input type="date" aria-label="Date de relance" min={jourLocal()} value={relance} onChange={(e) => setRelance(e.target.value)} /></div></div>
      {err && <p className="ec-err" role="alert">{err}</p>}
      <button type="submit" className="ec-btn" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
    </form>
  );
}

// ─ Historique (aussi affiché dans la fiche client) ─
const TITRES = { demande: 'Demande reçue', note: 'Note', statut: 'Statut', client: 'Client', ...ECHANGES };
function Evenement({ j, api, apres, noms }) {
  const libelle = (k) => noms[k] || (estPerso(k) ? 'Colonne supprimée' : k);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const { relance_le: relance, rdv_le: rdv, de, vers, ...reponses } = j.details || {};
  const aMoi = !j.source_table && j.type !== 'statut';
  async function faire(p) { const r = await p; if (r.error) setErr(r.error); else { setEdit(null); setErr(''); apres(); } }
  return (
    <li className={`cr-ev is-${j.type}`}>
      <div className="cr-ev-tete"><b>{j.type === 'statut' ? `${libelle(de)} → ${libelle(vers)}` : TITRES[j.type]}</b><time dateTime={j.le}>{dateHeure(j.le)}</time></div>
      {edit !== null ? (
        <div className="ec-field"><textarea rows={3} aria-label="Modifier la note" value={edit} onChange={(e) => setEdit(e.target.value)} /><div className="cr-form-fin"><button type="button" className="ec-link-btn" onClick={() => faire(api.modifierNote(j.id, edit.trim() || null))}>Enregistrer</button><button type="button" className="ec-link-btn" onClick={() => setEdit(null)}>Annuler</button></div></div>
      ) : j.texte && <p>{j.texte}</p>}
      {!aMoi && j.type === 'demande' && Object.keys(reponses).length > 0 && <dl>{Object.entries(reponses).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{/t[ée]l[ée]phone/i.test(k) ? telFr(String(v)) : String(v)}</dd></div>)}</dl>}
      {(rdv || relance) && <p className="cr-ev-suite">{[rdv && `RDV le ${dateHeure(rdv)}`, relance && `Relance prévue le ${jourFr(relance)}`].filter(Boolean).join(' · ')}</p>}
      {err && <p className="ec-err" role="alert">{err}</p>}
      {aMoi && edit === null && <div className="cr-ev-actions"><button type="button" className="ec-link-btn" onClick={() => setEdit(j.texte || '')}>Modifier</button><button type="button" className="ec-link-btn" onClick={() => window.confirm('Supprimer cette ligne de l’historique ?') && faire(api.supprimerNote(j.id))}>Supprimer</button></div>}
    </li>
  );
}
export function Historique({ contact, crm }) {
  const { api, reload } = crm;
  const noms = { ...STATUTS, ...ETAPES_CLIENT, ...nomsEtapes(crm.etapes, false), ...nomsEtapes(crm.etapes, true) };
  const [lignes, setLignes] = useState(null);
  const [err, setErr] = useState('');
  const lire = useCallback(async () => { const r = await api.journal(contact.id); if (r.error) setErr(r.error); else { setLignes(r.data); setErr(''); } }, [api, contact.id]);
  // Relu à chaque rechargement des fiches : un changement de statut ou une nouvelle demande s'affiche aussi.
  useEffect(() => { lire(); }, [lire, contact]);
  const apres = () => { lire(); reload(); };
  return (
    <>
      <Saisie contact={contact} api={api} apres={apres} />
      <p className="ec-label">Historique</p>
      {err && <p className="ec-err" role="alert">{err}</p>}
      {lignes && (lignes.length === 0 ? <p className="ec-note">Aucun échange noté.</p> : <ol className="cr-historique">{lignes.map((j) => <Evenement key={j.id} j={j} api={api} apres={apres} noms={noms} />)}</ol>)}
    </>
  );
}

// ─ Fiche ─
export function FicheCrm({ crm, reloadAdmin, apercu }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { contacts, api, reload, error } = crm;
  const c = (contacts || []).find((x) => x.id === id);
  const [edit, setEdit] = useState(false);
  const [perte, setPerte] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [lien, setLien] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setEdit(false); setPerte(false); setMsg(''); setErr(''); setLien(''); }, [id]);
  if (!contacts) return error ? <p className="ec-err">{error}</p> : <p className="ec-muted">Chargement…</p>;
  if (!c) return <><header className="ec-head"><h1>Fiche introuvable</h1></header><Link to="/gestion/crm" className="ec-link-btn">Retour au CRM</Link></>;

  async function faire(p, ok = '') { setErr(''); setMsg(''); const r = await p; if (r.error) { setErr(r.error); return false; } setMsg(ok); await reload(); return true; }
  const changer = (s, motif) => { setPerte(false); return faire(api.statut(c.id, s, motif)); };
  const client = estClient(c);
  const etapes = nomsEtapes(crm.etapes, client);
  const etape = etapeDe(c);
  const liste = `/gestion/crm?cat=${client ? 'clients' : 'prospects'}`;
  function avancer(k) {
    if (k === etape) return;
    if (client) faire(api.etape(c.id, k)); else if (k === 'perdu') setPerte(true); else changer(k);
  }
  async function supprimer() {
    if (c.client_id) {
      const r = await confirmerSuppressionClient(api, c.client_id, titreContact(c));
      if (!r) return;
      if (r.error) { setErr(r.error); window.scrollTo(0, 0); return; }
      await reload(); reloadAdmin(); navigate(liste);
      return;
    }
    if (!window.confirm(`Supprimer définitivement la fiche « ${titreContact(c)} », son historique et ses demandes du site ?\n\nC’est irréversible.`)) return;
    const r = await api.supprimer(c.id);
    if (r.error) { setErr(r.error); return; }
    await reload(); reloadAdmin(); navigate(liste);
  }
  async function creerClient() {
    setErr(''); setMsg('');
    if (!c.email || !c.entreprise) { setErr('Il faut une entreprise et un e-mail pour ouvrir son espace client.'); setEdit(true); return; }
    if (!window.confirm(`Ouvrir l’espace client de ${c.entreprise} ?\n\nUne invitation part à ${c.email}.`)) return;
    if (apercu) { setMsg('Aperçu : aucun compte créé.'); return; }
    setBusy(true);
    const r = await ouvrirCompte({ email: c.email, societe: c.entreprise, prenom: c.prenom, telephone: c.telephone, siret: c.siret });
    setBusy(false);
    if (r.err) { setErr(r.err); return; }
    setMsg(r.email_envoye ? `Espace client ouvert, invitation envoyée à ${c.email}.` : 'Espace client ouvert, mais l’e-mail n’est pas parti : envoyez-lui ce lien.');
    if (!r.email_envoye) setLien(r.lien);
    await reload(); reloadAdmin();
  }
  const valeur = (k) => {
    if (k === 'metiers') return c.metiers.map((m) => (m === 'AUTRE' && c.metier_autre) || METIERS[m] || m).join(', ');
    if (k === 'rge') return c.rge == null ? '' : c.rge ? 'Oui' : 'Non';
    if (k === 'origine') return [ORIGINES[c.origine] || c.origine, c.campagne, c.pub].filter(Boolean).join(' · ');
    if (!c[k]) return '';
    if (k === 'telephone') return <a href={lienTel(c.telephone)}>{telFr(c.telephone)}</a>;
    if (k === 'email') return <a href={`mailto:${c.email}`}>{c.email}</a>;
    if (k === 'site') return <a href={adresseSite(c.site)} target="_blank" rel="noopener noreferrer">{c.site}</a>;
    if (k === 'siret') return <a href={`https://annuaire-entreprises.data.gouv.fr/etablissement/${c.siret.replace(/\s/g, '')}`} target="_blank" rel="noopener noreferrer">{c.siret}</a>;
    return c[k];
  };
  const infos = (champs) => <dl className="cr-infos">{champs.map(([k, t]) => { const v = valeur(k); return <div key={k}><dt>{t}</dt><dd>{v || <span className="ec-muted">À compléter</span>}</dd></div>; })}</dl>;
  return (
    <>
      <Link to={liste} className="ec-back" onClick={(e) => { if (window.history.state?.idx > 0) { e.preventDefault(); navigate(-1); } }}>← Retour</Link>
      <header className="ec-head ec-head-row">
        <div><span className={`cr-cat${client ? ' is-client' : ''}`}>{client ? 'Client' : 'Prospect'}</span><h1>{titreContact(c)}</h1><p>{[c.entreprise && nomContact(c), c.fonction, c.ville].filter(Boolean).join(' · ')}</p></div>
        <div className="cr-contact">
          <BoutonRappel c={c} crm={crm} onErreur={setErr} />
          {c.telephone && <a className="ec-btn" href={lienTel(c.telephone)}>Appeler</a>}
          {c.telephone && <a className="ec-btn-ghost" href={lienWhatsApp(c.telephone)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          {c.email && <a className="ec-btn-ghost" href={`mailto:${c.email}`}>E-mail</a>}
        </div>
      </header>
      {c.ne_plus_contacter && <p className="cr-alerte" role="alert"><b>Ne plus contacter.</b> Cette personne a demandé à ne plus être sollicitée.</p>}
      {err && <p className="ec-err" role="alert">{err}</p>}{msg && <p className="ec-ok" role="status">{msg}</p>}
      {lien && <input className="cr-lien" readOnly value={lien} aria-label="Lien d’accès du client" onFocus={(e) => e.target.select()} />}
      <div className="cr-etapes" role="group" aria-label={client ? 'Étape du client' : 'Étape du prospect'}>{Object.entries(etapes).map(([k, t]) => <button type="button" key={k} aria-pressed={etape === k} className={etape === k ? `is-on is-${k}` : ''} onClick={() => avancer(k)}>{t}</button>)}</div>
      {perte && <div className="ec-card cr-perte"><b>Pourquoi ?</b><div className="cr-puces">{MOTIFS_PERTE.map((m) => <button type="button" key={m} className="cr-puce" onClick={() => changer('perdu', m)}>{m}</button>)}<button type="button" className="ec-link-btn" onClick={() => setPerte(false)}>Annuler</button></div></div>}
      <p className="cr-suite">
        {aRappeler(c) && demandeEnAttente(c) && <span className="cr-retard">Demande à rappeler, reçue le {dateHeure(c.demande_le)}</span>}
        {c.rdv_le && <span>RDV le {dateHeure(c.rdv_le)}</span>}
        {c.relance_le && <span className={aRelancer(c) ? 'cr-retard' : ''}>Relance le {jourFr(c.relance_le)} <button type="button" className="ec-link-btn" onClick={() => faire(api.modifier(c.id, { relance_le: null }))}>Retirer</button></span>}
        {c.statut === 'perdu' && c.motif_perte && <span>Perdu : {c.motif_perte}</span>}
      </p>
      <div className="cr-fiche">
        <div><Qualification key={c.id} contact={c} crm={crm} /><Historique contact={c} crm={crm} /></div>
        <aside>
          {edit ? <FormulaireFiche contact={c} api={api} onAnnuler={() => setEdit(false)} onFait={async () => { await reload(); setEdit(false); setMsg('Fiche enregistrée.'); setErr(''); }} /> : (
            <section className="ec-card">
              <div className="cr-infos-tete"><h2>Contact</h2><button type="button" className="ec-link-btn" onClick={() => setEdit(true)}>Modifier</button></div>{infos(CHAMPS_CONTACT)}
              <h2>Entreprise</h2>{infos(CHAMPS_ENTREPRISE)}
            </section>
          )}
          <section className="cr-gestes">
            {!client && <button type="button" className="ec-btn ec-btn-ok" onClick={() => changer('client')}>Passer en client</button>}
            {c.client_id ? <Link className="ec-btn" to={`/gestion/clients/${c.client_id}`}>Voir ses commandes</Link> : <button type="button" className="ec-btn-ghost" disabled={busy} onClick={creerClient}>{busy ? 'Ouverture…' : 'Ouvrir son espace client'}</button>}
            {client && !c.client_id && <button type="button" className="ec-btn-ghost" onClick={() => changer('discussion')}>Remettre en prospect</button>}
            <button type="button" className="ec-btn-ghost" onClick={() => faire(api.modifier(c.id, { ne_plus_contacter: !c.ne_plus_contacter, ...(c.ne_plus_contacter ? {} : { relance_le: null, a_rappeler_le: null }) }))}>{c.ne_plus_contacter ? 'Autoriser le contact' : 'Ne plus contacter'}</button>
            <button type="button" className="ec-link-btn cr-suppr" onClick={supprimer}>{client ? 'Supprimer le client' : 'Supprimer la fiche'}</button>
          </section>
        </aside>
      </div>
    </>
  );
}
