// Mission 216 (Charles, 25/12) : l'article 8 des conditions d'utilisation dit ce qui est gratuit et ce qui est payant, avec le texte
// de Charles, mot pour mot. La phrase « abonnements payants » part ; le reste de l'article 8 et les autres articles ne bougent pas.
// Usage : node verif-cgu216.js <index.html>
const fs = require('fs');
const path = require('path');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 500) : '')); };
const nu = (h) => h.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '\n').replace(/[ \t]+/g, ' ').split('\n').map((x) => x.trim()).filter(Boolean);

const d = page.indexOf('8. Ce qui est gratuit, ce qui est payant</h2>');
const f = page.indexOf('9. Propriété intellectuelle</h2>');
const art = d > -1 && f > d ? nu(page.slice(d - 120, f).replace(/^[\s\S]*?<h2/, '<h2')) : [];
const ATTENDU = [
  '8. Ce qui est gratuit, ce qui est payant',
  'TimeCool est gratuit pour les particuliers.',
  'TimeCool est gratuit aussi pour les entreprises qui s\'en servent entre collègues, pour mieux s\'organiser.',
  'TimeCool est payant pour les professionnels qui reçoivent des clients ou des patients et qui leur font payer un service ou un soin. Par exemple : un dentiste, un coiffeur, un avocat.',
  'La règle est simple : si vous faites payer la personne qui prend rendez-vous avec vous, TimeCool est payant pour vous. Sinon, TimeCool est gratuit.',
  'Les conditions tarifaires applicables sont précisées directement dans l\'application.',
  'L\'utilisateur peut interrompre son abonnement à tout moment depuis son espace personnel conformément aux modalités prévues dans l\'application.'
];
console.log('-- L’article 8 --');
verifie('le titre « 8. Ce qui est gratuit, ce qui est payant », le texte de Charles mot pour mot, puis le reste de l’article gardé', JSON.stringify(art) === JSON.stringify(ATTENDU), JSON.stringify(art));
verifie('« abonnements payants » et l’ancien titre « Abonnements et facturation » ne sont plus dans la page', page.indexOf('abonnements payants') < 0 && page.indexOf('8. Abonnements et facturation') < 0);
verifie('aucun prix dans l’article 8 (ni €, ni chiffre de prix)', !/€|\d+\s*euros?/i.test(art.join(' ')));
verifie('le numéro garde sa place : l’article 7 juste avant, le 9 juste après, chacun une seule fois',
  page.split('8. Ce qui est gratuit, ce qui est payant</h2>').length === 2 && page.lastIndexOf('>7. ', d) > -1 && page.lastIndexOf('>7. ', d) > page.lastIndexOf('>6. ', d) && f > d);

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
