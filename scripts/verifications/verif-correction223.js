// Mission 223 (Charles, 27/12 soir, au micro) : une phrase dictée garde son sujet (« Voyage Agadir ») ; juste après une note, une
// correction renomme la dernière note et n'en crée jamais une autre ; un doublon : ce qui part, ce qui reste, un seul « oui » ; une période
// validée n'est pas un « rendez-vous » ; la photo dit « une période », jamais « tâches récurrentes ». Les phrases de Charles sont rejouées
// par verif-phrases-charles. Usage : node verif-correction223.js <index.html>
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
const MAINTENANT = new Date(2026, 11, 27, 21, 0, 0).getTime();
class DateFixe extends Date { constructor(...a) { if (a.length) super(...a); else super(MAINTENANT); } static now() { return MAINTENANT; } }
const ctx = { console, String, Number, Array, Object, RegExp, Math, JSON, isNaN, parseInt, Date: DateFixe, mode: 'user', events: [], charlyIA: { history: [] },
  currentPage: 'chat', render() {}, saveEventsToStorage() {}, addDemarche() {}, renderCharlyChat() {},
  tcPousserMessageUtilisateur: (t) => ctx.charlyIA.history.push({ role: 'user', content: t }), tcFormaterHeure: (e) => e.startH + 'h-' + e.endH + 'h' };
vm.createContext(ctx);
const noms = ['tcSansAccents', 'tcISO', 'tcHeureDansTexte', 'tcEvenementFin', 'tcEvenementSurPlusieursJours', 'tcPeriodeDuAu', 'tcPeriodeDemandee222', 'tcPeriodeEnNote222',
  'tcTitreBrut222', 'tcTitrePeriode222', 'tcPeriodeAvecAnnee222', 'tcReponseOuiNon',
  'tcNettoyerTitre223', 'tcNotesRecentes223', 'tcQuandNote223', 'tcDetecterCorrectionNote223', 'tcGererCorrectionNote223', 'tcReponseDoublon223', '_tcDefaireOk223', 'tcResumePhoto223'];
const manque = [];
noms.forEach((n) => { const s = extraire(n); if (s) vm.runInContext(s, ctx); else manque.push(n); });
verifie('les fonctions de la mission 223 sont dans la page', manque.length === 0, manque.join(', '));
if (manque.length) { console.log('\n' + ko + ' anomalie(s).'); process.exit(1); }
vm.runInContext('var _tcDoublon223 = null, _tcDoublonDefait223 = null;', ctx);
const dernier = () => ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;

console.log('-- 1. Le titre d’une phrase dictée : le sujet, pas la phrase --');
const p1 = ctx.tcPeriodeDemandee222('Tu peux me noter en fait que là je vais partir en voyage donc mon voyage Agadir on peut du 20 janvier au 27 janvier 2027');
verifie('« Tu peux me noter en fait que là je vais partir en voyage donc mon voyage Agadir on peut du 20 janvier au 27 janvier 2027 » → « Voyage Agadir », du 20 au 27 janvier', p1 && p1.titre === 'Voyage Agadir' && p1.date === '2027-01-20' && p1.dateFin === '2027-01-27', JSON.stringify(p1));
verifie('« Fête du Ramadan on fait » → « Fête du Ramadan » ; « fête du ramadan 2027 », « voyage à Agadir » restent tels quels', ctx.tcNettoyerTitre223('Fête du Ramadan on fait') === 'Fête du Ramadan' && ctx.tcNettoyerTitre223('fête du ramadan 2027') === 'fête du ramadan 2027' && ctx.tcNettoyerTitre223('voyage à Agadir') === 'voyage à Agadir', ctx.tcNettoyerTitre223('Fête du Ramadan on fait'));

