import React, { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../espace/db.js';

// Mails du démarchage dans le CRM (Ugo, 29/12/2026) : les installateurs qui ont répondu, toute la conversation, et de quoi écrire.
// Même boîte que le cockpit et Telegram, dans la même base : le Mac d'Ugo recopie Lemlist et envoie les mails.
// Règles et envoi : dépôt kairn-cockpit, db/2026-12-29-boite.sql et CLAUDE.md, « Boîte des réponses ».

export const METIERS_MAIL = { pac: 'Pompe à chaleur', combles: 'Isolation des combles', ite: "Isolation par l'extérieur" };
const CLASSES = { interesse: 'Intéressé', question: 'Pose une question', plus_tard: 'Pas maintenant', stop: 'Stop', absence: 'Absent', autre: 'À lire' };
// Le classement d'Ugo, à la main, une seule couleur par installateur (Ugo, 30/12/2026). Mêmes clés que db/2026-12-30-boite-suivi.sql du dépôt kairn-cockpit.
const SUIVIS = { a_appeler: 'À appeler', appele: 'Appelé', a_relancer: 'À relancer', rdv: 'Rendez-vous pris', sans_suite: 'Sans suite' };
const RAISONS = {
  a_change: 'La conversation a bougé depuis : relisez le dernier message. Rien n’est parti.',
  en_route: 'Un message part déjà vers lui. Attendez une minute.',
  desinscrit: 'Il ne veut plus de mails. Rien n’est parti.',
  texte_a_completer: 'Il reste une case à remplir, comme [prix]. Rien n’est parti.',
  texte_illisible: 'Le texte est vide ou trop long. Rien n’est parti.',
};
const TROU = /\[[^\]]*\]/;
const quand = (iso) => {
  const d = new Date(iso);
  const h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? h : `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}, ${h}`;
};
const nomDe = (c) => c.entreprise || 'Entreprise sans nom';

const vraie = {
  lire: async (contact) => { const { data, error } = await db.rpc('cockpit_boite', { p_contact: contact || null }); if (error) throw error; return data; },
  ecrire: async (contact, texte, apres) => { const { data, error } = await db.rpc('cockpit_boite_ecrire', { p_contact: contact, p_texte: texte, p_apres: apres }); if (error) throw error; return data; },
  classer: async (contact, suivi) => { const { data, error } = await db.rpc('cockpit_boite_classer', { p_contact: contact, p_suivi: suivi }); if (error) throw error; if (!data?.ok) throw new Error('refus'); },
};

// La source et le nombre de réponses en attente, relu chaque minute pour la pastille du menu.
export function useMails(apercu) {
  const [api, setApi] = useState(apercu ? null : vraie);
  const [n, setN] = useState(0);
  useEffect(() => { if (apercu && import.meta.env.DEV) import('./mails-apercu.js').then((m) => setApi(m.apercuMails())); }, [apercu]);
  const compter = useCallback((liste) => setN((liste || []).filter((c) => c.a_repondre).length), []);
  useEffect(() => {
    if (!api) return undefined;
    const relire = () => api.lire(null).then((d) => compter(d.liste)).catch(() => {}); // l'erreur s'affiche dans l'écran Mails
    relire();
    const i = setInterval(() => { if (!document.hidden) relire(); }, 60000);
    return () => clearInterval(i);
  }, [api, compter]);
  return { api, n, compter };
}

const Etiquettes = ({ metiers }) => (
  <span className="cr-pf-puces">{metiers?.length ? metiers.map((m) => <i key={m} className="is-fort">{METIERS_MAIL[m]}</i>) : <i>Métier inconnu</i>}</span>
);

function etatDe(c) {
  if (c.desinscrit || c.classe === 'stop') return ['is-perdu', 'Stop'];
  if (c.en_route) return ['is-rdv', 'Part…'];
  if (c.a_repondre) return ['is-nouveau', 'À répondre'];
  return [c.classe === 'interesse' ? 'is-en_ligne' : '', CLASSES[c.classe] || 'Lu'];
}

