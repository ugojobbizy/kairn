import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { db, dateHeure } from '../espace/db.js';
import { ARTICLES_CLIENT, ARTICLES_APPORTEUR } from './articles.js';
import { CATEGORIES } from './categories.js';
import './bulle.css';

// Bulle unique des espaces client et apporteur (Ugo, 11/12/2026, capture d'un widget à trois onglets) : Accueil, Messages, Aide.
// Elle remplace l'ancienne bulle de tickets et le bouton « ? ». Une conversation = un ticket (tables tickets et ticket_messages).
// Tous les messages passent par /api/notif (type « bot », api/_bot.js) : l'assistant répond, ou Kairn est prévenu sur Telegram.
const PLACEHOLDERS = { question: 'Votre question', bug: 'Ce qui s’est passé, et sur quelle page', erreur: 'Ex. un contact en double, un montant faux', suggestion: 'Ce qui vous ferait gagner du temps' };
const EXEMPLES = {
  client: ['Où en est ma commande ?', 'Comment signaler un doublon ?', 'Comment exporter mes contacts ?'],
  apporteur: ['Quand ma commission est-elle payée ?', 'Comment déclarer une entreprise ?', 'Combien ai-je à facturer ?'],
};
const ERREURS = { trop_de_messages: 'Beaucoup de messages aujourd’hui : réessayez demain, ou écrivez à contact@kairnagency.com.', ferme: 'Conversation fermée. Ouvrez-en une nouvelle.', forbidden: 'Votre espace n’est pas actif : écrivez à contact@kairnagency.com.' };

