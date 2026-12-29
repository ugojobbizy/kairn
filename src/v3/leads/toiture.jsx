import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Nav, Footer, useV2Favicon } from '../../v2/layout.jsx';
import Booking from '../../v2/booking.jsx';
import { AuditHeader } from '../../v2/trust.jsx';
import { FaqList } from '../../v2/blocks.jsx';
import { PhoneReveal, CallButton } from '../../lib/phone.jsx';
import { prixHT, prixCourt } from '../produits.js';
import { prixDe, produitDe, parSlug, MINIMUM } from './thematiques.js';
import { TOITURE_PAGES, CHANTIERS, FRANCHISE, DELAI, HUB, chantierDe } from './toiture-data.js';
import { GUIDES } from './guides.js';
import { MIN_DEPARTEMENTS } from '../zone-picker.jsx';
import { POSTS } from '../../blog/generated/index.js';
import { Fil } from './fil.jsx';
import { Check } from './lead-visuals.jsx';
import '../../v2/v2.css';
import '../v3.css';
import '../police.css';
import './leads.css';
import './toiture.css';

// Page toiture et ses pages par chantier (refonte du 29/12/2026). Modèle choisi par Ugo : gros titre de chantier.
// Une seule page pour les cinq adresses : le texte vient de toiture-data.js.

const commander = (code) => `/commander?thematique=TOITURE${code ? `&chantier=${encodeURIComponent(code)}` : ''}`;

function Riche({ v }) {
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
};
const IMAGE = { fuite: 'fuite', refection: 'refection', etancheite: 'etancheite', charpente: 'charpente', demoussage: 'mousse', ravalement: 'facade' };
const src = (nom, w) => `/v2/toiture/${nom}-${w}.webp`;

function Maquette({ nom, sizes, tot, vide }) {
  return <img src={src(nom, 800)} srcSet={`${src(nom, 400)} 400w, ${src(nom, 800)} 800w, ${src(nom, 1500)} 1500w`} sizes={sizes} width="1500" height={nom === 'toiture' ? 1154 : 1339} alt={vide ? '' : MAQUETTES[nom]} loading={tot ? 'eager' : 'lazy'} fetchpriority={tot ? 'high' : undefined} decoding="async" />;
}

// Haut de page : la maquette, et les demandes (exemples) reliées aux toits.
function Scene({ alertes, prix, nom }) {
  return (
    <div className={`tt-scene is-${nom === 'toiture' ? 'village' : 'maison'}`}>
      <Maquette nom={nom} tot sizes="(max-width: 900px) 100vw, 680px" />
      <div aria-hidden="true">
        {alertes.map(([titre, ville], i) => (
          <div key={titre} className={`tt-alerte is-${i + 1}`}><span>Nouveau contact</span><b>{titre}</b><small>{ville}</small></div>
        ))}
        <p className="tt-prix"><b>{prix} €</b><span>HT le contact</span></p>
      </div>
    </div>
  );
}

function Fiche({ c }) {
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

// Les six chantiers : on clique le sien, on voit la fiche. Tous les textes restent dans la page (lus par Google).
function Chantiers() {
  const [actif, setActif] = useState(CHANTIERS[0].id);
  const clavier = (e, i) => {
    const pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!pas) return;
    e.preventDefault();
    const c = CHANTIERS[(i + pas + CHANTIERS.length) % CHANTIERS.length];
    setActif(c.id);
    document.getElementById(`onglet-${c.id}`)?.focus();
  };
  return (
    <div className="tt-ch">
      <div className="tt-onglets" role="tablist" aria-label="Type de chantier">
        {CHANTIERS.map((c, i) => (
          <button key={c.id} type="button" role="tab" id={`onglet-${c.id}`} aria-selected={actif === c.id} aria-controls={`chantier-${c.id}`} tabIndex={actif === c.id ? 0 : -1} onClick={() => setActif(c.id)} onKeyDown={(e) => clavier(e, i)}><Maquette nom={IMAGE[c.id]} vide sizes="180px" /><span>{c.nom}</span></button>
        ))}
      </div>
      {CHANTIERS.map((c) => (
        <div key={c.id} className="tt-panneau" role="tabpanel" id={`chantier-${c.id}`} aria-labelledby={`onglet-${c.id}`} hidden={actif !== c.id}>
          <div className="tt-pan-t">
            <h3>{c.titre}</h3>
            <p>{c.texte}</p>
            <div className="tt-liens">
              <Link to={commander(c.code)} className="btn btn-order">Commander ces contacts</Link>
              {c.slug && <Link to={`/${c.slug}`} className="tt-lien">{parSlug(c.slug).label}</Link>}
            </div>
          </div>
          <div className="tt-pan-v"><Maquette nom={IMAGE[c.id]} sizes="(max-width: 900px) 90vw, 520px" /><Fiche c={c} /></div>
        </div>
      ))}
    </div>
  );
}

