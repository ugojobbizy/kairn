import React, { useEffect, useRef, useState } from 'react';
import { listeEtapes, nouvelleCle } from './crm-db.js';

// Colonnes du tableau (Ugo, 29/12/2026 : « ajouter des colonnes et pouvoir les modifier au niveau des noms »).
// Même geste que dans l'espace des clients : « … » en tête de colonne, « + Ajouter une colonne » au-dessus du tableau, toujours visible.

const memeNom = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Enregistre, recharge, et rend le message d'erreur ou null.
export function gestionColonnes(crm, client) {
  const categorie = client ? 'clients' : 'prospects';
  const liste = listeEtapes(crm.etapes, client);
  const lignes = (l) => l.map((e, i) => ({ cle: e.cle, categorie, nom: e.nom, ordre: i * 10 }));
  const ecrire = async (l) => { const r = await crm.api.enregistrerEtapes(l); await crm.reload(); return r.error || null; };
  const verifier = (nom, cle) => (!nom.trim() ? 'Donnez un nom à la colonne.' : liste.some((e) => e.cle !== cle && memeNom(e.nom, nom)) ? 'Une colonne porte déjà ce nom.' : null);
  return {
    liste,
    renommer: async (cle, nom) => verifier(nom, cle) || ecrire([{ cle, categorie, nom: nom.trim(), ordre: liste.find((e) => e.cle === cle).ordre }]),
    deplacer(cle, sens) {
      const l = [...liste]; const i = l.findIndex((e) => e.cle === cle);
      [l[i], l[i + sens]] = [l[i + sens], l[i]];
      return ecrire(lignes(l));
    },
    // Avant la dernière colonne d'origine (Perdu, Arrêté) : la sortie reste au bout.
    async ajouter(nom) {
      const l = [...liste]; const fin = l.findIndex((e) => e.cle === (client ? 'arrete' : 'perdu'));
      l.splice(fin, 0, { cle: nouvelleCle(nom), nom: nom.trim() });
      return verifier(nom) || ecrire(lignes(l));
    },
    async supprimer(cle) { const r = await crm.api.supprimerEtape(cle); await crm.reload(); return r.error || null; },
  };
}

export function MenuColonne({ e, n, gestion, onClose }) {
  const [nom, setNom] = useState(e.nom);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const touche = (x) => { if (x.key === 'Escape') onClose(); };
    // Le bouton « … » ouvre et ferme lui-même : son clic n'est pas un clic dehors.
    const dehors = (x) => { if (!ref.current?.parentElement.contains(x.target)) onClose(); };
    window.addEventListener('keydown', touche); window.addEventListener('mousedown', dehors);
    return () => { window.removeEventListener('keydown', touche); window.removeEventListener('mousedown', dehors); };
  }, [onClose]);
  const i = gestion.liste.findIndex((x) => x.cle === e.cle);
  async function faire(p, fermer) { setBusy(true); setErr(''); const r = await p; setBusy(false); if (r) setErr(r); else if (fermer) onClose(); }
  return (
    <div className="cr-menu" ref={ref} role="group" aria-label={`Modifier la colonne ${e.nom}`}>
      <form onSubmit={(x) => { x.preventDefault(); if (nom.trim() === e.nom) onClose(); else faire(gestion.renommer(e.cle, nom), true); }}>
        <label><span>Nom de la colonne</span><input value={nom} maxLength={40} onChange={(x) => setNom(x.target.value)} autoFocus /></label>
        <button type="submit" className="ec-btn" disabled={busy || !nom.trim()}>Enregistrer</button>
      </form>
      {err && <p className="ec-err" role="alert">{err}</p>}
      <button type="button" className="cr-menu-ligne" disabled={busy || i === 0} onClick={() => faire(gestion.deplacer(e.cle, -1))}>← Déplacer à gauche</button>
      <button type="button" className="cr-menu-ligne" disabled={busy || i === gestion.liste.length - 1} onClick={() => faire(gestion.deplacer(e.cle, 1))}>Déplacer à droite →</button>
      {e.perso && (n > 0 ? <p className="cr-menu-note">Pour la supprimer, videz-la d’abord ({n} fiche{n > 1 ? 's' : ''}).</p>
        : <button type="button" className="cr-menu-ligne is-suppr" disabled={busy} onClick={() => window.confirm(`Supprimer la colonne « ${e.nom} » ?`) && faire(gestion.supprimer(e.cle), true)}>Supprimer la colonne</button>)}
    </div>
  );
}

export function NouvelleColonne({ gestion }) {
  const [ouvert, setOuvert] = useState(false);
  const [nom, setNom] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fermer = () => { setOuvert(false); setNom(''); setErr(''); };
  async function creer(x) {
    x.preventDefault(); setBusy(true); setErr('');
    const r = await gestion.ajouter(nom);
    setBusy(false);
    if (r) setErr(r); else fermer();
  }
  if (!ouvert) return <button type="button" className="cr-puce cr-col-plus" onClick={() => setOuvert(true)}>+ Ajouter une colonne</button>;
  return (
    <form className="cr-col-nouvelle" onSubmit={creer} onKeyDown={(x) => { if (x.key === 'Escape') fermer(); }}>
      <input aria-label="Nom de la nouvelle colonne" value={nom} maxLength={40} onChange={(x) => setNom(x.target.value)} placeholder="Nom de la colonne" autoFocus />
      <button type="submit" className="ec-btn" disabled={busy || !nom.trim()}>Créer</button>
      <button type="button" className="ec-btn-ghost" onClick={fermer}>Annuler</button>
      {err && <p className="ec-err" role="alert">{err}</p>}
    </form>
  );
}
