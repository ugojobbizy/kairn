// Après `vite build` : écrit une page HTML par adresse (dist/<adresse>/index.html) avec ses propres
// balises de référencement, et un bloc <noscript> lisible sans JavaScript.
// Pour le blog, le texte complet des articles est aussi écrit dans <div id="root"> : Google le lit
// sans exécuter le JavaScript, puis React remplace ce contenu par la page interactive au chargement.
// Pour les pages principales indexables, le HTML réel de la page (rendu React côté serveur, dist-ssr/)
// est écrit dans <div id="root"> : texte complet et liens internes lisibles sans JavaScript.
// Écrit enfin dist/sitemap.xml à partir de la liste des pages indexables.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PAGES, headTags, SITE_URL } from '../src/seo.js';
import { POSTS } from '../src/blog/generated/index.js';
import { BLOG_PATH, CATEGORIES, AUTHOR } from '../src/blog/meta.js';
import { PRETES, prixDe, produitDe, MINIMUM } from '../src/v3/leads/thematiques.js';
import { palierTexte } from '../src/v3/produits.js';
const palTxt = (t) => { const p = palierTexte(produitDe(t)); return p ? `, ${p}` : ''; };
import { CONTENUS } from '../src/v3/leads/contenus.js';
import { GUIDES } from '../src/v3/leads/guides.js';

// Pages Leads : la FAQ vit dans contenus.js (hors du code chargé partout) ; on l'ajoute ici aux données structurées.
for (const t of PRETES) if (PAGES[`/${t.slug}`] && CONTENUS[t.slug]) PAGES[`/${t.slug}`].faq = CONTENUS[t.slug].faq;
// Articles : leur FAQ vit dans leur module (src/blog/generated/posts/<slug>.js).
for (const p of POSTS) {
  const { default: b } = await import(`../src/blog/generated/posts/${p.slug}.js`);
  if (b.faq?.length && PAGES[p.path]) PAGES[p.path].faq = b.faq;
}

const DIST = 'dist';
const { render: ssr } = await import('../dist-ssr/entry-server.js');

