// Mission 222 (Charles, 27/12) : une période de plus de 24 h est notée sur chaque jour, en haut, comme les jours fériés ; jamais
// « C'est fait » si rien n'est écrit ; une question sur l'état n'est jamais un nouveau rendez-vous ; pas d'écran « Je les annule /
// Je les déplace » pour une simple note de journée entière. Les phrases de Charles sont rejouées par verif-phrases-charles.
// Usage : node verif-periode222.js <index.html>
const fs = require('fs');
const vm = require('vm');
const page = fs.readFileSync(process.argv[2], 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).slice(0, 400) : '')); };
function extraire(nom) {
  let debut = page.indexOf('function ' + nom + '(');
  if (debut < 0) return null;
  if (page.slice(debut - 6, debut) === 'async ') debut -= 6;
  let n = 0;
  for (let j = page.indexOf('{', debut); j < page.length; j++) {
    if (page[j] === '{') n++;
    else if (page[j] === '}') { n--; if (n === 0) return page.slice(debut, j + 1); }
  }
  return null;
}

// Horloge fixée : dimanche 27 décembre 2026, 10h.
const FIXE = new Date(2026, 11, 27, 10, 0, 0);
class DateFixe extends Date { constructor(...a) { if (a.length) super(...a); else super(FIXE.getTime()); } static now() { return FIXE.getTime(); } }
const ctx = { console, String, Number, Array, Object, RegExp, Math, JSON, isNaN, parseInt, Date: DateFixe, mode: 'user', events: [], charlyIA: { history: [] },
  isCategoryVisible: () => true, isCalendarVisible: () => true };
vm.createContext(ctx);
const noms = ['tcSansAccents', 'tcISO', 'tcHeureDansTexte', 'tcEvenementFin', 'tcEvenementCouvre', 'tcEvenementSurPlusieursJours', 'tcEstBandeau', 'tcEvenementsDuJour',
  'tcPeriodeDuAu', 'tcPeriodeDemandee222', 'tcPeriodeEnNote222', 'tcTitreBrut222', 'tcNettoyerTitre223', 'tcTitrePeriode222', 'tcPeriodeAvecAnnee222', 'tcDetecterQuestionEtat222', 'tcSujetEtat222',
  'tcBlocValide222', 'tcSansFauxFait222', 'tcSansConflitJournee222'];
let manque = [];
noms.forEach((n) => { const s = extraire(n); if (s) vm.runInContext(s, ctx); else manque.push(n); });
['TC_EXEMPLES_NOTER222', 'TC_RIEN_NOTE222'].forEach((c) => { const m = page.match(new RegExp('const ' + c + ' = [^\\n]*;\\n')); if (m) vm.runInContext(m[0], ctx); else manque.push(c); });
verifie('les fonctions de la mission 222 sont dans la page', manque.length === 0, manque.join(', '));
if (manque.length) { console.log('\n' + ko + ' anomalie(s).'); process.exit(1); }

console.log('-- 1. La période dite : un seul événement du premier au dernier jour, titre propre, le bon jour de la semaine --');
const r1 = ctx.tcPeriodeDemandee222('tu peux me saisir le ramadan 2027 du dimanche 7 février au 7 mars 2027');
verifie('« tu peux me saisir le ramadan 2027 du dimanche 7 février au 7 mars 2027 » → « Ramadan 2027 », du 2027-02-07 au 2027-03-07', r1 && r1.titre === 'Ramadan 2027' && r1.date === '2027-02-07' && r1.dateFin === '2027-03-07', JSON.stringify(r1));
const r2 = ctx.tcPeriodeDemandee222('saisis mon voyage à Agadir du 10 au 15 janvier 2027');
verifie('« saisis mon voyage à Agadir du 10 au 15 janvier 2027 » → « Voyage à Agadir », du 2027-01-10 au 2027-01-15', r2 && r2.titre === 'Voyage à Agadir' && r2.date === '2027-01-10' && r2.dateFin === '2027-01-15', JSON.stringify(r2));
const r3 = ctx.tcPeriodeDemandee222('tu peux me noter la fete du ramadan 2027 du dimanche 7 février au 7 mars 2027');
verifie('« … la fete du ramadan 2027 du dimanche 7 février … » → « Fête du ramadan 2027 » (le « du » du titre gardé)', r3 && r3.titre === 'Fête du ramadan 2027' && r3.date === '2027-02-07', JSON.stringify(r3));
ctx.charlyIA.history = [{ role: 'user', content: 'tu peux me noter la fete du ramadan 2027 du dimanche 7 février au 7 mars 2027' }, { role: 'assistant', content: 'C’est noté.' }];
const r4 = ctx.tcPeriodeDemandee222('Je veux que tu le notes chaque jour du 7 février 2027 au 7 mars 2027');
verifie('« Je veux que tu le notes chaque jour du 7 février 2027 au 7 mars 2027 » → le titre de la demande d avant, toute la période', r4 && r4.titre === 'Fête du ramadan 2027' && r4.date === '2027-02-07' && r4.dateFin === '2027-03-07', JSON.stringify(r4));
ctx.charlyIA.history = [];
const r5 = ctx.tcPeriodeDemandee222('note le ramadan du lundi 7 février au 7 mars 2027');
verifie('un jour de la semaine faux (« lundi 7 février ») : une question avec le bon jour, rien de noté seul', r5 && !r5.date && r5.question === 'Le 7 février 2027 est un dimanche, pas un lundi : je note « Ramadan » du 7 février au 7 mars 2027 ?' && r5.suggestion.date === '2027-02-07', JSON.stringify(r5));
verifie('avec une heure, « annule mes rdv du … », « quand suis-je libre du … » : pas une note de période', !ctx.tcPeriodeDemandee222('note réunion du 10 au 12 janvier à 9h') && !ctx.tcPeriodeDemandee222('annule mes rdv du 10 au 15 janvier') && !ctx.tcPeriodeDemandee222('note quand je suis libre du 10 au 15 janvier'));
verifie('le message dit les jours de la semaine justes et l année : « du dimanche 7 février au dimanche 7 mars 2027 », « du dimanche 10 au vendredi 15 janvier 2027 »', ctx.tcPeriodeAvecAnnee222({ date: '2027-02-07', dateFin: '2027-03-07' }) === 'du dimanche 7 février au dimanche 7 mars 2027' && ctx.tcPeriodeAvecAnnee222({ date: '2027-01-10', dateFin: '2027-01-15' }) === 'du dimanche 10 au vendredi 15 janvier 2027', ctx.tcPeriodeAvecAnnee222({ date: '2027-02-07', dateFin: '2027-03-07' }));

