import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

// Outils de l'affichage téléphone de l'espace client (15/12/2026, Ugo : « elle doit être pensée pour être utilisée dessus »).
// Même seuil que la barre d'onglets (espace.css). Styles : mobile.css.
const MQ = '(max-width: 860px)';
const abonner = (cb) => { const m = window.matchMedia(MQ); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
export const useMobile = () => useSyncExternalStore(abonner, () => window.matchMedia(MQ).matches, () => false);

// Longue liste affichée par morceaux : la suite arrive avant que le doigt atteigne le bas. Renvoie [éléments, repère à poser en fin de liste].
export function useProgressif(liste, pas = 30) {
  const [n, setN] = useState(pas);
  const repere = useRef(null);
  const reste = liste.length > n;
  useEffect(() => {
    if (!reste || !repere.current) return undefined;
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setN((x) => x + pas); }, { rootMargin: '900px 0px' });
    o.observe(repere.current);
    return () => o.disconnect();
  }, [reste, n, pas]);
  return [reste ? liste.slice(0, n) : liste, reste ? repere : null];
}

// Barre du navigateur blanche (comme l'en-tête) et marges de sécurité de l'iPhone actives, le temps de la visite de l'espace.
export function useCadreTelephone() {
  useEffect(() => {
    const poser = (nom, val) => {
      const m = document.querySelector(`meta[name="${nom}"]`);
      if (!m) return () => {};
      const avant = m.getAttribute('content'); m.setAttribute('content', val);
      return () => m.setAttribute('content', avant);
    };
    const a = poser('theme-color', '#FFFFFF');
    const b = poser('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
    return () => { a(); b(); };
  }, []);
}
