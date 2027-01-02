import React, { useEffect, useRef, useState } from 'react';
import { METIERS } from './crm-db.js';

// Qualification pendant l'appel (Ugo, 02/01/2027) : des boutons, chaque clic s'enregistre tout seul.
// Colonnes : supabase/2027-01-02-crm-qualification.sql et -prix.sql. Les activités sont les « métiers » de la fiche.
const ACTIVITES = { ITE: 'ITE', PAC: 'PAC', COMBLES: 'ISO', TOITURE: 'Couverture', AUTRE: 'Autre' };
const QUANTITES = [10, 20, 30, 50, 100];
const nom = (k) => ACTIVITES[k] || METIERS[k] || k;
// Un métier déjà noté hors de ces cinq boutons (solaire, fenêtres…) garde le sien.
const choix = (...listes) => [...new Set([...Object.keys(ACTIVITES), ...listes.flat()])];

// Case à écrire : enregistrée après une courte pause, en sortant de la case ou en quittant la fiche.
function Case({ valeur, montre = valeur, lire, enregistrer, ...props }) {
  const [brouillon, setBrouillon] = useState(null);
  const attente = useRef(null);
  const agir = useRef(null);
  agir.current = (t) => { const v = lire(t); if (v !== (valeur ?? null)) enregistrer(v); };
  const vider = () => { if (!attente.current) return; clearTimeout(attente.current.minuteur); const { texte } = attente.current; attente.current = null; agir.current(texte); };
  useEffect(() => vider, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <input {...props} value={brouillon ?? montre ?? ''} onBlur={() => { vider(); setBrouillon(null); }}
    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    onChange={(e) => { const texte = e.target.value; setBrouillon(texte); clearTimeout(attente.current?.minuteur); attente.current = { texte, minuteur: setTimeout(vider, 800) }; }} />;
}
const enNombre = (t) => Number(t.replace(/\D/g, '').slice(0, 6)) || null;
// « 35 », « 35,50 € » ou « 35.5 » ; la base garde deux décimales.
const enPrix = (t) => { const n = parseFloat(t.replace(/\s/g, '').replace(',', '.')); return n >= 0.01 && n < 1e6 ? Math.round(n * 100) / 100 : null; };
const enTexte = (t) => t.trim() || null;

const Puce = ({ on, ...props }) => <button type="button" aria-pressed={on} className={`cr-puce${on ? ' is-on' : ''}`} {...props} />;
function Quantite({ titre, valeur, enregistrer }) {
  return (
    <div className="cr-puces" role="group" aria-label={titre}>
      {QUANTITES.map((n) => <Puce key={n} on={valeur === n} onClick={() => enregistrer(valeur === n ? null : n)}>{n}</Puce>)}
      <Case className="cr-q-nombre" inputMode="numeric" aria-label={`${titre}, autre nombre`} placeholder="Autre nombre" valeur={valeur} montre={QUANTITES.includes(valeur) ? null : valeur} lire={enNombre} enregistrer={enregistrer} />
    </div>
  );
}

export function Qualification({ contact, crm }) {
  const { api, reload } = crm;
  // Clics pas encore relus en base : affichés tout de suite, retirés une fois la fiche rechargée.
  // Dans une ref : deux clics avant le nouvel affichage partent tous les deux du dernier choix.
  const enCours = useRef({});
  const [, afficher] = useState(0);
  const poser = (x) => { enCours.current = x; afficher((n) => n + 1); };
  const actuel = () => ({ ...contact, ...enCours.current });
  const [etat, setEtat] = useState('');
  const [err, setErr] = useState('');
  const file = useRef(Promise.resolve());
  const c = actuel();
  const voulus = c.leads_voulus || {};

  // Un enregistrement après l'autre : deux clics rapides ne peuvent pas arriver en base dans le désordre.
  function enregistrer(f) {
    poser({ ...enCours.current, ...f }); setEtat('Enregistrement…'); setErr('');
    file.current = file.current.then(async () => {
      let r;
      try { r = await api.modifier(contact.id, f); } catch { r = { error: 'Pas enregistré : vérifiez la connexion, puis recommencez.' }; }
      if (r.error) { setErr(r.error); setEtat(''); } else { await reload(); setEtat((x) => (x ? 'Enregistré' : x)); }
      poser(Object.fromEntries(Object.entries(enCours.current).filter(([k, v]) => !(k in f) || f[k] !== v)));
    });
  }
  function activite(k) { const { metiers } = actuel(); enregistrer({ metiers: metiers.includes(k) ? metiers.filter((m) => m !== k) : [...metiers, k] }); }
  function vouloir(k) {
    const { [k]: deja, ...reste } = actuel().leads_voulus || {};
    enregistrer({ leads_voulus: deja === undefined ? { ...reste, [k]: null } : reste });
  }
  const acheter = (v) => enregistrer(c.achete_leads === v ? { achete_leads: null } : { achete_leads: v });

  return (
    <section className="ec-card cr-qualif" aria-label="Qualification">
      <div className="cr-infos-tete"><h2>Qualification</h2><span className="cr-sous" role="status">{etat}</span></div>
      {err && <p className="ec-err" role="alert">{err}</p>}
      <div className="cr-q"><p>Quelles activités fait-il ?</p>
        <div className="cr-puces">{choix(c.metiers).map((k) => <Puce key={k} on={c.metiers.includes(k)} onClick={() => activite(k)}>{nom(k)}</Puce>)}</div>
        {c.metiers.includes('AUTRE') && <Case className="cr-q-texte" aria-label="Autre activité" placeholder="Laquelle ?" valeur={c.metier_autre} lire={enTexte} enregistrer={(v) => enregistrer({ metier_autre: v })} />}
      </div>
      <div className="cr-q"><p>Achète-t-il déjà des leads ?</p>
        <div className="cr-puces"><Puce on={c.achete_leads === true} onClick={() => acheter(true)}>Oui</Puce><Puce on={c.achete_leads === false} onClick={() => acheter(false)}>Non</Puce></div>
      </div>
      {c.achete_leads && <div className="cr-q"><p>Combien en prend-il par mois ?</p>
        <Quantite titre="Leads achetés par mois" valeur={c.leads_actuels_mois} enregistrer={(v) => enregistrer({ leads_actuels_mois: v })} />
      </div>}
      {c.achete_leads && <div className="cr-q cr-q-deux">
        <label><span>À quel prix le lead ?</span><Case inputMode="decimal" placeholder="Prix en €" valeur={c.prix_lead_actuel} montre={c.prix_lead_actuel == null ? null : `${String(c.prix_lead_actuel).replace('.', ',')} €`} lire={enPrix} enregistrer={(v) => enregistrer({ prix_lead_actuel: v })} /></label>
        <label><span>Chez qui ?</span><Case placeholder="Fournisseur" valeur={c.fournisseur_leads} lire={enTexte} enregistrer={(v) => enregistrer({ fournisseur_leads: v })} /></label>
      </div>}
      <div className="cr-q"><p>Quels leads veut-il ?</p>
        <div className="cr-puces">{choix(c.metiers, Object.keys(voulus)).map((k) => <Puce key={k} on={k in voulus} onClick={() => vouloir(k)}>{nom(k)}</Puce>)}</div>
        {'AUTRE' in voulus && <Case className="cr-q-texte" aria-label="Autres leads voulus" placeholder="Lesquels ?" valeur={c.leads_voulus_autre} lire={enTexte} enregistrer={(v) => enregistrer({ leads_voulus_autre: v })} />}
      </div>
      {Object.keys(voulus).length > 0 && <div className="cr-q"><p>Combien par mois ?</p>
        {choix(c.metiers, Object.keys(voulus)).filter((k) => k in voulus).map((k) => <div className="cr-q-ligne" key={k}><b>{nom(k)}</b><Quantite titre={`Leads ${nom(k)} voulus par mois`} valeur={voulus[k]} enregistrer={(v) => enregistrer({ leads_voulus: { ...actuel().leads_voulus, [k]: v } })} /></div>)}
      </div>}
    </section>
  );
}
