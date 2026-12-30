import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { db, THEMES, euro, dateFr, dateHeure, errMsg, appareilHeaders } from '../espace/db.js';
import { telFr } from './crm-db.js';
import { STATUTS_COMMISSION, CLASSE_COMMISSION } from '../apporteur/statuts.js';
import { libelleForme, ibanLisible, manquesKairn, siretValide, VERSION_CONTRAT } from '../apporteur/contrat.js';
import { telechargerReleve } from '../apporteur/telecharger.js';

// Apporteurs d'affaires dans Kairn Admin (Ugo, 13/11/2026). Candidatures (/devenir-apporteur) à valider : Valider crée le
// compte et envoie l'e-mail d'accès (api/apporteur.js, action ouvrir). Fiche apporteur : clients tagués et lignes de commission,
// une par bon de commande (fonction admin_commissions). « Marquer versée » fige montant, leads et taux
// (admin_verser_commission), seulement sur une ligne « À payer » : commande terminée, réglée, sans litige en attente.
// Le tag d'un client (apporteur, commission par lead, date de début) se pose sur la fiche client (TagApporteur ci-dessous).

const STATUTS = { candidature: 'Candidature', actif: 'Actif', refuse: 'Refusé', suspendu: 'Suspendu' };
const CLASSE = { candidature: 'is-en_attente', actif: 'is-ouverte', refuse: 'is-refusee', suspendu: 'is-terminee' };

function Head({ title, sub, children }) {
  return <header className="ec-head ec-head-row"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children}</header>;
}

// Aperçu de développement (/gestion/apporteurs?apercu) : fausses données, rien n'est lu en base.
function apercuApporteurs() {
  const j = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const id = 'apercu-jules';
  return {
    apporteurs: [{ id, user_id: 'u', statut: 'actif', prenom: 'Jules', nom: 'Martin', societe: 'JM Conseil', raison_sociale: 'JM Conseil', forme: 'sasu', siret: '55203253400703', adresse: '12 rue des Lilas', code_postal: '33000', ville: 'Bordeaux', email: 'jules@exemple.fr', tva_regime: 'assujetti', tva_numero: 'FR40552032534', contrat_signe_le: j(30), contrat_version: 'v0', created_at: j(40) }],
    lignes: [
      { commande_id: '1', apporteur_id: id, client_id: 'c1', societe: 'ED Habitat', bdc_numero: 'BDC-2026-00012', approuve_le: j(5), leads: 50, taux: 60, montant: 3000, statut: 'en_cours', raison: 'En attente du règlement du client' },
      { commande_id: '2', apporteur_id: id, client_id: 'c1', societe: 'ED Habitat', bdc_numero: 'BDC-2026-00009', approuve_le: j(20), leads: 50, taux: 60, montant: 3000, statut: 'versee', verse_le: j(10) },
    ],
    prospects: [
      { id: 'p1', apporteur_id: id, societe: 'Exemple Isolation', ville: 'Bordeaux', contact: 'Paul D., gérant', telephone: '06 00 00 00 00', note: 'Fait de l’ITE, 3 équipes', declare_le: j(1), statut: 'declare' },
      { id: 'p2', apporteur_id: id, societe: 'Atlantique Combles', siret: '55203253400703', ville: 'Pessac', departement: '33', declare_le: j(0), statut: 'declare', onb_statut: 'a_valider', onb_le: j(0), onb: { prenom: 'Sophie', nom: 'Durand', email: 'sophie@exemple.fr', telephone: '0600000003', thematiques: ['COMBLES', 'ITE'], departements: '33, 40', volume: '20 à 50 par mois', message: 'Équipe de 6, achète déjà des leads ailleurs.' } },
    ],
  };
}

export function useApporteurs(apercu) {
  const [d, setD] = useState({ apporteurs: null, lignes: null, prospects: null, error: '' });
  const load = useCallback(async () => {
    if (apercu) { setD({ ...apercuApporteurs(), error: '' }); return; }
    const [a, l, p] = await Promise.all([
      db.from('apporteurs').select('*').order('created_at', { ascending: false }),
      db.rpc('admin_commissions'),
      // Les « pistes » du CRM de l'apporteur (non déclarées) ne concernent pas Kairn (09/12/2026).
      db.from('apporteur_prospects').select('*').neq('statut', 'piste').order('declare_le', { ascending: true }),
    ]);
    setD({ apporteurs: a.data || [], lignes: l.data || [], prospects: p.data || [], error: a.error || l.error || p.error ? 'Apporteurs illisibles (migration non appliquée ?).' : '' });
  }, [apercu]);
  useEffect(() => { load(); }, [load]);
  return { ...d, reload: load };
}

function totaux(lignes) {
  const t = { en_cours: 0, a_payer: 0, versee: 0, leads: 0 };
  for (const l of lignes) { t[l.statut] += Number(l.montant || 0); t.leads += l.leads || 0; }
  return t;
}

const nomAp = (x) => (x ? [x.prenom, x.nom].filter(Boolean).join(' ') : '·');
const annee = (d) => (d ? new Date(d).getFullYear() : null);

// Contrat, art. 2 : attestation de vigilance URSSAF dès 5 000 € HT sur l'année, renouvelée tous les six mois.
export const SEUIL_URSSAF = 5000;
function urssafAFaire(x, lignes) {
  const an = new Date().getFullYear();
  const total = lignes.filter((l) => l.apporteur_id === x.id && annee(l.approuve_le) === an).reduce((s, l) => s + Number(l.montant || 0), 0);
  const recue = x.urssaf_attestation_le ? new Date(x.urssaf_attestation_le) : null;
  const perimee = !recue || Date.now() - recue.getTime() > 182 * 864e5;
  return total >= SEUIL_URSSAF && perimee ? total : 0;
}

