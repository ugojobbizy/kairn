import React, { useCallback, useEffect, useState } from 'react';
import { db, appareilHeaders, dateHeure } from '../espace/db.js';
import './crm-clients.css';

// CRM des clients (Ugo, 30/12/2026 : « un CRM sur mesure pour chaque client », « accéder à tous les CRM depuis mon espace »).
// Chaque CRM garde ses leads ; ici n'arrivent que des compteurs (api/_crm-clients.js). Cartes choisies par Ugo le 30/12/2026.

const MODELES = { hybride: 'Hybride', vente: 'Vente de leads' };
const ERREURS = { forbidden: 'Reconnectez-vous à Kairn Admin.', service_non_configure: 'La clé qui ouvre les CRM n’est pas encore posée sur le serveur.' };
const APERCU = [
  { cle: 'a', nom: 'Exemple Chauffage', modele: 'hybride', adresse: 'https://crm.exemple.fr', etat: 'ok', aujourdhui: 4, aTraiter: 7, dernier: new Date().toISOString() },
  { cle: 'b', nom: 'Exemple Isolation', modele: 'vente', adresse: 'https://crm2.exemple.fr', etat: 'ok', aujourdhui: 0, aTraiter: 0, dernier: null },
  { cle: 'c', nom: 'Exemple Toiture', modele: 'hybride', adresse: 'https://crm3.exemple.fr', etat: 'injoignable' },
];

async function appel(corps) {
  const { data } = await db.auth.getSession();
  const r = await fetch('/api/client-ouvrir', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}`, ...appareilHeaders() }, body: JSON.stringify(corps) });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(ERREURS[b.error] || 'Les CRM n’ont pas pu être lus. Réessayez dans un instant.');
  return b;
}

// L'onglet s'ouvre pendant le clic (sinon le navigateur le bloque), puis le jeton y part en formulaire : jamais dans l'adresse.
// Le formulaire est posé dans l'onglet lui-même : visé par son nom, Safari en ouvrait un troisième (vu le 30/12/2026).
async function ouvrir(cle) {
  const onglet = window.open('', '_blank');
  if (!onglet) throw new Error('Le navigateur a bloqué l’onglet. Autorisez les fenêtres de Kairn Admin.');
  onglet.document.title = 'Ouverture…';
  try {
    const { url, jeton } = await appel({ crm: 'ouvrir', cle });
    const d = onglet.document;
    const f = Object.assign(d.createElement('form'), { method: 'post', action: url });
    f.append(Object.assign(d.createElement('input'), { type: 'hidden', name: 'jeton', value: jeton }));
    d.body.append(f);
    onglet.opener = null;
    f.submit();
  } catch (e) { onglet.close(); throw e; }
}

function Logo({ c }) {
  const [rate, setRate] = useState(false);
  return <span className="cc-logo">{c.logo && !rate ? <img src={`${c.adresse}${c.logo}`} alt="" onError={() => setRate(true)} /> : c.nom.slice(0, 2).toUpperCase()}</span>;
}

function Carte({ c, onOuvrir, busy }) {
  const ok = c.etat === 'ok';
  return (
    <article className="ec-card cc-carte">
      <header>
        <Logo c={c} />
        <span className={`cc-etat${ok ? ' is-ok' : ''}`}>{ok ? 'En ligne' : c.etat === 'non_relie' ? 'Pas encore relié' : 'Ne répond pas'}</span>
      </header>
      <h2>{c.nom}</h2>
      <p className="cc-modele">{MODELES[c.modele]}</p>
      <dl>
        <div><dt>Aujourd’hui</dt><dd>{ok ? c.aujourdhui : '·'}</dd></div>
        <div className={ok && c.aTraiter > 0 ? 'is-attente' : ''}><dt>À traiter</dt><dd>{ok ? c.aTraiter : '·'}</dd></div>
      </dl>
      <p className="cc-dernier">{!ok ? 'Compteurs indisponibles' : c.dernier ? `Dernier lead : ${dateHeure(c.dernier)}` : 'Aucun lead reçu'}</p>
      <button type="button" className="ec-btn" disabled={busy} onClick={() => onOuvrir(c.cle)} aria-label={`Ouvrir le CRM de ${c.nom}`}>{busy ? 'Ouverture…' : 'Ouvrir ↗'}</button>
    </article>
  );
}

export function CrmClients({ apercu }) {
  const [crms, setCrms] = useState(null);
  const [err, setErr] = useState('');
  const [enCours, setEnCours] = useState('');
  const charger = useCallback(async () => {
    if (apercu) { setCrms(APERCU); return; }
    try { setCrms((await appel({ crm: 'liste' })).crms); setErr(''); } catch (e) { setErr(e.message); setCrms((x) => x || []); }
  }, [apercu]);
  useEffect(() => {
    charger();
    const relire = () => { if (!document.hidden) charger(); };
    const t = setInterval(relire, 60000);
    document.addEventListener('visibilitychange', relire);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', relire); };
  }, [charger]);
  async function onOuvrir(cle) {
    if (apercu) { setErr('Aperçu : aucun CRM n’est ouvert.'); return; }
    setErr(''); setEnCours(cle);
    try { await ouvrir(cle); } catch (e) { setErr(e.message); }
    setEnCours('');
  }
  return (
    <>
      <header className="ec-head"><h1>CRM clients</h1><p>Un CRM par client. Ouvrez-les tous d’ici, sans mot de passe.</p></header>
      {err && <p className="ec-err" role="alert">{err}</p>}
      {crms === null ? <div className="ec-loading" aria-busy="true" />
        : crms.length ? <div className="cc-grille">{crms.map((c) => <Carte key={c.cle} c={c} onOuvrir={onOuvrir} busy={enCours === c.cle} />)}</div>
          : !err && <div className="ec-card ec-empty"><p>Aucun CRM relié pour le moment.</p></div>}
    </>
  );
}