// Relire, compléter ou corriger avant d'envoyer. « amorce » : la signature seule ; tant qu'elle est intacte, rien ne part.
function Ecrire({ fil, occupe, onEnvoyer }) {
  const p = fil.prospect;
  const [texte, setTexte] = useState(p?.texte || fil.amorce || '');
  const [prix, setPrix] = useState('');
  const avecPrix = texte.includes('[prix]');
  const final = (prix.trim() ? texte.replaceAll('[prix]', prix.trim()) : texte).trim();
  const pret = final.length > 1 && !TROU.test(final) && final !== (fil.amorce || '').trim();
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (pret && !occupe) onEnvoyer(final); }}>
      {p?.a_savoir && <p className="cr-mail-savoir">{p.a_savoir}</p>}
      {avecPrix && <label className="ec-field"><span>Votre prix, en € HT par demande</span><input inputMode="decimal" autoComplete="off" value={prix} onChange={(e) => setPrix(e.target.value.replace(/[^\d,.]/g, '').slice(0, 7))} /></label>}
      <label className="ec-field"><span>{p?.texte ? 'Votre réponse' : 'Votre message'}{fil.expediteur ? `, depuis la boîte ${fil.expediteur}` : ''}</span><textarea maxLength={3000} value={texte} onChange={(e) => setTexte(e.target.value)} /></label>
      <button type="submit" className="ec-btn" disabled={!pret || occupe}>{avecPrix && !prix.trim() ? 'Mettez votre prix' : 'Envoyer'}</button>
    </form>
  );
}