// DAS2 : commissions versées dans l'année à un même bénéficiaire au-delà de 1 200 € (seuil et règles à confirmer avec
// le comptable avant la déclaration). Export CSV (séparateur point-virgule, lisible par Excel).
const SEUIL_DAS2 = 1200;
function exportDas2(apporteurs, lignes, an) {
  const lignesCsv = [['Bénéficiaire', 'Forme', 'SIRET', 'Adresse', 'Code postal', 'Ville', 'Régime TVA', 'Commissions versées HT', 'TVA (20 %)', 'Commissions versées TTC', 'Au-delà de 1 200 €']];
  for (const x of apporteurs) {
    const ht = Math.round(lignes.filter((l) => l.apporteur_id === x.id && l.statut === 'versee' && annee(l.verse_le) === an).reduce((s, l) => s + Number(l.montant || 0), 0) * 100) / 100;
    if (!ht) continue;
    const tva = x.tva_regime === 'assujetti' ? Math.round(ht * 20) / 100 : 0;
    lignesCsv.push([x.raison_sociale || nomAp(x), libelleForme(x.forme, x.forme_autre), x.siret || '', x.adresse || '', x.code_postal || '', x.ville || '',
      x.tva_regime === 'assujetti' ? `Assujetti ${x.tva_numero || ''}` : 'Franchise 293 B', ht, tva, Math.round((ht + tva) * 100) / 100, ht + tva > SEUIL_DAS2 ? 'oui' : 'non']);
  }
  const csv = lignesCsv.map((r) => r.map((v) => (typeof v === 'number' ? String(v).replace('.', ',') : `"${String(v).replace(/"/g, '""')}"`)).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = `das2-commissions-apporteurs-${an}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return lignesCsv.length - 1;
}

async function appelAdmin(action, extra = {}) {
  const { data: sd } = await db.auth.getSession();
  return fetch('/api/apporteur', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sd.session?.access_token}`, ...appareilHeaders() }, body: JSON.stringify({ ...extra, action }) })
    .then(async (x) => ({ status: x.status, body: await x.json().catch(() => ({})) })).catch(() => null);
}

