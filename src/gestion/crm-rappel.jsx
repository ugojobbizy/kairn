import React, { useState } from 'react';
import { aRappeler, titreContact } from './crm-db.js';

// Bouton « À rappeler » (Ugo, 11/12/2026 : « pour que je les voie d'un coup d'œil sur le CRM »).
// Un clic l'allume, un clic l'éteint ; noter « Appelé » ou un RDV l'éteint aussi (crm_noter).
export const IcoTel = () => <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>;
const IcoCloche = () => <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>;

// fait : dans « À faire », le bouton ne sert qu'à sortir la fiche de la liste.
export function BoutonRappel({ c, crm, petit, fait, onErreur }) {
  const [busy, setBusy] = useState(false);
  const oui = aRappeler(c);
  if (c.ne_plus_contacter || (fait && !oui)) return null;
  async function basculer(e) {
    e.stopPropagation();
    setBusy(true);
    const r = await crm.api.rappeler(c.id, !oui);
    await crm.reload();
    setBusy(false);
    if (r.error) { if (onErreur) onErreur(r.error); else window.alert(r.error); }
  }
  return (
    <button type="button" className={`cr-rappel${petit ? ' is-petit' : ''}${oui && !fait ? ' is-on' : ''}`} disabled={busy} aria-pressed={oui} aria-label={fait ? `Rappel fait : ${titreContact(c)}` : petit ? `À rappeler : ${titreContact(c)}` : undefined} title={oui ? 'Cliquez quand c’est fait' : 'Marquer à rappeler'} onClick={basculer}>
      {fait ? 'Fait' : <><IcoCloche />À rappeler</>}
    </button>
  );
}
