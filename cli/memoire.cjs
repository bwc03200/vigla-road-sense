// Mémoire du projet, sans dépendance. MEMOIRE.md : un fait par ligne, avec sa preuve :
//   - Fait [[chemin/fichier :: texte qui doit s'y trouver]]
//   node cli/memoire.cjs verif      échoue si une preuve a disparu (fait périmé)
//   node cli/memoire.cjs lire [mot] n'affiche que les faits encore prouvés
//   node cli/memoire.cjs qui <nom>  fichiers et lignes qui citent ce nom (ce qui peut casser)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const faits = () => fs.readFileSync(path.join(root, 'MEMOIRE.md'), 'utf8').split('\n')
  .filter(l => l.startsWith('- ')).map(l => {
    const m = l.match(/^- (.+?) \[\[(.+?) :: (.+)\]\]\s*$/);
    if (!m) return { fait: l.slice(2), ok: false, preuve: 'preuve manquante' };
    let ok = false;
    try { ok = fs.readFileSync(path.join(root, m[2]), 'utf8').includes(m[3]); } catch {}
    return { fait: m[1], ok, preuve: m[2] + ' :: ' + m[3] };
  });
const SAUF = ['node_modules', '.git', '.claude', '.output', '.tanstack', '.wrangler', 'dist', 'vendor', 'test-results', 'MEMOIRE.md'];
function* fichiers(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SAUF.includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) yield* fichiers(p);
    else if (/\.([cm]?[jt]sx?|html|css|sql|json|toml|ya?ml)$/.test(e.name) && !/lock/.test(e.name)) yield p;
  }
}
const [cmd, arg] = process.argv.slice(2);
if (cmd === 'verif') {
  const l = faits(), ko = l.filter(f => !f.ok);
  ko.forEach(f => console.log('PÉRIMÉ : ' + f.fait + ' (' + f.preuve + ')'));
  console.log(`${l.length - ko.length}/${l.length} faits prouvés`);
  process.exit(ko.length || !l.length ? 1 : 0);
} else if (cmd === 'lire') {
  faits().filter(f => f.ok && (!arg || f.fait.toLowerCase().includes(arg.toLowerCase()))).forEach(f => console.log('- ' + f.fait));
} else if (cmd === 'qui' && arg) {
  const re = new RegExp('(?<![\\w$])' + arg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w$])');
  for (const p of fichiers(root)) fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => {
    if (re.test(l)) console.log(`${path.relative(root, p)}:${i + 1}: ${l.trim().slice(0, 120)}`);
  });
} else { console.log('Usage : memoire.cjs verif | lire [mot] | qui <nom>'); process.exit(1); }
