import React from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Nav, Footer, useV2Favicon } from '../../v2/layout.jsx';
import Booking from '../../v2/booking.jsx';
import { AuditHeader } from '../../v2/trust.jsx';
import { FaqList } from '../../v2/blocks.jsx';
import { PhoneReveal, CallButton } from '../../lib/phone.jsx';
import { prixHT, prixMin, prixCourt, palierTexte } from '../produits.js';
import { prixDe, produitDe, commandeHref, parSlug, MINIMUM } from './thematiques.js';
import { CONTENUS } from './contenus.js';
import { GUIDES, EXEMPLE_CALCUL as X } from './guides.js';
import { ETAPES, COMPARE, CHOISIR, COLS, lectures } from './lead-page.jsx';
import { Fil } from './fil.jsx';
import { Check } from './lead-visuals.jsx';
import { Riche, Maquette, VIGNETTE, Scene, Fiche, Calcul } from './maquettes.jsx';
import '../../v2/v2.css';
import '../v3.css';
import '../police.css';
import './leads.css';
import './toiture.css';

// Pages PAC, ITE et combles en maquettes 3D (Ugo, 29/12/2026 : « étends ce style aux pages combles, PAC et ITE »).
// Panneaux solaires et fenêtres ajoutés le même jour (« oui, les deux ») : prix fixe, sans tarif de première commande.
// Design seulement : tous les textes viennent de contenus.js et de lead-page.jsx, les prix de produits.js.
// Les alertes du haut de page sont des exemples.
const VUES = {
  'leads-pompe-a-chaleur': { noms: ['pac', 'pacint'], alertes: [['Chaudière fioul à changer', 'Mérignac · 33700'], ['Maison chauffée au gaz', 'Angers · 49000']] },
  'leads-isolation-thermique-exterieur': { noms: ['ite', 'itemur'], long: true, alertes: [['Murs en brique à isoler', 'Saint-Quentin · 02100'], ['Façade à isoler', 'Dijon · 21000']] },
  'leads-isolation-combles': { noms: ['combles', 'rampants'], alertes: [['Combles perdus à isoler', 'Besançon · 25000'], ['Rampants à isoler', 'Limoges · 87000']] },
  'leads-panneaux-solaires': { noms: ['solaire', 'solairemaison'], long: true, alertes: [['Toit en tuiles, plein sud', 'Montauban · 82000'], ['Facture à réduire', 'Nîmes · 30000']] },
  'leads-fenetres-menuiserie': { noms: ['fenetres', 'fenetremur'], long: true, alertes: [['5 fenêtres à changer', 'Angers · 49000'], ['Simple vitrage', 'Rouen · 76000']] },
};
const ins = (v) => v.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

function Apercu({ i, t, alerte }) {
  return (
    <div className="tt-ap" aria-hidden="true">
      {i === 0 && <><i className="on">{t.court}</i><i className="on">33 Gironde</i><i className="on">47 Lot-et-Garonne</i><i>40 Landes</i></>}
      {i === 1 && <><p>{ins(t.form[0])}</p>{t.form[1].map((o, n) => <i key={o} className={n ? undefined : 'on'}>{o}</i>)}</>}
      {i === 2 && <div className="tt-alerte"><span>Nouveau contact</span><b>{alerte[0]}</b><small>{alerte[1]}</small></div>}
      {i === 3 && <><i className="on">Appelé</i><i className="on">Rendez-vous</i><i>Devis</i><i>Signé</i></>}
    </div>
  );
}

