#!/usr/bin/env node
/* ==========================================================================
   Maakt content/portfolio.json uit alle projectbestanden in content/portfolio/.
   Elk project is een eigen bestand (aangemaakt via het CMS); de website leest
   één overzichtsbestand. Draait automatisch via .github/workflows/portfolio-index.yml,
   of met de hand:  node scripts/build-portfolio-index.js
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'content', 'portfolio');
const out = path.join(root, 'content', 'portfolio.json');

const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];

/* Het CMS zet de foto's van een nieuw project in uploads/portfolio/<project>/, maar schrijft
   soms een pad zonder die map in het projectbestand. Bestaat het opgeslagen pad niet,
   dan zoeken we de foto in de map van het project. */
function resolveImage(src, id) {
  if (!src || typeof src !== 'string' || /^https?:/.test(src)) return src;
  const rel = src.replace(/^\/+/, '');
  if (fs.existsSync(path.join(root, rel))) return src;
  const inFolder = `uploads/portfolio/${id}/${path.basename(rel)}`;
  if (fs.existsSync(path.join(root, inFolder))) return '/' + inFolder;
  console.warn(`Foto niet gevonden voor ${id}: ${src}`);
  return src;
}

const projects = [];
for (const f of files) {
  try {
    const p = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (!p || typeof p !== 'object') continue;
    const id = f.replace(/\.json$/, '');
    if (Array.isArray(p.images)) p.images = p.images.map((i) => resolveImage(typeof i === 'string' ? i : i && (i.image || i.src), id)).filter(Boolean);
    if (p.logo) p.logo = resolveImage(p.logo, id);
    projects.push({ id, ...p });
  } catch (e) {
    console.warn(`Overgeslagen (geen geldige JSON): ${f}`);
  }
}
// nieuwste eerst; projecten zonder datum achteraan
projects.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || a.id.localeCompare(b.id));

const json = JSON.stringify({ projects }, null, 2) + '\n';
const old = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
if (old !== json) {
  fs.writeFileSync(out, json);
  console.log(`content/portfolio.json bijgewerkt: ${projects.length} project(en).`);
} else {
  console.log(`content/portfolio.json was al actueel (${projects.length} project(en)).`);
}
