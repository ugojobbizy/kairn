import { lazy } from 'react';

// Une page chargée à la demande dont le fichier a disparu (onglet ouvert avant une mise en ligne : les noms de fichiers
// changent à chaque version) recharge le site une fois, au lieu de rester blanche (Ugo, 30/10/2026 : « parfois je clique
// sur des pages et c'est super long à charger »). Le drapeau évite une boucle si le fichier manque vraiment.
export const RELOAD_KEY = 'kairn-page-reload';
export function lazyPage(load) {
  return lazy(() => load().catch((err) => {
    let deja = false;
    try { deja = sessionStorage.getItem(RELOAD_KEY) === '1'; sessionStorage.setItem(RELOAD_KEY, '1'); } catch { /* stockage bloqué */ }
    if (!deja) { window.location.reload(); return new Promise(() => {}); }
    throw err;
  }));
}