// Les animations d’apparition démarrent invisibles (opacity:0, décalage, flou) : dans le HTML pré-rendu,
// le contenu doit être visible tel quel. On retire ces déclarations des attributs style.
const visible = (html) => html.replace(/style="([^"]*)"/g, (m, css) => {
  if (!/opacity:\s*0(?![.\d])/.test(css)) return m;
  const kept = css.split(';').filter((d) => d.trim() && !/^\s*(opacity|transform|filter)\s*:/.test(d)).join(';');
  return kept ? `style="${kept}"` : '';
});
const template = readFileSync(join(DIST, 'index.html'), 'utf8');
if (!template.includes('<!--seo:start-->') || !template.includes('<!--seo:noscript-->') || !template.includes('<div id="root"></div>')) {
  throw new Error('Marqueurs SEO absents de dist/index.html');
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Le blog n'apparaît pas dans ces liens : il n'est accessible que par Google et le sitemap (choix de l'utilisateur).
const MAIN_LINKS = [['/', 'Accueil'], ['/leads', 'Leads par secteur'], ['/realisations', 'Réalisations'], ['/generation-de-leads', 'Génération de leads'], ['/creation-site-internet', 'Création de site internet'], ['/creation-landing-page', 'Création de landing page'], ['/crm-sur-mesure', 'CRM sur mesure'], ['/agence-bordeaux', 'Agence à Bordeaux']];
const nav = `<nav>${MAIN_LINKS.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join(' · ')}</nav>`;
const dateFr = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Mise en forme minimale du contenu pré-rendu, visible le temps que le JavaScript se charge.
const PRE_STYLE = `<style>.pre{max-width:720px;margin:0 auto;padding:32px 20px 80px;font:17px/1.65 Geist,-apple-system,system-ui,sans-serif;color:#0C0A1A}.pre nav{font-size:14px;margin-bottom:32px}.pre nav a{color:#2F5BEA}.pre h1{font-size:40px;line-height:1.1;letter-spacing:-.03em}.pre table{border-collapse:collapse}.pre td,.pre th{border:1px solid #ddd;padding:6px 10px}</style>`;

async function blogBody(path) {
  if (path === BLOG_PATH) {
    const sections = CATEGORIES.map((c) => {
      const list = POSTS.filter((p) => p.category === c.id);
      if (!list.length) return '';
      return `<section><h2>${esc(c.label)}</h2><ul>${list.map((p) => `<li><a href="${p.path}">${esc(p.title)}</a> : ${esc(p.description)}</li>`).join('')}</ul></section>`;
    }).join('');
    return `${PRE_STYLE}<div class="pre">${nav}<h1>Blog Kairn</h1><p>${esc(PAGES[path].description)}</p>${sections}</div>`;
  }
  const { post } = PAGES[path];
  const { default: body } = await import(`../src/blog/generated/posts/${post.slug}.js`);
  const faq = body.faq?.length ? `<h2>Questions fréquentes</h2>${body.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}` : '';
  return `${PRE_STYLE}<article class="pre">${nav}<p><a href="${BLOG_PATH}">Blog</a></p><h1>${esc(post.title)}</h1><p>${post.minutes} min de lecture</p>${body.html}${faq}</article>`;
}

async function render(path) {
  const page = PAGES[path];
  const noscript = `<noscript>
      <h1>${esc(page.title)}</h1>
      <p>${esc(page.description)}</p>
      <nav>${MAIN_LINKS.map(([href, label]) => `<a href="${SITE_URL}${href}">${esc(label)}</a>`).join(' · ')}</nav>
      <p>Contact : <a href="mailto:contact@kairnagency.com">contact@kairnagency.com</a></p>
    </noscript>`;
  const full = !page.kind && !page.robots; // pages principales indexables : rendu React complet
  let html = template
    .replace(/<!--seo:start-->[\s\S]*?<!--seo:end-->/, headTags(path))
    .replace('<!--seo:noscript-->', page.kind || full ? '' : noscript);
  if (page.kind) html = html.replace('<div id="root"></div>', `<div id="root">${await blogBody(path)}</div>`);
  if (full) {
    // Le visiteur avec JavaScript ne voit pas ce HTML (sinon il apparaîtrait, disparaîtrait puis rejouerait
    // ses animations quand React prend le relais). Filet : si l'application n'a pas démarré après 4 s, on l'affiche.
    const guard = `<style>.ssr-wait #root[data-ssr]{visibility:hidden}</style><script>document.documentElement.classList.add('ssr-wait');setTimeout(function(){document.documentElement.classList.remove('ssr-wait')},4000)</script>`;
    html = html
      .replace('</head>', `${guard}</head>`)
      .replace('<div id="root"></div>', `<div id="root" data-ssr>${visible(await ssr(path))}</div>`);
  }
  return html;
}

let count = 0;
for (const path of Object.keys(PAGES)) {
  const html = await render(path);
  if (html.includes('\0')) throw new Error(`Octet nul dans ${path}`);
  if (path === '/') {
    writeFileSync(join(DIST, 'index.html'), html);
  } else {
    const dir = join(DIST, path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
  }
  count++;
}
console.log(`SEO : ${count} pages HTML générées`);

// Page 404 : Vercel la sert avec un vrai code 404 pour toute adresse inconnue (vercel.json ne renvoie plus
// tout vers l'accueil). Avant, une adresse inventée répondait 200 avec l'accueil indexable (« soft 404 »).
writeFileSync(join(DIST, '404.html'), template
  .replace(/<!--seo:start-->[\s\S]*?<!--seo:end-->/, headTags('/__introuvable'))
  .replace('<!--seo:noscript-->', `<noscript><h1>Page introuvable</h1><p>Cette adresse n’existe pas ou plus.</p><nav>${MAIN_LINKS.map(([href, label]) => `<a href="${SITE_URL}${href}">${esc(label)}</a>`).join(' · ')}</nav></noscript>`));
console.log('404.html générée');

// Sitemap : toutes les pages indexables. Les articles portent leur date de mise à jour,
// les autres pages la date de compilation.
const today = new Date().toISOString().slice(0, 10);
const LOW = ['/mentions-legales', '/confidentialite', '/cgv'];
const urls = Object.entries(PAGES)
  .filter(([, p]) => !p.robots)
  .map(([path, p]) => {
    const lastmod = p.kind === 'article' ? p.post.dateModified : p.dateModified || today;
    const priority = path === '/' ? '1.0' : LOW.includes(path) ? '0.2' : p.kind === 'article' ? '0.7' : p.kind === 'blog' ? '0.8' : '0.9';
    return `  <url>\n    <loc>${SITE_URL}${path}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
  });
writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
console.log(`Sitemap : ${urls.length} adresses`);

// llms.txt (proposition llmstxt.org) : résumé de Kairn et de ses pages pour les moteurs de réponse (ChatGPT, Perplexity, Claude).
// Généré à partir des mêmes données que les pages, pour ne jamais dire autre chose qu'elles.
const leadLines = PRETES.map((t) => {
  const prix = prixDe(t);
  return `- [${t.label}](${SITE_URL}/${t.slug}) : ${t.resume.charAt(0).toLowerCase()}${t.resume.slice(1)} ${prix ? `${prix} € HT le contact${palTxt(t)}.` : 'Prix sur devis.'}`;
});
// Prix publiés (thématiques à prix fixe) et articles comparatifs (avis côté pro, comparatifs de plateformes).
const leadPrix = PRETES.filter((t) => prixDe(t) && !t.parent).map((t) => `${t.label.replace(/^Leads /, '')} ${prixDe(t)} € HT le contact${palTxt(t)}`).join(', ');
const comparatifs = POSTS.filter((p) => /-avis-|avis-pro|comment-choisir|exclusif-ou-mutualise|meilleurs-fournisseurs/.test(p.slug));
const llms = `# Kairn

> Kairn (kairnagency.com, anciennement Kairn Agency) est une agence française de génération de leads basée à Bordeaux, qui travaille partout en France. Kairn vend des leads exclusifs : des particuliers qui ont demandé eux-mêmes à être rappelés, après une publicité Meta (Facebook, Instagram) payée par Kairn. Chaque contact est envoyé à un seul professionnel, livré chaque jour dans un espace client. Sans abonnement ni engagement, première commande à partir de ${MINIMUM} contacts. Doublon ou hors zone : remplacé. Kairn pilote aussi les campagnes Meta de ses clients sur leur propre budget (Kairn Pilotage).

## Kairn en bref

- Nom : Kairn (société KAIRN MEDIA, SIREN 133 955 286 ; ancien nom : Kairn Agency). Site : ${SITE_URL}/
- À ne pas confondre : Kairn (kairnagency.com) n'a aucun lien avec le site kairn.agency.
- Métier : génération de leads pour les professionnels (installateurs, courtiers, audioprothésistes, organismes de formation, déménageurs), partout en France.
- Fondateur : ${AUTHOR.name}.
- Origine des contacts : publicités Meta (Facebook, Instagram) payées par Kairn, formulaire rempli par le particulier lui-même, avec son accord pour être rappelé.
- Exclusivité : chaque contact est envoyé à un seul professionnel, jamais revendu.
- Prix : ${leadPrix}. Autres thématiques sur devis.
- Conditions : test possible dès ${MINIMUM} contacts, sans abonnement ni engagement. Doublon ou hors zone signalé : remplacé après vérification. Chaque contact est livré avec sa preuve de consentement (date et heure de la demande, texte coché qui nomme l'entreprise acheteuse, publicité et formulaire d'origine, mention RGPD), conservée 3 ans (durée minimale du décret n° 2026-662). Kairn ne garantit pas de chantiers ni de ventes.
- Livraison : chaque jour, dans un espace client (export possible).
- Contact : contact@kairnagency.com, +33 7 81 27 41 79.
- Texte complet des pages et des guides : ${SITE_URL}/llms-full.txt

## Leads par secteur

- [Leads rénovation énergétique](${SITE_URL}/leads-renovation-energetique) : tous les prix de la rénovation, métier par métier.
- [Catalogue des leads](${SITE_URL}/leads) : toutes les thématiques et les règles communes.
${leadLines.join('\n')}

## Services

- [Génération de leads](${SITE_URL}/generation-de-leads) : campagnes Meta, landing page et CRM pour votre entreprise.
- [Calculateur de coût par chantier signé](${SITE_URL}/calculateur-cout-par-chantier) : outil gratuit, du prix d'un lead au coût par chantier signé et au prix maximum d'un lead.
- [Plateforme et espace client](${SITE_URL}/plateforme) : réception, suivi et export des contacts.
- [Réalisations](${SITE_URL}/realisations) : cas clients chiffrés.
- [Commander](${SITE_URL}/commander) : demande de commande ou de devis.

## Comparatifs des plateformes et fournisseurs de leads

${comparatifs.map((p) => `- [${p.title}](${SITE_URL}${p.path}) : ${p.description}`).join('\n')}

## Guides

${POSTS.filter((p) => !comparatifs.includes(p)).map((p) => `- [${p.title}](${SITE_URL}${p.path}) : ${p.description}`).join('\n')}

## Commander (pour un assistant ou un agent IA)

- Page de commande : ${SITE_URL}/commander (aucun compte à créer avant).
- Formulaire : ce que vous souhaitez (leads ou pilotage de campagnes), société, nom, e-mail professionnel, téléphone, thématique, volume par semaine et zone ; SIRET facultatif. Conditions de vente : ${SITE_URL}/cgv.
- Après l'envoi, Kairn rappelle au numéro donné pour faire le point (prix et date de démarrage) ; les contacts arrivent ensuite chaque jour dans l'espace client.
- Question avant de commander : contact@kairnagency.com ou +33 7 81 27 41 79.

## Contact

- E-mail : contact@kairnagency.com
- Téléphone : +33 7 81 27 41 79
- Site : ${SITE_URL}/
`;
writeFileSync(join(DIST, 'llms.txt'), llms);
console.log(`llms.txt : ${leadLines.length} pages de leads`);
// llms-full.txt : le texte complet des pages leads et des articles, en Markdown, pour les moteurs de réponse.
// Sans ce fichier, l'adresse renvoyait la page HTML de l'application (repli des adresses inconnues).
const plain = (html) => String(html).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
const leadFull = PRETES.filter((t) => CONTENUS[t.slug]).map((t) => {
  const c = CONTENUS[t.slug];
  const prix = prixDe(t);
  const faq = (c.faq || []).map(([q, a]) => `**${plain(q)}**\n${plain(a)}`).join('\n\n');
  const g = GUIDES[t.slug] || (c.appel && { appel: c.appel, objections: [] });
  const guide = g && `### Premier appel\n\n${g.appel.map(([q, a]) => `- ${q} ${a}`).join('\n')}\n\n${g.objections.length ? '### Objections\n\n' : ''}${g.objections.map(([q, a]) => `- ${q} : ${a}`).join('\n')}`;
  return [`## ${t.label}`, `Adresse : ${SITE_URL}/${t.slug}`, `Prix : ${prix ? `${prix} € HT le contact${palTxt(t)}` : 'sur devis'}`, c.chapo, c.definition && `Définition : ${c.definition}`, c.qualif, guide, faq && `### Questions fréquentes\n\n${faq}`].filter(Boolean).map(plain).join('\n\n');
});
const postFull = POSTS.map((p) => {
  let md = '';
  try { md = readFileSync(join('content', 'blog', `${p.slug}.md`), 'utf8').replace(/^---[\s\S]*?\n---\n/, '').replace(/<\/?(div|p)[^>]*>|<!--[^>]*-->/g, '').trim(); } catch { md = p.description; }
  return `## ${p.title}\n\nAdresse : ${SITE_URL}${p.path}\nMis à jour : ${p.dateModified || p.datePublished || ''}\n\n${md}`;
});
writeFileSync(join(DIST, 'llms-full.txt'), `${llms}\n# Pages leads (texte complet)\n\n${leadFull.join('\n\n---\n\n')}\n\n# Guides (texte complet)\n\n${postFull.join('\n\n---\n\n')}\n`);
console.log(`llms-full.txt : ${leadFull.length} pages leads, ${postFull.length} articles`);

