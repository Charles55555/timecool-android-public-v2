// Mission 158 (Charles, 06/12) : les boutons en haut de Charly IA dans le nouvel ordre, et rien d'autre ne change.
// 1. Créer un nouveau rdv  2. Quand suis-je libre ?  3. Photo → rendez-vous  4. Créer mon agenda  5. Prévenir d'un retard
// 6. Gérer un imprévu  7. Je suis malade, décale tout  8. Rendez-vous à plusieurs  9. Retrouver un contact
// Mission 184 (Charles, 09/12) : six libellés changent (même geste) ; les cinq nouvelles lignes sont vues par verif-plus184.
// Une seule rangée dans la page (démo, téléphone, PC, toutes les langues) ; la mission 151 la montre dans l'ordre du code,
// 1re ligne puis 2e ligne (verif-pastilles-une-ligne le joue dans Chrome). Ici : le code, mot pour mot.
// Usage : node verif-ordre-boutons158.js <index.html>
const fs = require('fs'), path = require('path');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ok = 0, ko = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 400) : '')); };

// L'ordre voulu, avec pour chacun son libellé et ses couleurs d'avant (fond, texte, bordure) : seuls les places changent.
const ATTENDU = [
  ['rdv', '➕ Créer un nouveau rdv', '#e6f4ea', 'var(--g-green)', '#b9e1c4'],
  ['libre', '🕐 Quand suis-je libre ?', '#e6f4ea', 'var(--g-green)', '#b9e1c4'],
  ['photo', '📸 Photo → rendez-vous', '#fff4e0', '#8a6500', '#fbd784'],
  ['agenda', '📅 Aide-moi à créer mon agenda.', '#e8f0fe', 'var(--g-blue)', '#c8d7ee'],
  ['retard', '⏰ Préviens que je vais être en retard.', '#fff4e0', '#8a6500', '#fbd784'],
  ['impprevu', '⚡ J\'ai un imprévu, aide-moi à m\'organiser.', '#fce8e6', 'var(--g-red)', '#f5b8b3'],
  ['malade', '🤒 Je suis malade, décale ma journée de demain.', '#fce8e6', 'var(--g-red)', '#f5b8b3'],
  ['groupe', '👥 Tu peux me trouver le créneau libre commun avec mes amis\u00a0?', '#e8f0fe', 'var(--g-blue)', '#c8d7ee'],
  ['contact', '👤 Retrouve-moi un contact.', '#e8f0fe', 'var(--g-blue)', '#c8d7ee']
];
const l1 = (page.match(/<div id="charlyQuickActions" [^>]*>[\s\S]*?\n  <\/div>/) || [''])[0];
const l2 = (page.match(/<div id="charlyQuickActions2" [^>]*>[\s\S]*?\n  <\/div>/) || [''])[0];
const boutons = (z) => Array.from(z.matchAll(/<button onclick="charlyQuickAction\('([a-z]+)'\)" style="([^"]*)">([^<]*)<\/button>/g))
  .map((m) => ({ action: m[1], style: m[2], texte: m[3] }));
const b1 = boutons(l1), b2 = boutons(l2), tous = b1.concat(b2);

console.log('-- L ordre --');
verifie('les deux lignes du code existent', !!(l1 && l2));
verifie('9 boutons : 4 sur la 1re ligne du code, 5 sur la 2e', b1.length === 4 && b2.length === 5, b1.length + ' + ' + b2.length);
verifie('dans l ordre de Charles : ' + ATTENDU.map((a) => a[0]).join(', '), JSON.stringify(tous.map((b) => b.action)) === JSON.stringify(ATTENDU.map((a) => a[0])), tous.map((b) => b.action).join(', '));
ATTENDU.forEach((a, i) => {
  const b = tous[i] || {};
  verifie((i + 1) + '. ' + a[1], b.action === a[0] && b.texte === a[1], b.texte);
});
verifie('« ⋯ Plus » reste en bout de 1re ligne, après les 4 boutons', /charlyQuickAction\('agenda'\)[^\n]*<\/button>\n    <button id="charlyPlus151"/.test(l1));

console.log('-- Rien d autre ne change --');
verifie('chaque bouton garde ses couleurs (fond, texte, bordure)', ATTENDU.every((a) => {
  const b = tous.find((x) => x.action === a[0]);
  return b && b.style.indexOf('background:' + a[2] + ';') > -1 && b.style.indexOf('color:' + a[3] + ';') > -1 && b.style.indexOf('border:1px solid ' + a[4] + ';') > -1;
}), tous.map((b) => b.action + ' ' + (b.style.match(/background:[^;]*/) || [''])[0]).join(' | '));
const forme = (s) => s.replace(/background:[^;]*;|color:[^;]*;|border:1px solid [^;]*;/g, '').replace(/\s+/g, ' ').trim();
verifie('même forme pour les 9 (pilules : marge, rayon, taille, graisse)', tous.length === 9 && tous.every((b) => forme(b.style) === forme(tous[0].style)));
verifie('une seule rangée dans la page : chaque geste n y est qu une fois', ATTENDU.every((a) => (page.match(new RegExp('charlyQuickAction\\(\'' + a[0] + '\'\\)" style="flex-shrink:0;', 'g')) || []).length === 1));
verifie('la 2e ligne reste cachée dans le code (la 151 la rejoint à la 1re)', /<div id="charlyQuickActions2" style="display:none;">/.test(page));

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
