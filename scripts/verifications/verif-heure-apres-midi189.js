// Mission 189 (chef, 10/12) : « dentiste à 2h » = 14h. Une heure de 1h à 6h dite sans précision est l'après-midi ;
// « 2h du matin », « 2h de la nuit », « 02h00 » restent la nuit ; une durée (« dans 2h ») ne change pas.
// Lu : la règle tcApresMidi189, ses quatre usages (heure commune, plage, « décale à », déplacement) et la consigne du modèle.
// Joué : la règle elle-même, sur des phrases. Les réponses complètes de Charly sont rejouées par verif-phrases-charles.
// Usage : node verif-heure-apres-midi189.js <index.html>
const fs = require('fs');
const path = require('path');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ok = 0, ko = 0;
const verifie = (l, c, d) => { if (c) ok++; else { ko++; console.log('  KO ' + l + (d !== undefined ? ' : ' + String(d).slice(0, 300) : '')); } };

// 1. Le code.
// Les appels sont gardés (« typeof … === 'function' ») : des suites ne copient que quelques fonctions de la page.
const GARDE = "(typeof tcApresMidi189 === 'function' ? tcApresMidi189 : () => false)(";
verifie('les six appels sont gardés', page.split(GARDE).length - 1 === 6, page.split(GARDE).length - 1);
const pg = page.split(GARDE).join('tcApresMidi189(');
const fonc = page.match(/function tcApresMidi189\(s, h, idx\) \{[\s\S]*?\n\}\n/);
verifie('la règle tcApresMidi189 existe', !!fonc);
verifie('l’heure commune (tcHeureDansTexte) la suit', /return \{ h: tcApresMidi189\(s, h189, m\.index\) \? h189 \+ 12 : h189,/.test(pg));
verifie('la plage de la création (« de 2h à 3h ») la suit', /const dPM189 = tcApresMidi189\(t, d189,/.test(pg) && /plage\[3\] = String\(f189 \+ 12\)/.test(pg));
verifie('« décale à 2h » sur une proposition la suit', /tcApresMidi189\(sans, h189, heureA\.index/.test(pg) && /tcApresMidi189\(sans, h189, hn\.index\)/.test(pg));
verifie('le déplacement d’un rendez-vous de l’agenda la suit', /heures\.push\(\{ h: tcApresMidi189\(sans, h, m\.index\) \? h \+ 12 : h,/.test(pg));
verifie('la consigne du modèle la dit', page.includes('- une heure de 1h à 6h dite sans précision est l\'après-midi : "dentiste à 2h" = 14:00, "décale à 5h30" = 17:30.')
  && page.includes('Seuls "2h du matin", "2h de la nuit", "cette nuit à 2h" ou "02h00" écrit avec le zéro restent la nuit.'));
verifie('« de la nuit » ne reste pas dans le titre (« Dentiste nuit »)', page.includes('hier|matin|midi|soir|nuit|apres-midi'));

// 2. La règle, jouée.
if (fonc) {
  const tcSansAccents = (x) => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '');
  const regle = new Function('tcSansAccents', fonc[0] + '\nreturn tcApresMidi189;')(tcSansAccents);
  const cas = [
    ['rendez-vous chez le dentiste à 2h', 2, true],
    ['dentiste demain à 6h', 6, true],
    ['dentiste demain à 1h30', 1, true],
    ['dentiste demain à 7h', 7, false],
    ['dentiste demain à 12h', 12, false],
    ['dentiste demain à 2h du matin', 2, false],
    ['dentiste demain à 2h de la nuit', 2, false],
    ['cette nuit à 2h', 2, false],
    ['dentiste demain matin à 5h', 5, false],
    ['dentiste demain à 02h00', 2, false],
    ['rappelle-moi dans 2h', 2, false],
    ['bloque pendant 2h', 2, false],
    ['il y a 2h', 2, false],
  ];
  cas.forEach(function (c) {
    const idx = c[0].search(/\d/);
    verifie('« ' + c[0] + ' » : ' + (c[2] ? 'l’après-midi' : 'gardée telle quelle'), regle(c[0], c[1], idx) === c[2], regle(c[0], c[1], idx));
  });
}

if (ko) { console.log(ko + ' anomalie(s) : ' + ok + ' vérifications'); process.exit(1); }
console.log('OK : ' + ok + ' vérifications.');
