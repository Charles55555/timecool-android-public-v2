// Mission 215 (chef, 25/12) : l'aide de l'appli disait encore « Charly ne lit pas encore les photos », alors qu'il les lit depuis les
// missions 163 et 198. Elle dit maintenant ce qui est vrai, avec les mots des écrans : le + de Charly, « Caméra », « Photos » ou
// « Fichiers » ; titre, date, heure, adresse ; la carte ; rien avant « ✅ Valider mon agenda » ; un doute, une question ; connecté,
// sinon il demande la date, l'heure et le lieu. Et chaque mot cité existe bien dans la page (règle d'or 6).
// Usage : node verif-photo215.js <index.html>
const fs = require('fs');
const path = require('path');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 500) : '')); };

const m = page.match(/<script type="application\/json" id="tcFicheHotline">([\s\S]*?)<\/script>/);
let fiche = [];
try { fiche = m ? JSON.parse(m[1]) : []; } catch (e) { fiche = []; }
const rep = (id) => ((fiche.find((e) => e[0] === id) || [])[3]) || '';
const i = page.indexOf("{ id: 'photo', q: '");
const aide = i < 0 ? '' : page.slice(i, page.indexOf("' },", i) + 4);

console.log('-- Plus aucune phrase fausse --');
verifie('nulle part : « ne lit pas encore les photos », « ne sait pas encore lire les photos », « lecture automatique des photos sera disponible »',
  !/ne lit pas encore les photos|ne sait pas encore lire les photos|lecture automatique des photos/i.test(page), (page.match(/.{80}(ne lit pas encore les photos|ne sait pas encore lire les photos|lecture automatique des photos).{40}/i) || [])[0]);

console.log('-- Les nouveaux textes --');
const LIRE = 'Charly lit le titre, la date, l’heure et l’adresse. Il te montre le rendez-vous sur une carte. Rien n’est ajouté avant que tu touches « ✅ Valider mon agenda ». '
  + 'S’il a un doute, il te pose la question. Il faut être connecté à ton compte. Sinon, Charly te demande la date, l’heure et le lieu.';
const AIDE215 = 'Dans Charly IA, touche le + puis « Caméra », « Photos » ou « Fichiers », ou touche « 📸 Photo → rendez-vous ». '
  + 'Charly lit le titre, la date, l’heure et l’adresse, puis il te montre le rendez-vous sur une carte. '
  + 'Rien n’est ajouté avant que tu touches « ✅ Valider mon agenda », et s’il a un doute, il te pose la question. '
  + 'Il faut être connecté à ton compte : sinon, Charly te demande la date, l’heure et le lieu.';
verifie('Q4.17 :« Dans Charly IA, touche le + puis « Caméra », « Photos » ou « Fichiers ». Charly lit le titre, la date, l’heure et l’adresse… »',
  rep('Q4.17') === 'Dans Charly IA, touche le + puis « Caméra », « Photos » ou « Fichiers ». ' + LIRE, rep('Q4.17'));
verifie('Q4.2 : « « 📸 Photo → rendez-vous » ouvre tes photos : Charly lit la photo et te montre le rendez-vous. »',
  /« 📸 Photo → rendez-vous » ouvre tes photos : Charly lit la photo et te montre le rendez-vous\.$/.test(rep('Q4.2')) && /^Touche les trois points ⋯, en haut à droite de Charly IA\. Une liste s’ouvre, en quatre parties : Aide, Prendre un rendez-vous, Réserver, Acheter\./.test(rep('Q4.2').replace(/\u00a0/g, ' ')), rep('Q4.2'));
verifie('Q4.19 : « Charly ne téléphone pas pour toi. Il ne voit pas les rendez-vous de tes contacts… » (le reste inchangé)',
  rep('Q4.19') === 'Charly ne téléphone pas pour toi. Il ne voit pas les rendez-vous de tes contacts : pour ceux qui ont TimeCool, il voit seulement leurs moments libres. Il t’aide, mais c’est toi qui choisis, avec ton réglage « Ma confiance en Charly ».', rep('Q4.19'));
// La base d'aide garde 2 à 4 phrases par réponse (verif-aide-charly) : les mêmes faits, en quatre phrases.
verifie('l’aide « 📸 Comment je transforme une photo en rendez-vous ? » : les mêmes faits, en quatre phrases',
  aide.indexOf("a: '" + AIDE215 + "' },") > -1, aide);
verifie('jamais « bientôt » ni « pour l’instant » dans ces quatre textes', !/bient[oô]t|pour l.instant/i.test([rep('Q4.2'), rep('Q4.17'), rep('Q4.19'), aide].join(' ')));
verifie('le reste de la fiche ne bouge pas : toujours ' + fiche.length + ' entrées, Q4.18 (PDF) inchangée', fiche.length > 150 && /PDF/.test(rep('Q4.18')));

console.log('-- Chaque mot cité existe dans la page (règle d’or 6) --');
verifie('le menu + de Charly : « Caméra », « Photos », « Fichiers »', /onclick="toggleAttachMenu\(\)"/.test(page) && />Caméra<\/span>/.test(page) && />Photos<\/span>/.test(page) && />Fichiers<\/span>/.test(page));
verifie('« 📸 Photo → rendez-vous » ouvre les photos (le même chemin que « Photos »)', /if \(action === 'photo'\) \{ charlyAttachAction\('photo'\); return; \}/.test(page));
verifie('le bouton « ✅ Valider mon agenda » existe', />✅ Valider mon agenda<\/button>/.test(page));
verifie('Charly lit la photo seulement connecté (jeton du compte), sinon il demande la date, l’heure et le lieu',
  /async function tcLireFichier163\(file, texte\) \{\n  if \(typeof tcRelais !== 'function' \|\| \(typeof tcJeton === 'function' && !tcJeton\(\)\)\) return false;/.test(page)
  && /Dis-moi ce que montre la photo \(la date, l’heure et le lieu du rendez-vous\)/.test(page));
verifie('il lit le titre, la date, l’heure et l’adresse, et pose une question au moindre doute (missions 163 et 198)', /"titre":"pour un rendez-vous/.test(page) && /const doutes = \[\];/.test(page) && /"adresse"/.test(page));

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
