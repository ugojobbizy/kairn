import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from './blocks.jsx';
import { CONTACT_EMAIL, WHATSAPP_NUMBER, whatsappUrl } from '../config.js';
import { PhoneReveal } from '../lib/phone.jsx';
import { PRETES } from '../v3/leads/thematiques.js';
import { PRODUITS, prixCourt } from '../v3/produits.js';

// Éléments communs aux pages de la V2 : logo, navigation, pied de page, bouton de réservation.

// Logo « cairn au trait » retourné en tunnel de conversion : la grande pierre en haut, la petite pleine en bas (le lead).
let logoSeq = 0;
export function KairnLogo({ size = 34 }) {
  const [id] = useState(() => `kl-${++logoSeq}`);
  return (
    <svg className="kairn-logo" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#67E8F9" />
          <stop offset="1" stopColor="#818CF8" />
        </linearGradient>
      </defs>
      <rect x="7" y="9.5" width="34" height="9" rx="4.5" fill="none" stroke={`url(#${id})`} strokeWidth="3" />
      <rect x="11.5" y="21.5" width="25" height="8.5" rx="4.25" fill="none" stroke={`url(#${id})`} strokeWidth="3" />
      <rect x="16.5" y="33" width="15" height="8" rx="4" fill={`url(#${id})`} />
    </svg>
  );
}

// Icône d'onglet propre à la V2 (le site V1 garde la sienne).
export function useV2Favicon() {
  useEffect(() => {
    const link = document.querySelector('link[rel="icon"]');
    if (!link) return undefined;
    const prev = link.getAttribute('href');
    link.setAttribute('href', '/favicon.svg?v=4');
    return () => link.setAttribute('href', prev);
  }, []);
}

export function PhoneIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

export function ArrowUpRight({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

// Renvoie vers le module de réservation présent en bas de chaque page (#reserver).
export function BookCta({ children, className = 'btn btn-dark' }) {
  return (
    <a className={className} href="#reserver">
      {children}
      <span className="btn-ico"><ArrowUpRight /></span>
    </a>
  );
}

// Pages de services, partagées par le menu déroulant (ordinateur) et le panneau (téléphone).
const SERVICES = [
  { to: '/generation-de-leads', icon: 'megaphone', t: 'Génération de leads', d: 'Campagnes Meta, suivies jusqu’au devis signé' },
  { to: '/creation-site-internet', icon: 'code', t: 'Création de site internet', d: 'Sites, tunnels et plateformes sur mesure' },
  { to: '/creation-landing-page', icon: 'layout', t: 'Création de landing page', d: 'Une page par offre, pensée pour vos campagnes' },
  { to: '/crm-sur-mesure', icon: 'users', t: 'CRM sur mesure', d: 'Pipeline, attribution des leads, relances' },
];
// Pages « Leads {thématique} » (09/11/2026) : menu « Leads », panneau mobile et pied de page.
const GROUPE_ICO = { renovation: 'bolt', finance: 'chart', services: 'users' };
const LEADS = PRETES.filter((t) => !t.parent).map((t) => {
  const p = t.produit && PRODUITS.find((x) => x.code === t.produit);
  return { to: `/${t.slug}`, icon: GROUPE_ICO[t.groupe], t: t.label, d: p ? `${prixCourt(p)} le contact` : 'Sur devis' };
});
const LINKS = [
  { to: '/realisations', t: 'Réalisations' },
  { to: '/#methode', t: 'Méthode' },
  { to: '/#faq', t: 'Questions' },
];

function WhatsAppIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4 1 2.9.8 3.4.7.5-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z" /></svg>
  );
}

function LockIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 1 1 6 0v3H9z" /></svg>;
}

function Chevron() {
  return <svg className="nav-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>;
}

