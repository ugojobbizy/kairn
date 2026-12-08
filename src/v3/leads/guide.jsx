import React from 'react';
import { Link } from 'react-router-dom';
import { Reveal } from '../../v2/blocks.jsx';
import { GUIDES, EXEMPLE_CALCUL as X } from './guides.js';

const eur = (n) => `${n.toLocaleString('fr-FR').replace(/\u202f/g, ' ')} €`;

// Guide de l'acheteur, pages leads de la rénovation : appel, rentabilité, objections, erreurs (guides.js).
export default function Guide({ slug, mot, prix }) {
  const g = GUIDES[slug];
  if (!g || !prix) return null;
  const total = X.contacts * prix;
  return (
    <section className="band ld-band" id="guide">
      <div className="wrap">
        <Reveal className="sec-head sec-head-left">
          <p className="eyebrow">Le guide</p>
          <h2 className="h2">Comment transformer <span className="serif grad-text">un lead {mot} en chantier ?</span></h2>
          <p>Le contact ouvre la porte, l’appel fait le reste. Voici quoi demander, quoi répondre et comment savoir si vos leads sont rentables.</p>
        </Reveal>
        <h3 className="ld-h3">Les questions à poser au premier appel</h3>
        <ol className="ld-choix">
          {g.appel.map(([q, a], i) => <li key={q}><span className="ld-choix-n">{i + 1}</span><div><h4>{q}</h4><p>{a}</p></div></li>)}
        </ol>
        <div className="ld-guide-cols">
          <div>
            <h3 className="ld-h3">Les objections, et quoi répondre</h3>
            <dl className="ld-guide-dl">{g.objections.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
          </div>
          <div>
            <h3 className="ld-h3">Les erreurs qui font perdre un lead</h3>
            <ul className="ld-guide-ul">{g.erreurs.map((e) => <li key={e}>{e}</li>)}</ul>
            <h3 className="ld-h3">Combien coûte un chantier signé ?</h3>
            <p className="ld-guide-p">Exemple de calcul : {X.contacts} contacts à {prix} € HT coûtent {eur(total)} HT. Si vous en joignez {X.joints}, obtenez {X.rdv} rendez-vous et signez {X.signes} chantiers, chaque chantier vous a coûté {eur(total / X.signes)} HT en leads. Ces taux sont des hypothèses, pas une moyenne ni une promesse : mettez les vôtres dans le <Link to="/calculateur-cout-par-chantier">calculateur gratuit</Link>.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
