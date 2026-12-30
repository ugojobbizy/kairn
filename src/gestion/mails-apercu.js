// Mails fictifs de l'aperçu de développement (/gestion/crm?apercu&cat=mails). Aucune personne réelle.
export function apercuMails() {
  const le = (h) => new Date(Date.now() - h * 36e5).toISOString();
  const m = (id, de, h, texte, objet = null) => ({ id, de, le: le(h), texte, objet });
  const mail = 'Bonjour Jean,\n\nPremier mail fictif, avec une question ?\n\nInes, Kairn';
  const c = [
    { contact: 'a', entreprise: 'Société Exemple', lieu: 'Ville (00)', metiers: ['combles'], classe: 'interesse', a_repondre: true, messages: [m('a1', 'nous', 3, mail, 'isolation Ville'), m('a2', 'lui', 2, 'Bonjour,\nPouvez-vous m’en dire plus ?'), m('a3', 'nous', 1.8, 'Réponse fictive.\n\nInes, Kairn'), m('a4', 'lui', 1, 'C’est combien ?')],
      prospect: { texte: 'C’est [prix] € HT la demande. Phrase fictive.\n\nInes, Kairn', a_savoir: 'Point fictif à savoir avant de cliquer.', erreur: null } },
    { contact: 'b', entreprise: 'Autre Exemple au nom très long pour vérifier la coupure', lieu: 'Ville (00)', metiers: ['pac', 'combles', 'ite'], classe: 'interesse', suivi: 'a_appeler', messages: [m('b1', 'nous', 30, mail, 'isolation Ville'), m('b2', 'lui', 29, 'Oui on a de la place.'), m('b3', 'nous', 28, 'Réponse fictive.\n\nInes, Kairn')] },
    { contact: 'c', entreprise: 'Troisième Exemple', lieu: 'Ville (00)', metiers: ['pac'], classe: 'stop', desinscrit: true, messages: [m('c1', 'nous', 50, mail, 'pompe à chaleur Ville'), m('c2', 'lui', 49, 'Stop')] },
  ];
  return {
    lire: async (id) => {
      const x = c.find((k) => k.contact === id);
      return {
        liste: c.map(({ messages, prospect, ...k }) => ({ ...k, dernier_le: messages.at(-1).le, de: messages.at(-1).de, extrait: messages.at(-1).texte })),
        fil: x ? { contact: id, messages: x.messages, dernier_id: x.messages.at(-1).id, expediteur: 'Ines', amorce: '\n\nInes, Kairn', en_route: x.en_route, prospect: x.prospect || null } : null,
      };
    },
    ecrire: async (id, texte) => { const x = c.find((k) => k.contact === id); x.en_route = texte; x.prospect = null; x.a_repondre = false; return { ok: true }; },
    classer: async (id, suivi) => { c.find((k) => k.contact === id).suivi = suivi; },
  };
}