console.log('-- 2. Une correction juste après une note : la dernière note est renommée, rien n’est créé --');
const ts = MAINTENANT - 60000;
const mauvaise = { id: 'charly_ai_' + ts, title: 'En fait que là je vais partir en voyage donc mon voyage Agadir on peut', date: '2027-01-20', dateFin: '2027-01-27', allDay: true, startH: 0, startM: 0, endH: 23, endM: 59, mode: 'user' };
ctx.events = [mauvaise]; ctx.charlyIA.history = [];
const phrase2 = 'Tu m\'as noté en fait l\'ensemble de la phrase fallait juste retenir en fait mon voyage Agadir de telle date à telle date';
const c2 = ctx.tcDetecterCorrectionNote223(phrase2);
verifie('« Tu m’as noté en fait l’ensemble de la phrase fallait juste retenir … mon voyage Agadir de telle date à telle date » : une correction du titre, « Voyage Agadir »', c2 && c2.type === 'titre' && c2.titre === 'Voyage Agadir', JSON.stringify(c2));
(async () => {
  await ctx.tcGererCorrectionNote223(phrase2, c2);
  verifie('… la période garde ses dates (20 au 27 janvier), prend le titre « Voyage Agadir », et rien n’est ajouté', ctx.events.length === 1 && mauvaise.title === 'Voyage Agadir' && mauvaise.date === '2027-01-20' && mauvaise.dateFin === '2027-01-27', JSON.stringify(ctx.events));
  verifie('… Charly dit ce qu’il a changé et comment le changer encore', dernier() === 'C’est corrigé : « Voyage Agadir », du mercredi 20 au mercredi 27 janvier 2027, toute la journée. Avant, le titre était « En fait que là je vais partir en voyage donc mon voyage Agadir on peut ». Je n’ai rien ajouté. Pour changer encore le titre : touche-le dans ton agenda, puis ✏️ Modifier.', dernier());
  verifie('sans note faite par Charly dans les 3 dernières heures : ce n’est pas une correction (la phrase suit son chemin)', (() => { const sauve = ctx.events; ctx.events = [Object.assign({}, mauvaise, { id: 'charly_ai_' + (MAINTENANT - 5 * 3600000) })]; const r = ctx.tcDetecterCorrectionNote223(phrase2); ctx.events = sauve; return r === null; })());
  verifie('« tu m’as noté le dentiste ? » est une question, pas une correction', ctx.tcDetecterCorrectionNote223('tu m\'as noté le dentiste ?') === null);

  console.log('-- 3. Le doublon : l’ancienne note part, une seule reste sur toute la période, après un seul « oui » --');
  const ancienne = { id: 'charly_ai_' + (ts - 60000), title: 'En fait que là je vais partir en voyage donc mon voyage Agadir on peut', date: '2027-01-20', dateFin: '2027-01-27', allDay: true, startH: 0, startM: 0, endH: 23, endM: 59, mode: 'user' };
  const recente = { id: 'charly_ai_' + ts + '_0', title: 'Voyage Agadir', date: '2027-01-20', startH: 0, startM: 0, endH: 23, endM: 59, mode: 'user' };
  const repas = { id: 'repas', title: 'Repas de famille', date: '2026-12-24', startH: 20, startM: 0, endH: 22, endM: 0, mode: 'user' };
  ctx.events = [repas, ancienne, recente]; ctx.charlyIA.history = [];
  const phrase4 = 'Je ne comprends pas pourquoi tu l\'as noté en double il fallait supprimer en fait l\'ancien';
  const c4 = ctx.tcDetecterCorrectionNote223(phrase4);
  verifie('« … tu l’as noté en double il fallait supprimer en fait l’ancien » : un doublon', c4 && c4.type === 'doublon', JSON.stringify(c4));
  await ctx.tcGererCorrectionNote223(phrase4, c4);
  verifie('… la question dit ce qui part (l’ancienne, au mauvais titre) et ce qui reste (« Voyage Agadir », 20 au 27 janvier), sans « Repas de famille »', dernier() === 'J’enlève l’ancienne note « En fait que là je vais partir en voyage donc mon voyage Agadir on peut » (du mercredi 20 au mercredi 27 janvier 2027, toute la journée) et je garde une seule note : « Voyage Agadir », du mercredi 20 au mercredi 27 janvier 2027, toute la journée. Je le fais ? Réponds « oui » ou « non ».' && ctx.events.length === 3, dernier());
  verifie('… rien n’est touché avant le « oui »', ctx.events.indexOf(ancienne) > -1 && ctx.events.indexOf(recente) > -1);
  verifie('« oui » : traité', await ctx.tcReponseDoublon223('oui'));
  const restes = ctx.events.filter((e) => /Agadir/.test(e.title));
  verifie('… au final, une seule période « Voyage Agadir » du 20 au 27 janvier, journée entière ; « Repas de famille » intact', restes.length === 1 && restes[0].title === 'Voyage Agadir' && restes[0].date === '2027-01-20' && restes[0].dateFin === '2027-01-27' && restes[0].allDay === true && ctx.events.indexOf(repas) > -1, JSON.stringify(ctx.events));
  verifie('… Charly dit ce qu’il a fait et comment revenir en arrière', dernier() === 'C’est fait : j’ai enlevé « En fait que là je vais partir en voyage donc mon voyage Agadir on peut ». Il reste une seule note : « Voyage Agadir », du mercredi 20 au mercredi 27 janvier 2027, toute la journée. Pour revenir en arrière : dis-moi « remets l’ancienne note ».', dernier());
  verifie('« remets l’ancienne note » : tout revient comme avant', await ctx.tcReponseDoublon223('remets l\'ancienne note') && ctx.events.indexOf(ancienne) > -1 && ctx.events.indexOf(recente) > -1 && ctx.events.length === 3, JSON.stringify(ctx.events.map((e) => e.title)));
  ctx.events = [repas, ancienne, recente];
  await ctx.tcGererCorrectionNote223(phrase4, c4);
  verifie('« non » : rien n’est touché', await ctx.tcReponseDoublon223('non') && ctx.events.length === 3 && dernier() === 'D’accord, je ne touche à rien.');

  console.log('-- 4. La carte validée, la photo, la place dans charlySendMessage --');
  verifie('la carte validée d’une journée entière dit son titre et ses jours, jamais « rendez-vous ajouté »', /if \(_note223\) charlyIA\.history\.push\(\{_app: true, role:'assistant', content: '✅ C’est noté : « ' \+ _note223\.title \+ ' », ' \+ tcQuandNote223\(_note223\) \+ ', dans ton agenda\. Tu peux aller vérifier\.'\}\);/.test(page));
  verifie('la photo : « tâches récurrentes » devient « une période notée sur plusieurs jours », et la consigne le dit', ctx.tcResumePhoto223('Calendrier affichant des tâches récurrentes intitulées « Voyage » du 20 au 24 janvier') === 'Calendrier affichant une période notée sur plusieurs jours intitulées « Voyage » du 20 au 24 janvier' && /jamais des tâches récurrentes/.test(page));
  const csm = extraire('charlySendMessage') || '';
  const iD = csm.indexOf('if (await tcReponseDoublon223(text)) return;'), iC = csm.indexOf('const _correction223 = tcDetecterCorrectionNote223(text);'), iE = csm.indexOf('const _etat222 = tcDetecterQuestionEtat222(text);'), iK = csm.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);');
  verifie('charlySendMessage : le « oui » du doublon, puis la correction, avant la question sur l’état et le classement', iD > -1 && iC > iD && iE > iC && iK > iE, [iD, iC, iE, iK].join(' '));
  console.log('');
  console.log(ko ? ko + ' anomalie(s) sur ' + (ok + ko) + '.' : 'Tout est bon (' + ok + ' vérifications).');
  process.exit(ko ? 1 : 0);
})();