console.log('-- 2. Visible en haut de chaque jour de la période, du premier au dernier inclus, au même endroit que les jours fériés --');
ctx.events = [{ id: 'charly_ai_1', title: 'Voyage à Agadir', date: '2027-01-10', dateFin: '2027-01-15', allDay: true, startH: 0, startM: 0, endH: 23, endM: 59, cat: 'perso', mode: 'user' }];
const jours = ['2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15'];
verifie('le 10, 11, 12, 13, 14 et 15 janvier : en bandeau (en haut, hors de la grille des heures)', jours.every((j) => ctx.tcEvenementsDuJour(j, true).length === 1 && ctx.tcEvenementsDuJour(j, false).length === 0));
verifie('le 9 et le 16 janvier : rien', ctx.tcEvenementsDuJour('2027-01-09', true).length === 0 && ctx.tcEvenementsDuJour('2027-01-16', true).length === 0);
const vues = ['function renderDay()', 'function renderWeek', 'function renderMonth()'].map((f) => { const i = page.indexOf(f); return i > -1 ? page.slice(i, i + 12000) : ''; });
verifie('les vues Jour et Semaine dessinent les bandeaux (tcEvenementsDuJour(…, true)), la vue Mois chaque jour couvert (tcEvenementCouvre), à côté des jours fériés (tcReperesDuJour)', vues[0] && vues[1] && vues[2] && /tcEvenementsDuJour\([^;]*?,\s*true\)/.test(vues[0]) && /tcEvenementsDuJour\([^;]*?,\s*true\)/.test(vues[1]) && /tcEvenementCouvre\(e, cellDateStr\)/.test(vues[2]) && vues.every((v) => v.indexOf('tcReperesDuJour') > -1), vues.map((v) => v.length).join(' '));

console.log('-- 3. Les questions sur l état ne sont jamais un nouveau rendez-vous --');
const q = (t) => ctx.tcDetecterQuestionEtat222(t);
verifie('« C est fait ou pas encore ? », « Tu as mis ou le ramadan ? », « Je vois toujours rien ? » : des questions sur l état', !!q('C est fait ou pas encore ?') && !!q('Tu as mis ou le ramadan ?') && q('Tu as mis ou le ramadan ?').sujet === 'ramadan' && !!q('Je vois toujours rien ?'));
verifie('« c’est bon », « note dentiste demain à 10h » : pas des questions sur l état', !q('c’est bon') && !q('note dentiste demain à 10h') && !q('tu peux me saisir le ramadan 2027 du dimanche 7 février au 7 mars 2027'));
const csm = extraire('charlySendMessage') || '';
const iEtat = csm.indexOf('const _etat222 = tcDetecterQuestionEtat222(text);'), iPer = csm.indexOf('const _periode222 = tcPeriodeDemandee222(text);'), iClasse = csm.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);');
verifie('charlySendMessage : la question sur l état et la période sont lues avant le classement (qui demandait « Quel jour et à quelle heure »)', iEtat > -1 && iPer > iEtat && iClasse > iPer, [iEtat, iPer, iClasse].join(' '));

