import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MINIMUM } from './thematiques.js';

// Pièces communes aux pages leads « maquette 3D » : toiture.jsx (5 pages) et maison.jsx (PAC, ITE, combles, solaire, fenêtres).

export function Riche({ v }) {
  if (typeof v === 'string') return v;
  return v.map((m, i) => (m[1]
    ? <a key={i} href={m[1]} target="_blank" rel="noopener noreferrer">{m[0]}</a>
    : <React.Fragment key={i}>{m[0]}</React.Fragment>));
}

// Maquettes 3D (style choisi par Ugo le 29/12/2026) : rendues par scripts/toiture-3d/scenes.py, sans crédit d'image.
const MAQUETTES = {
  toiture: 'Quatre maisons en maquette : fuite, réfection, démoussage et toit plat, avec des couvreurs au travail',
  fuite: 'Maquette d’une maison au toit troué, un couvreur remet des tuiles',
  refection: 'Maquette d’un toit à moitié refait : tuiles neuves d’un côté, liteaux de l’autre',
  etancheite: 'Maquette d’un toit plat où l’eau stagne, un couvreur déroule la membrane',
  charpente: 'Maquette d’une maison à la charpente ouverte, un charpentier au travail',
  mousse: 'Maquette d’un toit à moitié couvert de mousse, un couvreur le nettoie',
  facade: 'Maquette d’une façade à moitié noircie, avec un échafaudage',
  pac: 'Maquette d’une maison : un technicien raccorde l’unité extérieure d’une pompe à chaleur, l’ancienne chaudière est sortie',
  pacint: 'Maquette d’une maison ouverte : module de pompe à chaleur, ballon et radiateurs à eau dedans, unité dehors',
  ite: 'Maquette d’une maison isolée par l’extérieur : enduit fini, plaques d’isolant en cours de pose, mur nu',
  itemur: 'Maquette d’un mur en coupe : parpaing, isolant chevillé, treillis, enduit',
  combles: 'Maquette d’une maison au toit ouvert : un souffleur isole les combles perdus depuis son camion',
  rampants: 'Maquette de combles aménagés : isolant posé entre les chevrons, plaques de plâtre d’un côté',
  solaire: 'Maquette d’une maison : un installateur attaché pose des panneaux solaires sur le toit',
  solairemaison: 'Maquette d’une maison équipée : panneaux sur le toit, onduleur et borne au mur, voiture en charge',
  fenetres: 'Maquette d’une maison : deux poseurs présentent une fenêtre neuve devant l’ouverture, l’ancienne est déposée',
  fenetremur: 'Maquette d’un mur : ancienne fenêtre en bois à gauche, fenêtre neuve à droite, angles de profil PVC, aluminium et bois sur une table',
};
export const IMAGE = { fuite: 'fuite', refection: 'refection', etancheite: 'etancheite', charpente: 'charpente', demoussage: 'mousse', ravalement: 'facade' };
// Image des pages leads qui ont leur maquette (liens entre pages).
export const VIGNETTE = { 'leads-toiture': 'refection', 'leads-pompe-a-chaleur': 'pac', 'leads-isolation-thermique-exterieur': 'ite', 'leads-isolation-combles': 'combles', 'leads-ravalement-facade': 'facade', 'leads-panneaux-solaires': 'solaire', 'leads-fenetres-menuiserie': 'fenetres' };
const src = (nom, w) => `/v2/toiture/${nom}-${w}.webp`;

export function Maquette({ nom, sizes, tot, vide, classe }) {
  return <img className={classe} src={src(nom, 800)} srcSet={`${src(nom, 400)} 400w, ${src(nom, 800)} 800w, ${src(nom, 1500)} 1500w`} sizes={sizes} width="1500" height={nom === 'toiture' ? 1154 : 1339} alt={vide ? '' : MAQUETTES[nom]} loading={tot ? 'eager' : 'lazy'} fetchpriority={tot ? 'high' : undefined} decoding="async" />;
}

// Haut de page : la maquette, et les demandes (exemples) reliées aux toits.
export function Scene({ alertes, prix, nom, des }) {
  return (
    <div className={`tt-scene is-${nom === 'toiture' ? 'village' : 'maison'}`}>
      <Maquette nom={nom} tot sizes="(max-width: 900px) 100vw, 680px" />
      <div aria-hidden="true">
        {alertes.map(([titre, ville], i) => (
          <div key={titre} className={`tt-alerte is-${i + 1}`}><span>Nouveau contact</span><b>{titre}</b><small>{ville}</small></div>
        ))}
        <p className="tt-prix"><b>{des && <i>dès </i>}{prix} €</b><span>HT le contact</span></p>
      </div>
    </div>
  );
}

export function Fiche({ c }) {
  const f = c.fiche;
  return (
    <figure className="ls-card tt-fiche" aria-label="Exemple de fiche, données fictives">
      <div className="ls-top"><span className="ls-tag">Exemple fictif</span><span className="ls-new">Nouveau</span></div>
      <div className="ls-who"><span className="ls-avatar" aria-hidden="true">{f.init}</span><div><b>{f.nom}</b><span>{f.ville}</span></div></div>
      <dl className="ls-contact">
        <div><dt>Téléphone</dt><dd>06 •• •• •• 27</dd></div>
        <div><dt>E-mail</dt><dd>{f.mail}</dd></div>
      </dl>
      <dl className="ls-grid">{f.reponses.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="ls-foot"><span>Reçu aujourd’hui à 10:42</span><span className="ls-excl">À vous seul</span></div>
    </figure>
  );
}

// Le calcul que fait un artisan : ce que lui coûte un chantier signé. Aucun taux annoncé, c'est lui qui règle.
export function Calcul({ prix, note }) {
  const [n, setN] = useState(MINIMUM);
  const [s, setS] = useState(1);
  const total = n * prix;
  return (
    <div className="tt-calc">
      <div className="tt-calc-r">
        <label htmlFor="tt-n">Contacts achetés <b>{n}</b></label>
        <input id="tt-n" type="range" min={MINIMUM} max="100" step="10" value={n} style={{ '--p': `${((n - MINIMUM) / (100 - MINIMUM)) * 100}%` }} onChange={(e) => setN(Number(e.target.value))} />
        <label htmlFor="tt-s">Chantiers signés <b>{s}</b></label>
        <input id="tt-s" type="range" min="1" max="10" step="1" value={s} style={{ '--p': `${((s - 1) / 9) * 100}%` }} onChange={(e) => setS(Number(e.target.value))} />
        <p className="tt-petit">C’est un calcul, pas une promesse : personne ne peut vous garantir une signature. {note}</p>
      </div>
      <div className="tt-calc-v" aria-live="polite">
        <span>Vous payez {total.toLocaleString('fr-FR')} € HT de contacts</span>
        <b>{Math.round(total / s).toLocaleString('fr-FR')} €</b>
        <span>HT par chantier signé</span>
        <Link to="/calculateur-cout-par-chantier">Le calcul complet, avec votre marge</Link>
      </div>
    </div>
  );
}
