// Generates pre-rendered English pages under /en/ from the French pages,
// using the translation table in translate.js. Re-run after editing French
// copy or translations:  node tools/build-en.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SITE = 'https://acupuncturemoniquestarnault.com';
const PAGES = {
  '/': 'index.html',
  '/blog/': 'blog/index.html',
  '/sport/': 'sport/index.html',
  '/blog/le-printemps/': 'blog/le-printemps/index.html',
  '/blog/les-allergies-du-printemps/': 'blog/les-allergies-du-printemps/index.html',
  '/blog/le-tao/': 'blog/le-tao/index.html',
};
// Un article mis en brouillon (ou supprime) n'a plus de page francaise :
// build-blog.js l'a retire avec sa version anglaise. On ne la refabrique pas
// (et on ne plante pas, ce qui bloquerait tout le deploiement).
for (const [route, file] of Object.entries(PAGES)) {
  if (!fs.existsSync(file)) { delete PAGES[route]; console.log(`build-en: skip ${route} (page francaise absente : brouillon ?)`); }
}

// ── extract T from translate.js ──────────────────────────────────────────
const src = fs.readFileSync('translate.js', 'utf8');
const sandbox = {
  localStorage: { getItem: () => null, setItem: () => {} },
  window: { location: { pathname: '/' } },
  document: { addEventListener: () => {} },
};
const captured = src.replace(/var T = \{/, 'globalThis.__T = {').replace(/\bT\b(?=\.|\[)/g, '__T');
vm.createContext(sandbox);
sandbox.globalThis = sandbox;
vm.runInContext(captured, sandbox);
const T = sandbox.__T;
if (!T) { console.error('could not extract T from translate.js'); process.exit(1); }

const norm = (s) => s.replace(/['‘’ʼ]/g, '’').replace(/[“”]/g, '”').replace(/ /g, ' ');
const decodeEnt = (s) =>
  s.replace(/&nbsp;|&#160;/g, ' ').replace(/&#0?39;|&apos;/g, "'").replace(/&#8217;|&rsquo;/g, '’')
   .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');

function mapFor(route) {
  const m = {};
  for (const src of [T.common || {}, T[route] || {}]) for (const k of Object.keys(src)) m[norm(k)] = src[k];
  return m;
}

// ── translate visible text nodes (mirrors translate.js applyEN) ──────────
function translateBody(html, map) {
  const parts = html.split(/(<[^>]*>)/);
  let skip = null; // inside script/style/noscript/textarea
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.startsWith('<')) {
      const m = p.match(/^<\s*(\/?)(script|style|noscript|textarea)\b/i);
      if (m) skip = m[1] ? null : m[2].toLowerCase();
      continue;
    }
    if (skip || !p.trim()) continue;
    const decoded = decodeEnt(p);
    const key = norm(decoded.trim());
    if (map[key] !== undefined) {
      parts[i] = decoded.replace(decoded.trim(), map[key]).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
  }
  return parts.join('');
}

function translateTitle(title, map) {
  return title.split(' - ').map((part) => map[norm(part.trim())] !== undefined ? map[norm(part.trim())] : part).join(' - ');
}

// English FAQPage for /en/ (mirrors the French FAQ on the home page)
const EN_FAQ = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    { '@type': 'Question', name: 'What is acupuncture?', acceptedAnswer: { '@type': 'Answer', text: 'Acupuncture is a traditional Chinese medicine practice that uses fine needles to stimulate precise points on the body, promoting the balance of Qi (vital energy) and overall well-being.' } },
    { '@type': 'Question', name: 'What conditions can acupuncture help with?', acceptedAnswer: { '@type': 'Answer', text: 'Acupuncture effectively addresses chronic and acute pain, stress and anxiety, digestive disorders, women’s health (menstrual cycles, menopause, fertility), seasonal allergies and insomnia, and promotes deep relaxation.' } },
    { '@type': 'Question', name: 'Where is the Acupuncture Monique St-Arnault clinic in Montreal?', acceptedAnswer: { '@type': 'Answer', text: 'The clinic is located in Montreal in the Rosemont neighbourhood, near Lacordaire. Postal code: H1M 2N1. Phone: (514) 778-7975.' } },
    { '@type': 'Question', name: 'How do I book an acupuncture appointment?', acceptedAnswer: { '@type': 'Answer', text: 'Appointments are booked by phone at (514) 778-7975 (Monday to Friday, 9:00 AM to 8:00 PM). If Monique is in a session, leave a voicemail or text at the same number and she will call you back personally. Email: acumsta@hotmail.com.' } },
    { '@type': 'Question', name: 'How long has Monique St-Arnault practiced acupuncture?', acceptedAnswer: { '@type': 'Answer', text: 'Monique St-Arnault has practiced acupuncture since 1990 — over 35 years of experience in traditional Chinese medicine and personalized care in Montreal, with more than 30,000 treatments given.' } },
    { '@type': 'Question', name: 'What services does the Acupuncture Monique St-Arnault clinic offer?', acceptedAnswer: { '@type': 'Answer', text: 'The clinic offers acupuncture, gua sha and cupping, moxibustion, energy dietetics (Chinese dietary therapy), mind and relaxation care, and facial acupuncture.' } },
  ],
};

const hreflang = (route) =>
  `<link rel="alternate" hreflang="fr" href="${SITE}${route}">\n<link rel="alternate" hreflang="en" href="${SITE}/en${route}">\n<link rel="alternate" hreflang="x-default" href="${SITE}${route}">`;

// ── 0. articles translated in L'Atelier: blog-content/en/<slug>.md ───────
// L'Atelier saves an article's English version on its own. Its page is made
// with the same dress as every English page: we take the French page, put the
// ENGLISH title, summary, date, category and text in it, and the steps below
// translate the header, menu, footer and sidebar as for any page. If an article
// also has a hand-made translation (translate.js), the Atelier version wins.
const BB = require('./build-blog.js');
const crypto = require('crypto');
const slugDe = (v) => String(v).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
const EN_MD = {};

function versionAnglaise(h, o) {
  const SUF = ' - Acupuncture Monique St-Arnault';
  const desc = String(o.en.description || '').trim();
  const url = `${BB.SITE}/en/blog/${o.slug}/`;
  const image = BB.relImg(o.fr.image);
  const tags = String(o.en.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  const map = mapFor(o.route);
  const frCat = String(o.fr.categorie || o.fr.category || String(o.fr.tags || '').split(',')[0] || '').trim();
  const categorie = tags[0] || map[norm(frCat)] || frCat;
  const auteur = String(o.fr.auteur || o.fr.author || 'Monique St-Arnault').trim();
  // head: title, summary (meta + og + twitter), structured data
  const frDesc = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${BB.esc(o.titre)}${SUF}</title>`);
  if (frDesc) h = h.split(`content="${frDesc}"`).join(`content="${BB.attr(desc)}"`);
  h = h.replace(/((?:property|name)="(?:og|twitter):title" content=")[^"]*(")/g, `$1${BB.attr(o.titre)}${SUF}$2`);
  h = h.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (m, json) => {
    try {
      const d = JSON.parse(json);
      if (d['@type'] === 'BlogPosting') Object.assign(d, { headline: o.titre, description: desc, inLanguage: 'en-CA', url, mainEntityOfPage: { '@type': 'WebPage', '@id': url } });
      else if (d['@type'] === 'BreadcrumbList') d.itemListElement = [
        { '@type': 'ListItem', position: 1, name: 'Home', item: BB.SITE + '/en/' },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: BB.SITE + '/en/blog/' },
        { '@type': 'ListItem', position: 3, name: o.titre, item: url }];
      else return m;
      return `<script type="application/ld+json">${JSON.stringify(d)}</script>`;
    } catch (e) { return m; }
  });
  // cover: title, subtitle (its own, else the hand-made translation, else none), « author › date › category »
  h = h.replace(/(<header class="msa-cover"[\s\S]*?<h1>)[\s\S]*?(<\/h1>)/, `$1${BB.esc(o.titre)}$2`);
  h = h.replace(/<p class="sub">([\s\S]*?)<\/p>/, (m, sub) => {
    const s = String(o.en.sous_titre || o.en.subtitle || '').trim() || map[norm(decodeEnt(sub).trim())] || '';
    return s ? `<p class="sub">${BB.esc(s)}</p>` : '';
  });
  const fil = [BB.esc(auteur), o.fr.date ? BB.esc(BB.enDate(o.fr.date)) : '', categorie ? BB.esc(categorie) : ''].filter(Boolean).join(' <i>›</i> ');
  h = h.replace(/<p class="fil">[\s\S]*?<\/p>/, `<p class="fil">${fil}</p>`);
  // the article itself: text, main photo after paragraph 1, keywords, share links
  const debut = h.indexOf('<article>'), fin = h.indexOf('</article>', debut);
  if (debut < 0 || fin < 0) throw new Error('page francaise sans <article>');
  const corps = BB.insererImageArticle(BB.renderMarkdown(BB.sansDoublonPhotoPrincipale(o.body, image)), image, o.en.image_alt || o.titre)
    + (tags.length ? `\n      <p class="tags">${tags.map((t) => '#' + BB.esc(t)).join('&nbsp; &nbsp;')}</p>` : '')
    + '\n      ' + BB.rangeePartage(url, o.titre);
  h = h.slice(0, debut + '<article>'.length) + '\n      ' + corps + '\n    ' + h.slice(fin);
  // fingerprint of the English source: tells build-blog.js this page came from blog-content/en/
  return h.replace(/(<!-- version-source: [0-9a-f]{40} -->)/, `$1<!-- version-source-en: ${o.version} -->`);
}

const DIR_EN = path.join('blog-content', 'en');
if (fs.existsSync(DIR_EN)) {
  const sources = {};
  for (const f of fs.readdirSync('blog-content').filter((x) => x.endsWith('.md') && x.toLowerCase() !== 'readme.md')) {
    try { const { data } = BB.parseFront(fs.readFileSync(path.join('blog-content', f), 'utf8')); sources[slugDe(data.slug || f.replace(/\.md$/i, ''))] = data; } catch (e) { /* unreadable */ }
  }
  for (const f of fs.readdirSync(DIR_EN).filter((x) => x.endsWith('.md'))) {
    try {
      const slug = slugDe(f.replace(/\.md$/i, ''));
      const route = `/blog/${slug}/`;
      const frFile = path.join('blog', slug, 'index.html');
      const fr = sources[slug];
      if (!fr || !fs.existsSync(frFile)) { console.log(`build-en: ${route} — English version kept aside (French article not online)`); continue; }
      const brut = fs.readFileSync(path.join(DIR_EN, f));
      const { data, body } = BB.parseFront(brut.toString('utf8'));
      const titre = String(data.titre || data.title || '').trim();
      if (!titre || !body.trim()) continue;
      const version = crypto.createHash('sha1').update(`blob ${brut.length}\0`).update(brut).digest('hex');
      EN_MD[route] = versionAnglaise(fs.readFileSync(frFile, 'utf8'), { slug, route, fr, en: data, body, titre, version });
      PAGES[route] = frFile;
    } catch (e) { console.warn('build-en: ' + f + ' skipped — ' + e.message); }
  }
}

// ── 1. inject hreflang into the French pages ─────────────────────────────
for (const [route, file] of Object.entries(PAGES)) {
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/<link rel="alternate" hreflang[^>]*>\n?/g, ''); // idempotent
  html = html.replace(/(<link rel="canonical"[^>]*>)/, `$1\n${hreflang(route)}`);
  fs.writeFileSync(file, html);
}

// ── 2. build /en/ copies ─────────────────────────────────────────────────
for (const [route, file] of Object.entries(PAGES)) {
  const map = mapFor(route);
  let html = EN_MD[route] || fs.readFileSync(file, 'utf8');

  // head: language + canonical/og point at the EN URL
  html = html.replace(/<html\s+lang="fr-CA"/i, '<html lang="en"');
  html = html.replace(/(rel="canonical" href="[^"]*?)\.com\//, '$1.com/en/');
  html = html.replace(/(property="og:url" content="[^"]*?)\.com\//, '$1.com/en/');
  html = html.replace(/(property="og:locale" content=")fr_CA(")/, '$1en_CA$2');
  html = html.replace(/<title>([^<]*)<\/title>/, (_, t) => `<title>${translateTitle(decodeEnt(t), map)}</title>`);
  html = html.replace(/(<meta name="description" content=")([^"]*)(")/, (_, a, d, b) => {
    const k = norm(decodeEnt(d).trim());
    return a + (map[k] !== undefined ? map[k].replace(/"/g, '&quot;') : d) + b;
  });

  // internal links to translated pages -> /en/ equivalents (longest path first
  // so /blog/le-tao/ is rewritten before the /blog/ listing link)
  for (const p of Object.keys(PAGES).sort((a, b) => b.length - a.length)) {
    html = html.split(`href="${p}"`).join(`href="/en${p}"`);
  }

  html = translateBody(html, map);

  // English structured data on /en/ pages
  html = html.replace(/"inLanguage": "fr-CA"/g, '"inLanguage": "en-CA"');
  if (route === '/') {
    html = html.replace(/<script type="application\/ld\+json">\s*\{\s*"@context": "https:\/\/schema\.org",\s*"@type": "FAQPage"[\s\S]*?<\/script>/, '<script type="application/ld+json">' + JSON.stringify(EN_FAQ) + '</script>');
    html = html.replace(/"description": "Depuis 1990[^"]*"/, '"description": ' + JSON.stringify('Since 1990, Monique St-Arnault has offered personalized acupuncture care in Montreal. Specialized in pain management, stress, digestion and women’s health.'));
  }

  // Variante anglaise d'une image : si /images/blog/X-en.webp existe, la page
  // anglaise l'utilise a la place de X.webp. Convention valable pour toute
  // image future dont les legendes sont en francais (schemas, captures).
  html = html.replace(/\/images\/blog\/([A-Za-z0-9._-]+)\.(webp|png|jpg|jpeg|svg)/g, (m, nom, ext) => {
    if (nom.endsWith('-en')) return m;
    return fs.existsSync(path.join('images', 'blog', nom + '-en.' + ext)) ? `/images/blog/${nom}-en.${ext}` : m;
  });

  // Le bouton « Rendez-vous » de l'en-tete pointe vers l'accueil FRANCAIS ;
  // sur une page anglaise il doit mener a l'accueil anglais.
  html = html.split('href="/#sec-1"').join('href="/en/#sec-1"');

  // Le champ de recherche de la barre laterale envoie vers /blog/ ; depuis une
  // page anglaise il doit rester dans le blogue anglais.
  html = html.split('action="/blog/"').join('action="/en/blog/"');

  // translateBody ne parcourt que les noeuds de TEXTE : les libelles ranges
  // dans un attribut (placeholder, aria-label) restaient en francais.
  // Messages du bouton « Copier le lien » : ils vivent dans un <script>, que
  // translateBody ignore volontairement (on ne traduit pas du code).
  for (const [fr, en] of [['Lien copié !', 'Link copied!'], ['Copie refusée', 'Copy blocked']]) {
    html = html.split("'" + fr + "'").join("'" + en + "'");
  }

  // Les textes alternatifs des images passent aussi par le dictionnaire :
  // ils comptent pour les lecteurs d'ecran et pour le referencement.
  // og:title / twitter:title : l'apercu affiche quand on partage la page.
  // Ils portaient le titre FRANCAIS ; translateTitle sait les traiter puisque
  // c'est le meme format que la balise <title>.
  html = html.replace(/((?:property|name)="(?:og|twitter):title" content=")([^"]*)(")/g,
    (m, a, t, b) => a + translateTitle(decodeEnt(t), map).replace(/"/g, '&quot;') + b);

  html = html.replace(/(alt|aria-label|placeholder|title|content)="([^"]+)"/g, (m, att, val) => {
    const k = norm(decodeEnt(val).trim());
    return map[k] !== undefined ? `${att}="${map[k].replace(/"/g, '&quot;')}"` : m;
  });

  for (const [fr, en] of [['Rechercher…', 'Search…'],
                          ['Rechercher un article', 'Search articles'],
                          ['Lancer la recherche', 'Search'],
                          ['Partager cet article', 'Share this article']]) {
    html = html.split('placeholder="' + fr + '"').join('placeholder="' + en + '"');
    html = html.split('aria-label="' + fr + '"').join('aria-label="' + en + '"');
  }

  // Barre laterale « Recent Articles » : la version francaise y met les deux
  // articles les plus recents, qui n'ont pas forcement de version anglaise —
  // leur titre s'affichait alors en francais. On RECONSTRUIT la section a
  // partir des seuls articles traduits ; s'il n'en reste aucun, la section
  // entiere disparait plutot que de laisser un titre sans contenu.
  html = html.replace(/(<section><h2>Recent Articles<\/h2>)([\s\S]*?)(<\/section>)/,
    (bloc, ouvre, _corps, ferme) => {
      const ici = route.replace(/^\/blog\/|\/$/g, '');
      const autres = fs.existsSync(path.join('en', 'blog'))
        ? fs.readdirSync(path.join('en', 'blog'), { withFileTypes: true })
            .filter((d) => d.isDirectory() && d.name !== ici)
            .map((d) => {
              try {
                const h = fs.readFileSync(path.join('en', 'blog', d.name, 'index.html'), 'utf8');
                return {
                  slug: d.name,
                  titre: ((h.match(/<title>([^<]*)<\/title>/) || [])[1] || '')
                           .replace(/\s*-\s*Acupuncture Monique St-Arnault\s*$/, '').trim(),
                  image: (h.match(/og:image" content="([^"]*)"/) || [])[1] || '',
                  date: ((h.match(/"datePublished":"([^"]*)"/) || [])[1] || '').slice(0, 10),
                };
              } catch (e) { return null; }
            })
            .filter((x) => x && x.titre)
            .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
            .slice(0, 2)
        : [];
      if (!autres.length) return '';
      const cartes = autres.map((a) => {
        const fond = a.image ? ` style="background-image:url('${a.image.replace(/'/g, '%27')}')"` : '';
        const quand = a.date ? new Date(a.date + 'T12:00:00Z').toLocaleDateString('en-CA',
          { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';
        return `<a class="side-post" href="/en/blog/${a.slug}/"${fond}><span class="t">`
             + `<b>${a.titre.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</b>`
             + (quand ? `<span>${quand}</span>` : '') + `</span></a>`;
      }).join('');
      return ouvre + cartes + ferme;
    });

  // Meme avertissement que pour la page sport : ces pages ont deja perdu des
  // traductions saisies a la main lors d'un rebuild.
  // La page source peut deja porter la banniere (cas de sport/index.html,
  // lui-meme genere) : on ne la double pas.
  if (html.indexOf('FICHIER GENERE') < 0) {
  html = html.replace('<head>', '<head>\n<!-- ATTENTION : FICHIER GENERE AUTOMATIQUEMENT. Ne le modifiez pas a la main :\n     toute retouche sera effacee au prochain build. Modifiez tools/build-en.js et translate.js. -->');
  }

  const out = path.join('en', route === '/' ? '' : route.slice(1), 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log('built', out);
}
console.log('done');