console.log('-- 4. Jamais « C’est fait » sans rien d’écrit --');
const faux1 = 'C\'est fait ! 🎉 Voici ton événement ajouté :\nTu veux ajouter autre chose ?';
verifie('« C’est fait ! 🎉 Voici ton événement ajouté : » sans carte → la vérité (rien n’est noté) et comment le demander', ctx.tcSansFauxFait222(faux1, faux1) === vm.runInContext("TC_RIEN_NOTE222", ctx) && /je n’ai rien noté dans ton agenda/.test(vm.runInContext("TC_RIEN_NOTE222", ctx)));
const faux2 = 'Je n\'ai pas encore ajouté le Ramadan dans ton agenda. Je vais le faire tout de suite.\nC\'est fait ! 🎉 Tu veux planifier autre chose ?';
verifie('« Je vais le faire tout de suite. C’est fait ! » sans carte → la vérité', ctx.tcSansFauxFait222(faux2, faux2) === vm.runInContext("TC_RIEN_NOTE222", ctx));
const faux3 = 'J\'ajoute ça tout de suite dans ton agenda !\n📅 Du dimanche 7 février au lundi 7 mars 2027, Ramadan.\n[AGENDA]\n2027-02-07 > 2027-03-07 | journée | Ramadan | perso\n[/AGENDA]';
verifie('« J’ajoute ça tout de suite » avec une carte illisible (pas d’heures) → la vérité', ctx.tcSansFauxFait222(faux3, faux3) === vm.runInContext("TC_RIEN_NOTE222", ctx));
const vrai = 'Parfait ! 🎉 J\'ajoute ça tout de suite dans ton agenda !\n[AGENDA]\n2027-02-07 | 10:00-11:00 | Dentiste | sante\n[/AGENDA]';
verifie('une carte lisible : la réponse reste telle quelle (la carte se valide)', ctx.tcSansFauxFait222(vrai, vrai) === vrai);
const reglage = 'C’est fait : tes rappels sont maintenant la veille.';
verifie('une phrase écrite par la page (un réglage vraiment changé) n’est jamais touchée', ctx.tcSansFauxFait222(reglage, 'Noté, je règle tes rappels sur la veille. C\'est appliqué !') === reglage);
const question = 'Tu veux que je l\'ajoute ? Dis-moi « oui ».';
verifie('une question (« Tu veux que je l’ajoute ? ») n’est pas une affirmation', ctx.tcSansFauxFait222(question, question) === question);
const iNet = csm.indexOf('reply = tcSansFauxFait222(reply, _brut222);'), iPush = csm.indexOf("charlyIA.history.push({role:'assistant', content:tcReplyOuRepli(reply), tempId");
verifie('charlySendMessage : le filet passe juste avant la bulle, sur la réponse brute du modèle', iNet > -1 && iPush > iNet && csm.indexOf('const _brut222 = ') > -1 && csm.indexOf('const _brut222 = ') < iNet, [iNet, iPush].join(' '));

console.log('-- 5. Pas d’écran « Je les annule / Je les déplace » pour une simple note de journée entière --');
const rdv = { id: 'r', title: 'Dentiste', date: '2027-02-07', startH: 10, startM: 0, endH: 11, endM: 0, mode: 'user' };
const jour = { id: 'j', title: 'Tu peux me noter la fete', date: '2027-02-07', allDay: true, startH: 0, startM: 0, endH: 23, endM: 59, mode: 'user' };
const note = { date: '2027-02-07', startH: 0, startM: 0, endH: 23, endM: 59, title: 'Fête du Ramadan' };
const voyage = { date: '2027-02-07', startH: 0, startM: 0, endH: 23, endM: 59, title: 'Voyage à Agadir' };
verifie('« Fête du Ramadan » (0h-23h59) face à une journée entière ou à un rendez-vous : pas de conflit', ctx.tcSansConflitJournee222({ newProposal: note, existingEvent: jour }) && ctx.tcSansConflitJournee222({ newProposal: note, existingEvent: rdv }));
verifie('un voyage face à un rendez-vous : le conflit reste (l’écran des rendez-vous de la période sert là)', !ctx.tcSansConflitJournee222({ newProposal: voyage, existingEvent: rdv }));
verifie('validateAgendaProposalFromMsg filtre les conflits avant l’écran de la période', /const conflicts = detectConflicts\(proposals\);\s+for \(let i = conflicts\.length - 1; i >= 0; i--\) if \(tcSansConflitJournee222\(conflicts\[i\]\)\) conflicts\.splice\(i, 1\);\s+if \(conflicts\.length > 0\) \{\s+if \(proposals\.some\(tcEstUnePeriode\)\) showPeriodeConflits/.test(page));

console.log('');
console.log(ko ? ko + ' anomalie(s) sur ' + (ok + ko) + '.' : 'Tout est bon (' + ok + ' vérifications).');
process.exit(ko ? 1 : 0);