export function Mails({ mails, contact, ouvrir }) {
  const { api, compter } = mails;
  const [liste, setListe] = useState(null);
  const [fil, setFil] = useState(null);
  const [aRepondre, setARepondre] = useState(false);
  const [metiers, setMetiers] = useState([]);
  const [suivi, setSuivi] = useState(null);
  const [avis, setAvis] = useState(null);
  const [occupe, setOccupe] = useState(false);
  const voulu = useRef(contact);
  const corps = useRef(null);
  voulu.current = contact;

  const charger = useCallback(async () => {
    if (!api) return;
    try {
      const d = await api.lire(contact);
      setListe(d.liste || []); compter(d.liste);
      // Une lecture lente d'une autre conversation ne s'affiche pas ici.
      if (voulu.current === contact) setFil(d.fil || null);
      setAvis((a) => (a?.lecture ? null : a));
    } catch { setAvis({ lecture: true, texte: 'Les mails ne sont pas lisibles pour l’instant. Nouvel essai dans quelques secondes.' }); }
  }, [api, contact, compter]);
  const enRoute = !!fil?.en_route;
  useEffect(() => { setFil(null); setAvis(null); }, [contact]);
  useEffect(() => {
    charger();
    const t = setInterval(() => { if (!document.hidden) charger(); }, enRoute ? 6000 : 20000);
    return () => clearInterval(t);
  }, [charger, enRoute]);
  useEffect(() => { if (corps.current) corps.current.scrollTop = corps.current.scrollHeight; }, [fil?.contact, fil?.dernier_id, enRoute]);

  async function envoyer(texte) {
    setOccupe(true); setAvis(null);
    try {
      const d = await api.ecrire(contact, texte, fil.dernier_id);
      setAvis(d.ok ? { bon: true, texte: 'Votre message part, en une minute environ si votre Mac est allumé.' } : { texte: RAISONS[d.raison] || 'Le clic n’a pas été enregistré. Rien n’est parti.' });
    } catch { setAvis({ texte: 'Impossible de savoir si le clic est passé. Regardez la conversation dans une minute avant de recliquer.' }); }
    await charger();
    setOccupe(false);
  }

  // Recliquer sur la couleur en place l'enlève.
  async function classer(k) {
    const id = contact;
    const voulue = choisi.suivi === k ? null : k;
    setOccupe(true); setAvis(null);
    try {
      await api.classer(id, voulue);
      setListe((l) => (l || []).map((c) => (c.contact === id ? { ...c, suivi: voulue } : c)));
    } catch { if (voulu.current === id) setAvis({ texte: 'Le classement n’a pas été enregistré. Recliquez.' }); }
    setOccupe(false);
  }

  const visibles = (liste || []).filter((c) => (!aRepondre || c.a_repondre) && (!suivi || (suivi === 'a_classer' ? !c.suivi : c.suivi === suivi)) && metiers.every((m) => c.metiers.includes(m)));
  const choisi = (liste || []).find((c) => c.contact === contact);
  const muet = choisi && (choisi.desinscrit || choisi.classe === 'stop');
  const rate = fil && (fil.rate || fil.prospect?.erreur);
  return (
    <>
      <div className="cr-outils" role="group" aria-label="Filtrer">
        <button type="button" aria-pressed={aRepondre} className={`cr-puce is-rappel${aRepondre ? ' is-on' : ''}`} onClick={() => setARepondre(!aRepondre)}>À répondre ({(liste || []).filter((c) => c.a_repondre).length})</button>
        {Object.entries(METIERS_MAIL).map(([k, t]) => <button type="button" key={k} aria-pressed={metiers.includes(k)} className={`cr-puce${metiers.includes(k) ? ' is-on' : ''}`} onClick={() => setMetiers((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]))}>{t}</button>)}
      </div>
      <div className="cr-outils cr-suivis" role="group" aria-label="Filtrer par classement">
        {Object.entries({ a_classer: 'À classer', ...SUIVIS }).map(([k, t]) => <button type="button" key={k} aria-pressed={suivi === k} className={`cr-puce cr-suivi is-${k}${suivi === k ? ' is-on' : ''}`} onClick={() => setSuivi(suivi === k ? null : k)}>{t} ({(liste || []).filter((c) => (k === 'a_classer' ? !c.suivi : c.suivi === k)).length})</button>)}
      </div>
      {metiers.length > 1 && <p className="ec-note">Seulement ceux qui font {metiers.length === 3 ? 'les trois' : 'les deux'}.</p>}
      {avis?.lecture && <p className="ec-err" role="alert">{avis.texte}</p>}
      <div className={`cr-mails${contact ? ' is-ouvert' : ''}`}>
        <ul className="cr-mails-liste" aria-label="Installateurs qui ont répondu">
          {visibles.map((c) => {
            const [classe, t] = etatDe(c);
            return (
              <li key={c.contact} className={c.suivi ? `cr-suivi is-${c.suivi}` : undefined}><button type="button" aria-current={c.contact === contact} onClick={() => ouvrir(c.contact)}>
                <span className="cr-mails-ligne"><b>{nomDe(c)}</b><time dateTime={c.dernier_le}>{quand(c.dernier_le)}</time></span>
                <span className="cr-echange">{c.de === 'nous' ? 'Nous : ' : ''}{c.extrait}</span>
                <Etiquettes metiers={c.metiers} />
                <span className="cr-mails-etats">{c.suivi && <span className="cr-suivi-nom">{SUIVIS[c.suivi]}</span>}<span className={`cr-st ${classe}`}>{t}</span></span>
              </button></li>
            );
          })}
          {liste && !visibles.length && <li className="cr-mails-vide">{liste.length ? 'Personne avec ce filtre.' : 'Aucune réponse pour l’instant.'}</li>}
          {!liste && !avis && <li className="cr-mails-vide">Chargement…</li>}
        </ul>
        <section className="cr-mails-fil" aria-label="Conversation">
          {!contact ? <p className="cr-mails-vide">Choisissez une conversation.</p> : (
            <>
              <header>
                <button type="button" className="ec-link-btn cr-mails-retour" onClick={() => ouvrir(null)}>Toutes les réponses</button>
                {choisi && <><h2>{nomDe(choisi)}</h2><p className="cr-sous">{[choisi.lieu, CLASSES[choisi.classe]].filter(Boolean).join(', ')}</p><Etiquettes metiers={choisi.metiers} />
                  <div className="cr-suivis" role="group" aria-label="Classer cet installateur">
                    {Object.entries(SUIVIS).map(([k, t]) => <button type="button" key={k} disabled={occupe} aria-pressed={choisi.suivi === k} className={`cr-puce cr-suivi is-${k}${choisi.suivi === k ? ' is-on' : ''}`} onClick={() => classer(k)}>{t}</button>)}
                  </div></>}
              </header>
              <div className="cr-mails-corps" ref={corps}>
                {!fil && !avis && <p className="ec-note">Chargement…</p>}
                {fil?.messages.map((m, i) => (
                  <article key={m.id} className={`cr-bulle is-${m.de}`}>
                    <p className="cr-sous">{m.de === 'nous' ? (i === 0 ? 'Nous, 1er mail' : 'Nous') : 'Lui'} <time dateTime={m.le}>{quand(m.le)}</time></p>
                    {i === 0 && m.objet && <p className="cr-bulle-objet">{m.objet}</p>}
                    <p>{m.texte}</p>
                  </article>
                ))}
                {fil?.en_route && <article className="cr-bulle is-nous is-part"><p className="cr-sous">Part dans une minute</p><p>{fil.en_route}</p></article>}
              </div>
              {fil && <footer>
                {avis && !avis.lecture && <p className={avis.bon ? 'ec-ok' : 'ec-err'} role="status">{avis.texte}</p>}
                {rate && <p className="ec-err">Dernier essai raté : {rate}</p>}
                {/* La clé change avec le dernier message : le texte en cours survit aux relectures, pas à une nouvelle réponse. */}
                {muet ? <p className="ec-note">Il ne veut plus de mails : vous ne pouvez plus lui écrire.</p>
                  : !fil.en_route && <Ecrire key={`${fil.contact}:${fil.dernier_id}:${fil.prospect ? 1 : 0}`} fil={fil} occupe={occupe} onEnvoyer={envoyer} />}
              </footer>}
            </>
          )}
        </section>
      </div>
    </>
  );
}
