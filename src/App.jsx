import React, { useState, useEffect, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { compterVisite } from './lib/source.js';
import { lazyPage, RELOAD_KEY } from './lib/lazy-page.js';
import './styles.js';
// Accueil gardé dans le fichier principal : chargé à la demande, il s'affichait plus tard (mesuré le 09/11/2026 :
// LCP mobile 2,3 s → 3,0 s), et c'est la page la plus visitée.
import KairnHomeV3 from './v3/home.jsx';
import SeoManager from './seo-manager.jsx';
import { PRETES } from './v3/leads/thematiques.js';

// Axe toiture (29/12/2026) : page dédiée, partagée avec ses pages par chantier.
const estToiture = (t) => t.code === 'TOITURE';
// Même style maquette 3D, étendu le 29/12/2026 (Ugo) aux pages PAC, ITE, combles, panneaux solaires et fenêtres.
const estMaison = (t) => ['PAC', 'ITE', 'COMBLES', 'PPV', 'MENUISERIE'].includes(t.code);

// Préchargement : le code d'une page part dès que la souris passe sur son lien (ou que le doigt le touche),
// pour qu'elle s'affiche sans attente au clic. Mêmes fichiers que les lazyPage ci-dessous (Vite ne les charge qu'une fois).
const PRECHARGE = [
  ['/commander', () => import('./v3/order.jsx')],
  ['/espace', () => import('./espace/espace.jsx')],
  ['/gestion', () => import('./gestion/gestion.jsx')],
  ['/apporteur', () => import('./apporteur/apporteur.jsx')],
  ['/devenir-apporteur', () => import('./v3/devenir-apporteur.jsx')],
  ['/plateforme', () => import('./v3/plateforme.jsx')],
  ['/realisations', () => import('./v2/realisations-v2.jsx')],
  ['/generation-de-leads', () => import('./v2/lead-gen.jsx')],
  ['/creation-site-internet', () => import('./v2/web-creation.jsx')],
  ['/creation-landing-page', () => import('./v2/landing-creation.jsx')],
  ['/crm-sur-mesure', () => import('./v2/crm-page.jsx')],
  ['/agence-bordeaux', () => import('./v2/bordeaux-page.jsx')],
  ['/blog', () => import('./v2/blog-index.jsx')],
  ['/leads', () => import('./v3/leads/leads-index.jsx')],
  ['/calculateur-cout-par-chantier', () => import('./v3/leads/calculateur.jsx')],
  ...PRETES.map((t) => [`/${t.slug}`, estToiture(t) ? () => import('./v3/leads/toiture.jsx') : estMaison(t) ? () => import('./v3/leads/maison.jsx') : () => import('./v3/leads/lead-page.jsx')]),
];
function usePrechargement() {
  useEffect(() => {
    const fait = new Set();
    const viser = (e) => {
      const a = e.target.closest && e.target.closest('a[href^="/"]');
      if (!a) return;
      const path = a.getAttribute('href').split(/[?#]/)[0];
      const p = PRECHARGE.find(([k]) => path === k || path.startsWith(`${k}/`));
      if (p && !fait.has(p[0])) { fait.add(p[0]); p[1]().catch(() => fait.delete(p[0])); }
    };
    document.addEventListener('pointerover', viser, { passive: true });
    document.addEventListener('touchstart', viser, { passive: true });
    document.addEventListener('focusin', viser);
    // La page a bien démarré : un futur fichier manquant pourra de nouveau provoquer un rechargement.
    const t = setTimeout(() => { try { sessionStorage.removeItem(RELOAD_KEY); } catch { /* stockage bloqué */ } }, 5000);
    return () => { document.removeEventListener('pointerover', viser); document.removeEventListener('touchstart', viser); document.removeEventListener('focusin', viser); clearTimeout(t); };
  }, []);
}

// Barre de chargement fine en haut de l'écran pendant qu'une page arrive (au lieu d'un écran blanc).
function Chargement() {
  return <div className="page-loading" role="progressbar" aria-label="Chargement de la page"><span /></div>;
}

// Pages chargées à la demande : la page d'accueil n'embarque pas le code des autres pages.
const KairnHome = lazyPage(() => import('./home.jsx'));
const KairnHomeV2 = lazyPage(() => import('./v2/home-v2.jsx'));
const OrderPage = lazyPage(() => import('./v3/order.jsx'));
const ClientSpace = lazyPage(() => import('./espace/espace.jsx'));
const Gestion = lazyPage(() => import('./gestion/gestion.jsx'));
const Apporteur = lazyPage(() => import('./apporteur/apporteur.jsx'));
const DevenirApporteur = lazyPage(() => import('./v3/devenir-apporteur.jsx'));
const Plateforme = lazyPage(() => import('./v3/plateforme.jsx'));
const RealisationsPage = lazyPage(() => import('./realisations.jsx'));
const LandingPage = lazyPage(() => import('./landing.jsx'));
const LandingPage2 = lazyPage(() => import('./landing2.jsx'));
const LandingPage3 = lazyPage(() => import('./landing3.jsx'));
const RealisationsV2 = lazyPage(() => import('./v2/realisations-v2.jsx'));
const LeadGenPage = lazyPage(() => import('./v2/lead-gen.jsx'));
const WebCreationPage = lazyPage(() => import('./v2/web-creation.jsx'));
const LandingCreationPage = lazyPage(() => import('./v2/landing-creation.jsx'));
const CrmPage = lazyPage(() => import('./v2/crm-page.jsx'));
const BordeauxPage = lazyPage(() => import('./v2/bordeaux-page.jsx'));
const BlogIndex = lazyPage(() => import('./v2/blog-index.jsx'));
const LeadsIndex = lazyPage(() => import('./v3/leads/leads-index.jsx'));
const LeadPage = lazyPage(() => import('./v3/leads/lead-page.jsx'));
const MaisonPage = lazyPage(() => import('./v3/leads/maison.jsx'));
const ToiturePage = lazyPage(() => import('./v3/leads/toiture.jsx'));
const RenovationPage = lazyPage(() => import('./v3/leads/renovation.jsx'));
const CalculateurPage = lazyPage(() => import('./v3/leads/calculateur.jsx'));
const EmbedCalculateur = lazyPage(() => import('./v3/leads/calculateur.jsx').then((m) => ({ default: m.EmbedCalculateur })));
const PresentationPac = lazyPage(() => import('./v2/presentation-pac.jsx'));
const Onboarding = lazyPage(() => import('./onboarding/onboarding.jsx'));
const OnboardingAdmin = lazyPage(() => import('./onboarding/admin.jsx'));
const ArticlePage = lazyPage(() => import('./v2/article.jsx'));
const MentionsLegales = lazyPage(() => import('./legal.jsx').then((m) => ({ default: m.MentionsLegales })));
const Confidentialite = lazyPage(() => import('./legal.jsx').then((m) => ({ default: m.Confidentialite })));
const CGV = lazyPage(() => import('./legal.jsx').then((m) => ({ default: m.CGV })));
const AdminLoginPage = lazyPage(() => import('./admin/admin-pages.jsx').then((m) => ({ default: m.AdminLoginPage })));
const AdminCRMPage = lazyPage(() => import('./admin/admin-pages.jsx').then((m) => ({ default: m.AdminCRMPage })));

function CompteurVisites() {
  const { pathname } = useLocation();
  useEffect(() => { compterVisite(pathname); }, [pathname]);
  return null;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash);
      if (el) { el.scrollIntoView({ behavior: 'smooth' }); return; }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false,
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isMobile;
}

export function Shell() {
  usePrechargement();
  const isMobile = useIsMobile();
  const variant = isMobile ? 'mobile' : 'desktop';
  return (
    <>
      <ScrollToTop />
      <CompteurVisites />
      <SeoManager />
      <Suspense fallback={<Chargement />}>
      <Routes>
        {/* Mise en ligne du 29/10/2026 (Ugo : « déploie en live tout ») : la V2 devient l'accueil ; l'accueil blanc reste sur /accueil-v1,
            l'ancien accueil sombre sur /landingpage. */}
        <Route path="/" element={<KairnHomeV3 police="tight" />} />
        <Route path="/accueil-v1" element={<KairnHomeV3 />} />
        <Route path="/landingpage" element={<KairnHomeV2 />} />
        <Route path="/commander" element={<OrderPage />} />
        <Route path="/espace/*" element={<ClientSpace />} />
        <Route path="/gestion/*" element={<Gestion />} />
        <Route path="/apporteur/*" element={<Apporteur />} />
        <Route path="/devenir-apporteur" element={<DevenirApporteur />} />
        <Route path="/plateforme" element={<Plateforme />} />
        <Route path="/v1" element={<KairnHome variant={variant} />} />
        <Route path="/realisations" element={<RealisationsV2 />} />
        <Route path="/generation-de-leads" element={<LeadGenPage />} />
        <Route path="/creation-site-internet" element={<WebCreationPage />} />
        <Route path="/creation-landing-page" element={<LandingCreationPage />} />
        <Route path="/crm-sur-mesure" element={<CrmPage />} />
        <Route path="/agence-bordeaux" element={<BordeauxPage />} />
        <Route path="/blog" element={<BlogIndex />} />
        {/* Pages « Leads {thématique} » (SEO et GEO, 09/11/2026) : une par entrée prête de thematiques.js. */}
        <Route path="/leads" element={<LeadsIndex />} />
        <Route path="/leads-renovation-energetique" element={<RenovationPage />} />
        <Route path="/calculateur-cout-par-chantier" element={<CalculateurPage />} />
        <Route path="/embed/calculateur" element={<EmbedCalculateur />} />
        {PRETES.map((t) => <Route key={t.slug} path={`/${t.slug}`} element={estToiture(t) ? <ToiturePage key={t.slug} slug={t.slug} /> : estMaison(t) ? <MaisonPage key={t.slug} slug={t.slug} /> : <LeadPage slug={t.slug} />} />)}
        <Route path="/presentation-pac" element={<PresentationPac />} />
        <Route path="/onboarding/admin" element={<OnboardingAdmin />} />
        <Route path="/onboarding/:token" element={<Onboarding />} />
        <Route path="/blog/:slug" element={<ArticlePage />} />
        <Route path="/v1/realisations" element={<RealisationsPage variant={variant} />} />
        <Route path="/landing" element={<LandingPage variant={variant} />} />
        <Route path="/landing2" element={<LandingPage2 variant={variant} />} />
        <Route path="/v2" element={<Navigate to="/" replace />} />
        <Route path="/v2/realisations" element={<Navigate to="/realisations" replace />} />
        {/* Anciennes pages de la V1, retirées : renvoi vers l'accueil */}
        <Route path="/build" element={<Navigate to="/creation-site-internet" replace />} />
        <Route path="/ads" element={<Navigate to="/generation-de-leads" replace />} />
        <Route path="/contact" element={<Navigate to="/" replace />} />
        <Route path="/landing3" element={<LandingPage3 variant={variant} />} />
        <Route path="/mentions-legales" element={<MentionsLegales />} />
        <Route path="/confidentialite" element={<Confidentialite />} />
        <Route path="/cgv" element={<CGV />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminCRMPage />} />
        <Route path="*" element={<KairnHomeV3 police="tight" />} />
      </Routes>
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