// Le calcul que fait un couvreur : ce que lui coûte un chantier signé. Aucun taux annoncé, c'est lui qui règle.
function Calcul({ prix, note }) {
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

// Les trois petits visuels des étapes : ce que le couvreur voit vraiment à chaque moment.
function Apercu({ i, prix }) {
  return (
    <div className="tt-ap" aria-hidden="true">
      {i === 0 && <><i className="on">Fuite</i><i className="on">Réfection</i><i>Charpente</i><i>Démoussage</i><i className="on">27 Eure</i><i className="on">76 Seine-Maritime</i><i className="on">14 Calvados</i></>}
      {i === 1 && <dl><div><dt>{MINIMUM} contacts</dt><dd>{MINIMUM * prix} € HT</dd></div><div><dt>Abonnement</dt><dd>0 €</dd></div><div><dt>Publicité</dt><dd>Comprise</dd></div></dl>}
      {i === 2 && <div className="tt-alerte"><span>Nouveau contact</span><b>Fuite près de la cheminée</b><small>Évreux · 27000</small></div>}
    </div>
  );
}

const ETAPES = [
  ['Vous dites quoi et où', `Vos chantiers, votre zone (${MIN_DEPARTEMENTS} départements au moins, ou une région), le nombre de contacts. On vous rappelle pour caler le tout.`],
  ['Vous réglez par virement', 'Bon de commande, puis virement. Rien ne se renouvelle tout seul, et un contact non livré est remboursé.'],
  ['Vos contacts arrivent', `Premiers contacts sous ${DELAI} après réception du paiement. Un e-mail à chaque contact : rappelez dans l’heure si vous pouvez.`],
];

export default function ToiturePage({ slug }) {
  useV2Favicon();
  const t = { ...parSlug(slug), ...TOITURE_PAGES[slug] };
  const hub = slug === HUB;
  const prix = prixDe(t);
  const ch = chantierDe(slug);
  const href = commander(ch?.code);
  const fil = [['Accueil', '/'], ['Leads', '/leads'], ...(hub ? [] : [['Toiture', `/${HUB}`]]), [t.court, null]];
  const alertes = (ch ? [[ch.alerte, ch.fiche.ville], t.alerte2] : ['fuite', 'demoussage'].map((id) => CHANTIERS.find((c) => c.id === id)).map((c) => [c.alerte, c.fiche.ville]));
  const chiffres = [[`${prix} €`, 'HT le contact'], ['1 seul', 'professionnel : vous'], ['72 h', 'pour le signaler'], [DELAI, 'après paiement']];
  const appel = t.appel || GUIDES[slug].appel;
  const freres = CHANTIERS.filter((c) => c.slug && c.slug !== slug).map((c) => parSlug(c.slug));
  const voisins = [...(hub ? t.proches : t.liens || [])].map(parSlug);
  const articles = POSTS.filter((p) => p.servicePage === `/${slug}` || (!hub && p.servicePage === `/${HUB}`)).slice(0, hub ? 8 : 3);

  return (
    <MotionConfig reducedMotion="user">
      <div className="v2 v3 font-tight ld tt">
        <a href="#contenu" className="skip">Aller au contenu</a>
        <Nav light shop />
        <main id="contenu">
          <section className="hero is-light tt-hero">
            <div className="wrap tt-hero-g">
              <div className="tt-hero-t">
                <Fil items={fil} />
                <h1><span>{t.h1[0]}</span> {t.h1[1]}{t.h1[2] && <> <em>{t.h1[2]}</em></>}</h1>
                <p className="tt-chapo">{t.chapo}</p>
                <div className="tt-actions">
                  <Link to={href} className="btn btn-order">Commander mes contacts</Link>
                  <PhoneReveal className="tt-tel" label="Voir le numéro et appeler" />
                </div>
              </div>
              <Scene alertes={alertes} prix={prix} nom={ch ? IMAGE[ch.id] : 'toiture'} />
            </div>
            <div className="tt-bande"><div className="wrap">
              <dl className="tt-faits">
                <div><dt>{prixHT(prix)}</dt><dd>le contact, publicité comprise</dd></div>
                <div><dt>{MINIMUM} contacts</dt><dd>pour commencer, sans abonnement</dd></div>
                <div><dt>{DELAI}</dt><dd>pour les premiers, après paiement</dd></div>
                <div><dt>1 seul pro</dt><dd>reçoit le contact : vous</dd></div>
              </dl>
            </div></div>
          </section>

          {hub ? (
            <section className="tt-s" id="chantiers">
              <div className="wrap">
                <h2>Quel chantier voulez-vous&nbsp;?</h2>
                <p className="tt-intro">Cliquez sur le vôtre : voilà ce que vous recevez. Vous pouvez en prendre plusieurs dans la même commande, c’est le même prix.</p>
                <Chantiers />
              </div>
            </section>
          ) : (
            <section className="tt-s" id="chantiers">
              <div className="wrap tt-cas">
                <div>
                  <h2>{t.casTitre[0]} {t.casTitre[1]}</h2>
                  <ul>{t.cas.map(([h, d]) => <li key={h}><h3>{h}</h3><p>{d}</p></li>)}</ul>
                  <p className="tt-intro">{t.qualif}</p>
                  <ul className="tt-champs">{t.champs.map(([k, v]) => <li key={k}><Check /><span><b>{k}</b> : {v.charAt(0).toLowerCase() + v.slice(1)}</span></li>)}</ul>
                </div>
                <div>
                  <Fiche c={ch} />
                </div>
              </div>
            </section>
          )}

          <section className="tt-s tt-ciel" id="questions-franches">
            <div className="wrap">
              <h2>Les quatre questions qu’on nous pose au téléphone.</h2>
              <div className="tt-fr">{FRANCHISE.map(([q, a], i) => <div key={q}><h3>{q}</h3><p className="tt-chiffre"><b>{chiffres[i][0]}</b> {chiffres[i][1]}</p><p>{a}</p></div>)}</div>
              <p className="tt-petit">L’exclusivité, le paiement et le remplacement sont écrits dans nos <Link to="/cgv">conditions de vente</Link>.{!hub && <> Vous avez aussi <Link to={`/${HUB}#cadre-legal`}>le droit de les appeler</Link>.</>}</p>
            </div>
          </section>

          <section className="tt-s" id="prix">
            <div className="wrap">
              <h2>Combien vous coûte un chantier signé&nbsp;?</h2>
              <p className="tt-intro">Le prix du contact ne dit pas tout. Bougez les curseurs avec vos chiffres.</p>
              <Calcul prix={prix} note={t.calculNote} />
            </div>
          </section>

          <section className="tt-s tt-serre" id="etapes">
            <div className="wrap">
              <h2>Comment ça se passe.</h2>
              <ol className="tt-etapes">{ETAPES.map(([h, d], i) => <li key={h}><Apercu i={i} prix={prix} /><h3><span>{i + 1}</span>{h}</h3><p>{d}</p></li>)}</ol>
            </div>
          </section>

          <section className="tt-s tt-ciel" id="premier-appel">
            <div className="wrap tt-deux">
              <div>
                <h2>Quoi demander au premier appel.</h2>
                <p className="tt-intro">Un devis pour rien vous coûte plus cher qu’un contact. Ces questions vous disent s’il faut sortir l’échelle.</p>
                <Maquette nom={ch ? IMAGE[ch.id] : 'refection'} vide sizes="(max-width: 900px) 80vw, 440px" />
              </div>
              <ol className="tt-appel">{appel.map(([q, a]) => <li key={q}><h3>«{'\u00a0'}{q.replace(/ \?/g, '\u00a0?')}{'\u00a0'}»</h3><p>{a}</p></li>)}</ol>
            </div>
          </section>

          {t.legal && (
            <section className="tt-s" id="cadre-legal">
              <div className="wrap tt-deux">
                <div>
                  <h2>Vous avez le droit de les appeler.</h2>
                  <p className="tt-intro">Chaque contact arrive avec la preuve de sa demande. Ce résumé n’est pas un avis juridique.</p>
                </div>
                <div className="faq">{t.legal.map(([h, d]) => <details key={h}><summary>{h}<span className="plus" aria-hidden="true">+</span></summary><p><Riche v={d} /></p></details>)}</div>
              </div>
            </section>
          )}

          <section className="tt-s tt-faq" id="faq">
            <div className="wrap tt-deux">
              <h2>Vos autres questions.</h2>
              <FaqList items={t.faq} />
            </div>
          </section>

          <section className="tt-s tt-serre" id="autres">
            <div className="wrap">
              <h2 className="ld-h3">{hub ? 'Par type de chantier' : 'Les autres chantiers'}</h2>
              <div className="ld-links">
                {!hub && <Link to={`/${HUB}`} className="ld-link"><b>Leads toiture</b><span>Tous les chantiers du couvreur</span><i>→</i></Link>}
                {freres.map((p) => <Link key={p.slug} to={`/${p.slug}`} className="ld-link tt-frere"><Maquette nom={IMAGE[chantierDe(p.slug).id]} vide sizes="260px" /><b>{p.label}</b><span>{p.resume}</span><i>→</i></Link>)}
                {voisins.map((p) => <Link key={p.slug} to={`/${p.slug}`} className="ld-link"><b>{p.label}</b><span>{prixCourt(produitDe(p))} le contact</span><i>→</i></Link>)}
                <Link to="/leads" className="ld-link is-all"><b>Toutes les thématiques</b><span>Le catalogue complet</span><i>→</i></Link>
              </div>
              {articles.length > 0 && (
                <>
                  <h2 className="ld-h3 tt-lire">À lire quand on est couvreur</h2>
                  <div className="ld-links">{articles.map((p) => <Link key={p.slug} to={p.path} className="ld-link"><b>{p.title}</b><span>{p.minutes} min de lecture</span><i>→</i></Link>)}</div>
                </>
              )}
            </div>
          </section>

          <section className="band band-book" style={{ paddingTop: 0 }}>
            <div className="wrap">
              <div className="book-card">
                <AuditHeader variant="toiture" />
                <Booking title="On en parle ?" intro={['30 minutes : vos chantiers, vos départements, le nombre de contacts qu’il vous faut. Vous repartez avec une date de démarrage.']} />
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
