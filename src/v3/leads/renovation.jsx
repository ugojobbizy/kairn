import React from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Nav, Footer, useV2Favicon } from '../../v2/layout.jsx';
import Booking from '../../v2/booking.jsx';
import { AuditHeader } from '../../v2/trust.jsx';
import { Reveal, FaqList } from '../../v2/blocks.jsx';
import { prixHT, prixMin } from '../produits.js';
import { PRETES, produitDe, MINIMUM, dateMaj } from './thematiques.js';
import { Fil, CHOISIR } from './lead-page.jsx';
import { FAQ_RENOV, PRIX_MINI, RENOV_MAJ } from './renovation-data.js';
import '../../v2/v2.css';
import '../v3.css';
import '../police.css';
import './leads.css';

const METIERS = PRETES.filter((t) => t.groupe === 'renovation' && produitDe(t));
const conditions = (p) => {
  if (p.palier) return `à la première commande ou dès ${p.palier.des} contacts, sinon ${prixHT(p.prix)}`;
  if (p.premiere) return `à la première commande, puis ${prixHT(p.prix)}`;
  return 'prix unique';
};
const SIX = CHOISIR(null).map(([q, a], i) => (i === 3 ? [q, 'Chez Kairn, le prix de chaque métier est affiché dans le tableau ci-dessus, publicité comprise.'] : [q, a]));

export default function RenovationPage() {
  useV2Favicon();
  return (
    <MotionConfig reducedMotion="user">
      <div className="v2 v3 font-tight ld">
        <a href="#contenu" className="skip">Aller au contenu</a>
        <Nav light shop />
        <main id="contenu">
          <section className="hero is-light ld-hero">
            <div className="halos" aria-hidden="true"><i className="halo-a" /><i className="halo-b" /></div>
            <div className="aurora-grid" aria-hidden="true" />
            <div className="wrap ld-hero-inner">
              <Fil items={[['Accueil', '/'], ['Leads', '/leads'], ['Rénovation énergétique', null]]} />
              <p className="eyebrow">Kairn Leads · Rénovation énergétique</p>
              <h1>Leads rénovation énergétique <span className="serif grad-text">exclusifs, dès {PRIX_MINI} € HT.</span></h1>
              <p className="hero-lead ld-chapo">Kairn vend des leads exclusifs en rénovation énergétique dès {PRIX_MINI} € HT le contact : pompe à chaleur, isolation, solaire, fenêtres et toiture. Ce sont des particuliers qui ont demandé eux-mêmes à être rappelés. Chaque contact va à une seule entreprise, partout en France, sans abonnement, dès {MINIMUM} contacts.</p>
              <div className="ld-actions">
                <Link to="/commander" className="btn btn-order">Commander des leads</Link>
                <a href="#reserver" className="btn btn-light">Réserver un appel</a>
              </div>
              <p className="ld-maj">Prix et conditions mis à jour le <time dateTime={RENOV_MAJ}>{dateMaj(RENOV_MAJ)}</time>.</p>
            </div>
          </section>

          <section className="band ld-band" id="prix">
            <div className="wrap">
              <Reveal className="sec-head sec-head-left">
                <p className="eyebrow">Prix</p>
                <h2 className="h2">Le prix d’un lead exclusif, <span className="serif grad-text">métier par métier.</span></h2>
                <p>Publicité comprise, même prix dans tous les départements. Vous payez les contacts livrés, rien d’autre.</p>
              </Reveal>
              <table className="ld-prix-t">
                <thead><tr><th scope="col">Métier</th><th scope="col">Prix du contact exclusif</th><th scope="col">Conditions</th></tr></thead>
                <tbody>
                  {METIERS.map((t) => {
                    const p = produitDe(t);
                    return <tr key={t.slug}><th scope="row"><Link to={`/${t.slug}`}>{t.label}</Link></th><td>{prixMin(p) < p.prix ? 'dès ' : ''}{prixHT(prixMin(p))}</td><td>{conditions(p)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="band ld-band" id="recevoir">
            <div className="wrap">
              <Reveal className="sec-head sec-head-left">
                <p className="eyebrow">Ce que vous recevez</p>
                <h2 className="h2">Une demande, une entreprise, <span className="serif grad-text">une preuve.</span></h2>
                <p>Le particulier voit une publicité Facebook ou Instagram dédiée à votre métier, payée par Kairn. Il remplit lui-même le formulaire. Sa demande arrive dans votre espace client avec son nom, son téléphone, son e-mail, son code postal, ses réponses et sa preuve de consentement. Un doublon ou un contact hors de votre zone est remplacé après vérification.</p>
              </Reveal>
              <div className="ld-links">
                {METIERS.map((t) => <Link key={t.slug} to={`/${t.slug}`} className="ld-link"><b>{t.label}</b><span>{t.resume}</span><i>→</i></Link>)}
              </div>
            </div>
          </section>

          <section className="band ld-band" id="choisir">
            <div className="wrap">
              <Reveal className="sec-head sec-head-left">
                <p className="eyebrow">Avant d’acheter</p>
                <h2 className="h2">Comment choisir un fournisseur <span className="serif grad-text">de leads en rénovation énergétique ?</span></h2>
                <p>Six questions à poser à n’importe quel fournisseur, et ce que Kairn y répond.</p>
              </Reveal>
              <ol className="ld-choix">{SIX.map(([q, a], i) => <li key={q}><span className="ld-choix-n">{i + 1}</span><div><h3>{q}</h3><p>{a}</p></div></li>)}</ol>
              <p className="ld-link-line">Pour aller plus loin : <Link to="/blog/acheter-des-leads-renovation-energetique">acheter des leads en rénovation énergétique</Link> et <Link to="/blog/barometre-prix-leads-2026">le baromètre 2026 du prix des leads</Link>.</p>
            </div>
          </section>

          <section className="band has-halos" id="faq">
            <div className="wrap faq-grid">
              <Reveal className="faq-aside">
                <p className="eyebrow">Questions</p>
                <h2 className="h2">Leads rénovation : <span className="serif grad-text">vos questions.</span></h2>
              </Reveal>
              <FaqList items={FAQ_RENOV} />
            </div>
          </section>

          <section className="band band-book" style={{ paddingTop: 0 }}>
            <div className="wrap"><div className="book-card">
              <AuditHeader variant="appel" />
              <Booking title="Audit stratégique" intro={['30 minutes en visio : vos métiers, vos départements, le nombre de contacts qu’il vous faut. Vous repartez avec un prix et une date de démarrage.']} />
            </div></div>
          </section>
        </main>
        <Footer />
        <div className="mob-cta"><Link to="/commander" className="btn btn-order">Commander des leads</Link></div>
      </div>
    </MotionConfig>
  );
}
