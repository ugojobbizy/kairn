import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PRODUITS } from '../v3/produits.js';
import { CGV_VERSION } from '../config.js';
import { db, TVA, euro, errMsg, notifier } from './db.js';
import { useData } from './data.js';
import ZonePicker, { zoneDepuisTexte, MIN_DEPARTEMENTS } from '../v3/zone-picker.jsx';

// ─ Pré-commande ─
const QUANTITES = [20, 50, 100, 200, 500];
export default function Precommande({ session, client, apercu }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { reload } = useData();
  const first = PRODUITS.some((p) => p.code === params.get('thematique')) ? params.get('thematique') : 'PAC';
  const [them, setThem] = useState(first);
  // Reconduire une commande : thématique, quantité et zone préremplies (lien de CommandeCard).
  const [qte, setQte] = useState(() => (QUANTITES.includes(Number(params.get('quantite'))) ? Number(params.get('quantite')) : 100));
  const [zone, setZone] = useState(() => zoneDepuisTexte(params.get('zone')));
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const prod = PRODUITS.find((p) => p.code === them);
  async function submit(e) {
    e.preventDefault();
    if (!zone.valide) { setError(zone.mode === 'departements' ? `Choisissez ${MIN_DEPARTEMENTS} départements au moins.` : 'Choisissez au moins une zone sur la carte.'); return; }
    setError(''); setState('sending');
    if (apercu) { setState('sent'); return; }
    const { data: created, error: err } = await db.from('commandes').insert({
      user_id: session.user.id, souhait: 'leads', type: 'precommande', thematique: them, volume: String(qte), zone: zone.libelle.slice(0, 1000),
      societe: client?.societe || null, nom: client?.prenom || null, email: session.user.email, telephone: client?.telephone || null, siret: client?.siret || null,
      page: '/espace/precommande', cgv_version: CGV_VERSION,
    }).select('id').single();
    if (err) { setState('idle'); setError(errMsg(err)); return; }
    notifier('commande', created.id);
    setState('sent');
    reload();
    setTimeout(() => navigate('/espace/commandes'), 1600);
  }
  return (
    <>
      <header className="ec-head ec-head-row"><div><h1>Commander des contacts</h1><p>Nous validons votre zone et votre volume, puis ouvrons le flux : le bon de commande arrive dans Mes commandes.</p></div></header>
      <form className="ec-card ec-form ec-form-zone" onSubmit={submit}>
        <p className="ec-sub">Thématique</p>
        <div className="ec-seg">{PRODUITS.map((p) => <button type="button" key={p.code} className={them === p.code ? 'is-on' : ''} onClick={() => setThem(p.code)}><b>{p.code}</b><span>{p.nom} · {p.prix} € HT</span></button>)}</div>
        <p className="ec-sub">Nombre de leads</p>
        <div className="ec-seg ec-seg-sm">{QUANTITES.map((q) => <button type="button" key={q} className={qte === q ? 'is-on' : ''} onClick={() => setQte(q)}><b>{q}</b></button>)}</div>
        <p className="ec-sub">Zone</p>
        <ZonePicker value={zone} onChange={setZone} />
        <div className="ec-total"><span>Montant estimé</span><b>{euro(qte * prod.prix)} HT</b><em>{euro(qte * prod.prix * (1 + TVA))} TTC</em></div>
        {error && <p className="ec-err" role="alert">{error}</p>}
        {state === 'sent' ? <p className="ec-ok">Demande envoyée. Nous revenons vers vous pour valider la zone.</p>
          : <button type="submit" className="ec-btn" disabled={state === 'sending'}>{state === 'sending' ? 'Envoi…' : 'Envoyer la demande'}</button>}
        <p className="ec-note">En envoyant cette demande, vous acceptez les <Link to="/cgv" target="_blank">conditions générales de vente</Link>.</p>
      </form>
    </>
  );
}
