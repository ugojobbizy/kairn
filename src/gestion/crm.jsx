import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { DndContext, DragOverlay, MouseSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { euro, dateFr, dateHeure } from '../espace/db.js';
import { statsClient } from './clients.jsx';
import { nomsEtapes, teinte, estClient, etapeDe, demandeEnAttente, ORIGINES, METIERS, MOTIFS_PERTE, aRappeler, aRelancer, rdvDuJour, nbAFaire, jourFr, jourLocal, lienTel, lienWhatsApp, nomContact, telFr, titreContact, chercheFiche } from './crm-db.js';
import { FormulaireFiche } from './crm-fiche.jsx';
import { MenuColonne, NouvelleColonne, gestionColonnes } from './crm-colonnes.jsx';
import { BoutonRappel, IcoTel } from './crm-rappel.jsx';
import { Mails } from './mails.jsx';
import './crm.css';

// CRM d'Ugo dans Kairn Admin (07/12/2026). Les demandes du site et des pubs Kairn arrivent seules, le démarchage se note dans la fiche.
// Deux catégories séparées, Prospects et Clients (Ugo, 11/12/2026), chacune avec ses étapes.
// Vues : À faire (à rappeler, relances, RDV du jour), tableau par étape, liste, et Campagnes pour les prospects.

const VUES = {
  prospects: [['a_faire', 'À faire'], ['pipeline', 'Pipeline'], ['tous', 'Tous les prospects'], ['campagnes', 'Campagnes']],
  clients: [['a_faire', 'À faire'], ['pipeline', 'Suivi'], ['tous', 'Tous les clients']],
};
const origine = (c) => (c.origine === 'meta' && c.campagne ? c.campagne : ORIGINES[c.origine] || c.origine);

export function Crm({ data, crm, mails }) {
  const [params, setParams] = useSearchParams();
  const enMails = params.get('cat') === 'mails';
  const cat = params.get('cat') === 'clients' ? 'clients' : 'prospects';
  const vues = VUES[cat];
  const vue = vues.some(([k]) => k === params.get('vue')) ? params.get('vue') : 'a_faire';
  const navigate = useNavigate();
  const [nouveau, setNouveau] = useState(false);
  const { contacts, error, reload, api, etat, rejets } = crm;
  const aller = (id) => navigate(`/gestion/crm/${id}`);
  const parCat = useMemo(() => ({ clients: (contacts || []).filter(estClient), prospects: (contacts || []).filter((c) => !estClient(c)) }), [contacts]);
  const liste = parCat[cat];
  // Recherche unique, au-dessus de toutes les vues : prospects et clients ensemble. Gardée dans l'historique pour la retrouver au
  // retour d'une fiche, jamais dans l'adresse : Vercel Analytics lit les adresses, et on cherche des noms et des téléphones.
  const garde = useLocation().state?.recherche || '';
  const [q, setQ] = useState(garde);
  useEffect(() => { if (!garde) setQ(''); }, [garde]);
  const chercher = (v) => { setQ(v); setParams((p) => p, { replace: true, state: { recherche: v } }); };
  const filtrer = (f) => setParams(f, { replace: true, state: { recherche: q } });
  const enRecherche = q.trim() !== '';
  const n = nbAFaire(liste);
  const client = cat === 'clients';
  // Changer de catégorie garde la vue (À faire, tableau, liste) et vide les filtres : les étapes ne sont pas les mêmes.
  const choisir = (k) => { setNouveau(false); setParams((p) => { const q = new URLSearchParams(); if (p.has('apercu')) q.set('apercu', ''); q.set('cat', k); if (k !== 'mails') q.set('vue', vue); return q; }, { replace: true }); };
  // Une conversation ouverte est dans l'adresse : le bouton Retour du téléphone ramène à la liste.
  const ouvrirMail = (id) => setParams((p) => { const q = new URLSearchParams(p); if (id) q.set('mail', id); else q.delete('mail'); return q; });
  return (
    <>
      <header className="ec-head ec-head-row">
        <div><h1>CRM</h1><p>{enMails ? 'Les installateurs qui ont répondu à vos mails : tout l’échange, et de quoi leur écrire.' : client ? 'Vos clients signés : où en est chaque campagne, et qui rappeler.' : 'Les demandes entrantes et les pros que vous démarchez, jusqu’à la signature.'}</p></div>
        {!enMails && <button type="button" className="ec-btn" onClick={() => { setNouveau((x) => !x || enRecherche); if (enRecherche) chercher(''); }}>{nouveau && !enRecherche ? 'Fermer' : client ? 'Nouveau client' : 'Nouveau prospect'}</button>}
      </header>
      <div className="cr-cats" role="group" aria-label="Catégorie">{[['prospects', 'Prospects'], ['clients', 'Clients']].map(([k, t]) => {
        const r = parCat[k].filter(aRappeler).length;
        return <button type="button" key={k} aria-pressed={!enMails && !enRecherche && cat === k} className={`is-${k}${!enMails && !enRecherche && cat === k ? ' is-on' : ''}`} onClick={() => choisir(k)}><b>{t}</b><span>{contacts ? parCat[k].length : '·'}</span>{r > 0 && <em>{r} à rappeler</em>}</button>;
      })}
        <button type="button" aria-pressed={enMails && !enRecherche} className={`is-mails${enMails && !enRecherche ? ' is-on' : ''}`} onClick={() => choisir('mails')}><b>Mails</b>{mails.n > 0 && <em>{mails.n} à répondre</em>}</button>
      </div>
      <input type="search" enterKeyHint="search" className="cr-recherche" value={q} onChange={(e) => chercher(e.target.value)} placeholder="Chercher un nom, une société ou un téléphone" aria-label="Chercher dans les prospects et les clients" />
      {error && <p className="ec-err" role="alert">{error}</p>}
      {etat?.erreur && <p className="cr-alerte" role="alert"><b>Pubs Meta : la dernière lecture a échoué.</b> {etat.erreur}{etat.ok_le && ` Dernière réussite : ${dateHeure(etat.ok_le)}.`}</p>}
      {rejets.length > 0 && <div className="cr-alerte" role="alert"><b>{rejets.length} demande{rejets.length > 1 ? 's' : ''} non rangée{rejets.length > 1 ? 's' : ''}.</b><ul>{rejets.slice(0, 5).map((r) => <li key={r.id}>{dateHeure(r.le)} · {r.source_table} {r.source_id} · {r.motif}</li>)}</ul></div>}
      {enRecherche ? (contacts ? <Tous contacts={contacts} recherche={q} crm={crm} aller={aller} params={params} setParams={filtrer} /> : !error && <p className="ec-note">Chargement…</p>)
        : enMails ? <Mails mails={mails} contact={params.get('mail')} ouvrir={ouvrirMail} /> : <>
      {nouveau && <FormulaireFiche key={cat} creation client={client} api={api} onFait={async (id) => { await reload(); aller(id); }} />}
      <div className="ec-tabs">{vues.map(([k, t]) => (
        <button type="button" key={k} className={vue === k ? 'is-on' : ''} onClick={() => setParams((p) => { p.set('vue', k); return p; }, { replace: true })}>{t}{k === 'a_faire' && n > 0 && <b>{n}</b>}</button>
      ))}</div>
      {!contacts ? !error && <p className="ec-note">Chargement…</p>
        : vue === 'tous' ? <Tous key={cat} contacts={liste} client={client} crm={crm} aller={aller} params={params} setParams={setParams} />
          : vue === 'pipeline' ? <Pipeline key={cat} contacts={liste} client={client} crm={crm} aller={aller} />
            : vue === 'campagnes' ? <Campagnes crm={crm} data={data} />
              : <AFaire contacts={liste} client={client} crm={crm} />}
      </>}
    </>
  );
}

// ─ À faire ─
function Carte({ c, crm, raison, alerte }) {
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
        <BoutonRappel c={c} crm={crm} petit fait />
      </div>
    </article>
  );
}
function AFaire({ contacts, client, crm }) {
  const arrivee = (c) => [c.a_rappeler_le, demandeEnAttente(c) && c.demande_le].filter(Boolean).sort().pop();
  const pourquoi = (c) => (demandeEnAttente(c) ? `${origine(c)} · reçue le ${dateHeure(c.demande_le)}` : `Noté à rappeler le ${dateHeure(c.a_rappeler_le)}`);
  const auj = jourLocal();
  const demandes = contacts.filter(aRappeler).sort((a, b) => arrivee(b).localeCompare(arrivee(a)));
  const rdv = contacts.filter((c) => rdvDuJour(c) && !aRappeler(c)).sort((a, b) => a.rdv_le.localeCompare(b.rdv_le));
  const relances = contacts.filter((c) => aRelancer(c) && !aRappeler(c) && !rdvDuJour(c)).sort((a, b) => a.relance_le.localeCompare(b.relance_le));
  const heure = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (!demandes.length && !rdv.length && !relances.length) return <div className="ec-card ec-empty"><p><b>Rien à faire aujourd’hui.</b></p><p>{client ? 'Les clients à rappeler et vos relances s’affichent ici.' : 'Les nouvelles demandes, les « À rappeler » et vos relances s’affichent ici.'}</p></div>;
  return (
    <>
      {demandes.length > 0 && <><p className="ec-label">À rappeler ({demandes.length})</p><div className="cr-cartes">{demandes.map((c) => <Carte key={c.id} c={c} crm={crm} raison={`${pourquoi(c)}${c.rdv_le ? ` · RDV le ${dateHeure(c.rdv_le)}` : ''}`} alerte />)}</div></>}
      {rdv.length > 0 && <><p className="ec-label">Rendez-vous du jour ({rdv.length})</p><div className="cr-cartes">{rdv.map((c) => <Carte key={c.id} c={c} crm={crm} raison={`Aujourd’hui à ${heure(c.rdv_le)}`} />)}</div></>}
      {relances.length > 0 && <><p className="ec-label">À relancer ({relances.length})</p><div className="cr-cartes">{relances.map((c) => <Carte key={c.id} c={c} crm={crm} raison={c.relance_le < auj ? `En retard, prévu le ${jourFr(c.relance_le)}` : 'Prévu aujourd’hui'} alerte={c.relance_le < auj} />)}</div></>}
    </>
  );
}