const Svg = ({ children, size = 22 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const I = {
  accueil: <><path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" /><path d="M9.5 20.5V14h5v6.5" /></>,
  messages: <><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /><path d="M8.5 11h7M8.5 14h4" /></>,
  aide: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2.9-1.2 1.8" /><path d="M12 16.8v.1" /></>,
  croix: <path d="M6 6l12 12M18 6L6 18" />,
  bas: <path d="M6 9l6 6 6-6" />,
  retour: <path d="M15 5l-7 7 7 7" />,
  suite: <path d="M9 5l7 7-7 7" />,
  envoyer: <><path d="M12 19V5" /><path d="M6 11l6-6 6 6" /></>,
};

const sansAccents = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const texteArticle = (a) => sansAccents([a.titre, a.resume, ...a.corps.flatMap(([, v]) => v)].join(' '));
function Corps({ blocs }) {
  return blocs.map(([t, v], i) => {
    if (t === 'p') return <p key={i}>{v}</p>;
    if (t === 'h') return <h4 key={i}>{v}</h4>;
    if (t === 'tip') return <p key={i} className="bl-tip">{v}</p>;
    const L = t === 'ol' ? 'ol' : 'ul';
    return <L key={i}>{v.map((x) => <li key={x}>{x}</li>)}</L>;
  });
}
const nonLu = (t) => t.statut === 'ouvert' && t.repondu_le && (!t.vu_client_le || t.repondu_le > t.vu_client_le);

export default function Bulle({ session, prenom, espace, apercu }) {
  const articles = espace === 'apporteur' ? ARTICLES_APPORTEUR : ARTICLES_CLIENT;
  const uid = session.user.id;
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('accueil');
  const [tickets, setTickets] = useState([]);
  const [cur, setCur] = useState(null); // id de la conversation ouverte, ou 'new'
  const [msgs, setMsgs] = useState([]);
  const [art, setArt] = useState(null);
  const [q, setQ] = useState('');
  const [texte, setTexte] = useState('');
  const [categorie, setCategorie] = useState('question');
  const [urgent, setUrgent] = useState(false);
  const [attente, setAttente] = useState(false);
  const [error, setError] = useState('');
  const fin = useRef(null);
  const curRef = useRef(null);
  curRef.current = cur;

  const load = useCallback(async () => {
    if (apercu) return;
    const { data } = await db.from('tickets').select('*').eq('client_id', uid).order('maj_le', { ascending: false }).limit(50);
    if (data) setTickets(data);
  }, [uid, apercu]);
  const loadMsgs = useCallback(async (id) => {
    if (apercu) return;
    const { data } = await db.from('ticket_messages').select('*').eq('ticket_id', id).order('created_at');
    if (data && curRef.current === id) setMsgs(data);
    await db.rpc('ticket_vu', { p_ticket: id });
  }, [apercu]);
  // Ouverte : toutes les 15 s. Fermée : toutes les 60 s, pour la pastille.
  useEffect(() => {
    load();
    const i = setInterval(async () => {
      if (document.hidden) return;
      if (open && tab === 'messages' && cur && cur !== 'new' && !attente) await loadMsgs(cur);
      load();
    }, open ? 15000 : 60000);
    return () => clearInterval(i);
  }, [open, tab, cur, attente, load, loadMsgs]);
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }); }, [msgs, attente]);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);

  const nonLus = tickets.filter(nonLu).length;
  const ticket = tickets.find((t) => t.id === cur);
  const ici = useMemo(() => {
    const p = loc.pathname.replace(/\/$/, '');
    const de = articles.filter((x) => x.route && (x.exact ? p === x.route || p === '/espace/demo' : p.startsWith(x.route)));
    return [...de, ...articles.filter((x) => !de.includes(x))].slice(0, 3);
  }, [loc.pathname, articles]);
  const trouves = useMemo(() => { const s = sansAccents(q.trim()); return s ? articles.filter((a) => texteArticle(a).includes(s)) : articles; }, [q, articles]);

  function aller(t) { setTab(t); setCur(null); setArt(null); setError(''); }
  function nouvelle(message = '') { setTab('messages'); setCur('new'); setMsgs([]); setTexte(message); setCategorie('question'); setUrgent(false); setError(''); }
  async function ouvrir(t) {
    setTab('messages'); setCur(t.id); setMsgs([]); setTexte(''); setError('');
    curRef.current = t.id;
    await loadMsgs(t.id);
    load();
  }
  async function appeler(corps) {
    const { data } = await db.auth.getSession();
    const r = await fetch('/api/notif', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` }, body: JSON.stringify({ type: 'bot', espace, ...corps }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok || !j.ticket) throw new Error(j.error || 'reseau');
    return j;
  }
  async function envoyer(e) {
    e?.preventDefault();
    const t = texte.trim();
    if (!t || attente) return;
    const depart = cur;
    setError(''); setAttente(true); setTexte('');
    setMsgs((m) => [...m, { id: `local-${Date.now()}`, texte: t, de_kairn: false, created_at: new Date().toISOString() }]);
    if (apercu) {
      setTimeout(() => {
        setAttente(false);
        setMsgs((m) => [...m, { id: `demo-${Date.now()}`, texte: 'Démo : rien n’est envoyé. Dans votre espace, la réponse à votre question arrive ici même.', de_kairn: true, bot: true, created_at: new Date().toISOString() }]);
      }, 900);
      return;
    }
    try {
      const j = await appeler(depart === 'new' ? { texte: t, categorie, urgent } : { texte: t, ticket: depart });
      await load();
      // La personne a pu ouvrir une autre conversation pendant l'attente : on ne la déplace pas.
      if (curRef.current === depart) { setCur(j.ticket); curRef.current = j.ticket; await loadMsgs(j.ticket); }
    } catch (err) {
      if (curRef.current === depart) {
        setTexte(t);
        setMsgs((m) => m.filter((x) => !String(x.id).startsWith('local-')));
        setError(ERREURS[err.message] || 'Le message n’est pas parti. Réessayez.');
        if (depart !== 'new') loadMsgs(depart);
      }
    } finally { setAttente(false); }
  }
  async function parler() {
    setError(''); setAttente(true);
    try { await appeler({ ticket: cur, action: 'transmettre' }); await load(); await loadMsgs(cur); } catch (err) { setError(ERREURS[err.message] || 'Réessayez dans un instant.'); } finally { setAttente(false); }
  }

  const a = art && articles.find((x) => x.id === art);
  const detail = (tab === 'messages' && cur) || (tab === 'aide' && a);
  const titre = tab === 'messages' ? (cur === 'new' ? 'Nouveau message' : cur ? ticket?.sujet || 'Conversation' : 'Messages') : tab === 'aide' ? 'Aide' : 'Accueil';
  const Articles = ({ liste }) => <ul className="bl-list">{liste.map((x) => <li key={x.id}><button type="button" onClick={() => { setTab('aide'); setArt(x.id); }}><span><b>{x.titre}</b><small>{x.resume}</small></span><Svg size={16}>{I.suite}</Svg></button></li>)}</ul>;

  return (
    <>
      <button type="button" className="bl-fab" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Fermer les messages' : `Messages et aide${nonLus ? `, ${nonLus} non lu${nonLus > 1 ? 's' : ''}` : ''}`} aria-expanded={open}>
        <Svg size={25}>{open ? I.bas : I.messages}</Svg>
        {!open && nonLus > 0 && <b>{nonLus}</b>}
      </button>
      {open && (
        <section className="bl-panel" role="dialog" aria-label="Messages et aide">
          <header className="bl-head">
            {detail ? <button type="button" className="bl-ico" onClick={() => { setCur(null); setArt(null); setError(''); load(); }} aria-label="Retour"><Svg size={20}>{I.retour}</Svg></button> : <i />}
            <b>{titre}</b>
            <button type="button" className="bl-ico" onClick={() => setOpen(false)} aria-label="Fermer"><Svg size={20}>{I.croix}</Svg></button>
          </header>

          {tab === 'accueil' && (
            <div className="bl-body">
              <h2 className="bl-hello">Bonjour{prenom ? ` ${prenom}` : ''}.<br />Une question ?</h2>
              <button type="button" className="bl-main" onClick={() => nouvelle()}><span><b>Écrire un message</b><small>La réponse arrive ici même</small></span><Svg size={20}>{I.suite}</Svg></button>
              <div className="bl-ex">{EXEMPLES[espace].map((x) => <button type="button" key={x} onClick={() => nouvelle(x)}>{x}</button>)}</div>
              <p className="bl-titre">Pour cet écran</p>
              <Articles liste={ici} />
            </div>
          )}

          {tab === 'messages' && !cur && (
            <div className={`bl-body${tickets.length ? '' : ' is-vide'}`}>
              {tickets.length === 0 ? <div className="bl-vide"><Svg size={34}>{I.messages}</Svg><b>Aucune conversation</b><p>Vos conversations avec Kairn s’afficheront ici.</p></div> : (
                <ul className="bl-list">{tickets.map((t) => (
                  <li key={t.id}><button type="button" onClick={() => ouvrir(t)}>
                    <span><b>{t.sujet}</b><small>{nonLu(t) ? <em>Nouvelle réponse</em> : t.statut === 'ferme' ? 'Fermée' : t.repondu_le && t.repondu_le >= (t.dernier_client_le || '') ? 'Répondu' : 'Transmis à Kairn'} · {dateHeure(t.maj_le)}</small></span>
                    {nonLu(t) ? <i className="bl-dot" /> : <Svg size={16}>{I.suite}</Svg>}
                  </button></li>
                ))}</ul>
              )}
              <button type="button" className="bl-cta" onClick={() => nouvelle()}>Écrire un message</button>
            </div>
          )}

          {tab === 'messages' && cur && (
            <>
              <div className="bl-body bl-fil" aria-live="polite">
                {cur === 'new' && !msgs.length && (
                  <div className="bl-type">
                    <p>C’est à propos de quoi ?</p>
                    <div role="radiogroup" aria-label="Type de demande">{Object.entries(CATEGORIES).map(([k, t]) => <button type="button" role="radio" aria-checked={categorie === k} key={k} onClick={() => setCategorie(k)}>{t}</button>)}</div>
                    <label><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />Urgent : prévenir Kairn tout de suite</label>
                  </div>
                )}
                {msgs.map((m) => (
                  <div key={m.id} className={`bl-msg${m.de_kairn ? ' is-kairn' : ''}`}>
                    <p>{m.texte}</p>
                    <span>{m.bot ? 'Réponse automatique' : m.de_kairn ? 'Kairn' : 'Vous'} · {dateHeure(m.created_at)}</span>
                  </div>
                ))}
                {attente && <div className="bl-msg is-kairn bl-ecrit" aria-label="Réponse en cours"><i /><i /><i /></div>}
                {!attente && ticket?.statut === 'ouvert' && !ticket.bot && msgs.length > 0 && !msgs[msgs.length - 1].de_kairn && <p className="bl-etat">Transmis à Kairn. La réponse arrivera ici.</p>}
                {!attente && ticket?.bot && msgs.some((m) => m.bot) && <button type="button" className="bl-humain" onClick={parler}>Parler à Kairn</button>}
                <div ref={fin} />
              </div>
              {error && <p className="bl-err" role="alert">{error}</p>}
              {ticket?.statut === 'ferme' ? <button type="button" className="bl-cta is-bas" onClick={() => nouvelle()}>Conversation fermée. En ouvrir une autre</button> : (
                <form className="bl-saisie" onSubmit={envoyer}>
                  <textarea rows={2} value={texte} onChange={(e) => setTexte(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) envoyer(e); }} maxLength={4000} placeholder={cur === 'new' ? PLACEHOLDERS[categorie] : 'Votre message'} aria-label="Votre message" autoFocus />
                  <button type="submit" disabled={attente || !texte.trim()} aria-label="Envoyer"><Svg size={19}>{I.envoyer}</Svg></button>
                </form>
              )}
            </>
          )}

          {tab === 'aide' && (a ? <article className="bl-body bl-art"><h3>{a.titre}</h3><Corps blocs={a.corps} /></article> : (
            <div className="bl-body">
              <input className="bl-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher dans l’aide" aria-label="Rechercher dans l’aide" />
              {trouves.length ? <Articles liste={trouves} /> : <p className="bl-etat">Rien trouvé sur « {q.trim()} ».</p>}
              <button type="button" className="bl-cta" onClick={() => nouvelle(trouves.length ? '' : q.trim())}>Écrire un message</button>
            </div>
          ))}

          {!(tab === 'messages' && cur) && (
            <nav className="bl-tabs" aria-label="Messages et aide">
              {[['accueil', 'Accueil'], ['messages', 'Messages'], ['aide', 'Aide']].map(([k, t]) => (
                <button type="button" key={k} className={tab === k ? 'is-on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => aller(k)}><Svg>{I[k]}</Svg>{t}{k === 'messages' && nonLus > 0 && <i className="bl-dot" />}</button>
              ))}
            </nav>
          )}
        </section>
      )}
    </>
  );
}
