// Événements personnalisés Vercel Web Analytics (abonnement Pro). Jamais de donnée personnelle dedans.
import { track } from '@vercel/analytics';

export function suivre(nom, props) {
  try { track(nom, props); } catch { /* analytics absent ou bloqué */ }
}

// Clics sur le téléphone et WhatsApp, partout sur le site, sans toucher chaque bouton.
export function suivreClicsContact() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (href.startsWith('tel:')) suivre('Clic téléphone');
    else if (href.includes('wa.me/')) suivre('Clic WhatsApp');
  }, { capture: true });
}