// Prospects déclarés par les apporteurs : accepter (le client se rattache ensuite depuis sa fiche) ou refuser avec un motif.
// Onboardings proposés par un apporteur depuis son CRM (09/12/2026) : Valider ouvre l'espace client (api/client-ouvrir.js),
// tague le client à l'apporteur (date de début : aujourd'hui) et envoie l'accès au client. Commission par lead : facultative ici,
// à poser plus tard sur la fiche client (Ugo, 09/12 : « a voir plus tard ») ; sans elle, aucune commission ne se calcule.
const LIB_METIER = { PAC: 'Pompe à chaleur', ITE: 'Isolation extérieure', COMBLES: 'Combles', PPV: 'Photovoltaïque', AUTRE: 'Autre' };
function OnboardingsAValider({ prospects, apporteurs, reload, setMsg, setErr, apercu }) {
  const [commission, setCommission] = useState({});
  const [busy, setBusy] = useState('');
  const [lien, setLien] = useState('');
  if (!prospects.length) return null;
  async function valider(p) {
    setMsg(''); setErr(''); setLien('');
    const c = commission[p.id];
    if (c && !(Number(c.replace(',', '.')) >= 0)) { setErr('Commission invalide.'); return; }
    if (apercu || !window.confirm(`Ouvrir l’espace client de ${p.societe} ? ${p.onb.prenom} reçoit son accès à ${p.onb.email}, et le client est rattaché à ${nomAp(apporteurs.find((a) => a.id === p.apporteur_id))}${c ? ` à ${c} € HT par lead` : ' (commission à poser plus tard sur la fiche client)'}.`)) return;
    setBusy(p.id);
    const { data: sd } = await db.auth.getSession();
    const r = await fetch('/api/client-ouvrir', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sd.session?.access_token}`, ...appareilHeaders() }, body: JSON.stringify({ email: p.onb.email, societe: p.societe, prenom: p.onb.prenom, telephone: p.onb.telephone, siret: p.siret, prospect_id: p.id, commission_ht: c ? Number(c.replace(',', '.')) : null }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy('');
    if (!r || !r.ok) { setErr(j.error === 'deja_client' ? `${p.onb.email} a déjà un espace client : rattachez-le à l’apporteur depuis sa fiche client, puis refusez cet onboarding avec ce motif.` : `Ouverture impossible (${j.error || 'réseau'}).`); return; }
    setMsg(`Espace client de ${p.societe} ouvert, rattaché à l’apporteur. ${j.email_envoye ? `Accès envoyé à ${p.onb.email}.` : 'L’e-mail n’est pas parti : envoyez le lien ci-dessous.'}`);
    setLien(j.lien); reload();
  }
  async function refuser(p) {
    setMsg(''); setErr('');
    const motif = window.prompt(`Refuser l’onboarding de ${p.societe} ? Motif visible par l’apporteur :`, 'Zone ou métier non couverts pour le moment');
    if (motif === null || apercu) return;
    const { error } = await db.from('apporteur_prospects').update({ onb_statut: 'refuse', onb_motif: motif.trim() || null, maj_le: new Date().toISOString() }).eq('id', p.id);
    if (error) setErr(errMsg(error)); else { setMsg(`Onboarding de ${p.societe} refusé.`); reload(); }
  }
  return (
    <>
      <h2 style={{ margin: '26px 0 12px', fontSize: 18, fontWeight: 600 }}>Onboardings à valider</h2>
      {lien && <div className="ec-card"><Lien lien={lien} /></div>}
      <div className="ec-card ec-table-wrap">
        <table className="ec-table">
          <thead><tr><th>Reçu le</th><th>Apporteur</th><th>Entreprise</th><th>Dirigeant</th><th>Besoin</th><th>Commission € HT / lead</th><th /></tr></thead>
          <tbody>{prospects.map((p) => (
            <tr key={p.id}>
              <td>{dateHeure(p.onb_le)}</td>
              <td>{nomAp(apporteurs.find((a) => a.id === p.apporteur_id))}</td>
              <td className="ec-wrap"><b>{p.societe}</b><small className="ec-block">{[p.ville, p.siret].filter(Boolean).join(' · ') || 'SIRET non donné'}</small></td>
              <td>{[p.onb.prenom, p.onb.nom].filter(Boolean).join(' ')}<small className="ec-block"><a href={`tel:${p.onb.telephone}`}>{telFr(p.onb.telephone)}</a></small><small className="ec-block">{p.onb.email}</small></td>
              <td className="ec-wrap">{(p.onb.thematiques || []).map((t) => LIB_METIER[t] || t).join(', ') || '·'}<small className="ec-block">{[p.onb.departements, p.onb.volume].filter(Boolean).join(' · ')}</small>{p.onb.message && <small className="ec-block">« {p.onb.message} »</small>}</td>
              <td><input className="ec-input" style={{ width: 90 }} inputMode="decimal" placeholder="plus tard" value={commission[p.id] || ''} onChange={(e) => setCommission((x) => ({ ...x, [p.id]: e.target.value }))} /></td>
              <td style={{ whiteSpace: 'nowrap' }}><button type="button" className="ec-btn" disabled={busy === p.id} onClick={() => valider(p)}>{busy === p.id ? 'Ouverture…' : 'Valider et ouvrir'}</button> <button type="button" className="ec-btn-ghost" onClick={() => refuser(p)}>Refuser</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

function ProspectsATraiter({ prospects, apporteurs, reload, setMsg, setErr }) {
  if (!prospects.length) return null;
  const parSiret = (p) => prospects.filter((q) => q.id !== p.id && ((p.siret && q.siret === p.siret) || q.societe.trim().toLowerCase() === p.societe.trim().toLowerCase()));
  async function traiter(p, statut) {
    setMsg(''); setErr('');
    let motif = null;
    if (statut === 'refuse') {
      motif = window.prompt(`Ne pas retenir ${p.societe} ? Motif visible par l’apporteur :`, 'Entreprise déjà en contact avec Kairn');
      if (motif === null) return;
    } else if (!window.confirm(`Accepter ${p.societe} comme prospect de ${nomAp(apporteurs.find((a) => a.id === p.apporteur_id))} ? Quand elle devient cliente, reliez-la à l’apporteur depuis sa fiche client.`)) return;
    const { error } = await db.from('apporteur_prospects').update({ statut, motif: motif?.trim() || null, traite_le: new Date().toISOString() }).eq('id', p.id);
    if (error) setErr(errMsg(error)); else { setMsg(statut === 'accepte' ? `${p.societe} acceptée.` : `${p.societe} non retenue.`); reload(); }
  }
  return (
    <>
      <h2 style={{ margin: '26px 0 12px', fontSize: 18, fontWeight: 600 }}>Prospects déclarés à traiter</h2>
      <div className="ec-card ec-table-wrap">
        <table className="ec-table">
          <thead><tr><th>Déclaré le</th><th>Apporteur</th><th>Entreprise</th><th>Contact</th><th /></tr></thead>
          <tbody>{prospects.map((p) => {
            const doublons = parSiret(p);
            return (
              <tr key={p.id}>
                <td>{dateHeure(p.declare_le)}</td>
                <td>{nomAp(apporteurs.find((a) => a.id === p.apporteur_id))}</td>
                <td className="ec-wrap"><b>{p.societe}</b><small className="ec-block">{[p.ville, p.siret].filter(Boolean).join(' · ') || '·'}</small>{p.note && <small className="ec-block">{p.note}</small>}
                  {doublons.length > 0 && <small className="ec-block ec-err" style={{ margin: 0 }}>Aussi déclarée : {doublons.map((q) => `${nomAp(apporteurs.find((a) => a.id === q.apporteur_id))} le ${dateHeure(q.declare_le)}`).join(', ')}</small>}</td>
                <td>{p.contact || '·'}{p.telephone && <small className="ec-block"><a href={`tel:${p.telephone}`}>{telFr(p.telephone)}</a></small>}</td>
                <td style={{ whiteSpace: 'nowrap' }}><button type="button" className="ec-btn" onClick={() => traiter(p, 'accepte')}>Accepter</button> <button type="button" className="ec-btn-ghost" onClick={() => traiter(p, 'refuse')}>Refuser</button></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </>
  );
}

// Ce qui bloque l'argent ou la conformité : commandes livrées sans date de règlement, attestations URSSAF, contrats à signer.
function ATraiter({ apporteurs, lignes, reload, setMsg, setErr }) {
  const [busy, setBusy] = useState(false);
  const bloquees = lignes.filter((l) => l.statut === 'en_cours' && l.raison === 'En attente du règlement du client');
  const urssaf = apporteurs.filter((x) => x.statut === 'actif' && urssafAFaire(x, lignes));
  const aSigner = apporteurs.filter((x) => x.statut === 'actif' && x.user_id && x.contrat_version !== VERSION_CONTRAT);
  async function relancer() {
    setMsg(''); setErr('');
    if (!window.confirm(`Envoyer un e-mail aux ${aSigner.length} apporteur(s) qui doivent signer le contrat (${VERSION_CONTRAT}) ?`)) return;
    setBusy(true);
    const r = await appelAdmin('relancer');
    setBusy(false);
    if (r?.status === 200) { setMsg(`${r.body.envoyes} e-mail(s) envoyé(s) sur ${r.body.cibles}.`); reload(); }
    else setErr(r?.body?.error === 'kairn_incomplet' ? 'Complétez d’abord votre identité dans Paramètres.' : 'L’envoi n’a pas abouti.');
  }
  if (!bloquees.length && !urssaf.length && !aSigner.length) return null;
  return (
    <div className="ec-card" style={{ marginTop: 16 }}>
      <h2 style={{ margin: '0 0 10px', fontSize: 17, fontWeight: 600 }}>À faire</h2>
      <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, fontSize: 14, lineHeight: 1.5 }}>
        {bloquees.length > 0 && <li><b>{bloquees.length} commande(s) livrée(s) sans date de règlement</b> bloquent {euro(bloquees.reduce((s, l) => s + Number(l.montant || 0), 0))} de commissions. Marquez-les réglées quand le client a payé : {bloquees.map((l, i) => <React.Fragment key={l.commande_id}>{i ? ', ' : ''}<Link to={`/gestion/clients/${l.client_id}`}>{l.societe} ({l.bdc_numero})</Link></React.Fragment>)}.</li>}
        {urssaf.map((x) => <li key={x.id}><b>Attestation URSSAF à demander</b> à <Link to={`/gestion/apporteurs/${x.id}`}>{nomAp(x)}</Link> : {euro(urssafAFaire(x, lignes))} HT de commissions cette année (seuil {euro(SEUIL_URSSAF)}), {x.urssaf_attestation_le ? `dernière reçue le ${dateFr(x.urssaf_attestation_le)}` : 'aucune reçue'}.</li>)}
        {aSigner.length > 0 && <li><b>{aSigner.length} apporteur(s) n’ont pas signé le contrat {VERSION_CONTRAT}</b> : {aSigner.map(nomAp).join(', ')}. <button type="button" className="ec-link-btn" disabled={busy} onClick={relancer}>{busy ? 'Envoi…' : 'Les prévenir par e-mail'}</button></li>}
      </ul>
    </div>
  );
}

async function ouvrir(payload) {
  const { data: sd } = await db.auth.getSession();
  const r = await fetch('/api/apporteur', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sd.session?.access_token}`, ...appareilHeaders() }, body: JSON.stringify({ ...payload, action: 'ouvrir' }) })
    .then(async (x) => ({ status: x.status, body: await x.json().catch(() => ({})) })).catch(() => null);
  if (!r || r.status !== 200) {
    const code = r?.body?.error;
    return { err: code === 'service_non_configure' ? 'La clé de service Supabase n’est pas posée dans Vercel (SUPABASE_SERVICE_ROLE_KEY).'
      : code === 'bad_params' ? 'E-mail valide et nom obligatoires.'
        : code === 'deja_client' ? 'Cette adresse est déjà celle d’un compte client : l’apporteur doit utiliser une autre adresse.'
          : code === 'forbidden' ? 'Accès réservé à l’administration Kairn.'
            : 'L’opération n’a pas abouti. Réessayez dans un instant.' };
  }
  return r.body;
}