// ─ Tous ─
// Avec « recherche » : résultats dans toutes les fiches, l'étape dit si c'est un client.
function Tous({ contacts, recherche, client, crm, aller, params, setParams }) {
  const etapes = nomsEtapes(crm.etapes, client);
  const noms = { true: nomsEtapes(crm.etapes, true), false: nomsEtapes(crm.etapes, false) };
  const f = (k) => params.get(k) || '';
  const set = (k) => (e) => { const v = e.target.value; setParams((p) => { if (v) p.set(k, v); else p.delete(k); return p; }, { replace: true }); };
  const rows = useMemo(() => {
    const trouve = recherche ? chercheFiche(recherche) : () => true;
    return contacts.filter((c) => (recherche || !f('statut') || etapeDe(c) === f('statut')) && (!f('metier') || c.metiers.includes(f('metier'))) && (!f('origine') || c.origine === f('origine')) && trouve(c));
  }, [contacts, params, recherche]); // eslint-disable-line react-hooks/exhaustive-deps
  const choix = (k, t, o) => <label><span>{t}</span><select value={f(k)} onChange={set(k)}><option value="">Tous</option>{Object.entries(o).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  return (
    <>
      <div className="ec-filters cr-filtres">
        {!recherche && choix('statut', 'Étape', etapes)}{choix('metier', 'Métier', METIERS)}{choix('origine', 'Origine', ORIGINES)}
      </div>
      {rows.length === 0 ? <div className="ec-card ec-empty"><p>{recherche ? `Aucune fiche pour « ${recherche.trim()} »${f('metier') || f('origine') ? ' avec ces filtres' : ''}.` : contacts.length ? 'Aucune fiche ne correspond.' : client ? 'Aucun client pour l’instant.' : 'Aucun prospect pour l’instant.'}</p></div> : (
        <>
          <div className="ec-card ec-table-wrap">
            <table className="ec-table ec-table-click cr-table">
              <thead><tr><th>Société</th><th>Téléphone</th><th>Métier</th><th>Étape</th><th>Dernier échange</th><th>Relance</th><th>Origine</th><th>À rappeler</th></tr></thead>
              <tbody>{rows.slice(0, 300).map((c) => (
                <tr key={c.id} className={aRappeler(c) ? 'cr-ligne-rappel' : ''} onClick={() => aller(c.id)}>
                  <td><Link to={`/gestion/crm/${c.id}`} onClick={(e) => e.stopPropagation()}><b>{titreContact(c)}</b></Link><small className="ec-block">{[c.entreprise && nomContact(c), c.ville].filter(Boolean).join(' · ')}</small></td>
                  <td>{c.telephone ? <a href={lienTel(c.telephone)} onClick={(e) => e.stopPropagation()}>{telFr(c.telephone)}</a> : '·'}</td>
                  <td>{c.metiers.join(', ') || '·'}</td>
                  <td><span className={`cr-st is-${etapeDe(c)}`}>{recherche && estClient(c) ? 'Client · ' : ''}{noms[estClient(c)][etapeDe(c)]}</span>{c.ne_plus_contacter && <small className="ec-block cr-stop">Ne plus contacter</small>}</td>
                  <td className="ec-wrap">{c.dernier_contact_le && <small>{dateFr(c.dernier_contact_le)}</small>}<span className="cr-echange">{c.dernier_echange || (c.dernier_contact_le ? '' : '·')}</span></td>
                  <td>{c.relance_le ? <span className={aRelancer(c) ? 'cr-retard' : ''}>{jourFr(c.relance_le)}</span> : '·'}</td>
                  <td className="ec-wrap">{origine(c)}</td>
                  <td onClick={(e) => e.stopPropagation()}><BoutonRappel c={c} crm={crm} petit /></td>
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

// ─ Tableau par étape : glisser une fiche change son étape (souris) ; au doigt, l'étape se change dans la fiche. ─
const court = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
function FichePipeline({ c, crm, aller, fantome }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: c.id, disabled: fantome });
  const rappel = aRappeler(c);
  const passe = c.rdv_le && new Date(c.rdv_le) < new Date();
  const dates = [
    rdvDuJour(c) ? ['RDV aujourd’hui', 'is-fort'] : c.rdv_le && c.statut === 'rdv' && [`RDV ${passe ? 'passé, ' : ''}${court(c.rdv_le)}`, passe ? 'is-retard' : ''],
    c.relance_le && [`Relance ${court(`${c.relance_le.slice(0, 10)}T12:00`)}`, aRelancer(c) ? 'is-retard' : ''],
    c.statut === 'perdu' && c.motif_perte && [c.motif_perte, ''],
    c.ne_plus_contacter && ['Ne plus contacter', 'is-retard'],
  ].filter(Boolean);
  return (
    <article ref={fantome ? undefined : setNodeRef} {...(fantome ? {} : listeners)} className={`cr-pf${isDragging && !fantome ? ' is-parti' : ''}${rappel ? ' is-rappel' : ''}${fantome ? ' is-fantome' : ''}`}>
      <button type="button" className="cr-pf-corps" onClick={() => aller?.(c.id)}>
        <b>{titreContact(c)}</b>
        {c.entreprise && nomContact(c) && <span>{nomContact(c)}</span>}
        {c.dernier_echange && <span className="cr-pf-mot">{c.dernier_echange}</span>}
        <span className="cr-pf-puces">
          {c.metiers.map((m) => <i key={m}>{METIERS[m] || m}</i>)}
          {c.metiers.length === 0 && <i>{origine(c)}</i>}
          {dates.map(([t, k]) => <i key={t} className={k}>{t}</i>)}
        </span>
      </button>
      <div className="cr-pf-actions">
        <BoutonRappel c={c} crm={crm} petit />
        {c.telephone && !c.ne_plus_contacter && <a className="cr-ico" href={lienTel(c.telephone)} draggable={false} aria-label={`Appeler ${titreContact(c)}`} title="Appeler"><IcoTel /></a>}
      </div>
    </article>
  );
}
function Colonne({ e, fiches, crm, aller, gestion, menu, setMenu }) {
  const { cle: k, nom: titre } = e;
  const { setNodeRef, isOver } = useDroppable({ id: k });
  const fermer = useCallback(() => setMenu(null), [setMenu]);
  return (
    <section ref={setNodeRef} className={`cr-col is-${k}${isOver ? ' is-over' : ''}`} style={teinte(k) && { '--c': teinte(k) }} aria-label={titre}>
      <div className="cr-col-tete">
        <h2><b title={titre}>{titre}</b><span>{fiches.length}</span></h2>
        <button type="button" className="cr-col-regler" aria-expanded={menu} aria-label={`Modifier la colonne ${titre}`} title="Renommer, déplacer" onClick={() => setMenu(menu ? null : k)}>···</button>
        {menu && <MenuColonne e={e} n={fiches.length} gestion={gestion} onClose={fermer} />}
      </div>
      {fiches.slice(0, 100).map((c) => <FichePipeline key={c.id} c={c} crm={crm} aller={aller} />)}
      {fiches.length === 0 && <p className="cr-vide">Glissez une fiche ici</p>}
      {fiches.length > 100 && <p className="ec-note">Et {fiches.length - 100} autres, dans la liste.</p>}
    </section>
  );
}
function ZoneClient() {
  const { setNodeRef, isOver } = useDroppable({ id: 'client' });
  return <div ref={setNodeRef} className={`cr-zone-client${isOver ? ' is-over' : ''}`}>Signé ? Déposez la fiche ici pour la passer en client</div>;
}
function Pipeline({ contacts, client, crm, aller }) {
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }));
  const [tenu, setTenu] = useState(null);
  const [perte, setPerte] = useState(null);
  const [seuls, setSeuls] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [menu, setMenu] = useState(null);
  const gestion = gestionColonnes(crm, client);
  const nRappel = contacts.filter(aRappeler).length;
  // Les « à rappeler » remontent en haut de leur colonne.
  const visibles = (seuls ? contacts.filter(aRappeler) : contacts).slice().sort((a, b) => aRappeler(b) - aRappeler(a));
  async function changer(c, etape, motif) {
    setErr(''); setOk(''); setPerte(null);
    const r = client ? await crm.api.etape(c.id, etape) : await crm.api.statut(c.id, etape, motif);
    if (r.error) setErr(r.error); else if (!client && etape === 'client') setOk(`« ${titreContact(c)} » est passé dans Clients.`);
    crm.reload();
  }
  function poser({ active, over }) {
    setTenu(null);
    const c = contacts.find((x) => x.id === active.id);
    if (!over || !c || etapeDe(c) === over.id) return;
    if (over.id === 'perdu') setPerte(c); else changer(c, over.id);
  }
  return (
    <>
      <div className="cr-outils" role="group" aria-label="Filtrer">
        <button type="button" aria-pressed={!seuls} className={`cr-puce${!seuls ? ' is-on' : ''}`} onClick={() => setSeuls(false)}>Tout ({contacts.length})</button>
        <button type="button" aria-pressed={seuls} className={`cr-puce is-rappel${seuls ? ' is-on' : ''}`} onClick={() => setSeuls(true)}><IcoTel />À rappeler ({nRappel})</button>
        <NouvelleColonne gestion={gestion} />
      </div>
      {err && <p className="ec-err" role="alert">{err}</p>}{ok && <p className="ec-ok" role="status">{ok}</p>}
      {perte && <div className="ec-card cr-perte"><b>Pourquoi « {titreContact(perte)} » est perdu ?</b><div className="cr-puces">{MOTIFS_PERTE.map((m) => <button type="button" key={m} className="cr-puce" onClick={() => changer(perte, 'perdu', m)}>{m}</button>)}<button type="button" className="ec-link-btn" onClick={() => setPerte(null)}>Annuler</button></div></div>}
      <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={({ active }) => setTenu(contacts.find((c) => c.id === active.id))} onDragEnd={poser} onDragCancel={() => setTenu(null)}>
        <div className="cr-pipeline">{gestion.liste.map((e) => <Colonne key={e.cle} e={e} fiches={visibles.filter((c) => etapeDe(c) === e.cle)} crm={crm} aller={aller} gestion={gestion} menu={menu === e.cle} setMenu={setMenu} />)}</div>
        {!client && tenu && <ZoneClient />}
        <DragOverlay>{tenu && <FichePipeline c={tenu} crm={crm} fantome />}</DragOverlay>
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
      {/* La dépense vient du Mac d'Ugo, chaque heure (scripts/crm-depense-mac.py). */}
      {etat?.pubs_le && Date.now() - new Date(etat.pubs_le).getTime() > 864e5 && <p className="cr-alerte" role="alert"><b>Dépense pas relue depuis plus d’un jour.</b> Elle se met à jour chaque heure quand votre Mac est allumé.</p>}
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
