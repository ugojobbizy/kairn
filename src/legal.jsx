import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { KairnMark } from './sections-1.jsx';
import { CONTACT_EMAIL } from './config.js';

// ═════════════════════════════════════════════════════════════
// SHARED LAYOUT — minimal nav, content max-width 760, back link
// ═════════════════════════════════════════════════════════════
function LegalLayout({ title, lastUpdate, children }) {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = `${title} · Kairn`;
    return () => { document.title = prevTitle; };
  }, [title]);

  return (
    <div className="kairn">
      <nav style={{
        position: 'sticky', top: 0, zIndex: 50,
        padding: '14px 0',
        background: 'rgba(250,250,250,.78)',
        backdropFilter: 'saturate(140%) blur(14px)',
        WebkitBackdropFilter: 'saturate(140%) blur(14px)',
        borderBottom: '1px solid rgba(237,233,254,.6)',
      }}>
        <div style={{
          maxWidth: 1100, margin: '0 auto',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 max(20px, calc((100vw - 1100px) / 2 + 24px))',
        }}>
          <Link to="/" style={{
            display: 'inline-flex', alignItems: 'center', gap: 10,
            textDecoration: 'none', color: 'var(--ink)',
          }} aria-label="Kairn — accueil">
            <KairnMark />
            <span style={{ fontFamily: 'Geist, sans-serif', fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em' }}>Kairn</span>
          </Link>
          <Link to="/" style={{
            fontSize: 13, color: 'var(--muted)', textDecoration: 'none',
            display: 'inline-flex', alignItems: 'center', gap: 6,
          }}>
            ← Retour à l'accueil
          </Link>
        </div>
      </nav>

      <main style={{ padding: '64px 24px 96px', background: 'var(--bg)' }}>
        <article style={{ maxWidth: 760, margin: '0 auto' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '6px 14px 6px 12px', borderRadius: 999, background: '#fff', border: '1px solid var(--line-2)', marginBottom: 18 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--violet)' }} />
            <span className="mono" style={{ fontSize: 11, color: 'var(--violet-deep)', letterSpacing: '0.18em', textTransform: 'uppercase', fontWeight: 500 }}>
              Document légal
            </span>
          </div>
          <h1 style={{ fontSize: 'clamp(36px, 5vw, 56px)', letterSpacing: '-0.04em', lineHeight: 1.05, fontWeight: 500, margin: 0 }}>{title}</h1>
          <p className="mono" style={{ fontSize: 12, color: 'var(--muted)', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: 14, marginBottom: 0 }}>
            Dernière mise à jour&nbsp;: {lastUpdate}
          </p>
          <div className="legal-content" style={{ marginTop: 36, color: 'rgba(31,27,46,.85)', fontSize: 16, lineHeight: 1.7 }}>
            {children}
          </div>

          <div style={{ marginTop: 56, padding: '20px 24px', background: '#F8F5FF', borderRadius: 14, border: '1px solid var(--line-2)', display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, color: 'var(--muted)' }}>Une question juridique&nbsp;?</span>
            <a href={`mailto:${CONTACT_EMAIL}?subject=Question%20juridique`} style={{ fontSize: 14, color: 'var(--violet-deep)', fontWeight: 500, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {CONTACT_EMAIL} →
            </a>
          </div>

          <nav style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', gap: '8px 18px', justifyContent: 'center', fontSize: 13.5 }}>
            <Link to="/mentions-legales" style={{ color: 'var(--muted)', textDecoration: 'none' }}>Mentions légales</Link>
            <span style={{ color: 'var(--lav)' }}>·</span>
            <Link to="/confidentialite" style={{ color: 'var(--muted)', textDecoration: 'none' }}>Politique de confidentialité</Link>
            <span style={{ color: 'var(--lav)' }}>·</span>
            <Link to="/cgv" style={{ color: 'var(--muted)', textDecoration: 'none' }}>CGV</Link>
          </nav>
        </article>
      </main>

      <style>{`
        .legal-content h2 { font-size: 22px; font-weight: 600; letter-spacing: -0.02em; margin: 40px 0 12px; color: var(--ink); }
        .legal-content h3 { font-size: 17px; font-weight: 600; letter-spacing: -0.012em; margin: 26px 0 8px; color: var(--ink); }
        .legal-content p { margin: 12px 0; }
        .legal-content ul { padding-left: 22px; margin: 12px 0; }
        .legal-content li { margin: 6px 0; }
        .legal-content a { color: var(--violet-deep); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
        .legal-content strong { color: var(--ink); font-weight: 600; }
        .legal-content code { font-family: 'Geist Mono', ui-monospace, monospace; font-size: 14px; background: #F5F3FF; padding: 2px 6px; border-radius: 4px; color: var(--violet-deep); }
        .legal-placeholder { background: #FEF3C7; padding: 1px 6px; border-radius: 4px; color: #92400E; font-size: 14.5px; font-family: 'Geist Mono', ui-monospace, monospace; }
      `}</style>
    </div>
  );
}

const PH = ({ children }) => <code className="legal-placeholder">{children}</code>;

// ═════════════════════════════════════════════════════════════
// 1. MENTIONS LÉGALES (Impressum)
// ═════════════════════════════════════════════════════════════
export function MentionsLegales() {
  return (
    <LegalLayout title="Mentions légales" lastUpdate="10 décembre 2026">
      <p>
        Le site <strong>kairnagency.com</strong> est édité par la société KAIRN MEDIA, qui exerce sous le nom Kairn.
        Les informations ci-dessous sont données en application de l'article 6 de la loi n°&nbsp;2004-575 du 21&nbsp;juin 2004 pour la confiance dans l'économie numérique (LCEN).
      </p>

      <h2>Éditeur du site</h2>
      <ul>
        <li><strong>Dénomination sociale&nbsp;:</strong> KAIRN MEDIA</li>
        <li><strong>Nom d'usage&nbsp;:</strong> Kairn</li>
        <li><strong>Forme juridique&nbsp;:</strong> société par actions simplifiée à associé unique (SASU)</li>
        <li><strong>Capital social&nbsp;:</strong> 1&nbsp;000&nbsp;€</li>
        <li><strong>Siège social&nbsp;:</strong> 16 Place des Quinconces, 33000 Bordeaux, France</li>
        <li><strong>Immatriculation&nbsp;:</strong> RCS Bordeaux 133&nbsp;955&nbsp;286</li>
        <li><strong>Numéro européen (EUID)&nbsp;:</strong> FR3302.133955286</li>
        <li><strong>Président&nbsp;:</strong> Ugo Gianeselli</li>
        <li><strong>Téléphone&nbsp;:</strong> <a href="tel:+33781274179">07 81 27 41 79</a></li>
        <li><strong>E-mail&nbsp;:</strong> <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
      </ul>

      <h2>Directeur de la publication</h2>
      <p>
        Ugo Gianeselli, président de KAIRN MEDIA. Pour toute demande relative au contenu publié, écrivez à
        {' '}<a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>Hébergement</h2>
      <ul>
        <li><strong>Hébergeur du site&nbsp;:</strong> Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis (<a href="mailto:privacy@vercel.com">privacy@vercel.com</a>).</li>
        <li><strong>Stockage des données des utilisateurs&nbsp;:</strong> Supabase (base PostgreSQL), région Paris (Union européenne).</li>
      </ul>

      <h2>Propriété intellectuelle</h2>
      <p>
        L'ensemble du contenu présent sur ce site (textes, visuels, logos, icônes, code) est la propriété de KAIRN MEDIA,
        à l'exception des marques tierces (Meta, Google, etc.) qui appartiennent à leurs détenteurs et sont citées à titre informatif.
      </p>
      <p>
        Toute reproduction, représentation ou diffusion, totale ou partielle, sans autorisation écrite préalable, est interdite et constitue une contrefaçon
        sanctionnée par les articles L.335-2 et suivants du Code de la propriété intellectuelle.
      </p>

      <h2>Marques tierces</h2>
      <p>
        Les marques <strong>Meta</strong>, <strong>Facebook</strong>, <strong>Instagram</strong>, <strong>WhatsApp</strong> et <strong>Google</strong> sont des marques déposées de leurs détenteurs respectifs.
      </p>

      <h2>Responsabilité</h2>
      <p>
        L'éditeur s'efforce de fournir des informations exactes et à jour sur ce site. Il ne saurait toutefois être tenu responsable des erreurs,
        omissions ou résultats qui pourraient découler de l'utilisation des informations qui y figurent. Les résultats passés (coût par lead, taux de conversion,
        nombre de leads) donnés dans les études de cas ne garantissent pas les résultats futurs.
      </p>

      <h2>Liens hypertextes</h2>
      <p>
        Ce site peut contenir des liens vers des sites tiers. L'éditeur n'exerce aucun contrôle sur leur contenu et décline toute responsabilité quant à
        leurs pratiques de protection des données ou à la nature de leurs informations.
      </p>

      <h2>Données personnelles</h2>
      <p>
        Le traitement de vos données est décrit dans la <Link to="/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2>Droit applicable</h2>
      <p>
        Les présentes mentions légales sont régies par le <strong>droit français</strong>. Tout litige relatif à leur interprétation ou à leur exécution relève
        des tribunaux compétents de Bordeaux, sous réserve des règles impératives contraires.
      </p>
    </LegalLayout>
  );
}

// ═════════════════════════════════════════════════════════════
// 2. POLITIQUE DE CONFIDENTIALITÉ (RGPD)
// ═════════════════════════════════════════════════════════════
export function Confidentialite() {
  return (
    <LegalLayout title="Politique de confidentialité" lastUpdate="12 décembre 2026">
      <p>
        Cette politique décrit comment Kairn collecte, utilise et protège vos données à caractère personnel. Elle s'applique à toute personne qui visite
        le site <strong>kairnagency.com</strong>, remplit un formulaire de contact, prend rendez-vous via Calendly ou échange par email avec nous.
      </p>
      <p>
        Le présent document est rédigé en conformité avec le <strong>Règlement général sur la protection des données (RGPD, règlement (UE) 2016/679)</strong> et
        avec la loi n°&nbsp;78-17 du 6&nbsp;janvier 1978 relative à l'informatique, aux fichiers et aux libertés.
      </p>

      <h2>Responsable du traitement</h2>
      <p>
        <strong>KAIRN MEDIA</strong> (Kairn), SASU au capital de 1&nbsp;000&nbsp;€, RCS Bordeaux 133&nbsp;955&nbsp;286, siège 16 Place des Quinconces, 33000 Bordeaux, dont les coordonnées complètes figurent dans les{' '}
        <Link to="/mentions-legales">mentions légales</Link>. Pour toute demande relative à vos données personnelles&nbsp;:{' '}
        <a href={`mailto:${CONTACT_EMAIL}?subject=Donn%C3%A9es%20personnelles`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>Données collectées</h2>
      <p>Selon votre interaction avec le site, nous collectons les catégories de données suivantes&nbsp;:</p>
      <h3>Données fournies via le formulaire de qualification</h3>
      <ul>
        <li>Identité&nbsp;: prénom, nom (facultatif), entreprise (facultatif)</li>
        <li>Coordonnées&nbsp;: adresse email, numéro de téléphone</li>
        <li>Profil business&nbsp;: secteur d'activité, objectif principal, fourchette de budget Meta&nbsp;Ads, projection à 30&nbsp;jours, timing de démarrage</li>
      </ul>
      <h3>Données techniques collectées automatiquement</h3>
      <ul>
        <li>Adresse IP, type de navigateur, système d'exploitation</li>
        <li>Pages visitées, durée de session, source du trafic</li>
        <li>Origine de votre première visite (site d'où vous venez, page d'arrivée, date), gardée 90&nbsp;jours dans votre navigateur et transmise seulement avec un formulaire que vous envoyez</li>
        <li>Mesure d'audience sans cookie&nbsp;: pages vues, site d'où vous venez et un identifiant tiré au hasard, valable le temps de l'onglet ouvert. Aucune adresse IP, aucun suivi d'un site à l'autre, données gardées 13&nbsp;mois au plus.</li>
        <li>Identifiants UTM (utm_source, utm_campaign, utm_content) lorsque vous arrivez via une campagne</li>
        <li>Identifiants Meta Pixel (fbp, fbc) lorsque vous interagissez avec une publicité Meta</li>
      </ul>

      <h2>Finalités du traitement</h2>
      <ul>
        <li>Répondre à votre demande de contact ou d'audit</li>
        <li>Préparer et personnaliser un audit chiffré de votre potentiel d'acquisition (PDF) avant un éventuel rendez-vous</li>
        <li>Vous proposer un créneau de visioconférence via Calendly</li>
        <li>Mesurer la performance de nos campagnes publicitaires (anonymisé et agrégé)</li>
        <li>Respecter nos obligations légales et comptables</li>
      </ul>

      <h2>Bases légales</h2>
      <ul>
        <li><strong>Consentement</strong> (art. 6.1.a RGPD)&nbsp;: en remplissant le formulaire et en cochant les cases requises, vous consentez expressément au traitement de vos données pour les finalités décrites ci-dessus.</li>
        <li><strong>Intérêt légitime</strong> (art. 6.1.f RGPD)&nbsp;: pour les mesures techniques de sécurité, anti-fraude et amélioration du service.</li>
        <li><strong>Exécution contractuelle</strong> (art. 6.1.b RGPD)&nbsp;: lorsqu'une mission est engagée, certaines données sont nécessaires à l'exécution du contrat.</li>
      </ul>

      <h2>Sous-traitants et destinataires</h2>
      <p>Vos données peuvent être partagées avec les prestataires techniques suivants, tous liés à Kairn par un accord de traitement&nbsp;:</p>
      <ul>
        <li><strong>Vercel Inc.</strong> (hébergement web), société américaine</li>
        <li><strong>Supabase</strong> (base de données PostgreSQL et stockage), région Paris, France (UE)</li>
        <li><strong>Meta Platforms Ireland Ltd.</strong> (mesure publicitaire via Meta Pixel et Conversions API) — UE</li>
        <li><strong>Calendly LLC</strong> (prise de rendez-vous) — USA, sous Standard Contractual Clauses (SCC)</li>
        <li><strong>Google Ireland Ltd.</strong> (agenda des rendez-vous, analyse d'audience le cas échéant), UE</li>
        <li><strong>Outils de messagerie et de notification</strong> (envoi des emails, alerte à la réception de votre demande)</li>
      </ul>
      <p>Aucune donnée n'est revendue à des tiers à des fins commerciales.</p>

      <h2>Transferts hors de l'Union européenne</h2>
      <p>
        Certains prestataires peuvent traiter des données hors de l'Union européenne, notamment aux États-Unis (Vercel, Calendly). Les transferts vers les États-Unis sont encadrés par les{' '}
        <strong>Clauses Contractuelles Types (SCC) de la Commission européenne</strong> et, le cas échéant, par le <strong>EU-US Data Privacy Framework</strong>.
      </p>

      <h2>Durée de conservation</h2>
      <ul>
        <li>Leads non convertis&nbsp;: <strong>36&nbsp;mois</strong> à compter du dernier contact, puis suppression.</li>
        <li>Clients actifs&nbsp;: durée de la relation contractuelle, puis 10&nbsp;ans pour les pièces comptables (article L.123-22 du Code de commerce).</li>
        <li>Cookies techniques&nbsp;: 13 mois maximum.</li>
        <li>Données de mesure publicitaire (Meta Pixel)&nbsp;: 90 jours.</li>
      </ul>

      <h2>Vos droits</h2>
      <p>Conformément au RGPD, vous disposez à tout moment des droits suivants sur vos données&nbsp;:</p>
      <ul>
        <li>Droit d'<strong>accès</strong>&nbsp;: obtenir une copie des données vous concernant</li>
        <li>Droit de <strong>rectification</strong>&nbsp;: corriger des données inexactes</li>
        <li>Droit à l'<strong>effacement</strong> («&nbsp;droit à l'oubli&nbsp;»)&nbsp;: demander la suppression de vos données</li>
        <li>Droit d'<strong>opposition</strong>&nbsp;: refuser certains traitements (notamment le marketing)</li>
        <li>Droit à la <strong>portabilité</strong>&nbsp;: récupérer vos données dans un format structuré</li>
        <li>Droit de <strong>retrait du consentement</strong> à tout moment, sans affecter les traitements antérieurs</li>
      </ul>
      <p>
        Pour exercer l'un de ces droits, écrivez à{' '}
        <a href={`mailto:${CONTACT_EMAIL}?subject=Exercice%20de%20droit%20RGPD`}>{CONTACT_EMAIL}</a>{' '}
        en précisant la nature de votre demande. Une réponse vous sera apportée dans un délai maximum de <strong>30&nbsp;jours</strong>.
      </p>
      <p>
        Vous avez également le droit d'introduire une réclamation auprès de la <strong>CNIL</strong> (3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, <a href="https://www.cnil.fr">cnil.fr</a>)
        ou de l'autorité de contrôle de votre pays de résidence.
      </p>

      <h2>Cookies et traceurs</h2>
      <p>Le site utilise les cookies suivants&nbsp;:</p>
      <ul>
        <li><strong>Cookies techniques (essentiels)</strong> — fonctionnement du site, sauvegarde du formulaire en cours&nbsp;: pas de consentement requis.</li>
        <li><strong>Meta Pixel (_fbp, _fbc)</strong> — mesure des conversions publicitaires Meta. Activé uniquement si vous arrivez via une publicité ou consentez explicitement.</li>
        <li><strong>UTM tags</strong> (utm_source, utm_campaign, utm_content)&nbsp;: paramètres d'URL non-cookies, utilisés pour attribuer la source du trafic.</li>
      </ul>

      <h2>Sécurité</h2>
      <p>
        Toutes les communications avec le site sont chiffrées en HTTPS (TLS 1.3). Les données sont stockées dans des bases sécurisées en UE (Paris),
        avec accès restreint et journalisé. Aucun traitement automatisé entièrement automatisé produisant un effet juridique n'est mis en œuvre.
      </p>

      <h2>Modifications</h2>
      <p>
        Cette politique peut être mise à jour pour refléter les évolutions de notre activité ou de la législation. La date de la dernière mise à jour
        figure en haut de ce document. En cas de modification substantielle, vous serez informé par un avis visible sur le site.
      </p>
    </LegalLayout>
  );
}

// ═════════════════════════════════════════════════════════════
// 3. CONDITIONS GÉNÉRALES DE VENTE (CGV)
// ═════════════════════════════════════════════════════════════
// Texte modifié : changer aussi CGV_VERSION dans src/config.js.
export function CGV() {
  return (
    <LegalLayout title="Conditions générales de vente" lastUpdate="14 décembre 2026">
      <p>
        Les présentes conditions générales de vente (les «&nbsp;CGV&nbsp;») s'appliquent à toute vente de contacts par <strong>KAIRN MEDIA</strong>, nom d'usage Kairn, SASU au capital de 1&nbsp;000&nbsp;€,
        RCS Bordeaux 133&nbsp;955&nbsp;286, siège 16 Place des Quinconces, 33000 Bordeaux («&nbsp;Kairn&nbsp;»), à un acheteur professionnel (le «&nbsp;Client&nbsp;»).
      </p>
      <p>Toute commande emporte acceptation des CGV en vigueur à sa date. Elles prévalent sur les conditions d'achat du Client, sauf accord écrit contraire.</p>

      <h2>1. Objet et définitions</h2>
      <ul>
        <li><strong>Contact</strong> (ou «&nbsp;lead&nbsp;»)&nbsp;: les coordonnées et les réponses d'une personne qui a demandé, par un formulaire, à être rappelée au sujet d'un projet.</li>
        <li><strong>Bon de commande</strong>&nbsp;: le document qui fixe la thématique, la zone, le nombre de contacts et le prix.</li>
        <li><strong>Espace client</strong>&nbsp;: l'outil en ligne où le Client reçoit ses contacts, les suit et signale un doublon ou un hors zone.</li>
      </ul>
      <p>
        Kairn conçoit, diffuse et paie les publicités qui génèrent les contacts. Les autres prestations de Kairn (gestion des campagnes du Client, sites, outils sur mesure)
        ne relèvent pas des présentes CGV&nbsp;: elles font l'objet d'un devis ou d'un contrat séparé.
      </p>

      <h2>2. Commande</h2>
      <ul>
        <li>Le Client indique la thématique, la zone et le volume souhaités. Une demande envoyée depuis le site ou l'espace client n'engage pas encore les parties.</li>
        <li>Kairn vérifie que la zone et le volume sont réalisables, puis émet un bon de commande. La commande est ferme dès que le Client l'accepte par écrit (e-mail compris) ou le règle.</li>
        <li>L'achat de contacts à l'unité dans le Leads Shop est ferme dès sa confirmation par le Client.</li>
        <li>La première commande est possible dès 10 contacts. Il n'y a ni abonnement ni reconduction automatique&nbsp;: une commande ferme va à son terme, et le Client reste libre de ne pas en passer d'autre.</li>
      </ul>

      <h2>3. Prix</h2>
      <p>
        Le prix est fixé par contact, en euros hors taxes, dans le bon de commande&nbsp;; la TVA en vigueur s'y ajoute. Les tarifs publics et leurs réductions (première commande, volume)
        sont affichés sur la page <Link to="/leads">Leads</Link>. Pour les thématiques sur devis, le prix est donné avant toute commande. Le budget publicitaire est compris dans le prix.
      </p>

      <h2>4. Paiement</h2>
      <ul>
        <li>Le bon de commande est payable en totalité à la commande, par virement bancaire. La campagne et les livraisons commencent après réception du paiement. Aucun escompte n'est accordé pour paiement anticipé.</li>
        <li>Les achats faits dans le Leads Shop, livrés immédiatement, sont payables à réception du bon de commande.</li>
        <li>Toute somme impayée à l'échéance entraîne, sans rappel préalable, des <strong>pénalités de retard</strong> au taux appliqué par la Banque centrale européenne à son opération de refinancement la plus récente, majoré de 10&nbsp;points, et une <strong>indemnité forfaitaire de 40&nbsp;€</strong> pour frais de recouvrement (articles L.441-10 et D.441-5 du Code de commerce).</li>
        <li>En cas de retard de paiement, Kairn peut suspendre les livraisons et l'accès au Leads Shop jusqu'au règlement.</li>
      </ul>

      <h2>5. Livraison</h2>
      <ul>
        <li>Les contacts sont livrés dans l'espace client, au fil des demandes. Un contact est livré dès qu'il y est visible.</li>
        <li>Le rythme annoncé avant la commande est une estimation&nbsp;: il dépend de la zone, de la saison et des plateformes publicitaires.</li>
        <li>Le Client ne paie que les contacts livrés. Si Kairn ne peut pas livrer tout le volume commandé, les contacts non livrés sont remboursés.</li>
      </ul>

      <h2>6. Exclusivité</h2>
      <p>
        Un contact livré au Client n'est vendu à aucun autre professionnel. Seule exception&nbsp;: un contact reconnu hors zone et remplacé selon l'article&nbsp;7 est retiré au Client et peut être proposé à un autre professionnel.
        L'exclusivité porte sur le contact vendu par Kairn&nbsp;: elle n'empêche pas la personne d'avoir contacté d'autres entreprises de son côté.
      </p>

      <h2>7. Remplacement des contacts</h2>
      <p>Kairn remplace un contact dans <strong>deux cas seulement</strong>&nbsp;:</p>
      <ul>
        <li><strong>Doublon</strong>&nbsp;: Kairn a déjà livré cette personne au Client pour le même type de projet.</li>
        <li><strong>Hors zone</strong>&nbsp;: le projet se situe en dehors de la zone inscrite au bon de commande.</li>
      </ul>
      <p>
        Le Client le signale depuis son espace client dans les <strong>72&nbsp;heures</strong> qui suivent la livraison. Passé ce délai, le contact est réputé accepté. Kairn vérifie et donne sa réponse dans l'espace client. Si le signalement est fondé, le contact est remplacé par un nouveau&nbsp;;
        si un remplacement est impossible, il est remboursé. Le Client cesse alors d'utiliser le contact remplacé et supprime ses données.
      </p>
      <p>
        <strong>Les autres situations ne donnent lieu ni à remplacement ni à remboursement</strong>, notamment&nbsp;: numéro erroné ou inactif, absence de réponse, changement d'avis, projet reporté ou déjà réalisé,
        refus d'un devis, d'une aide ou d'un financement.
      </p>

      <h2>8. Ce que Kairn garantit</h2>
      <p>
        Kairn s'engage à livrer des contacts issus d'une vraie demande de rappel, dans la zone et la thématique commandées. Pour le reste, Kairn est tenu d'une <strong>obligation de moyens</strong>&nbsp;:
        aucun taux de réponse, de rendez-vous ou de signature, ni aucun chiffre d'affaires, n'est garanti. Ces résultats dépendent notamment du délai de rappel, de l'offre et du travail commercial du Client.
      </p>

      <h2>9. Obligations du Client</h2>
      <ul>
        <li>Fournir des informations exactes (société, zone, activité) et disposer des qualifications, assurances et autorisations exigées par son métier.</li>
        <li>Garder ses accès à l'espace client confidentiels.</li>
        <li>Utiliser les contacts pour son propre compte et pour le seul projet demandé. Les revendre, les louer ou les transmettre à une autre entreprise est interdit, sauf aux sous-traitants qui agissent pour lui sur ce projet.</li>
      </ul>

      <h2>10. Données personnelles des contacts</h2>
      <p>
        Kairn est responsable du traitement pour la collecte de la demande, la preuve de l'accord de la personne et la vente du contact. Dès la livraison, <strong>le Client est responsable de l'usage qu'il en fait</strong>. Chacun répond de ses propres obligations.
      </p>
      <ul>
        <li><strong>Kairn</strong> informe la personne, recueille son accord à être rappelée et à la transmission de ses données, et met à la disposition du Client la preuve de cet accord&nbsp;: date et heure, texte accepté, publicité et formulaire d'origine. Cette preuve est conservée 3&nbsp;ans.</li>
        <li><strong>Le Client</strong> rappelle la personne dans le délai prévu par la réglementation (5&nbsp;jours ouvrables après sa demande), uniquement sur le projet demandé, en indiquant qui il est et que ses coordonnées viennent de Kairn. Il respecte les règles du démarchage, cesse de contacter la personne dès qu'elle le demande, protège ses données et les supprime lorsqu'elles ne sont plus utiles.</li>
        <li>Si l'une des parties reçoit une demande ou une plainte qui concerne l'autre, elle la lui transmet sans tarder.</li>
      </ul>
      <p>Les données du Client lui-même sont traitées selon la <Link to="/confidentialite">politique de confidentialité</Link>.</p>

      <h2>11. Espace client et sous-traitance des données</h2>
      <p>
        Lorsque le Client ajoute des informations dans l'espace client (notes, rendez-vous, étapes, suivi des appels), Kairn les héberge pour son compte, comme sous-traitant au sens de l'article&nbsp;28 du RGPD. Le présent article vaut contrat de sous-traitance.
      </p>
      <ul>
        <li><strong>Traitement</strong>&nbsp;: hébergement, affichage, export et suppression du suivi commercial, pendant la durée d'ouverture de l'espace client. Personnes concernées&nbsp;: les contacts du Client et les utilisateurs de son espace. Données&nbsp;: identité, coordonnées, projet, suivi commercial. Le Client n'y enregistre aucune donnée sensible (santé, opinions).</li>
        <li><strong>Instructions</strong>&nbsp;: Kairn n'utilise ces informations que sur instruction écrite du Client, matérialisée par les CGV et l'usage de l'outil, y compris pour un transfert hors de l'Union européenne, sauf obligation légale dont il informe le Client. Il le prévient immédiatement si une instruction lui paraît contraire au RGPD.</li>
        <li><strong>Confidentialité et sécurité</strong>&nbsp;: l'accès est réservé à des personnes tenues au secret. Les connexions sont chiffrées et chaque client n'accède qu'à ses propres données.</li>
        <li><strong>Prestataires</strong>&nbsp;: le Client autorise Kairn à recourir à Supabase (base de données, Paris), à Vercel (hébergement, société américaine) et à des outils de messagerie et de notification. La liste complète est fournie sur demande. Tout changement est annoncé 15&nbsp;jours à l'avance et le Client peut s'y opposer. Kairn impose à ces prestataires les mêmes obligations et reste responsable de leur travail envers le Client. Un transfert hors de l'Union européenne n'a lieu que sur la base d'une décision d'adéquation ou de garanties appropriées.</li>
        <li><strong>Assistance</strong>&nbsp;: Kairn aide le Client à répondre aux personnes qui exercent leurs droits et à respecter ses obligations de sécurité, d'analyse d'impact et de notification. Il le prévient au plus tard 48&nbsp;heures après avoir eu connaissance d'une violation de ces données.</li>
        <li><strong>Contrôle</strong>&nbsp;: Kairn fournit les informations qui prouvent le respect de cet article et accepte un audit, avec un préavis de 15&nbsp;jours.</li>
        <li><strong>Fin</strong>&nbsp;: à la fermeture de l'espace, Kairn restitue ces informations ou les supprime, au choix du Client, dans les 30&nbsp;jours suivant ce choix, sauf conservation imposée par la loi.</li>
      </ul>

      <h2>12. Responsabilité</h2>
      <p>
        Sauf faute lourde ou intentionnelle, la responsabilité de Kairn est <strong>limitée au montant hors taxes payé pour la commande concernée</strong>. Les dommages indirects, notamment la perte de clientèle ou de chiffre d'affaires, sont exclus.
        Aucune partie n'est responsable d'un manquement causé par un cas de force majeure au sens de l'article&nbsp;1218 du Code civil. Le présent article ne limite pas les droits que les personnes tiennent du RGPD.
      </p>

      <h2>13. Manquement et fermeture de l'espace</h2>
      <p>
        Si une partie manque gravement à ses obligations et n'y remédie pas dans les 10&nbsp;jours d'une mise en demeure écrite, l'autre peut mettre fin à la commande. Les contacts livrés restent dus et les contacts payés mais non livrés sont remboursés.
        En cas de revente des contacts ou de démarchage illicite, Kairn peut suspendre immédiatement les livraisons.
      </p>

      <h2>14. Confidentialité et référence</h2>
      <p>
        Chaque partie garde confidentielles les informations commerciales et techniques de l'autre pendant la relation et 5&nbsp;ans après sa fin.
        Kairn peut citer le nom et le logo du Client comme référence, sauf opposition écrite de sa part.
      </p>

      <h2>15. Modification des CGV</h2>
      <p>Kairn peut modifier les CGV. La version applicable est celle en vigueur à la date de la commande&nbsp;: une modification ne change pas les commandes déjà fermes.</p>

      <h2>16. Droit applicable et litiges</h2>
      <p>
        Les CGV sont soumises au <strong>droit français</strong>. Les parties cherchent d'abord une solution amiable, en écrivant à <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        À défaut, <strong>tout litige relève de la compétence exclusive du tribunal de commerce de Bordeaux</strong>, sous réserve des règles impératives contraires.
      </p>
    </LegalLayout>
  );
}
