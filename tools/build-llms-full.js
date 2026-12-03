// Generates llms-full.txt — a condensed English version of the site content
// for AI crawlers — from the translation table in translate.js.
// Re-run after content changes:  node tools/build-llms-full.js
const fs = require('fs');
const vm = require('vm');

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

const SECTIONS = [
  ['/', 'Home — Acupuncture Monique St-Arnault (Montreal)'],
  ['/sport/', 'Sports acupuncture (incl. climbing, running, cycling, racquet sports, gymnastics)'],
  ['/blog/le-printemps/', 'Article: Spring, the Season of the Wood Element'],
  ['/blog/les-allergies-du-printemps/', 'Article: Spring Allergies'],
  ['/blog/le-tao/', 'Article: The Tao'],
];

let out = `# Acupuncture Monique St-Arnault — full site content (English)

Acupuncture clinic in Montreal (Rosemont / Lacordaire), Quebec, Canada.
Practitioner: Monique St-Arnault, acupuncturist since 1990, 30,000+ treatments, Shanghai internship (1991).
Appointments by phone: +1 (514) 778-7975 (Mon-Fri 9:00-20:00). Email: acumsta@hotmail.com.
Services: acupuncture, gua sha & cupping, moxibustion, energy dietetics, facial acupuncture, mind & relaxation.
French version: https://acupuncturemoniquestarnault.com/ — English: https://acupuncturemoniquestarnault.com/en/

`;

// Articles translated in L'Atelier (blog-content/en/<slug>.md): their own
// English text replaces the hand-made one for the same article.
const path = require('path');
const ATELIER_EN = fs.existsSync(path.join('blog-content', 'en'))
  ? fs.readdirSync(path.join('blog-content', 'en')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')) : [];
for (const [route, title] of SECTIONS) {
  if (!fs.existsSync('.' + route + 'index.html')) continue; // article en brouillon : hors du site, donc hors de ce texte
  if (ATELIER_EN.some((s) => route === `/blog/${s}/`)) continue; // written out below, from L'Atelier
  out += `## ${title}\n\nURL: https://acupuncturemoniquestarnault.com/en${route}\n\n`;
  const seen = new Set();
  for (const en of Object.values(T[route] || {})) {
    const v = en.replace(/\n/g, ' ').trim();
    if (v.length < 25 || seen.has(v)) continue; // skip labels/buttons & duplicates
    seen.add(v);
    out += v + '\n\n';
  }
}

for (const slug of ATELIER_EN) {
  if (!fs.existsSync(path.join('en', 'blog', slug, 'index.html'))) continue; // French article not online
  try {
    const m = fs.readFileSync(path.join('blog-content', 'en', slug + '.md'), 'utf8').match(/^\uFEFF?---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
    if (!m) continue;
    const titre = ((m[1].match(/^(?:titre|title)\s*:\s*(.*)$/m) || [])[1] || slug).trim();
    const texte = m[2].split(/\n\s*\n/).map((b) => b.trim()).filter((b) => b && !/^!\[/.test(b))
      .map((b) => b.replace(/^#{1,6}\s+/, '').replace(/[*_`>]/g, '').replace(/\s+/g, ' ')).filter((b) => b.length >= 25);
    out += `## Article: ${titre}\n\nURL: https://acupuncturemoniquestarnault.com/en/blog/${slug}/\n\n` + texte.join('\n\n') + '\n\n';
  } catch (e) { /* unreadable: left out */ }
}
fs.writeFileSync('llms-full.txt', out);
console.log('wrote llms-full.txt (' + out.length + ' chars)');