function Lien({ lien }) {
  const [copie, setCopie] = useState(false);
  if (!lien) return null;
  return (
    <div className="ec-field ec-lien">
      <span>Lien d’accès de l’apporteur (à usage unique)</span>
      <div><input readOnly value={lien} onFocus={(e) => e.target.select()} /><button type="button" className="ec-btn-ghost" onClick={() => navigator.clipboard.writeText(lien).then(() => setCopie(true))}>{copie ? 'Copié' : 'Copier'}</button></div>
    </div>
  );
}

function NouvelApporteur({ reload }) {
  const vide = { email: '', prenom: '', nom: '', societe: '', telephone: '', siret: '' };
  const [f, setF] = useState(vide);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [lien, setLien] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function submit(e) {
    e.preventDefault();
    setMsg(''); setErr(''); setLien('');
    setBusy(true);
    const r = await ouvrir(f);
    setBusy(false);
    if (r.err) { setErr(r.err); return; }
    setMsg(`Espace apporteur ouvert pour ${f.prenom || f.nom}. ${r.email_envoye ? `Invitation envoyée à ${f.email}.` : 'L’e-mail n’est pas parti : envoyez-lui le lien ci-dessous.'}`);
    setLien(r.lien); setF(vide); reload();
  }
  return (
    <form className="ec-card ec-form ec-form-grid" onSubmit={submit}>
      <label className="ec-field"><span>E-mail</span><input type="email" required value={f.email} onChange={set('email')} /></label>
      <label className="ec-field"><span>Prénom</span><input value={f.prenom} onChange={set('prenom')} /></label>
      <label className="ec-field"><span>Nom</span><input required value={f.nom} onChange={set('nom')} /></label>
      <label className="ec-field"><span>Société</span><input value={f.societe} onChange={set('societe')} /></label>
      <label className="ec-field"><span>Téléphone</span><input value={f.telephone} onChange={set('telephone')} /></label>
      <label className="ec-field"><span>SIRET</span><input value={f.siret} onChange={set('siret')} /></label>
      <div className="ec-field"><button type="submit" className="ec-btn" disabled={busy}>{busy ? 'Création…' : 'Créer l’apporteur'}</button></div>
      {err && <p className="ec-err">{err}</p>}{msg && <p className="ec-ok">{msg}</p>}
      <Lien lien={lien} />
    </form>
  );
}