// Menu déroulant (« Services », « Leads ») : s'ouvre au survol et au clic, se ferme avec Échap ou un clic ailleurs.
function ServicesMenu({ label = 'Services', id = 'nav-services', items = SERVICES, foot }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const timer = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);
  const enter = () => { clearTimeout(timer.current); setOpen(true); };
  const leave = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(false), 160); };
  const active = items.some((x) => x.to === pathname) || (id === 'nav-services' ? pathname === '/agence-bordeaux' : pathname === '/leads');
  return (
    <div className={`nav-drop${open ? ' is-open' : ''}`} ref={ref} onPointerEnter={(e) => e.pointerType === 'mouse' && enter()} onPointerLeave={(e) => e.pointerType === 'mouse' && leave()}>
      <button type="button" className={`nav-drop-btn${active ? ' is-active' : ''}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {label} <Chevron />
      </button>
      <div className="nav-panel" id={id} hidden={!open}>
        <ul className="nav-panel-grid">
          {items.map((x) => (
            <li key={x.to}>
              <Link to={x.to} className={`nav-item${pathname === x.to ? ' is-current' : ''}`} onClick={() => setOpen(false)}>
                <span className="nav-item-ico"><Icon name={x.icon} size={18} /></span>
                <span><b>{x.t}</b><small>{x.d}</small></span>
              </Link>
            </li>
          ))}
        </ul>
        {foot ? (
          <Link to={foot.to} className="nav-panel-foot" onClick={() => setOpen(false)}>
            <span>{foot.text}</span>
            <span className="nav-panel-more">{foot.more} <Icon name="arrow" size={14} stroke={2} /></span>
          </Link>
        ) : (
          <Link to="/agence-bordeaux" className="nav-panel-foot" onClick={() => setOpen(false)}>
            <span>Basés à Bordeaux, <b>projets partout en France</b></span>
            <span className="nav-panel-more">Agence à Bordeaux <Icon name="arrow" size={14} stroke={2} /></span>
          </Link>
        )}
      </div>
    </div>
  );
}

// Panneau plein écran pour téléphone et tablette.
function MobileMenu({ open, onClose, shop }) {
  const { pathname } = useLocation();
  // Accordéons fermés à l'ouverture, sauf la section de la page en cours (Ugo, 24/11/2026 : « sur téléphone le menu est horrible »).
  const [sec, setSec] = useState(null);
  useEffect(() => {
    if (!open) return undefined;
    setSec(LEADS.some((x) => x.to === pathname) || pathname === '/leads' ? 'leads' : SERVICES.some((x) => x.to === pathname) ? 'services' : null);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [open, onClose, pathname]);
  if (!open) return null;
  const links = shop ? LINKS.map((x) => (x.to === '/#methode' ? { to: '/plateforme', t: 'Plateforme' } : x)) : LINKS;
  const court = (t) => { const r = t.replace(/^Leads\s+/i, ''); return r.charAt(0).toUpperCase() + r.slice(1); };
  const Section = ({ k, label, children }) => (
    <li className={`mnav-sec${sec === k ? ' is-open' : ''}`}>
      <button type="button" className="mnav-row" aria-expanded={sec === k} aria-controls={`mnav-${k}`} onClick={() => setSec((v) => (v === k ? null : k))}>
        {label}<Chevron />
      </button>
      <div className="mnav-sub" id={`mnav-${k}`} hidden={sec !== k}>{children}</div>
    </li>
  );
  return (
    <div className="mnav" id="mnav" role="dialog" aria-modal="true" aria-label="Menu">
      <ul className="mnav-main">
        <Section k="leads" label="Leads">
          <ul className="mnav-list">
            {LEADS.map((x) => (
              <li key={x.to}><Link to={x.to} className={pathname === x.to ? 'is-current' : undefined} onClick={onClose}><span>{court(x.t)}</span><small>{x.d.replace(' le contact', '')}</small></Link></li>
            ))}
            <li><Link to="/leads" className="mnav-all" onClick={onClose}>Toutes les thématiques <ArrowUpRight /></Link></li>
          </ul>
        </Section>
        <Section k="services" label="Services">
          <ul className="mnav-list">
            {SERVICES.map((x) => (
              <li key={x.to}><Link to={x.to} className={`is-svc${pathname === x.to ? ' is-current' : ''}`} onClick={onClose}><span>{x.t}</span><small>{x.d}</small></Link></li>
            ))}
          </ul>
        </Section>
        {links.map((x) => <li key={x.to}><Link to={x.to} className="mnav-row" onClick={onClose}>{x.t}</Link></li>)}
        <li><Link to="/agence-bordeaux" className="mnav-row" onClick={onClose}>Agence à Bordeaux</Link></li>
      </ul>
      <div className="mnav-actions">
        {shop ? (
          <>
            <Link to="/commander" className="btn nav-order mnav-cta" onClick={onClose}>Commander des leads</Link>
            <Link to="/espace" className="mnav-btn" onClick={onClose}><LockIcon /> Connexion à l’espace client</Link>
          </>
        ) : (
          <a className="btn btn-dark mnav-cta" href="#reserver" onClick={onClose}>
            Réserver un appel de 30 min
            <span className="btn-ico"><ArrowUpRight /></span>
          </a>
        )}
        <div className="mnav-duo">
          <PhoneReveal className="mnav-btn" label="Téléphone" icon={<PhoneIcon size={16} />} />
          {WHATSAPP_NUMBER && <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="mnav-btn is-wa" onClick={onClose}><WhatsAppIcon size={16} /> WhatsApp</a>}
        </div>
      </div>
    </div>
  );
}

// light : en-tête sombre sur fond blanc dès le haut de page ; shop : boutons Connexion (espace client) et Commander.
export function Nav({ light = false, shop = false }) {
  // Nouvel accueil (shop) : « Plateforme » remplace « Méthode » (Ugo, 29/10/2026).
  const links = shop ? LINKS.map((x) => (x.to === '/#methode' ? { to: '/plateforme', t: 'Plateforme' } : x)) : LINKS;
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const { pathname, hash } = useLocation();
  useEffect(() => { setMenu(false); }, [pathname, hash]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`nav${scrolled || menu ? ' is-scrolled' : ''}${menu ? ' is-menu' : ''}${light ? ' is-light' : ''}`}>
      <div className="wrap">
        <div className="nav-bar">
          <Link to="/" className="brand" aria-label="Kairn, accueil"><KairnLogo /><span className="brand-word">Kairn</span></Link>
          <nav className="nav-links" aria-label="Navigation principale">
            <ServicesMenu label="Leads" id="nav-leads" items={LEADS} foot={{ to: '/leads', text: <>Exclusifs, <b>sans engagement</b></>, more: 'Toutes les thématiques' }} />
            <ServicesMenu />
            {links.map((x) => <Link key={x.to} to={x.to} className={pathname === x.to ? 'is-active' : undefined}>{x.t}</Link>)}
            <PhoneReveal className="nav-tel" label="Téléphone" icon={<PhoneIcon />} />
            {WHATSAPP_NUMBER && (
              <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="nav-wa" aria-label="Contact sur WhatsApp (nouvel onglet)">
                <WhatsAppIcon />
                Contact
              </a>
            )}
          </nav>
          <div className="nav-end">
            {shop ? (
              <>
                <Link to="/espace" className="nav-login"><LockIcon />Connexion</Link>
                <Link to="/commander" className="btn nav-order">Commander</Link>
              </>
            ) : (
              <BookCta><span className="long">Réserver un appel</span><span className="short">Réserver</span></BookCta>
            )}
            <button type="button" className="nav-burger" aria-expanded={menu} aria-controls="mnav" aria-label={menu ? 'Fermer le menu' : 'Ouvrir le menu'} onClick={() => setMenu((m) => !m)}>
              <span /><span />
            </button>
          </div>
        </div>
      </div>
      <MobileMenu open={menu} onClose={closeMenu} shop={shop} />
    </header>
  );
}

// Pied de page refait le 01/12/2026 (Ugo : « c'est pas logique de faire le footer comme ca ») : la colonne Leads
// (13 liens, « Leads » répété, sur deux lignes) est coupée en deux groupes aux libellés courts ; Agence et Services
// réunis ; contact sous la marque ; liens légaux dans la barre du bas.
const footLeads = (groupes) => PRETES.filter((t) => !t.parent && groupes.includes(t.groupe)).map((t) => ({ to: `/${t.slug}`, t: t.court }));
const FOOT_RENO = footLeads(['renovation']);
const FOOT_AUTRES = footLeads(['finance', 'services']);

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="brand"><KairnLogo /><span className="brand-word">Kairn</span></Link>
            <p>Agence de génération de leads : leads exclusifs payés au contact, ou campagnes Meta pilotées. Landing pages et CRM en complément.</p>
            <ul className="footer-actions">
              <li><a href="#reserver">Réserver un appel</a></li>
              {WHATSAPP_NUMBER && (
                <li><a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
              )}
            </ul>
          </div>
          <div>
            <h3>Leads rénovation</h3>
            <ul>
              {FOOT_RENO.map((x) => <li key={x.to}><Link to={x.to}>{x.t}</Link></li>)}
            </ul>
          </div>
          <div>
            <h3>Leads assurance, crédit et services</h3>
            <ul>
              {FOOT_AUTRES.map((x) => <li key={x.to}><Link to={x.to}>{x.t}</Link></li>)}
              <li><Link to="/leads" className="footer-more">Toutes les thématiques</Link></li>
            </ul>
          </div>
          <div>
            <h3>Agence</h3>
            <ul>
              <li><Link to="/generation-de-leads">Génération de leads</Link></li>
              <li><Link to="/plateforme">Plateforme client</Link></li>
              <li><Link to="/realisations">Réalisations</Link></li>
              <li><Link to="/#methode">Méthode</Link></li>
              <li><Link to="/calculateur-cout-par-chantier">Calculateur gratuit</Link></li>
              <li><Link to="/agence-bordeaux">Agence à Bordeaux</Link></li>
            </ul>
          </div>
          <div>
            {/* Création web au second plan (Ugo, 09/11/2026 : « la création web c'est un second plan »). */}
            <h3>En complément</h3>
            <ul>
              <li><Link to="/creation-site-internet">Site internet</Link></li>
              <li><Link to="/creation-landing-page">Landing page</Link></li>
              <li><Link to="/crm-sur-mesure">CRM sur mesure</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-base">
          <span className="footer-legal">
            © {new Date().getFullYear()} Kairn
            <Link to="/mentions-legales">Mentions légales</Link>
            <Link to="/confidentialite">Confidentialité</Link>
            <Link to="/cgv">CGV</Link>
          </span>
          <span className="footer-contact"><PhoneReveal className="footer-tel" label="Afficher le téléphone" /> · <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></span>
        </div>
      </div>
    </footer>
  );
}
