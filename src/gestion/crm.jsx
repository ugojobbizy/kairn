import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { DndContext, DragOverlay, MouseSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { euro, dateFr, dateHeure } from '../espace/db.js';
import { statsClient } from './clients.jsx';
import { STATUTS, ORIGINES, METIERS, MOTIFS_PERTE, aRappeler, aRelancer, rdvDuJour, nbAFaire, jourFr, jourLocal, lienTel, lienWhatsApp, nomContact, titreContact, cleTel } from './crm-db.js';
import { FormulaireFiche } from './crm-fiche.jsx';
import './crm.css';

// CRM d'Ugo dans Kairn Admin (07/12/2026). Les demandes du site et des pubs Kairn arrivent seules, le démarchage se note dans la fiche.
// Quatre vues : À faire (demandes à rappeler, relances, RDV du jour), Tous, Pipeline, Campagnes.

const VUES = [['a_faire', 'À faire'], ['tous', 'Tous'], ['pipeline', 'Pipeline'], ['campagnes', 'Campagnes']];
const origine = (c) => (c.origine === 'meta' && c.campagne ? c.campagne : ORIGINES[c.origine] || c.origine);
const sansAccent = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export function Crm({ data, crm }) {
  const [params, setParams] = useSearchParams();
  const vue = params.get('vue') || 'a_faire';
  const navigate = useNavigate();
  const [nouveau, setNouveau] = useState(false);
  const { contacts, error, reload, api, etat, rejets } = crm;
  const aller = (id) => navigate(`/gestion/crm/${id}`);
  const n = nbAFaire(contacts);
  return (
    <>
      <header className="ec-head ec-head-row">
        <div><h1>CRM</h1><p>Vos demandes entrantes et les pros que vous démarchez, avec la trace de chaque échange.</p></div>
        <button type="button" className="ec-btn" onClick={() => setNouveau((x) => !x)}>{nouveau ? 'Fermer' : 'Nouvelle fiche'}</button>
      </header>
      {error && <p className="ec-err" role="alert">{error}</p>}
      {/* « Dépense : … » (api/_crm-meta.js) : les contacts sont bien entrés, seule la dépense manque. */}
      {etat?.erreur && (etat.erreur.startsWith('Dépense') ? vue === 'campagnes' && <p className="cr-alerte" role="alert"><b>Dépense des pubs non lue : Meta refuse l’accès au compte publicitaire.</b> Les contacts, eux, entrent normalement. <small className="ec-block">{etat.erreur}</small></p>
        : <p className="cr-alerte" role="alert"><b>Pubs Meta : la dernière lecture a échoué.</b> {etat.erreur}{etat.ok_le && ` Dernière réussite : ${dateHeure(etat.ok_le)}.`}</p>)}
      {rejets.length > 0 && <div className="cr-alerte" role="alert"><b>{rejets.length} demande{rejets.length > 1 ? 's' : ''} non rangée{rejets.length > 1 ? 's' : ''}.</b><ul>{rejets.slice(0, 5).map((r) => <li key={r.id}>{dateHeure(r.le)} · {r.source_table} {r.source_id} · {r.motif}</li>)}</ul></div>}
      {nouveau && <FormulaireFiche creation api={api} onFait={async (id) => { await reload(); aller(id); }} />}
      <div className="ec-tabs">{VUES.map(([k, t]) => (
        <button type="button" key={k} className={vue === k ? 'is-on' : ''} onClick={() => setParams((p) => { p.set('vue', k); return p; }, { replace: true })}>{t}{k === 'a_faire' && n > 0 && <b>{n}</b>}</button>
      ))}</div>
      {!contacts ? !error && <p className="ec-note">Chargement…</p>
        : vue === 'tous' ? <Tous contacts={contacts} aller={aller} params={params} setParams={setParams} />
          : vue === 'pipeline' ? <Pipeline contacts={contacts} crm={crm} aller={aller} />
            : vue === 'campagnes' ? <Campagnes crm={crm} data={data} />
              : <AFaire contacts={contacts} />}
    </>
  );
}

// ─ À faire ─
function Carte({ c, raison, alerte }) {
  return (
    <article className="cr-carte">
      <Link to={`/gestion/crm/${c.id}`} className="cr-carte-corps">
        <b>{titreContact(c)}</b>
        <span className="cr-sous">{[c.entreprise && nomContact(c), c.metiers.map((m) => METIERS[m] || m).join(', '), c.ville].filter(Boolean).join(' · ') || 'Fiche à compléter'}</span>
        <span className={`cr-raison${alerte ? ' is-alerte' : ''}`}>{raison}</span>
        {c.dernier_echange && <span className="cr-echange">{c.dernier_echange}</span>}
      </Link>
      <div className="cr-carte-actions">
        {c.telephone && <a className="ec-btn" href={lienTel(c.telephone)}>Appeler</a>}
        {c.telephone && <a className="ec-btn-ghost" href={lienWhatsApp(c.telephone)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        <Link className="ec-btn-ghost" to={`/gestion/crm/${c.id}`}>Noter</Link>
      </div>
    </article>
  );
}
function AFaire({ contacts }) {
  const auj = jourLocal();
  const demandes = contacts.filter(aRappeler).sort((a, b) => b.demande_le.localeCompare(a.demande_le));
  const rdv = contacts.filter((c) => rdvDuJour(c) && !aRappeler(c)).sort((a, b) => a.rdv_le.localeCompare(b.rdv_le));
  const relances = contacts.filter((c) => aRelancer(c) && !aRappeler(c) && !rdvDuJour(c)).sort((a, b) => a.relance_le.localeCompare(b.relance_le));
  const heure = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (!demandes.length && !rdv.length && !relances.length) return <div className="ec-card ec-empty"><p><b>Rien à faire aujourd’hui.</b></p><p>Les nouvelles demandes et vos relances s’affichent ici.</p></div>;
  return (
    <>
      {demandes.length > 0 && <><p className="ec-label">Demandes à rappeler ({demandes.length})</p><div className="cr-cartes">{demandes.map((c) => <Carte key={c.id} c={c} raison={`${origine(c)} · reçue le ${dateHeure(c.demande_le)}${c.rdv_le ? ` · RDV le ${dateHeure(c.rdv_le)}` : ''}`} alerte />)}</div></>}
      {rdv.length > 0 && <><p className="ec-label">Rendez-vous du jour ({rdv.length})</p><div className="cr-cartes">{rdv.map((c) => <Carte key={c.id} c={c} raison={`Aujourd’hui à ${heure(c.rdv_le)}`} />)}</div></>}
      {relances.length > 0 && <><p className="ec-label">À relancer ({relances.length})</p><div className="cr-cartes">{relances.map((c) => <Carte key={c.id} c={c} raison={c.relance_le < auj ? `En retard, prévu le ${jourFr(c.relance_le)}` : 'Prévu aujourd’hui'} alerte={c.relance_le < auj} />)}</div></>}
    </>
  );
}

// ─ Tous ─
function Tous({ contacts, aller, params, setParams }) {
  const f = (k) => params.get(k) || '';
  const set = (k) => (e) => { const v = e.target.value; setParams((p) => { if (v) p.set(k, v); else p.delete(k); return p; }, { replace: true }); };
  const q = sansAccent(f('q').trim()); const chiffres = f('q').replace(/\D/g, '');
  const telCherche = cleTel(chiffres) || (chiffres.length >= 4 ? chiffres.replace(/^0/, '') : null);
  const rows = useMemo(() => contacts.filter((c) => (!f('statut') || c.statut === f('statut')) && (!f('metier') || c.metiers.includes(f('metier'))) && (!f('origine') || c.origine === f('origine'))
    && (!q || sansAccent([c.entreprise, c.prenom, c.nom, c.email, c.ville, c.code_postal, c.activite, c.siret].join(' ')).includes(q) || (telCherche && String(c.telephone || '').replace(/\D/g, '').includes(telCherche)))), [contacts, params]); // eslint-disable-line react-hooks/exhaustive-deps
  const choix = (k, t, o) => <label><span>{t}</span><select value={f(k)} onChange={set(k)}><option value="">Tous</option>{Object.entries(o).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  return (
    <>
      <div className="ec-filters cr-filtres">
        <label className="is-wide"><span>Recherche</span><input type="search" value={f('q')} onChange={set('q')} placeholder="Nom, société, téléphone, ville" /></label>
        {choix('statut', 'Statut', STATUTS)}{choix('metier', 'Métier', METIERS)}{choix('origine', 'Origine', ORIGINES)}
      </div>
      {rows.length === 0 ? <div className="ec-card ec-empty"><p>{contacts.length ? 'Aucune fiche ne correspond.' : 'Aucune fiche pour l’instant.'}</p></div> : (
        <>
          <div className="ec-card ec-table-wrap">
            <table className="ec-table ec-table-click cr-table">
              <thead><tr><th>Société</th><th>Téléphone</th><th>Métier</th><th>Statut</th><th>Dernier échange</th><th>Relance</th><th>Origine</th></tr></thead>
              <tbody>{rows.slice(0, 300).map((c) => (
                <tr key={c.id} onClick={() => aller(c.id)}>
                  <td><Link to={`/gestion/crm/${c.id}`} onClick={(e) => e.stopPropagation()}><b>{titreContact(c)}</b></Link><small className="ec-block">{[c.entreprise && nomContact(c), c.ville].filter(Boolean).join(' · ')}</small></td>
                  <td>{c.telephone ? <a href={lienTel(c.telephone)} onClick={(e) => e.stopPropagation()}>{c.telephone}</a> : '·'}</td>
                  <td>{c.metiers.join(', ') || '·'}</td>
                  <td><span className={`cr-st is-${c.statut}`}>{STATUTS[c.statut]}</span>{c.ne_plus_contacter && <small className="ec-block cr-stop">Ne plus contacter</small>}</td>
                  <td className="ec-wrap">{c.dernier_contact_le && <small>{dateFr(c.dernier_contact_le)}</small>}<span className="cr-echange">{c.dernier_echange || (c.dernier_contact_le ? '' : '·')}</span></td>
                  <td>{c.relance_le ? <span className={aRelancer(c) ? 'cr-retard' : ''}>{jourFr(c.relance_le)}</span> : '·'}</td>
                  <td className="ec-wrap">{origine(c)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="ec-note">{rows.length} fiche{rows.length > 1 ? 's' : ''}{rows.length > 300 ? ', les 300 premières affichées : précisez la recherche' : ''}.</p>
        </>
      )}
    </>
  );
}

// ─ Pipeline : glisser une fiche change son statut (souris) ; au doigt, le statut se change dans la fiche. ─
function FichePipeline({ c, aller, fantome }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: c.id });
  return (
    <button type="button" ref={fantome ? undefined : setNodeRef} {...(fantome ? {} : { ...attributes, ...listeners })} className={`cr-pf${isDragging && !fantome ? ' is-parti' : ''}`} onClick={() => aller?.(c.id)}>
      <b>{titreContact(c)}</b>
      <span>{[c.entreprise && nomContact(c), c.metiers.join(', ')].filter(Boolean).join(' · ') || origine(c)}</span>
      {aRappeler(c) ? <em>À rappeler</em> : c.relance_le && <span className={aRelancer(c) ? 'cr-retard' : ''}>Relance {jourFr(c.relance_le)}</span>}
    </button>
  );
}
function Colonne({ k, titre, fiches, aller }) {
  const { setNodeRef, isOver } = useDroppable({ id: k });
  return <section ref={setNodeRef} className={`cr-col${isOver ? ' is-over' : ''}`} aria-label={titre}><h2>{titre}<span>{fiches.length}</span></h2>{fiches.slice(0, 100).map((c) => <FichePipeline key={c.id} c={c} aller={aller} />)}{fiches.length > 100 && <p className="ec-note">Et {fiches.length - 100} autres, dans Tous.</p>}</section>;
}
function Pipeline({ contacts, crm, aller }) {
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }));
  const [tenu, setTenu] = useState(null);
  const [perte, setPerte] = useState(null);
  const [err, setErr] = useState('');
  async function changer(c, statut, motif) {
    setErr(''); setPerte(null);
    const r = await crm.api.statut(c.id, statut, motif);
    if (r.error) setErr(r.error);
    crm.reload();
  }
  function poser({ active, over }) {
    setTenu(null);
    const c = contacts.find((x) => x.id === active.id);
    if (!over || !c || c.statut === over.id) return;
    if (over.id === 'perdu') setPerte(c); else changer(c, over.id);
  }
  return (
    <>
      {err && <p className="ec-err" role="alert">{err}</p>}
      {perte && <div className="ec-card cr-perte"><b>Pourquoi « {titreContact(perte)} » est perdu ?</b><div className="cr-puces">{MOTIFS_PERTE.map((m) => <button type="button" key={m} className="cr-puce" onClick={() => changer(perte, 'perdu', m)}>{m}</button>)}<button type="button" className="ec-link-btn" onClick={() => setPerte(null)}>Annuler</button></div></div>}
      <DndContext sensors={sensors} onDragStart={({ active }) => setTenu(contacts.find((c) => c.id === active.id))} onDragEnd={poser} onDragCancel={() => setTenu(null)}>
        <div className="cr-pipeline">{Object.entries(STATUTS).map(([k, t]) => <Colonne key={k} k={k} titre={t} fiches={contacts.filter((c) => c.statut === k)} aller={aller} />)}</div>
        <DragOverlay>{tenu && <FichePipeline c={tenu} fantome />}</DragOverlay>
      </DndContext>
    </>
  );
}

// ─ Campagnes : ce que chaque pub coûte et rapporte ─
function bilan(liste, depense, data) {
  const clients = liste.filter((c) => c.client_id);
  return { demandes: liste.length, rdv: liste.filter((c) => c.rdv_le || ['rdv', 'offre', 'client'].includes(c.statut)).length, clients: clients.length, depense, ca: clients.reduce((s, c) => s + statsClient(c.client_id, data).engage, 0) };
}
function Campagnes({ crm, data }) {
  const { contacts, pubs, etat, api, reload } = crm;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const groupes = useMemo(() => {
    const m = new Map();
    const g = (nom) => { if (!m.has(nom)) m.set(nom, new Map()); return m.get(nom); };
    const p = (camp, cle, nom) => { const x = g(camp); if (!x.has(cle)) x.set(cle, { nom, depense: 0, liste: [] }); return x.get(cle); };
    const connues = new Map(pubs.map((x) => [x.ad_id, x]));
    pubs.forEach((x) => { p(x.campagne, x.ad_id, x.pub).depense = Number(x.depense); });
    contacts.filter((c) => c.origine === 'meta' || c.ad_id).forEach((c) => {
      const x = connues.get(c.ad_id);
      p(x?.campagne || c.campagne || 'Pub non identifiée', c.ad_id || 'sans', x?.pub || c.pub || 'Sans pub (formulaire ouvert hors pub)').liste.push(c);
    });
    return [...m].map(([nom, ps]) => { const l = [...ps].map(([id, x]) => ({ id, nom: x.nom, ...bilan(x.liste, x.depense, data) })).sort((a, b) => b.depense - a.depense || b.demandes - a.demandes);
      return { nom, pubs: l, ...['demandes', 'rdv', 'clients', 'depense', 'ca'].reduce((t, k) => ({ ...t, [k]: l.reduce((s, x) => s + x[k], 0) }), {}) }; }).sort((a, b) => b.depense - a.depense);
  }, [contacts, pubs, data]);
  const autres = Object.entries(ORIGINES).filter(([k]) => k !== 'meta').map(([k, t]) => ({ nom: t, ...bilan(contacts.filter((c) => c.origine === k && !c.ad_id), 0, data) })).filter((x) => x.demandes);
  async function actualiser() {
    setBusy(true); setMsg('');
    const r = await api.actualiserMeta();
    setBusy(false);
    setMsg(r.error ? `Meta : ${r.error}` : `${r.ajoutes} nouveau${r.ajoutes > 1 ? 'x' : ''} contact${r.ajoutes > 1 ? 's' : ''}.`);
    reload();
  }
  const par = (a, b) => (a && b ? euro(a / b) : '·');
  const chiffres = (x) => <><td className="ec-num">{euro(x.depense)}</td><td className="ec-num">{x.demandes}</td><td className="ec-num">{par(x.depense, x.demandes)}</td><td className="ec-num">{x.rdv}</td><td className="ec-num">{x.clients}</td><td className="ec-num">{par(x.depense, x.clients)}</td><td className="ec-num"><b>{euro(x.ca)}</b></td></>;
  return (
    <>
      <div className="cr-barre"><p className="ec-note">{etat?.ok_le ? `Contacts lus le ${dateHeure(etat.ok_le)}, dépense ${etat.pubs_le ? `lue le ${dateHeure(etat.pubs_le)}` : 'pas encore lue'}.` : 'Pubs pas encore lues.'}</p><button type="button" className="ec-btn-ghost" disabled={busy} onClick={actualiser}>{busy ? 'Lecture…' : 'Actualiser'}</button></div>
      {msg && <p className="ec-note" role="status"><b>{msg}</b></p>}
      <p className="ec-label">Pubs Kairn</p>
      {groupes.length === 0 ? <div className="ec-card ec-empty"><p><b>{etat?.pubs_le ? 'Aucune pub Kairn n’a encore dépensé.' : 'Rien à afficher pour l’instant.'}</b></p><p>Publiez une campagne dont le nom commence par KAIRN : ses chiffres s’affichent ici.</p></div> : (
        <div className="ec-card ec-table-wrap"><table className="ec-table">
          <thead><tr><th>Campagne et pub</th><th className="ec-num">Dépense</th><th className="ec-num">Demandes</th><th className="ec-num">Coût / demande</th><th className="ec-num">RDV</th><th className="ec-num">Clients</th><th className="ec-num">Coût / client</th><th className="ec-num">CA HT</th></tr></thead>
          {groupes.map((g) => <tbody key={g.nom}><tr className="cr-groupe"><td><b>{g.nom}</b></td>{chiffres(g)}</tr>{g.pubs.map((x) => <tr key={x.id}><td className="cr-pub">{x.nom}</td>{chiffres(x)}</tr>)}</tbody>)}
        </table></div>
      )}
      {autres.length > 0 && <><p className="ec-label">Autres origines</p><div className="ec-card ec-table-wrap"><table className="ec-table">
        <thead><tr><th>Origine</th><th className="ec-num">Fiches</th><th className="ec-num">RDV</th><th className="ec-num">Clients</th><th className="ec-num">CA HT</th></tr></thead>
        <tbody>{autres.map((x) => <tr key={x.nom}><td>{x.nom}</td><td className="ec-num">{x.demandes}</td><td className="ec-num">{x.rdv}</td><td className="ec-num">{x.clients}</td><td className="ec-num"><b>{euro(x.ca)}</b></td></tr>)}</tbody>
      </table></div></>}
      <p className="ec-note">CA : bons de commande approuvés, hors taxes. Une personne compte une fois, sur la première pub connue.</p>
    </>
  );
}