// ─ Liste ─
export function Apporteurs({ data, apercu }) {
  const a = useApporteurs(apercu);
  const navigate = useNavigate();
  const [ouvert, setOuvert] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [lien, setLien] = useState('');
  const [busy, setBusy] = useState('');
  const candidatures = (a.apporteurs || []).filter((x) => x.statut === 'candidature');
  const autres = (a.apporteurs || []).filter((x) => x.statut !== 'candidature');
  const nClients = (id) => (data.clients || []).filter((c) => c.apporteur_id === id).length;
  const tot = totaux(a.lignes || []);

  async function valider(x) {
    setMsg(''); setErr(''); setLien('');
    if (apercu || !window.confirm(`Valider ${x.prenom || ''} ${x.nom} ? Son compte est créé et il reçoit un e-mail d’accès à ${x.email}.`)) return;
    setBusy(x.id);
    const r = await ouvrir({ id: x.id });
    setBusy('');
    if (r.err) { setErr(r.err); return; }
    setMsg(`${x.prenom || x.nom} est apporteur. ${r.email_envoye ? `E-mail d’accès envoyé à ${x.email}.` : 'L’e-mail n’est pas parti : envoyez-lui le lien ci-dessous.'}`);
    setLien(r.lien); a.reload();
  }
  async function refuser(x) {
    setMsg(''); setErr('');
    if (apercu || !window.confirm(`Refuser la candidature de ${x.prenom || ''} ${x.nom} ? Aucun e-mail n’est envoyé.`)) return;
    const { error } = await db.from('apporteurs').update({ statut: 'refuse' }).eq('id', x.id);
    if (error) setErr(errMsg(error)); else { setMsg('Candidature refusée.'); a.reload(); }
  }

  return (
    <>
      <Head title="Apporteurs" sub="Vos apporteurs d’affaires, leurs clients et leurs commissions.">
        <button type="button" className="ec-btn" onClick={() => setOuvert((o) => !o)}>{ouvert ? 'Fermer' : 'Nouvel apporteur'}</button>
      </Head>
      {a.error && <p className="ec-err">{a.error}</p>}
      {err && <p className="ec-err">{err}</p>}{msg && <p className="ec-ok">{msg}</p>}
      {lien && <div className="ec-card"><Lien lien={lien} /></div>}
      {ouvert && <><p className="ec-note">Sans candidature : le compte est créé tout de suite et l’apporteur reçoit son e-mail d’accès.</p><NouvelApporteur reload={a.reload} /></>}
      <div className="ec-kpis ec-kpis-4">
        <div className={`ec-kpi${tot.a_payer > 0 ? ' is-alert' : ''}`}><b>À payer</b><span>Commandes réglées, sans litige en cours</span><strong>{euro(tot.a_payer)}</strong></div>
        <div className="ec-kpi"><b>En cours</b><span>Pas encore payable</span><strong>{euro(tot.en_cours)}</strong></div>
        <div className="ec-kpi"><b>Versé</b><span>Depuis le début</span><strong>{euro(tot.versee)}</strong></div>
        <div className="ec-kpi"><b>Candidatures</b><span>À valider ou refuser</span><strong>{candidatures.length}</strong></div>
      </div>
      {a.apporteurs && <ATraiter apporteurs={a.apporteurs} lignes={a.lignes || []} reload={a.reload} setMsg={setMsg} setErr={setErr} />}
      {a.prospects && <OnboardingsAValider prospects={a.prospects.filter((p) => p.onb_statut === 'a_valider' && p.onb)} apporteurs={a.apporteurs || []} reload={a.reload} setMsg={setMsg} setErr={setErr} apercu={apercu} />}
      {a.prospects && <ProspectsATraiter prospects={a.prospects.filter((p) => p.statut === 'declare' && p.onb_statut !== 'a_valider')} apporteurs={a.apporteurs || []} reload={a.reload} setMsg={setMsg} setErr={setErr} />}

      {candidatures.length > 0 && (
        <>
          <h2 style={{ margin: '26px 0 12px', fontSize: 18, fontWeight: 600 }}>Candidatures</h2>
          <div className="ec-card ec-table-wrap">
            <table className="ec-table">
              <thead><tr><th>Reçue le</th><th>Nom</th><th>Contact</th><th>Réseau</th><th /></tr></thead>
              <tbody>{candidatures.map((x) => (
                <tr key={x.id}>
                  <td>{dateHeure(x.created_at)}</td>
                  <td><b>{[x.prenom, x.nom].filter(Boolean).join(' ')}</b>{x.societe && <small className="ec-block">{x.societe}{x.siret ? ` · ${x.siret}` : ''}</small>}</td>
                  <td>{x.telephone ? <a href={`tel:${x.telephone}`}>{telFr(x.telephone)}</a> : '·'}<small className="ec-block">{x.email}</small></td>
                  <td className="ec-wrap">{x.message || '·'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}><button type="button" className="ec-btn" disabled={busy === x.id} onClick={() => valider(x)}>{busy === x.id ? 'Ouverture…' : 'Valider'}</button> <button type="button" className="ec-btn-ghost" onClick={() => refuser(x)}>Refuser</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}

      <h2 style={{ margin: '26px 0 12px', fontSize: 18, fontWeight: 600 }}>Apporteurs</h2>
      {a.apporteurs === null ? <div className="ec-loading" aria-busy="true" /> : !autres.length ? <div className="ec-card ec-empty"><p>Aucun apporteur pour l’instant. Page de candidature : <a href="/devenir-apporteur" target="_blank" rel="noopener noreferrer">/devenir-apporteur</a>.</p></div> : (
        <div className="ec-card ec-table-wrap">
          <table className="ec-table ec-table-click">
            <thead><tr><th>Apporteur</th><th>Statut</th><th className="ec-num">Clients</th><th className="ec-num">Leads comptés</th><th className="ec-num">À payer</th><th className="ec-num">En cours</th><th className="ec-num">Versé</th></tr></thead>
            <tbody>{autres.map((x) => {
              const t = totaux((a.lignes || []).filter((l) => l.apporteur_id === x.id));
              return (
                <tr key={x.id} onClick={() => navigate(`/gestion/apporteurs/${x.id}`)}>
                  <td><b>{[x.prenom, x.nom].filter(Boolean).join(' ')}</b><small className="ec-block">{x.societe || x.email}</small></td>
                  <td><span className={`ec-status ${CLASSE[x.statut]}`}>{STATUTS[x.statut]}</span></td>
                  <td className="ec-num">{nClients(x.id)}</td>
                  <td className="ec-num">{t.leads}</td>
                  <td className="ec-num">{t.a_payer > 0 ? <span className="ec-status is-ouverte">{euro(t.a_payer)}</span> : '·'}</td>
                  <td className="ec-num">{t.en_cours ? euro(t.en_cours) : '·'}</td>
                  <td className="ec-num">{t.versee ? euro(t.versee) : '·'}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      <p className="ec-note">Pour relier un client à un apporteur : fiche du client, bloc « Apporteur d’affaires ».</p>
      <Das2 apporteurs={a.apporteurs || []} lignes={a.lignes || []} />
    </>
  );
}

function Das2({ apporteurs, lignes }) {
  const an = new Date().getFullYear();
  const [msg, setMsg] = useState('');
  const verses = (y) => lignes.some((l) => l.statut === 'versee' && annee(l.verse_le) === y);
  const annees = [an - 1, an].filter(verses);
  if (!annees.length) return null;
  return (
    <div className="ec-card" style={{ marginTop: 16 }}>
      <h2 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 600 }}>Déclaration DAS2</h2>
      <p className="ec-muted">Commissions versées par apporteur et par année civile, avec leur SIRET et leur adresse, pour la déclaration annuelle des honoraires et commissions (au-delà de 1 200 € par bénéficiaire). À faire valider par votre comptable.</p>
      <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>{annees.map((y) => <button key={y} type="button" className="ec-btn-ghost" onClick={() => setMsg(`${exportDas2(apporteurs, lignes, y)} apporteur(s) dans l’export ${y}.`)}>Exporter {y} (CSV)</button>)}</div>
      {msg && <p className="ec-ok">{msg}</p>}
    </div>
  );
}

// ─ Fiche ─
export function FicheApporteur({ data, apercu }) {
  const { id } = useParams();
  const a = useApporteurs(apercu);
  const x = (a.apporteurs || []).find((y) => y.id === id);
  const lignes = useMemo(() => (a.lignes || []).filter((l) => l.apporteur_id === id), [a.lignes, id]);
  const clients = (data.clients || []).filter((c) => c.apporteur_id === id);
  const prospects = (a.prospects || []).filter((p) => p.apporteur_id === id).reverse();
  const [f, setF] = useState('tout');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [lien, setLien] = useState('');
  if (a.apporteurs === null) return <p className="ec-muted">Chargement…</p>;
  if (!x) return <><Head title="Apporteur introuvable" /><Link to="/gestion/apporteurs" className="ec-link-btn">Retour aux apporteurs</Link></>;
  const t = totaux(lignes);
  const vues = f === 'tout' ? lignes : lignes.filter((l) => l.statut === f);

  async function verser(l) {
    setMsg(''); setErr('');
    const ref = window.prompt(`Commission de ${euro(l.montant)} HT pour ${l.societe} (${l.bdc_numero}, ${l.leads} leads à ${euro(l.taux)}).\nRéférence du virement ou de la facture de l’apporteur (facultatif) :`, '');
    if (ref === null) return;
    const { error } = await db.rpc('admin_verser_commission', { p_commande: l.commande_id, p_reference: ref });
    if (error) setErr(/pas_a_payer/.test(error.message) ? 'Cette ligne n’est plus « À payer » (litige ou livraison en cours) : rechargez.' : errMsg(error));
    else { setMsg(`Versement de ${euro(l.montant)} enregistré.`); a.reload(); }
  }
  async function statut(s) {
    setMsg(''); setErr('');
    if (!window.confirm(s === 'suspendu' ? 'Suspendre cet apporteur ? Il garde l’accès en lecture à ses commissions passées.' : 'Réactiver cet apporteur ?')) return;
    const { error } = await db.from('apporteurs').update({ statut: s }).eq('id', id);
    if (error) setErr(errMsg(error)); else a.reload();
  }
  async function pdfContrat() {
    setErr('');
    const { data: sd } = await db.auth.getSession();
    const r = await fetch('/api/apporteur', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sd.session?.access_token}`, ...appareilHeaders() }, body: JSON.stringify({ action: 'pdf', id }) }).catch(() => null);
    if (!r || !r.ok) { setErr('Téléchargement du contrat impossible.'); return; }
    const url = URL.createObjectURL(await r.blob());
    const a2 = document.createElement('a');
    a2.href = url; a2.download = `contrat-apporteur-${(x.raison_sociale || x.nom).replace(/[^\w-]+/g, '-').toLowerCase()}.pdf`; a2.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  async function releve() {
    setErr('');
    const e = await telechargerReleve(id);
    if (e) setErr(e === 'rien_a_facturer' ? 'Aucune commission « À payer ».' : e === 'kairn_incomplet' ? 'Complétez votre identité dans Paramètres.' : 'Relevé impossible.');
  }
  async function attestation() {
    setMsg(''); setErr('');
    const d = window.prompt('Date de l’attestation de vigilance URSSAF reçue (AAAA-MM-JJ) :', new Date().toISOString().slice(0, 10));
    if (d === null) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.trim())) { setErr('Date au format AAAA-MM-JJ.'); return; }
    const { error } = await db.from('apporteurs').update({ urssaf_attestation_le: d.trim() }).eq('id', id);
    if (error) setErr(errMsg(error)); else { setMsg('Attestation enregistrée.'); a.reload(); }
  }
  async function renvoyer() {
    setMsg(''); setErr(''); setLien('');
    const r = await ouvrir({ id });
    if (r.err) { setErr(r.err); return; }
    setMsg(r.email_envoye ? `Nouveau lien envoyé à ${x.email}.` : 'L’e-mail n’est pas parti : envoyez-lui le lien ci-dessous.');
    setLien(r.lien);
  }

  return (
    <>
      <Link to="/gestion/apporteurs" className="ec-back">← Tous les apporteurs</Link>
      <Head title={[x.prenom, x.nom].filter(Boolean).join(' ')} sub={`${STATUTS[x.statut]}${x.valide_le ? ` depuis le ${dateFr(x.valide_le)}` : ''}`}>
        <div className="ec-head-tools">
          {t.a_payer > 0 && <button type="button" className="ec-btn-ghost" onClick={releve}>Relevé à facturer</button>}
          {x.statut === 'actif' && <button type="button" className="ec-btn-ghost" onClick={renvoyer}>Renvoyer l’accès</button>}
          {x.statut === 'actif' && <button type="button" className="ec-btn-ghost" onClick={() => statut('suspendu')}>Suspendre</button>}
          {x.statut === 'suspendu' && <button type="button" className="ec-btn-ghost" onClick={() => statut('actif')}>Réactiver</button>}
        </div>
      </Head>
      {err && <p className="ec-err">{err}</p>}{msg && <p className="ec-ok">{msg}</p>}
      {lien && <div className="ec-card"><Lien lien={lien} /></div>}
      <div className="ec-fiche">
        <section className="ec-card ec-fiche-id">
          <h2>Coordonnées</h2>
          <dl className="ec-dl ec-dl-1">
            <div><dt>Société</dt><dd>{x.societe || '·'}</dd></div>
            <div><dt>Téléphone</dt><dd>{x.telephone ? <a href={`tel:${x.telephone}`}>{telFr(x.telephone)}</a> : '·'}</dd></div>
            <div><dt>E-mail</dt><dd><a href={`mailto:${x.email}`}>{x.email}</a></dd></div>
            <div><dt>SIRET</dt><dd>{x.siret || '·'}</dd></div>
            <div><dt>Entreprise</dt><dd>{x.raison_sociale ? `${x.raison_sociale} · ${libelleForme(x.forme, x.forme_autre)}` : '·'}</dd></div>
            <div><dt>Adresse</dt><dd>{x.adresse ? `${x.adresse}, ${x.code_postal} ${x.ville}` : '·'}</dd></div>
            <div><dt>TVA</dt><dd>{x.tva_regime === 'franchise' ? 'Franchise (293 B)' : x.tva_numero || '·'}</dd></div>
            <div><dt>IBAN</dt><dd>{x.iban ? `${ibanLisible(x.iban)} (${x.titulaire_iban || '·'})` : '·'}</dd></div>
            <div><dt>Contrat</dt><dd>{x.contrat_signe_le ? <>Signé le {dateHeure(x.contrat_signe_le)} ({x.contrat_version || 'version inconnue'}) <button type="button" className="ec-link-btn" onClick={pdfContrat}>PDF</button>{x.contrat_version !== VERSION_CONTRAT && <small className="ec-block">À re-signer : version en vigueur {VERSION_CONTRAT}</small>}</> : x.statut === 'actif' ? 'Onboarding en cours, pas encore signé' : '·'}</dd></div>
            <div><dt>URSSAF</dt><dd>{x.urssaf_attestation_le ? `Attestation du ${dateFr(x.urssaf_attestation_le)}` : 'Aucune attestation'}{urssafAFaire(x, a.lignes || []) > 0 && <small className="ec-block ec-err" style={{ margin: 0 }}>À demander : plus de {euro(SEUIL_URSSAF)} HT cette année</small>} <button type="button" className="ec-link-btn" onClick={attestation}>Enregistrer</button></dd></div>
            <div><dt>Clients</dt><dd>{clients.length ? clients.map((c) => <Link key={c.user_id} to={`/gestion/clients/${c.user_id}`} className="ec-block">{c.societe} · {euro(c.commission_ht)} / lead</Link>) : 'Aucun : taguez un client depuis sa fiche.'}</dd></div>
          </dl>
        </section>
        <section className="ec-fiche-chiffres">
          <div className="ec-kpis ec-kpis-4">
            <div className={`ec-kpi${t.a_payer > 0 ? ' is-alert' : ''}`}><b>À payer</b><span>Commandes réglées, sans litige</span><strong>{euro(t.a_payer)}</strong></div>
            <div className="ec-kpi"><b>En cours</b><span>Pas encore payable</span><strong>{euro(t.en_cours)}</strong></div>
            <div className="ec-kpi"><b>Versé</b><span>Depuis le début</span><strong>{euro(t.versee)}</strong></div>
            <div className="ec-kpi"><b>Leads comptés</b><span>Livrés, non annulés</span><strong>{t.leads}</strong></div>
          </div>
        </section>
      </div>
      <div className="ec-tabs">{[['tout', `Toutes (${lignes.length})`], ['a_payer', 'À payer'], ['en_cours', 'En cours'], ['versee', 'Versées']].map(([k, tt]) => <button type="button" key={k} className={f === k ? 'is-on' : ''} onClick={() => setF(k)}>{tt}</button>)}</div>
      {vues.length === 0 ? <div className="ec-card ec-empty" style={{ marginTop: 14 }}><p>Aucune ligne.</p></div> : (
        <div className="ec-card ec-table-wrap" style={{ marginTop: 14 }}>
          <table className="ec-table">
            <thead><tr><th>Approuvée le</th><th>Client</th><th>Commande</th><th className="ec-num">Leads</th><th className="ec-num">Par lead</th><th className="ec-num">Commission HT</th><th>Statut</th><th /></tr></thead>
            <tbody>{vues.map((l) => (
              <tr key={l.commande_id}>
                <td>{dateFr(l.approuve_le)}</td>
                <td><Link to={`/gestion/clients/${l.client_id}`}><b>{l.societe}</b></Link></td>
                <td>{THEMES[l.thematique] || l.thematique || '·'}<small className="ec-block">{l.bdc_numero}</small></td>
                <td className="ec-num">{l.leads}</td>
                <td className="ec-num">{euro(l.taux)}</td>
                <td className="ec-num"><b>{euro(l.montant)}</b></td>
                <td><span className={`ec-status ${CLASSE_COMMISSION[l.statut]}`}>{STATUTS_COMMISSION[l.statut]}{l.verse_le ? ` le ${dateFr(l.verse_le)}` : ''}</span>{(l.raison || l.reference) && <small className="ec-block">{l.raison || `Réf. ${l.reference}`}</small>}</td>
                <td>{l.statut === 'a_payer' && <button type="button" className="ec-btn" onClick={() => verser(l)}>Marquer versée</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {prospects.length > 0 && (
        <>
          <h2 style={{ margin: '26px 0 12px', fontSize: 18, fontWeight: 600 }}>Prospects déclarés</h2>
          <div className="ec-card ec-table-wrap">
            <table className="ec-table">
              <thead><tr><th>Déclaré le</th><th>Entreprise</th><th>Contact</th><th>Statut</th></tr></thead>
              <tbody>{prospects.map((p) => (
                <tr key={p.id}>
                  <td>{dateHeure(p.declare_le)}</td>
                  <td className="ec-wrap"><b>{p.societe}</b><small className="ec-block">{[p.ville, p.siret].filter(Boolean).join(' · ') || '·'}</small>{p.note && <small className="ec-block">{p.note}</small>}</td>
                  <td>{p.contact || '·'}{p.telephone && <small className="ec-block">{telFr(p.telephone)}</small>}</td>
                  <td>{p.statut === 'declare' ? 'À traiter (page Apporteurs)' : p.statut === 'accepte' ? 'Accepté' : 'Non retenu'}{p.motif && <small className="ec-block">{p.motif}</small>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
      <p className="ec-note">Une ligne par bon de commande approuvé depuis la date de tag du client. « À payer » : commande terminée, réglée, sans litige en attente. Les montants versés sont figés : changer la commission d’un client ne touche que les lignes non versées.</p>
    </>
  );
}

// ─ Bloc de la fiche client : apporteur, commission par lead, date de début ─
export function TagApporteur({ client, reload, apercu }) {
  const a = useApporteurs(apercu);
  const actifs = (a.apporteurs || []).filter((x) => x.statut === 'actif' || x.id === client.apporteur_id);
  const auj = new Date().toISOString().slice(0, 10);
  const init = () => ({ apporteur_id: client.apporteur_id || '', commission_ht: client.commission_ht ?? '', apporteur_depuis: client.apporteur_depuis || auj });
  const [f, setF] = useState(init);
  const [edit, setEdit] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const courant = (a.apporteurs || []).find((x) => x.id === client.apporteur_id);
  async function save(e) {
    e.preventDefault();
    setMsg(''); setErr('');
    const sans = !f.apporteur_id;
    const taux = Number(String(f.commission_ht).replace(',', '.'));
    if (!sans && (!Number.isFinite(taux) || taux < 0 || String(f.commission_ht).trim() === '')) { setErr('Indiquez la commission par lead en euros HT.'); return; }
    if (apercu) { setEdit(false); setMsg('Aperçu : rien n’est écrit.'); return; }
    const { error } = await db.from('clients').update(sans ? { apporteur_id: null, commission_ht: null, apporteur_depuis: null } : { apporteur_id: f.apporteur_id, commission_ht: taux, apporteur_depuis: f.apporteur_depuis || auj }).eq('user_id', client.user_id);
    if (error) { setErr(errMsg(error)); return; }
    setEdit(false); setMsg(sans ? 'Client détaché de son apporteur. Les versements passés restent.' : 'Apporteur enregistré.'); reload();
  }
  return (
    <section className="ec-card" style={{ marginTop: 16 }}>
      <div className="ec-head-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Apporteur d’affaires</h2>
        <button type="button" className="ec-btn-ghost" onClick={() => { setF(init()); setEdit((v) => !v); }}>{edit ? 'Annuler' : client.apporteur_id ? 'Modifier' : 'Relier à un apporteur'}</button>
      </div>
      {err && <p className="ec-err">{err}</p>}{msg && <p className="ec-ok">{msg}</p>}
      {edit ? (
        <form className="ec-form ec-form-grid" onSubmit={save} style={{ marginTop: 12 }}>
          <label className="ec-field"><span>Apporteur</span>
            <select value={f.apporteur_id} onChange={(e) => setF((x) => ({ ...x, apporteur_id: e.target.value }))}>
              <option value="">Aucun</option>
              {actifs.map((x) => <option key={x.id} value={x.id}>{[x.prenom, x.nom].filter(Boolean).join(' ')}{x.societe ? ` (${x.societe})` : ''}</option>)}
            </select>
          </label>
          {f.apporteur_id && <label className="ec-field"><span>Commission par lead (€ HT)</span><input inputMode="decimal" value={f.commission_ht} onChange={(e) => setF((x) => ({ ...x, commission_ht: e.target.value }))} placeholder="3" /></label>}
          {f.apporteur_id && <label className="ec-field"><span>Compter les commandes approuvées à partir du</span><input type="date" value={f.apporteur_depuis} onChange={(e) => setF((x) => ({ ...x, apporteur_depuis: e.target.value }))} /></label>}
          <div className="ec-field"><button type="submit" className="ec-btn">Enregistrer</button></div>
        </form>
      ) : (
        <p className="ec-muted" style={{ marginTop: 8 }}>{client.apporteur_id
          ? <>Apporté par <Link to={`/gestion/apporteurs/${client.apporteur_id}`}><b>{courant ? [courant.prenom, courant.nom].filter(Boolean).join(' ') : 'un apporteur'}</b></Link> · {euro(client.commission_ht)} HT par lead · commandes approuvées depuis le {dateFr(client.apporteur_depuis)}</>
          : 'Aucun apporteur.'}</p>
      )}
    </section>
  );
}

// ─ Paramètres : identité de Kairn au contrat d'apporteur, et signature d'Ugo ─
// Tant qu'elle est incomplète, les apporteurs remplissent leurs infos mais voient « contrat en préparation ».
const CHAMPS_KAIRN = [
  ['nom_legal', 'Nom légal', 'Ex. Kairn, ou vos prénom et nom si vous êtes entrepreneur individuel'],
  ['forme', 'Forme juridique', 'Ex. « SASU au capital de 1 000 € » ou « entrepreneur individuel »'],
  ['siret', 'SIRET', '14 chiffres'],
  ['adresse', 'Adresse du siège', 'Rue, code postal, ville'],
  ['signataire', 'Signataire', 'Vos prénom et nom'],
  ['qualite', 'Qualité du signataire', 'Ex. Président, Gérant, entrepreneur'],
  ['ville_tribunal', 'Ville du tribunal compétent', 'En général celle du siège'],
];

function PadAdmin({ valeur, onChange }) {
  const ref = React.useRef(null);
  const actif = React.useRef(false);
  useEffect(() => {
    const c = ref.current; const r = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * r; c.height = c.offsetHeight * r;
    const ctx = c.getContext('2d'); ctx.scale(r, r); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0B0918';
  }, []);
  const pos = (e) => { const b = ref.current.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  return (
    <div>
      {valeur && <img src={valeur} alt="Signature enregistrée" style={{ maxHeight: 70, display: 'block', marginBottom: 8 }} />}
      <canvas ref={ref} style={{ width: '100%', height: 140, border: '1px dashed #B8C2D6', borderRadius: 12, touchAction: 'none', background: '#fff' }}
        onPointerDown={(e) => { ref.current.setPointerCapture(e.pointerId); actif.current = true; const ctx = ref.current.getContext('2d'); ctx.beginPath(); ctx.moveTo(...pos(e)); }}
        onPointerMove={(e) => { if (!actif.current) return; const ctx = ref.current.getContext('2d'); ctx.lineTo(...pos(e)); ctx.stroke(); }}
        onPointerUp={() => { if (actif.current) { actif.current = false; onChange(ref.current.toDataURL('image/png')); } }} />
      <button type="button" className="ec-link-btn" onClick={() => { const c = ref.current; c.getContext('2d').clearRect(0, 0, c.width, c.height); onChange(''); }}>Effacer</button>
    </div>
  );
}

export function Parametres({ apercu }) {
  const [k, setK] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (apercu) { setK({}); return; }
    db.from('kairn_parametres').select('*').eq('id', 1).maybeSingle().then(({ data, error }) => { if (error) setErr('Paramètres illisibles (migration non appliquée ?).'); setK(data || {}); });
  }, [apercu]);
  if (!k) return <div className="ec-loading" aria-busy="true" />;
  const manques = manquesKairn(k);
  async function save(e) {
    e.preventDefault();
    setMsg(''); setErr('');
    if (k.siret && !siretValide(k.siret)) { setErr('SIRET invalide.'); return; }
    if (apercu) { setMsg('Aperçu : rien n’est écrit.'); return; }
    const ligne = { id: 1, maj_le: new Date().toISOString(), signature_png: k.signature_png || null };
    for (const [c] of CHAMPS_KAIRN) ligne[c] = c === 'siret' ? String(k.siret || '').replace(/\s/g, '') || null : String(k[c] || '').trim() || null;
    const { error } = await db.from('kairn_parametres').upsert(ligne);
    setMsg(error ? '' : manquesKairn(ligne).length ? 'Enregistré.' : 'Enregistré. Les apporteurs qui attendent leur contrat peuvent le signer : prévenez-les depuis la page Apporteurs (bloc « À faire »).'); if (error) setErr(errMsg(error));
  }
  return (
    <>
      <Head title="Paramètres" sub="Votre identité au contrat d’apporteur d’affaires. Elle figure en tête de chaque contrat et sur les factures que les apporteurs vous adressent." />
      <p className={manques.length ? 'ec-err' : 'ec-ok'}>{manques.length ? `Contrats bloqués : il manque ${manques.join(', ')}. Les apporteurs voient « contrat en préparation ».` : 'Complet : les apporteurs peuvent signer.'}</p>
      <form className="ec-card ec-form" onSubmit={save} style={{ display: 'grid', gap: 14 }}>
        {CHAMPS_KAIRN.map(([c, t, aide]) => (
          <label key={c} className="ec-field"><span>{t}</span><input value={k[c] || ''} onChange={(e) => setK((x) => ({ ...x, [c]: e.target.value }))} placeholder={aide} /></label>
        ))}
        <div className="ec-field"><span>Votre signature (facultatif, apposée sur chaque contrat)</span><PadAdmin valeur={k.signature_png} onChange={(v) => setK((x) => ({ ...x, signature_png: v || null }))} /></div>
        <div><button type="submit" className="ec-btn">Enregistrer</button></div>
        {err && <p className="ec-err">{err}</p>}{msg && <p className="ec-ok">{msg}</p>}
      </form>
      <p className="ec-note">Un changement ne touche pas les contrats déjà signés : leur texte est figé. Le modèle de contrat est rédigé par Claude, à faire relire par un avocat.</p>
    </>
  );
}