export default function MaisonPage({ slug }) {
  useV2Favicon();
  const t = { ...parSlug(slug), ...CONTENUS[slug] };
  const vue = VUES[slug];
  const produit = produitDe(t);
  const prix = prixDe(t);
  const mini = prixMin(produit);
  const palier = palierTexte(produit);
  // Prix fixe (solaire, fenêtres) ou prix d'appel à la première commande (PAC, ITE, combles).
  const fixe = mini === prix;
  const ensuite = fixe ? '' : `Ensuite, ${prixHT(prix)}${produit.palier ? `, ou ${prixHT(produit.palier.prix)} dès ${produit.palier.des} contacts` : ''}. `;
  const href = commandeHref(t);
  const g = GUIDES[slug];
  const proches = t.proches.map(parSlug).filter((p) => p.pret);
  const franches = [
    ['Combien, et combien au minimum ?', `${mini} €`, fixe ? 'HT le contact' : 'HT le contact, 1re commande', `${ensuite}Le prix est le même dans tous les départements, publicité comprise. Vous payez les contacts livrés, sur bon de commande, par virement. La première commande se fait dès ${MINIMUM} contacts, soit ${MINIMUM * mini} € HT.`],
    ['C’est vraiment que pour moi ?', '1 seul', 'professionnel : vous', t.exclusif],
    ['Et si le contact ne va pas ?', 'Remplacé', 'si doublon ou hors zone', 'Vous le signalez depuis votre espace client. Après vérification, il est remplacé par un nouveau contact. Ce sont les deux seuls cas.'],
    ['Je suis engagé ?', '0 €', 'd’abonnement', `Aucun engagement : vous testez dès ${MINIMUM} contacts et vous arrêtez quand vous voulez.`],
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="v2 v3 font-tight ld tt">
        <a href="#contenu" className="skip">Aller au contenu</a>
        <Nav light shop />
        <main id="contenu">
          <section className="hero is-light tt-hero">
            <div className="wrap tt-hero-g">
              <div className={`tt-hero-t${vue.long ? ' is-long' : ''}`}>
                <Fil items={[['Accueil', '/'], ['Leads', '/leads'], [t.court, null]]} />
                <h1><span>{t.h1[0]}</span> {t.h1[1]}</h1>
                <p className="tt-chapo">{t.chapo}</p>
                <div className="tt-actions">
                  <Link to={href} className="btn btn-order">Commander des leads {t.motCommande}</Link>
                  <PhoneReveal className="tt-tel" label="Voir le numéro et appeler" />
                </div>
              </div>
              <Scene alertes={vue.alertes} prix={mini} des={mini < prix} nom={vue.noms[0]} />
            </div>
            <div className="tt-bande"><div className="wrap">
              <dl className="tt-faits">
                {fixe
                  ? <div><dt>{prixHT(prix)}</dt><dd>le contact, publicité comprise</dd></div>
                  : <div><dt>Dès {prixHT(mini)}</dt><dd>à la 1re commande, puis {prixHT(prix).replace(/ /g, '\u00a0')}</dd></div>}
                <div><dt>{MINIMUM} contacts</dt><dd>pour commencer, sans abonnement</dd></div>
                <div><dt>0 € de pub</dt><dd>c’est Kairn qui la paie</dd></div>
                <div><dt>1 seul pro</dt><dd>reçoit le contact : vous</dd></div>
              </dl>
            </div></div>
          </section>

          <section className="tt-s" id="contenu-lead">
            <div className="wrap tt-cas">
              <div>
                <h2>Ce que contient un lead {t.motTitre}.</h2>
                <p className="tt-chapo">{t.qualif}</p>
                <ul className="tt-champs">
                  <li><Check /><span>Nom, téléphone, e-mail et code postal</span></li>
                  {t.champs.map(([k, v]) => <li key={k}><Check /><span><b>{k}</b> : {/^.[a-zà-ÿ]/.test(v) ? v.charAt(0).toLowerCase() + v.slice(1) : v}</span></li>)}
                  <li><Check /><span>La preuve de consentement : date et heure, texte coché à votre nom, source, mention RGPD</span></li>
                </ul>
                <p className="tt-petit">Les questions se règlent avec vous avant le lancement.</p>
              </div>
              <div><Fiche c={{ fiche: t.exemple }} /></div>
            </div>
          </section>

          <section className="tt-s tt-ciel" id="questions-franches">
            <div className="wrap">
              <h2>Les quatre questions à se poser avant de commander.</h2>
              <div className="tt-fr">{franches.map(([q, n, l, a]) => <div key={q}><h3>{ins(q)}</h3><p className="tt-chiffre"><b>{n}</b> {l}</p><p>{a}</p></div>)}</div>
              <p className="tt-petit">L’exclusivité, le paiement et le remplacement sont écrits dans nos <Link to="/cgv">conditions de vente</Link>.</p>
            </div>
          </section>

          <section className="tt-s" id="en-bref">
            <div className="wrap tt-deux">
              <div>
                <h2>L’essentiel, en bref.</h2>
                <Maquette nom={vue.noms[1]} classe="tt-vue" sizes="(max-width: 900px) 90vw, 460px" />
              </div>
              <dl className="tt-bref">
                {[
                  ['Ce que vous achetez', t.definition],
                  t.bref,
                  ['Livraison', 'Au fil des demandes, chaque jour, dans votre espace client (export Excel ou CSV, alerte e-mail ou mobile).'],
                  ['Zone', 'Partout en France métropolitaine : départements, régions ou zones climatiques, choisis à la commande.'],
                  ['Preuve de consentement', 'Jointe à chaque contact : date et heure de la demande, texte coché qui nomme votre entreprise, publicité et formulaire d’origine, mention RGPD. Conservée 3 ans (décret n° 2026-662).'],
                ].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
            </div>
          </section>

          <section className="tt-s tt-serre" id="prix">
            <div className="wrap">
              <h2>Combien coûte un lead {t.motTitre}&nbsp;?</h2>
              <p className="tt-intro">{t.prixTexte}</p>
              <Calcul prix={mini} note={fixe ? `Calculé à ${prixHT(prix)} le contact.` : `Calculé au prix de la première commande (${prixHT(mini)}). ${ensuite}`} />
            </div>
          </section>

          <section className="tt-s tt-serre" id="production">
            <div className="wrap">
              <h2>De la publicité à votre téléphone.</h2>
              <ol className="tt-etapes tt-e4">{ETAPES(t).map(([h, d], i) => <li key={h}><Apercu i={i} t={t} alerte={vue.alertes[0]} /><h3><span>{i + 1}</span>{h}</h3><p>{d}</p></li>)}</ol>
              <p className="ld-link-line">Votre espace client en détail : <Link to="/plateforme">la plateforme Kairn</Link>.</p>
            </div>
          </section>

          <section className="tt-s tt-ciel" id="premier-appel">
            <div className="wrap">
              <div className="tt-deux">
                <div>
                  <h2>Comment transformer un lead {t.motTitre} en chantier&nbsp;?</h2>
                  <p className="tt-intro">Le contact ouvre la porte, l’appel fait le reste. Voici quoi demander au premier appel.</p>
                  <Maquette nom={vue.noms[0]} vide sizes="(max-width: 900px) 80vw, 440px" />
                </div>
                <ol className="tt-appel">{g.appel.map(([q, a]) => <li key={q}><h3>«{'\u00a0'}{ins(q)}{'\u00a0'}»</h3><p>{a}</p></li>)}</ol>
              </div>
              <div className="tt-obj">
                <div>
                  <h3>Les objections, et quoi répondre</h3>
                  <dl>{g.objections.map(([q, a]) => <div key={q}><dt>{ins(q)}</dt><dd>{a}</dd></div>)}</dl>
                </div>
                <div>
                  <h3>Les erreurs qui font perdre un lead</h3>
                  <ul>{g.erreurs.map((e) => <li key={e}>{e}</li>)}</ul>
                  <p className="tt-petit">Exemple de calcul : {X.contacts} contacts à {prix} € HT coûtent {(X.contacts * prix).toLocaleString('fr-FR')} € HT. Si vous en joignez {X.joints}, obtenez {X.rdv} rendez-vous et signez {X.signes} chantiers, chaque chantier vous a coûté {Math.round((X.contacts * prix) / X.signes).toLocaleString('fr-FR')} € HT en leads. Ces taux sont des hypothèses, pas une moyenne ni une promesse : mettez les vôtres dans le <Link to="/calculateur-cout-par-chantier">calculateur gratuit</Link>.</p>
                </div>
              </div>
            </div>
          </section>

          <section className="tt-s" id="pour-qui">
            <div className="wrap">
              <h2>{t.pourQuiTitre.join(' ')}</h2>
              <div className="ld-who">{t.pourQui.map(([h, d, , tags]) => <div key={h} className="ld-who-card"><h3>{h}</h3><p>{d}</p><ul className="ld-tags">{tags.map((x) => <li key={x}>{x}</li>)}</ul></div>)}</div>
            </div>
          </section>

          <section className="tt-s tt-serre" id="exclusif">
            <div className="wrap">
              <h2>Un lead exclusif, c’est un appel sans concurrent.</h2>
              <div className="ld-scroll">
                <div className="ld-vs" role="table" aria-label="Lead partagé, lead exclusif Kairn ou campagne en propre">
                  <div className="ld-vs-row ld-vs-head" role="row">
                    <div className="ld-vs-k" role="columnheader"><span className="sr-only">Critère</span></div>
                    {COLS.map(([h, s, c]) => <div key={h} className={`ld-vs-c ${c}`} role="columnheader"><b>{h}</b><small>{s}</small></div>)}
                  </div>
                  {COMPARE(prix, palier).map(([k, ...v]) => (
                    <div key={k} className="ld-vs-row" role="row">
                      <div className="ld-vs-k" role="rowheader">{k}</div>
                      {v.map((x, i) => <div key={COLS[i][2]} className={`ld-vs-c ${COLS[i][2]}`} role="cell" data-col={COLS[i][0]}>{i === 1 && <Check />}{x}</div>)}
                    </div>
                  ))}
                  <div className="ld-vs-row ld-vs-foot" role="row">
                    <div className="ld-vs-k" /><div className="ld-vs-c is-a" />
                    <div className="ld-vs-c is-b"><Link to={href} className="btn btn-order">Commander</Link></div>
                    <div className="ld-vs-c is-c"><a href="#reserver" className="btn btn-light">En parler</a></div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="tt-s tt-ciel" id="marche">
            <div className="wrap">
              <h2>{t.marcheTitre.join(' ')}</h2>
              <p className="tt-intro">{t.marcheIntro}</p>
              <div className="ld-stats">{t.marche.map((c) => <div key={c.l} className="ld-stat"><b className={c.v.length > 9 ? 'is-long' : undefined}>{c.v}</b><p>{c.l}</p><small>Source : <a href={c.url} target="_blank" rel="noopener noreferrer">{c.src}</a></small></div>)}</div>
            </div>
          </section>

          <section className="tt-s" id="choisir">
            <div className="wrap">
              <h2>Comment choisir un fournisseur de leads {t.motTitre}&nbsp;?</h2>
              <p className="tt-intro">Six questions à poser à n’importe quel fournisseur avant de payer, et ce que Kairn y répond.</p>
              <ol className="ld-choix">{CHOISIR(prix, palier).map(([q, a], i) => <li key={q}><span className="ld-choix-n">{i + 1}</span><div><h3>{ins(q)}</h3><p>{a}</p></div></li>)}</ol>
            </div>
          </section>

          <section className="tt-s tt-serre" id="cadre-legal">
            <div className="wrap tt-deux">
              <div>
                <h2>Ce que dit la loi sur ces contacts.</h2>
                <p className="tt-intro">Des règles simples, mais qui coûtent cher quand on les ignore. Ce résumé n’est pas un avis juridique.</p>
              </div>
              <div className="faq">{t.legal.map(([h, d]) => <details key={h}><summary>{h}<span className="plus" aria-hidden="true">+</span></summary><p><Riche v={d} /></p></details>)}</div>
            </div>
          </section>

          <section className="tt-s tt-faq" id="faq">
            <div className="wrap tt-deux">
              <h2>Leads {t.motTitre} : vos questions.</h2>
              <FaqList items={t.faq} />
            </div>
          </section>

          <section className="tt-s tt-serre" id="autres">
            <div className="wrap">
              <h2 className="ld-h3">Autres leads</h2>
              <div className="ld-links">
                {proches.filter((p) => VIGNETTE[p.slug]).map((p) => <Link key={p.slug} to={`/${p.slug}`} className="ld-link tt-frere"><Maquette nom={VIGNETTE[p.slug]} vide sizes="260px" /><b>{p.label}</b><span>{prixCourt(produitDe(p))} le contact</span><i>→</i></Link>)}
              </div>
              <div className="ld-links tt-suite">
                {proches.filter((p) => !VIGNETTE[p.slug]).map((p) => <Link key={p.slug} to={`/${p.slug}`} className="ld-link"><b>{p.label}</b><span>{prixCourt(produitDe(p))} le contact</span><i>→</i></Link>)}
                <Link to="/leads-renovation-energetique" className="ld-link"><b>Leads rénovation énergétique</b><span>Tous les prix, métier par métier</span><i>→</i></Link>
                <Link to="/leads" className="ld-link is-all"><b>Toutes les thématiques</b><span>Le catalogue complet</span><i>→</i></Link>
              </div>
              <h2 className="ld-h3 tt-lire">À lire sur le sujet</h2>
              <div className="ld-links">{lectures(t).map((p) => <Link key={p.slug} to={p.path} className="ld-link"><b>{p.title}</b><span>{p.minutes} min de lecture</span><i>→</i></Link>)}</div>
            </div>
          </section>

          <section className="band band-book" style={{ paddingTop: 0 }}>
            <div className="wrap">
              <div className="book-card">
                <AuditHeader variant="appel" />
                <Booking title="Audit stratégique" intro={[`30 minutes en visio : votre métier, vos départements, le nombre de leads ${t.motTitre} qu’il vous faut. Vous repartez avec un prix et une date de démarrage.`]} />
              </div>
            </div>
          </section>
        </main>
        <Footer />
        <div className="mob-cta"><CallButton className="btn mob-call" /><Link to={href} className="btn btn-order">Commander</Link></div>
      </div>
    </MotionConfig>
  );
}
