// « Charly ne répond que s'il est sûr d'avoir compris, sinon il demande » (mission 50, chef, 24/10, ok de Charles).
//
// Avant tout détecteur et avant le modèle, charlySendMessage classe le message (tcClasserMessage). Trois niveaux (décision du
// chef, 24/10) : (1) intention claire et complète : le message suit son chemin ; (2) intention claire mais une pièce manque
// (« golf samedi », « anniversaire de Marc », « Dermatologue ») : Charly demande LA pièce ; (3) vraiment pas sûr (« cv ? »,
// « et ? », « ok », contestation, hors sujet) : une seule phrase calme qui demande, aucune action. Le fil compte : une courte
// suite après une question ou un résultat de Charly se lit avec le message précédent, et ce qui a été dit est gardé.
// Garde-fou : au moins 20 phrases pièges qui doivent produire une question, 10 demandes claires qui doivent passer.
// Usage : node verif-classement-charly.js <index.html>
const fs = require('fs');
const vm = require('vm');

const page = fs.readFileSync(process.argv[2], 'utf8');

let ko = 0;
function verifie(l, c, d) {
  if (!c) ko++;
  console.log('  ' + (c ? 'OK ' : 'KO ') + l + (d ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 300) : ''));
}
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }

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
function extraireConst(nom, fin) {
  const m = page.match(new RegExp('const ' + nom + ' = [\\s\\S]*?' + (fin || ';\\n')));
  return m ? m[0] : null;
}

titre('0. La page : le bloc, sa place dans charlySendMessage, la nature des réponses');
const debutBloc = page.indexOf('   CLASSER AVANT DE RÉPONDRE (mission 50');
const finBloc = page.indexOf("/** La phrase de Charly quand il n'a pas compris, avec sa question de reformulation. */");
const bloc = (debutBloc > -1 && finBloc > debutBloc) ? page.slice(page.lastIndexOf('/*', debutBloc), finBloc) : '';
verifie('le bloc « classer avant de répondre » existe, juste avant tcPhraseNonCompris', bloc.length > 2000 && bloc.indexOf('function tcClasserMessage(') > -1 && bloc.indexOf('function tcClassePieceManquante(') > -1 && bloc.indexOf('const TC_CLASSE_SEUIL = ') > -1, bloc.length);
verifie('pas de tiret long dans le bloc, pas d assertion arrière dans la page (Safari)', bloc.indexOf('—') < 0 && !/\(\?<[=!]/.test(page));
const csm = extraire('charlySendMessage') || '';
const iClasse = csm.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);');
const iSalut = csm.indexOf('if (_isGreet && _isFirst) {');
const iPrev = csm.indexOf('const _prevenance = tcDetecterPrevenance(text);');
const iModele = csm.indexOf('reply = await callOpenAI(messages);');
verifie('charlySendMessage classe le message après la salutation du premier message, avant le premier détecteur et le modèle', iClasse > -1 && iSalut > -1 && iPrev > -1 && iSalut < iClasse && iClasse < iPrev && iPrev < iModele, [iSalut, iClasse, iPrev, iModele].join(' '));
verifie('« pas sûr » : la bulle de l utilisateur, la question (nature question, proposition et texte gardés), et on s arrête (return)', /if \(_classe\.classe !== 'claire'\) \{\s+tcPousserMessageUtilisateur\(text\);\s+await new Promise\(r => setTimeout\(r, 400\)\);\s+charlyIA\.history\.push\(\{ role: 'assistant', content: _classe\.question, nature: _classe\.nature \|\| 'question', _classement: _classe\.classe, _proposition: _classe\.proposition \|\| null, _texte: text \}\);\s+renderCharlyChat\(\);\s+return;\s+\}/.test(csm));
const attentes = ['if (_tcQuestionnaire) {', 'if (_tcDeplacementEnAttente) {', 'if (_tcSuppressionEnAttente) {', 'const conflit = tcConflitEnAttente();'];
verifie('les réponses attendues (questionnaire, déplacement, annulation, proposition) sont lues AVANT le classement', attentes.every((a) => csm.indexOf(a) > -1 && csm.indexOf(a) < iClasse), attentes.map((a) => csm.indexOf(a)).join(' '));
verifie('la réponse du modèle porte sa nature (charlySendMessage et charlyProcessMessage)', (page.match(/charlyIA\.history\.push\(\{role:'assistant', content:tcReplyOuRepli\(reply\), tempId, nature: tcNatureReponse\(reply\)\}\);/g) || []).length === 2);

/* Horloge fixée : jeudi 15 octobre 2026, 10h00. */
const FIXE = new Date(2026, 9, 15, 10, 0, 0);
class DateFixe extends Date { constructor(...a) { if (a.length) super(...a); else super(FIXE.getTime()); } static now() { return FIXE.getTime(); } }
const iso = (n) => { const d = new Date(2026, 9, 15 + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const ev = (id, title, jour, h, m, hf, mf, extra) => Object.assign({ id, title, date: iso(jour), startH: h, startM: m, endH: hf, endM: mf, mode: 'user' }, extra || {});
const agenda = () => [
  ev('dentiste', 'Dentiste', 1, 15, 0, 16, 0, { contact: 'c1', lieu: '12 rue de la Paix, Paris' }),
  ev('golf', 'Partie de golf', 4, 14, 0, 16, 0),
  ev('dejeuner', 'Déjeuner avec Sophie', 5, 12, 30, 14, 0, { contact: 'c2' })
];
const ctx = {
  console, String, Number, Array, Object, RegExp, Promise, Set, Math, JSON, parseInt, isNaN, Date: DateFixe,
  mode: 'user', events: agenda(), charlyIA: { history: [] }, currentLanguage: 'fr',
  contactsList: [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', referenceCompte: 'R3' }],
  setTimeout: (f) => { if (f) f(); return 0; }, localStorage: { getItem: () => null },
  tcFormaterDateHumaine: (d) => d, escapeHTMLSafe: (t) => String(t), renderCharlyChat() {}, tcDefinirStatutCharly() {},
  tcPousserMessageUtilisateur: (t) => { ctx.charlyIA.history.push({ role: 'user', content: t }); },
  currentPage: 'chat', render() {}, saveEventsToStorage() {}, addDemarche() {}, showToast() {},
  _dispoData: {}, loadDispo() {}, showContrainte(touches, label) { ctx._contrainte = { titres: touches.map((e) => e.title), label }; }, tcViderDonneesDuCompte() {}
};
vm.createContext(ctx);
vm.runInContext((page.match(/^const TC_PROPOSITION_[A-Z_]+ = [^;]+;$/gm) || []).join('\n') + '\nlet _tcQuestionnaireNumero = 0; var tcModeleMessage = function () { return \'Bonjour [Prénom], je dois décaler notre rendez-vous du [date] à [heure]. Voici ce que je peux te proposer :\'; }; var tcVouvoiement = function () { return false; }; let _tcMarcheArriere = null; let _tcSuppressionEnAttente = null; let _tcSuppressionChoix = null; let _tcDeplacementEnAttente = null;', ctx);
['TC_JOURS_SEMAINE', 'TC_MOIS', 'TC_PROFESSIONS', 'TC_TRAJET_DECLENCHEURS', 'TC_WEB_DECLENCHEURS', 'TC_MOTS_CREUX', 'TC_VERBES_DE_DEMANDE', 'TC_JOURS_FR', 'TC_MOIS_FR', 'TC_PETITS_MOTS', 'TC_TYPES_RDV', 'TC_CONVERSATIONS_KEY'].forEach((c) => {
  const src = extraireConst(c, c === 'TC_MOTS_CREUX' ? "\\.split\\(' '\\)\\);\\n" : (/DECLENCHEURS|PROFESSIONS|VERBES_DE_DEMANDE|PETITS_MOTS|TYPES_RDV/.test(c) ? '\\];\\n' : ';\\n'));
  if (src) vm.runInContext(src, ctx); else { ko++; console.log('  KO  constante introuvable : ' + c); }
});
['tcSansAccents', 'tcPrenomUtilisateur', 'tcISO', 'tcContientMot', 'tcHeureDansTexte', 'tcHorairePlage', 'tcFormaterHeure', 'tcComparerEvenements',
 'tcPeriodeAgenda', 'tcJoursNommes', 'tcPeriodeContrainte', 'tcPeriodeJourNomme', 'tcPeriodeCoherente', 'tcBorneDeFin', 'tcJoursDansTexte',
 'parseFrenchDateFromText', 'tcContactDuRdv', 'tcContactsDuRdv', 'tcEstRdvAPlusieurs', 'tcPrenomsInvites', 'tcMotsDeRdv', 'tcTitreContient', 'tcMotDeLAgenda', 'tcPlageImprevu',
 'tcDetecterMalade', 'tcDetecterContrainte', 'detecterSuppressionRdv', 'tcDetecterPrevenance', 'tcReponseOuiNon',
 'detecterConsultationAgenda', 'tcGererConsultationAgenda', 'detecterDemandeCreneau',
 'extraireLieuDuTexte', 'detecterRechercheProfessionnel', 'extraireAdresseDuTexte', 'detecterDemandeTrajet', 'detecterRechercheWeb',
 'tcEstDeplacement', 'tcVerbeConjugue', 'tcDetecterMarcheArriere', 'tcEstUneReprise',
 'tcCreationLocale', 'tcDureeMinutes129', 'tcDateDemandee', 'tcTitreDepuisDemande', 'tcJoursCites', 'tcDateEnLettres',
 'tcMotsUtiles', 'tcContactsParMots', 'tcLangueCourante', 'tcDetecterRdvGroupe', 'tcMotsDuTexte', 'tcComptesCitesDansTexte',
 'tcAppliquerDeplacement', 'tcExecuterDeplacement', 'tcConfianceCharly', '_tcLigneRdv', 'tcRdvDesigne', 'tcRdvVise', 'tcConflitEnAttente', 'tcPropositionEnAttente', 'extractAgendaProposals', 'tcTypeRdvValide',
 'tcGererPrevenance', 'tcReponseValidation', 'tcTypeDansTexte', 'tcHeureCourte', 'tcCiviliteEnTete',
 'tcGererContrainte', 'tcLibererPeriode', 'tcRdvDeLaPeriode', 'tcGererDemandeCreneau', 'tcCreneauxDisponibles', 'tcDesPlagesDeclarees', 'tcPlagesDuJour', 'tcOccupationsDuJour', 'tcEvenementFin', 'tcEvenementCouvre', 'tcEstBandeau', 'tcMinutesDeHeure', 'tcSansTempsProtege', 'tcHeureLisible', 'tcJoursFermes',
 'tcConversations', 'tcRdvNommeIntrouvable',
 // Mission 73 : un accord pour le lot, puis des créneaux proposés.
 'tcReponseDecalage', 'tcNomsLisibles', 'tcPropositionTexte', 'tcProposerLesCreneaux', 'tcEnvoyerPropositions', 'tcLignesPropositions',
 'tcDireBilanPropositions', 'tcCreneauxPourDecalage', 'tcPropositionLibelle', 'tcMinutesLisibles', 'tcHeureSql', 'tcRemplirModele', 'tcValeursDuRdv',
 // Mission 93 : la carte du profil 1.
 'tcDemanderDeplacementProfil2', 'tcCreneauxDuLot', 'tcCreneauxPourContact', 'tcEvenementSurPlusieursJours', 'tcCarteEnvoiCreneaux', 'tcJourLisible',
 // Mission 120 : les citations d'un message de Charly, pour l'affichage (bulle verte).
 'tcCite120',
 // Groupe 5 (chef, 18/11) : un contact sans TimeCool : Charly prépare l'invitation.
 'tcQuestionnaireNoms', 'tcPrenomPresentable', 'tcTexteInvitationTimeCool', 'tcMessageInvitationSansCompte'
].forEach((n) => { const src = extraire(n); if (src) vm.runInContext(src, ctx); else { ko++; console.log('  KO  ' + n + ' introuvable'); } });
if (bloc) vm.runInContext(bloc, ctx);
if (ko) { console.log(''); console.log(ko + ' anomalie(s).'); process.exit(1); }

verifie('les détecteurs chargés répondent (tcCreationLocale sur « rdv coiffeur mardi 15h » propose un bloc)', /\[AGENDA\]/.test(ctx.tcCreationLocale('rdv coiffeur mardi 15h', new DateFixe())), ctx.tcCreationLocale('rdv coiffeur mardi 15h', new DateFixe()));

const classer = (t, histoire) => ctx.tcClasserMessage(t, histoire || []);
const estQuestion = (r) => r.classe !== 'claire' && typeof r.question === 'string' && /\?$/.test(r.question.trim()) && r.question.indexOf('[AGENDA]') < 0 && r.question.split(/[.!?]\s+/).length <= 2;
/* La bulle que charlySendMessage pousse après un classement « pas sûr », pour rejouer la suite de la conversation. */
const bulle = (texte) => { const r = classer(texte); return [{ role: 'user', content: texte }, { role: 'assistant', content: r.question, nature: 'question', _classement: r.classe, _proposition: r.proposition || null, _texte: texte }]; };
const NC = 'Sauf erreur de ma part, je n\'ai pas bien compris : ';

titre('1. Les phrases pièges (niveau 3) : une question, jamais une action');
const pieges = [
  'Cv ?', 'Je t’ai pas demandé quand je suis libre ?', 'ok', '??', 'et ?', 'non pas ça', 'tu es sûr ?', 'merci', 'lundi', '14h',
  '?', 'ah bon', 'Mercredi 15h', 'c’est pas ça', 'n’importe quoi', 'je ne t’ai rien demandé', 'hein ?', 'quoi ?',
  'il fait beau dehors', 'la vie est belle aujourd’hui', 'mdr', 'oui', 'non', 'bof', 'et alors ?', 'super', 'pourquoi ?', 'Demain',
  'vraiment ?', 'Demain après-midi', 'je sais pas', 'c’est tout', 'tu n’as rien compris', 'ça n’a rien à voir', 'bonjour Charly', 'cc', 'pas du tout', 'non non'
];
let nbPieges = 0;
pieges.forEach((p) => {
  const r = classer(p);
  const ok = estQuestion(r);
  if (ok) nbPieges++;
  if (!ok) { ko++; console.log('  KO  piège « ' + p + ' » → ' + r.classe + ' : ' + (r.question || '(suit son chemin)') + (r.indices ? ' score ' + r.indices.score : '')); }
});
verifie(nbPieges + ' phrases pièges sur ' + pieges.length + ' produisent une question (au moins 20)', nbPieges === pieges.length && pieges.length >= 20);
verifie('« Cv ? » : pas compris, une question', classer('Cv ?').question === NC + 'qu’est-ce que tu veux que je fasse ?', classer('Cv ?').question);
verifie('« Je t’ai pas demandé quand je suis libre ? » : contestation, une excuse et la question de ce qu il voulait, jamais les créneaux', classer('Je t’ai pas demandé quand je suis libre ?').classe === 'contestation' && classer('Je t’ai pas demandé quand je suis libre ?').question === 'Pardon, j’ai répondu à côté : qu’est-ce que tu voulais ?', classer('Je t’ai pas demandé quand je suis libre ?').question);
verifie('« non pas ça », « c’est pas ça », « je ne t’ai rien demandé », « n’importe quoi », « pas du tout » : contestation', ['non pas ça', 'c’est pas ça', 'je ne t’ai rien demandé', 'n’importe quoi', 'tu n’as rien compris', 'pas du tout', 'à côté de la plaque'].every((p) => classer(p).classe === 'contestation'));
verifie('« tu es sûr ? », « vraiment ? » : doute, Charly ne répète pas, il demande ce qui cloche', classer('tu es sûr ?').classe === 'doute' && classer('vraiment ?').question === 'Je peux me tromper : qu’est-ce qui ne te semble pas juste ?', classer('tu es sûr ?').question);
verifie('« merci », « super » : avec plaisir, et une question', classer('merci').question === 'Avec plaisir, tu veux autre chose ?' && classer('super').classe === 'remerciement');
verifie('« ok » : d accord, et une question', classer('ok').question === 'D’accord, tu veux autre chose ?');
verifie('« bonjour Charly » (pas le premier message) : bonjour, et une question', /^Bonjour ! Qu’est-ce que je peux faire pour toi \?$/.test(classer('bonjour Charly').question), classer('bonjour Charly').question);
// Mission 72 : le prénom du compte au bonjour et à l'au revoir ; sans prénom exploitable, la phrase d'avant.
ctx.userAccount = { firstname: 'charles', lastname: 'Essai' };
verifie('« bonjour » avec un prénom : « Bonjour Charles ! Qu’est-ce que je peux faire pour toi ? », même classement', classer('bonjour').question === 'Bonjour Charles ! Qu’est-ce que je peux faire pour toi ?' && classer('bonjour').classe === 'salutation', classer('bonjour').question);
verifie('« au revoir » avec un prénom : « À bientôt, Charles ! », même classement', classer('au revoir').question === 'À bientôt, Charles ! Je reste là si tu as besoin de moi.' && classer('au revoir').classe === 'au_revoir', classer('au revoir').question);
verifie('« merci » avec un prénom : inchangé (pas à chaque phrase)', classer('merci').question === 'Avec plaisir, tu veux autre chose ?', classer('merci').question);
ctx.userAccount = { firstname: '', lastname: 'Essai', email: 'charles@exemple.fr' };
verifie('« bonjour » sans prénom (champ vide) : la phrase d avant, jamais l e-mail', classer('bonjour').question === 'Bonjour ! Qu’est-ce que je peux faire pour toi ?' && classer('au revoir').question === 'À bientôt ! Je reste là si tu as besoin de moi.', classer('bonjour').question);
ctx.userAccount = null;
verifie('« laisse tomber » : d accord, je laisse tomber, et une question', classer('laisse tomber').classe === 'abandon' && /\?$/.test(classer('laisse tomber').question));
verifie('« au revoir » : à bientôt, sans question (ce n est pas un doute)', classer('au revoir').classe === 'au_revoir' && !/\?/.test(classer('au revoir').question), classer('au revoir').question);
verifie('« lundi » → « tu veux noter quelque chose lundi, ou autre chose ? »', classer('lundi').question === NC + 'tu veux noter quelque chose lundi, ou autre chose ?', classer('lundi').question);
verifie('« 14h » → « … à 14h … » ; « Mercredi 15h » → « … mercredi à 15h … » ; « Demain après-midi » → « … demain … »', /à 14h, ou autre chose \?$/.test(classer('14h').question) && /mercredi à 15h, ou autre chose \?$/.test(classer('Mercredi 15h').question) && /quelque chose demain, ou autre chose \?$/.test(classer('Demain après-midi').question), classer('Mercredi 15h').question);
verifie('« il fait beau dehors » (hors sujet) → la question générale', classer('il fait beau dehors').classe === 'hors_sujet' && /qu’est-ce que tu veux que je fasse \?$/.test(classer('il fait beau dehors').question));

titre('2. Une information n est pas une contestation (examinateur) : « à côté du bureau », « rien à voir » dans une phrase, « pas ça mardi »');
['trouve-moi un restaurant à côté du bureau demain midi', 'réserve un dentiste à côté de chez moi mardi', 'je cherche un kiné à côté de la gare', 'mets un rdv au café à côté du travail jeudi 10h', 'pharmacie de garde à côté', 'pas ça mardi, mercredi', 'le golf n’a rien à voir avec le tennis, note-le samedi 14h']
  .forEach((p) => { const r = classer(p); verifie('« ' + p + ' » n est pas une contestation (' + r.classe + ')', r.classe !== 'contestation', r.question || ''); });
verifie('les quatre demandes « à côté » passent (claire)', ['trouve-moi un restaurant à côté du bureau demain midi', 'réserve un dentiste à côté de chez moi mardi', 'je cherche un kiné à côté de la gare', 'mets un rdv au café à côté du travail jeudi 10h'].every((p) => classer(p).classe === 'claire'));
verifie('« c’est pas ça, annule plutôt le golf » : la nouvelle demande après la contestation passe', classer('c’est pas ça, annule plutôt le golf').classe === 'claire');

titre('3. Niveau 2 (chef) : intention claire, une pièce manque : Charly demande LA pièce, jamais « pas compris »');
verifie('« golf samedi » → « À quelle heure, pour « golf » samedi ? »', classer('golf samedi').classe === 'piece_manquante' && classer('golf samedi').question === 'À quelle heure, pour « golf » samedi ?', classer('golf samedi').question);
verifie('« foot 14h » → « Quel jour, pour « foot » à 14h ? »', classer('foot 14h').question === 'Quel jour, pour « foot » à 14h ?', classer('foot 14h').question);
verifie('« anniversaire de Marc » → « Quel jour et à quelle heure, pour « anniversaire de Marc » ? »', classer('anniversaire de Marc').question === 'Quel jour et à quelle heure, pour « anniversaire de Marc » ?', classer('anniversaire de Marc').question);
verifie('« Dermatologue » → « Quel jour et à quelle heure, pour « Dermatologue » ? »', classer('Dermatologue').question === 'Quel jour et à quelle heure, pour « Dermatologue » ?', classer('Dermatologue').question);
verifie('« Marc » → « Quel jour et à quelle heure, avec Marc Dupont ? »', classer('Marc').question === 'Quel jour et à quelle heure, avec Marc Dupont ?', classer('Marc').question);
verifie('« dentiste demain » → « À quelle heure, pour « dentiste » demain ? »', classer('dentiste demain').question === 'À quelle heure, pour « dentiste » demain ?', classer('dentiste demain').question);
verifie('« dentiste mardi 15h » (objet, jour, heure) passe ; (mission 93) le détecteur de création le prend (carte directe)', classer('dentiste mardi 15h').classe === 'claire' && classer('dentiste mardi 15h').indices.detecteur === true, JSON.stringify(classer('dentiste mardi 15h')));
verifie('« retard 10 min » : le détecteur de prévenance le prend (le questionnaire retard demande à qui), il passe', !!ctx.tcDetecterPrevenance('retard 10 min') && ctx.tcDetecterPrevenance('retard 10 min').minutes === 10 && classer('retard 10 min').classe === 'claire', JSON.stringify(ctx.tcDetecterPrevenance('retard 10 min')));
verifie('« où est mon rdv ? » et « c’est où ? » : question d information (lieu), reconnues et passent', classer('où est mon rdv ?').classe === 'claire' && ctx.detecterConsultationAgenda('où est mon rdv ?') && ctx.detecterConsultationAgenda('où est mon rdv ?').type === 'lieu' && ctx.detecterConsultationAgenda('c’est où ?').type === 'lieu' && ctx.detecterConsultationAgenda('où est mon rdv de demain ?').periode && ctx.detecterConsultationAgenda('où est mon rdv de demain ?').periode.label === 'demain', JSON.stringify(ctx.detecterConsultationAgenda('où est mon rdv ?')));
(async () => {
  ctx.charlyIA.history = []; ctx.events = agenda();
  await ctx.tcGererConsultationAgenda('où est mon rdv ?', ctx.detecterConsultationAgenda('où est mon rdv ?'));
  const rep = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
  verifie('le lieu du prochain rendez-vous : « Dentiste, <demain> 15h : 12 rue de la Paix, Paris. »', /^Dentiste, .*15h.* : 12 rue de la Paix, Paris\.$/.test(rep), rep);
  ctx.charlyIA.history = [];
  await ctx.tcGererConsultationAgenda('où est mon rdv de lundi ?', ctx.detecterConsultationAgenda('où est mon rdv de lundi ?'));
  const rep2 = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
  verifie('sans lieu noté (le golf de lundi) : « … : aucun lieu noté. »', /^Partie de golf, .* : aucun lieu noté\.$/.test(rep2), rep2);

  titre('4. Les demandes claires passent (elles suivent leur chemin : détecteur ou modèle)');
  const claires = [
    'mes rdv de demain', 'annule le golf', 'dentiste mardi 15h', 'propose-moi un créneau demain', 'préviens Marc que j’aurai 10 min de retard',
    'je suis malade', 'décale le golf à 15h', 'quand suis-je libre cette semaine ?', 'qu’est-ce que j’ai demain ?', 'je voudrais un rdv chez mon dentiste demain',
    'c’est gratuit ?', 'remets-les', 'ajoute un déjeuner avec ma mère samedi midi', 'je vais chez le dentiste mardi à 15h', 'trouve-nous un créneau avec Marc Dupont et Sophie Anceau',
    'qui es-tu ?', 'tu sais faire quoi ?', 'et demain ?', 'cette semaine ?', 'annule', 'je ne pourrai pas honorer mes rdv demain', 'j’ai un imprévu',
    'rdv coiffeur jeudi 18h', 'combien de temps pour aller à la gare ?', 'peux-tu me rappeler mon prochain rendez-vous ?', 'Je veux créer un nouveau rendez-vous',
    'mets-moi un rendez-vous cet après-midi à 15h chez mon avocat', 'synchronise avec google agenda', 'où est mon rdv ?', 'retard 10 min', 'je serai en retard'
  ];
  let nbClaires = 0;
  claires.forEach((p) => {
    const r = classer(p);
    if (r.classe === 'claire') nbClaires++;
    else { ko++; console.log('  KO  demande claire « ' + p + ' » → ' + r.classe + ' : ' + r.question + (r.indices ? ' score ' + r.indices.score : '')); }
  });
  verifie(nbClaires + ' demandes claires sur ' + claires.length + ' passent (au moins 10)', nbClaires === claires.length && claires.length >= 10);

  titre('5. Le fil de conversation : la réponse à une question de Charly passe ; après ma proposition, « oui » demande ce qui manque et un complément passe');
  const apresModele = [{ role: 'user', content: 'Demain 16h' }, { role: 'assistant', content: 'C’est pour quoi, à 16h ?' }];
  verifie('« dentiste », « oui », « lundi », « ok » après « C’est pour quoi, à 16h ? » (le modèle) : des réponses, elles passent', ['dentiste', 'oui', 'lundi', 'ok'].every((p) => classer(p, apresModele).classe === 'claire' && classer(p, apresModele).raison === 'reponse'));
  verifie('mais « c’est pas ça » et « tu es sûr ? » restent une contestation et un doute, « merci » un remerciement', classer('c’est pas ça', apresModele).classe === 'contestation' && classer('tu es sûr ?', apresModele).classe === 'doute' && classer('merci', apresModele).classe === 'remerciement');
  const h1 = bulle('Mercredi 15h');
  verifie('« Mercredi 15h » puis « oui » → « D’accord : qu’est-ce que je note mercredi à 15h ? » (le mercredi 15h n est pas perdu)', classer('oui', h1).classe === 'suite_proposition' && classer('oui', h1).question === 'D’accord : qu’est-ce que je note mercredi à 15h ?' && classer('ok', h1).question === 'D’accord : qu’est-ce que je note mercredi à 15h ?', classer('oui', h1).question);
  verifie('« Mercredi 15h » puis « dentiste » ou « un rdv dentiste » : un complément, il passe (le modèle a l historique)', classer('dentiste', h1).classe === 'claire' && classer('dentiste', h1).raison === 'complement' && classer('un rdv dentiste', h1).classe === 'claire');
  const h1b = h1.concat([{ role: 'user', content: 'oui' }, Object.assign({ role: 'assistant', content: classer('oui', h1).question, nature: 'question', _classement: 'suite_proposition', _proposition: classer('oui', h1).proposition, _texte: 'oui' })]);
  verifie('puis « dentiste » après « qu’est-ce que je note mercredi à 15h ? » : il passe ; « oui » encore : la même question précise ; « cv » : les exemples', classer('dentiste', h1b).classe === 'claire' && classer('oui', h1b).classe === 'suite_proposition' && classer('oui', h1b).question === 'D’accord : qu’est-ce que je note mercredi à 15h ?' && /par exemple/.test(classer('cv', h1b).question), classer('oui', h1b).question);
  const h2 = bulle('Dermatologue');
  verifie('« Dermatologue » puis « oui mardi 15h » : un complément, il passe (le Dermatologue n est pas oublié : le modèle a l historique)', classer('oui mardi 15h', h2).classe === 'claire' && classer('mardi 15h', h2).classe === 'claire' && classer('demain à 10h', h2).classe === 'claire');
  verifie('« Dermatologue » puis « oui » seul : la même question précise (le jour et l heure), le Dermatologue gardé', classer('oui', h2).classe === 'suite_proposition' && classer('oui', h2).question === 'Quel jour et à quelle heure, pour « Dermatologue » ?' && classer('oui', h2).proposition && classer('oui', h2).proposition.titre === 'Dermatologue', classer('oui', h2).question);
  const h2b = h2.concat([{ role: 'user', content: 'oui' }, { role: 'assistant', content: classer('oui', h2).question, nature: 'question', _classement: 'suite_proposition', _proposition: classer('oui', h2).proposition, _texte: 'oui' }]);
  verifie('puis « mardi 15h » : un complément, il passe (le Dermatologue est dans l historique)', classer('mardi 15h', h2b).classe === 'claire' && classer('mardi 15h', h2b).raison === 'complement');
  verifie('« Dermatologue » puis « non » ou « cv » : jamais une question générale « pas compris » à la place, les exemples, la proposition gardée', classer('non', h2).classe === 'reaction' && /par exemple/.test(classer('non', h2).question) && /par exemple/.test(classer('cv', h2).question) && classer('cv', h2).proposition && classer('cv', h2).proposition.titre === 'Dermatologue');
  const h3 = bulle('Marc');
  verifie('« Marc » puis « samedi 14h » : il passe', classer('samedi 14h', h3).classe === 'claire' && classer('samedi 14h', h3).raison === 'complement');
  const hGen = bulle('Cv ?');
  verifie('après la question générale (« Cv ? »), « cv » ou « ok » encore : la même question avec deux exemples', classer('cv', hGen).question === 'Qu’est-ce que tu veux que je fasse, par exemple « mes rendez-vous de demain » ou « dentiste mardi 15h » ?' && /par exemple/.test(classer('ok', hGen).question), classer('cv', hGen).question);
  verifie('après la question générale, « mes rdv de demain » passe ; « dentiste » reçoit la question de la pièce ; « lundi » celle du moment', classer('mes rdv de demain', hGen).classe === 'claire' && classer('dentiste', hGen).question === 'Quel jour et à quelle heure, pour « dentiste » ?' && /lundi, ou autre chose \?$/.test(classer('lundi', hGen).question), classer('dentiste', hGen).question);
  verifie('après la question générale, « il fait beau dehors » : les deux exemples, pas la même phrase', /par exemple/.test(classer('il fait beau dehors', hGen).question));

  titre('6. Une courte suite après un résultat de Charly (sans « ? ») passe : le modèle a l historique (examinateur)');
  const apresResultat = [{ role: 'user', content: 'mes rdv de demain' }, { role: 'assistant', content: 'Demain, tu as Dentiste à 15h.' }];
  ['et à 15h ?', 'plutôt 16h', 'et après ?', 'avec qui ?', 'c’est où ?', 'il dure combien de temps ?', 'Marc vient ?', 'le golf', 'où ça ?']
    .forEach((p) => { const r = classer(p, apresResultat); verifie('« ' + p + ' » après « Demain, tu as Dentiste à 15h. » passe', r.classe === 'claire' && (r.raison === 'suite' || r.raison === null), r.classe + ' ' + (r.question || '')); });
  verifie('mais « lundi » seul après un résultat : la question (ce n est pas une suite) ; « ok », « merci », « tu es sûr ? » gardent leur réponse', classer('lundi', apresResultat).classe === 'court' && classer('ok', apresResultat).classe === 'acquiescement' && classer('merci', apresResultat).classe === 'remerciement' && classer('tu es sûr ?', apresResultat).classe === 'doute');
  const apresListe = [{ role: 'user', content: 'quand suis-je libre ?' }, { role: 'assistant', content: 'Voici des créneaux libres cette semaine : lundi 9h, 10h, 11h, mardi 14h, 15h.' }];
  verifie('après une liste de créneaux, « Je t’ai pas demandé quand je suis libre ? » : excuse, pas de nouvelle liste', classer('Je t’ai pas demandé quand je suis libre ?', apresListe).classe === 'contestation');

  titre('6b. Troisième passage (examinateur, chef) : question ouverte, lieu, retard, hors agenda, détails');
  const apresAccueil = [{ role: 'user', content: 'bonjour' }, { role: 'assistant', content: 'Bonjour ! 😊 Je suis Charly, ton assistant TimeCool. J’espère que tu vas bien ! Qu’est-ce que je peux faire pour toi aujourd’hui ?' }];
  verifie('après l accueil (question ouverte), « Cv ? », « lundi », « ok », « mdr », « hein », « Dermatologue », « il fait beau dehors » se classent (aucun ne passe au modèle)', ['Cv ?', 'lundi', 'ok', 'mdr', 'hein', 'Dermatologue', 'il fait beau dehors'].every((p) => classer(p, apresAccueil).classe !== 'claire'), ['Cv ?', 'lundi', 'ok', 'mdr', 'hein', 'Dermatologue', 'il fait beau dehors'].map((p) => classer(p, apresAccueil).classe).join(' '));
  verifie('après « Bonjour » puis « Cv ? » : la question « pas compris »', classer('Cv ?', apresAccueil).question === NC + 'qu’est-ce que tu veux que je fasse ?');
  const apresAutreChose = [{ role: 'user', content: 'merci' }, { role: 'assistant', content: 'Avec plaisir, tu veux autre chose ?', nature: 'question', _classement: 'remerciement' }];
  verifie('après « tu veux autre chose ? », « lundi » et « Dermatologue » se classent, « mes rdv de demain » passe', classer('lundi', apresAutreChose).classe === 'court' && classer('Dermatologue', apresAutreChose).classe === 'piece_manquante' && classer('mes rdv de demain', apresAutreChose).classe === 'claire');
  verifie('une question PRÉCISE du modèle (« C’est pour quoi, à 16h ? », « Quel jour ? ») laisse passer la réponse', classer('dentiste', apresModele).classe === 'claire' && classer('lundi', [{ role: 'assistant', content: 'Quel jour ?' }]).classe === 'claire');
  verifie('« Tu es libre demain ! 🎉 Tu veux qu’on planifie quelque chose ? » : « oui » passe (le modèle enchaîne)', classer('oui', [{ role: 'assistant', content: 'Tu es libre demain ! 🎉 Tu veux qu’on planifie quelque chose ?' }]).classe === 'claire');
  const horsLieu = ['où aller manger ce soir ?', 'c’est où la pharmacie la plus proche ?', 'où je vais trouver un dentiste ?', 'où on va en vacances ?'];
  verifie('le type lieu ne prend plus « où aller manger », « c’est où la pharmacie », « où trouver un dentiste », « où on va en vacances »', horsLieu.every((p) => { const d = ctx.detecterConsultationAgenda(p); return !d || d.type !== 'lieu'; }), horsLieu.map((p) => JSON.stringify(ctx.detecterConsultationAgenda(p))).join(' '));
  verifie('mais garde « où est mon rdv ? », « où est mon rendez-vous de demain ? », « c’est où ? », « où ça ? », « où est mon dentiste ? » (titre de l agenda)', ['où est mon rdv ?', 'où est mon rendez-vous de demain ?', 'c’est où ?', 'où ça ?', 'où est mon dentiste ?'].every((p) => ctx.detecterConsultationAgenda(p) && ctx.detecterConsultationAgenda(p).type === 'lieu'));
  ['où aller manger ce soir ?', 'où on va en vacances ?'].forEach((p) => { const r = classer(p); verifie('« ' + p + ' » : hors agenda, la phrase du chef (nature réponse)', r.classe === 'hors_agenda' && r.nature === 'reponse' && r.question === 'Je m’occupe de ton agenda : rendez-vous, créneaux, retards, trajets, météo et recherche d’un professionnel. Je ne peux pas t’aider pour ça.', r.classe + ' ' + (r.question || '')); });
  { const r = classer('c’est où la pharmacie la plus proche ?'); verifie('« c’est où la pharmacie la plus proche ? » : hors agenda, ou la recherche de professionnel (jamais le lieu d un rendez-vous)', r.classe === 'hors_agenda' || (r.classe === 'claire' && r.indices && r.indices.detecteur && !!ctx.detecterRechercheProfessionnel('c’est où la pharmacie la plus proche ?')), r.classe); }
  { const r = classer('pharmacie de garde à côté'); verifie('« pharmacie de garde à côté » : plus « quel jour et à quelle heure », et pas hors agenda sur un mot de lieu (pas sûr, ou la recherche de professionnel)', r.classe !== 'piece_manquante' && r.classe !== 'hors_agenda', r.classe + ' ' + (r.question || '')); }
  verifie('tcDetecterPrevenance : « Marc est en retard », « tu es en retard », « Sophie a du retard », « le train en retard », « pas de retard », « en retard ? » ne sont pas MON retard', ['Marc est en retard', 'tu es en retard', 'Sophie a du retard', 'le train en retard', 'pas de retard', 'en retard ?'].every((p) => !ctx.tcDetecterPrevenance(p)));
  verifie('tcDetecterPrevenance : « retard », « retard 10 min », « 10 min de retard », « retard de 10 minutes », « je suis en retard », « j’ai 10 min de retard » le sont', ['retard', 'retard 10 min', '10 min de retard', 'retard de 10 minutes', 'je suis en retard', 'j’ai 10 min de retard'].every((p) => ctx.tcDetecterPrevenance(p) && ctx.tcDetecterPrevenance(p).type === 'retard'));
  verifie('« Marc est en retard » → « D’accord : je décale ton rendez-vous avec Marc Dupont, ou je préviens quelqu’un ? »', classer('Marc est en retard').classe === 'retard_autre' && classer('Marc est en retard').question === 'D’accord : je décale ton rendez-vous avec Marc Dupont, ou je préviens quelqu’un ?', classer('Marc est en retard').question);
  verifie('« le train est en retard » → « D’accord : je décale un rendez-vous, ou je préviens quelqu’un ? » ; puis « décale le dentiste » passe', classer('le train est en retard').question === 'D’accord : je décale un rendez-vous, ou je préviens quelqu’un ?' && classer('décale le dentiste', bulle('le train est en retard')).classe === 'claire', classer('le train est en retard').question);
  verifie('« pas de retard », « finalement pas de retard » → « Bien noté, pas de retard. » (une phrase, aucun questionnaire, nature réponse)', ['pas de retard', 'finalement pas de retard'].every((p) => classer(p).classe === 'retard_annule' && classer(p).question === 'Bien noté, pas de retard.' && classer(p).nature === 'reponse'), classer('pas de retard').question);
  verifie('après l accueil (question ouverte), la « suite » ne s applique pas : « il fait beau ? », « la vie est belle », « Dermatologue ? », « le dentiste », « golf samedi », « pour lundi » se classent', ['il fait beau ?', 'la vie est belle', 'Dermatologue ?', 'le dentiste', 'golf samedi', 'pour lundi'].every((p) => classer(p, apresAccueil).classe !== 'claire'), ['il fait beau ?', 'la vie est belle', 'Dermatologue ?', 'le dentiste', 'golf samedi', 'pour lundi'].map((p) => classer(p, apresAccueil).classe).join(' '));
  verifie('et reçoivent la même question que sans historique (« golf samedi » → heure, « Dermatologue ? » → jour et heure, « il fait beau ? » → pas compris)', classer('golf samedi', apresAccueil).question === 'À quelle heure, pour « golf » samedi ?' && classer('Dermatologue ?', apresAccueil).question === 'Quel jour et à quelle heure, pour « Dermatologue » ?' && /pas bien compris/.test(classer('il fait beau ?', apresAccueil).question));
  verifie('« météo demain », « sms demain » : un sujet qui se suffit, jamais « à quelle heure pour météo » : ils passent (la météo, « pas encore » pour le sms)', classer('météo demain').classe === 'claire' && classer('sms demain').classe === 'claire' && classer('météo').classe === 'claire', classer('météo demain').classe + ' ' + (classer('météo demain').question || ''));
  verifie('« pas ça mardi, mercredi » : « pas » ne devient pas l objet', !/« pas »/.test(classer('pas ça mardi, mercredi').question || ''), classer('pas ça mardi, mercredi').question);
  verifie('« Sophie demain » → « À quelle heure, avec Sophie Anceau demain ? »', classer('Sophie demain').question === 'À quelle heure, avec Sophie Anceau demain ?', classer('Sophie demain').question);
  verifie('le hors agenda l emporte sur le fil : « où aller manger ce soir ? » après ma question « je décale…, ou je préviens quelqu’un ? », après « Quel jour… Dermatologue ? » ou après la question précise du modèle', classer('où aller manger ce soir ?', bulle('Marc est en retard')).classe === 'hors_agenda' && classer('où aller manger ce soir ?', h2).classe === 'hors_agenda' && classer('où aller manger ce soir ?', apresModele).classe === 'hors_agenda', [classer('où aller manger ce soir ?', bulle('Marc est en retard')).classe, classer('où aller manger ce soir ?', h2).classe, classer('où aller manger ce soir ?', apresModele).classe].join(' '));
  verifie('un rendez-vous complet avec un lieu n est jamais hors agenda : « dermato à côté de la gare mardi 15h », « chez le dermato à côté de la gare mardi 15h », « déjeuner au resto à côté du bureau samedi midi » passent', ['dermato à côté de la gare mardi 15h', 'chez le dermato à côté de la gare mardi 15h', 'déjeuner au resto à côté du bureau samedi midi'].every((p) => classer(p).classe === 'claire'), ['dermato à côté de la gare mardi 15h', 'chez le dermato à côté de la gare mardi 15h', 'déjeuner au resto à côté du bureau samedi midi'].map((p) => classer(p).classe + (classer(p).raison ? '/' + classer(p).raison : '')).join(' '));
  const apresOuLieu = [{ role: 'user', content: 'déjeuner samedi midi' }, { role: 'assistant', content: 'Où a lieu le déjeuner ?' }];
  verifie('un lieu donné en réponse à « Où a lieu le déjeuner ? » passe : « au restaurant à côté du bureau », « à côté de la gare », « pharmacie de garde à côté », « où tu veux »', ['au restaurant à côté du bureau', 'à côté de la gare', 'pharmacie de garde à côté', 'où tu veux'].every((p) => classer(p, apresOuLieu).classe === 'claire'), ['au restaurant à côté du bureau', 'à côté de la gare', 'pharmacie de garde à côté', 'où tu veux'].map((p) => classer(p, apresOuLieu).classe).join(' '));
  verifie('« courses au supermarché le plus proche » après « C’est pour quoi, à 16h ? » passe ; « chez le dermato à côté de la gare mardi 15h » après « … Dermatologue ? » passe ; mais « où aller manger ce soir ? » reste hors agenda dans ces deux fils', classer('courses au supermarché le plus proche', apresModele).classe === 'claire' && classer('chez le dermato à côté de la gare mardi 15h', h2).classe === 'claire' && classer('où aller manger ce soir ?', apresModele).classe === 'hors_agenda' && classer('où aller manger ce soir ?', h2).classe === 'hors_agenda');
  verifie('le hors agenda ne se décide jamais sur un mot de lieu (chef) : « courses au supermarché le plus proche », « à la pharmacie », « chez Paul », « aller manger avec Marc » ne sont pas hors agenda', ['courses au supermarché le plus proche', 'à la pharmacie', 'chez Paul', 'aller manger avec Marc'].every((p) => classer(p).classe !== 'hors_agenda'), ['courses au supermarché le plus proche', 'à la pharmacie', 'chez Paul', 'aller manger avec Marc'].map((p) => classer(p).classe).join(' '));
  verifie('« dermato à côté de la gare mardi » (jour sans heure, phrase longue) : jamais hors agenda (elle passe, le modèle demande l heure)', classer('dermato à côté de la gare mardi').classe !== 'hors_agenda', classer('dermato à côté de la gare mardi').classe + ' ' + classer('dermato à côté de la gare mardi').question);
  const apresRien = [{ role: 'user', content: 'non' }, { role: 'system_info', content: '❌ Annulation abandonnée, rien n\'a été touché.' }];
  verifie('en cours de conversation (après un résultat), « Marc est en retard » reste le retard d un autre et « où aller manger ce soir ? » hors agenda ; « Marc vient ? » reste une suite qui passe', classer('Marc est en retard', apresRien).classe === 'retard_autre' && classer('où aller manger ce soir ?', apresRien).classe === 'hors_agenda' && classer('Marc vient ?', apresRien).classe === 'claire' && classer('c’est où ?', apresRien).classe === 'claire', [classer('Marc est en retard', apresRien).classe, classer('où aller manger ce soir ?', apresRien).classe, classer('Marc vient ?', apresRien).classe, classer('c’est où ?', apresRien).classe].join(' '));

  titre('8. Mission 51 : les ratés de la batterie des TESTEURS, six groupes');
  // Groupe 2 : abréviations et fautes courantes, corrigées avant tout.
  const corr = (t) => ctx.tcCorrigerAbreviations(t);
  verifie('« rdv dentiste dem 14h » → « rdv dentiste demain 14h » ; « rdv coiffeur sam 10h » → samedi ; « rdv w hugo mar 9h » → « avec hugo mardi » ; « déj gaëlle ven 12h30 » → « déjeuner gaëlle vendredi »', corr('rdv dentiste dem 14h') === 'rdv dentiste demain 14h' && corr('rdv coiffeur sam 10h') === 'rdv coiffeur samedi 10h' && corr('rdv w hugo mar 9h') === 'rdv avec hugo mardi 9h' && corr('déj gaëlle ven 12h30') === 'déjeuner gaëlle vendredi 12h30', [corr('rdv dentiste dem 14h'), corr('rdv w hugo mar 9h'), corr('déj gaëlle ven 12h30')].join(' | '));
  verifie('« déj avec Sam ven 12h » : Sam reste un prénom, ven devient vendredi ; « SAM » en majuscules aussi', corr('déj avec Sam ven 12h') === 'déjeuner avec Sam vendredi 12h' && corr('rdv SAM 10h') === 'rdv SAM 10h', corr('déj avec Sam ven 12h'));
  verifie('fautes : « anule mon rendevous de lundi » → « annule mon rendez-vous de lundi » (annulation reconnue) ; « suprime le kiné de jeudi » ; « decalle la reunion » ; « je sui en retar » ; « quesque jai de prévu lundi » (consultation)', corr('anule mon rendevous de lundi') === 'annule mon rendez-vous de lundi' && !!ctx.detecterSuppressionRdv(corr('anule mon rendevous de lundi')) && corr('suprime le kiné de jeudi') === 'supprime le kiné de jeudi' && corr('decalle la reunion de mardi a jeudi meme heure') === 'décale la reunion de mardi a jeudi meme heure' && corr('je sui en retar de 10 minute pour le dentiste') === 'je suis en retard de 10 minute pour le dentiste' && !!ctx.detecterConsultationAgenda(corr('quesque jai de prévu lundi')), corr('quesque jai de prévu lundi'));
  verifie('« rdv dentiste dem 14h » corrigé est complet et passe ; « merci bcp », « jsuis en retard » corrigés aussi', classer(corr('rdv dentiste dem 14h')).classe === 'claire' && classer(corr('merci bcp')).classe === 'remerciement' && !!ctx.tcDetecterPrevenance(corr('jsuis en retard')), classer(corr('rdv dentiste dem 14h')).classe);
  verifie('une adresse mail ou un lien ne sont pas touchés', corr('écris à mar@exemple.fr') === 'écris à mar@exemple.fr');
  const intacts = ['au bord de la mer samedi 14h', 'aller à la mer dimanche', 'soirée jeu samedi 20h', 'jeu de société samedi 20h', 'Sam vient demain à 10h', 'rappelle Sam demain', 'rdv avec le Pr Martin mardi 15h', 'mets Paul en cc', 'w end à Lyon', 'w-e à Lyon', 'un jeu pour les enfants', 'la mer est belle'];
  verifie('les phrases normales ne sont pas abîmées (mer, jeu, Sam, Pr, cc, w end)', intacts.every((p) => corr(p) === p), intacts.filter((p) => corr(p) !== p).map((p) => corr(p)).join(' | '));
  ctx.contactsList.push({ id: 'cs', name: 'Sam Leroy', phone: '06' });
  verifie('« rdv sam 10h » : Sam est un contact connu, le mot reste ; sans ce contact, « sam » suivi d une heure devient samedi ; « sam » seul aussi', corr('rdv sam 10h') === 'rdv sam 10h' && (ctx.contactsList.pop(), corr('rdv sam 10h') === 'rdv samedi 10h') && corr('sam') === 'samedi' && corr('ven') === 'vendredi', corr('rdv sam 10h'));
  verifie('« il fait quel temps demain », « t’es une IA ? » : un sujet qui se suffit, ils passent (météo, présentation)', classer('il fait quel temps demain').classe === 'claire' && classer('t’es une IA ?').classe === 'claire', classer('il fait quel temps demain').classe + ' ' + (classer('il fait quel temps demain').question || ''));
  verifie('charlySendMessage lit le message corrigé dès le départ, garde le texte tapé pour la bulle, et lit un complément avec ce qui a été dit', /const texteTape = inp\.value\.trim\(\);\s+let text = tcCorrigerAbreviations\(texteTape\);\s+(?:if \(typeof tcNormaliserMoments117 === 'function'\) text = tcNormaliserMoments117\(text\);[^\n]*\n\s+)?_tcTexteTape = \{ tape: texteTape, corrige: text \};/.test(csm) && /if \(_classe\.compose\) \{ text = _classe\.compose; _tcTexteTape = \{ tape: texteTape, corrige: text \}; \}/.test(csm));
  verifie('les cinq bulles de l utilisateur montrent le texte tapé (tcBulleTapee), le texte corrigé part au modèle (_corrige, tcHistoriquePourIA)', (page.match(/charlyIA\.history\.push\(\{role:'user', content:tcBulleTapee\(text\), _corrige: text\}\);/g) || []).length === 5 && !/charlyIA\.history\.push\(\{role:'user', content:text\}\);/.test(page) && /String\(m\._corrige \|\| m\.content \|\| ''\)/.test(extraire('tcHistoriquePourIA') || ''));
  vm.runInContext("_tcTexteTape = { tape: 'rdv coiffeur dem 10h', corrige: 'rdv coiffeur demain 10h' };", ctx);
  verifie('tcBulleTapee : la bulle montre « rdv coiffeur dem 10h » pour le texte corrigé, puis plus rien ; un autre texte reste tel quel', ctx.tcBulleTapee('rdv coiffeur demain 10h') === 'rdv coiffeur dem 10h' && ctx.tcBulleTapee('rdv coiffeur demain 10h') === 'rdv coiffeur demain 10h' && (vm.runInContext("_tcTexteTape = { tape: 'dem', corrige: 'demain' };", ctx), ctx.tcBulleTapee('Je veux créer un nouveau rendez-vous') === 'Je veux créer un nouveau rendez-vous'));
  verifie('un complément se compose : « Dermatologue » puis « mardi 15h » → « Dermatologue mardi 15h » ; « Mercredi 15h » + oui + « dentiste » → « Mercredi 15h dentiste »', classer('mardi 15h', h2).compose === 'Dermatologue mardi 15h' && classer('dentiste', h1b).compose === 'Mercredi 15h dentiste', classer('mardi 15h', h2).compose);
  verifie('« supprime mon compte », « annule mon abonnement », « annule la synchro » : le compte, Charly oriente vers le profil (nature réponse)', ['supprime mon compte', 'annule mon abonnement', 'annule la synchro', 'change mon mot de passe'].every((p) => classer(p).classe === 'compte' && classer(p).nature === 'reponse' && /profil/.test(classer(p).question)), classer('supprime mon compte').question);
  verifie('« annule tout », « efface tout mon agenda » → « Tous tes rendez-vous, mais de quel jour ? » ; puis « demain » se compose en « annule tout demain » (annulation ciblée)', classer('annule tout').question === 'Tous tes rendez-vous, mais de quel jour ?' && classer('efface tout mon agenda').classe === 'piece_manquante' && classer('demain', bulle('annule tout')).compose === 'annule tout demain' && !!ctx.detecterSuppressionRdv('annule tout demain'), classer('demain', bulle('annule tout')).compose);
  verifie('tcDetecterInfoAnnulation : « le match est annulé », « la réunion a été annulée », « les cours sont annulés » oui ; « annule le match », « je suis annulé » non', ctx.tcDetecterInfoAnnulation('le match est annulé') === 'match' && ctx.tcDetecterInfoAnnulation('la réunion a été annulée') === 'reunion' && ctx.tcDetecterInfoAnnulation('les cours sont annulés') === 'cours' && !ctx.tcDetecterInfoAnnulation('annule le match') && !ctx.tcDetecterInfoAnnulation('pourquoi tu as annulé ?'), ctx.tcDetecterInfoAnnulation('la réunion a été annulée'));
  ctx.events = agenda().concat([ev('match', 'Match de foot', 3, 18, 0, 20, 0)]); ctx.charlyIA.history = []; vm.runInContext('_tcSuppressionEnAttente = null;', ctx);
  await ctx.tcGererInfoAnnulation('le match est annulé', 'match');
  verifie('« le match est annulé » → « Je retire « Match de foot » de ton agenda ? » (oui/non), rien n est retiré avant la réponse', /Je retire « Match de foot » de ton agenda \?/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && vm.runInContext('_tcSuppressionEnAttente', ctx).length === 1 && ctx.events.some((e) => e.id === 'match'), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  ctx.charlyIA.history = []; vm.runInContext('_tcSuppressionEnAttente = null;', ctx);
  await ctx.tcGererInfoAnnulation('le concert est annulé', 'concert');
  verifie('« le concert est annulé » (pas dans l agenda) → « rien à retirer »', /rien à retirer/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && vm.runInContext('_tcSuppressionEnAttente', ctx) === null);
  verifie('charlySendMessage : l information d annulation passe avant l annulation sans cible, chaque bloc une seule fois', csm.indexOf('const _objetAnnule = tcDetecterInfoAnnulation(text);') > csm.indexOf('if (detecterSuppressionRdv(text)) {') && csm.indexOf('const _objetAnnule = tcDetecterInfoAnnulation(text);') < csm.indexOf('if (tcDetecterSuppressionSansCible(text)) {') && (csm.match(/if \(tcDetecterSuppressionSansCible\(text\)\) \{/g) || []).length === 1 && (csm.match(/tcDetecterInfoAnnulation\(text\)/g) || []).length === 1);
  verifie('« la réunion a été annulée », « la séance est annulée », « le match est annulé » : reconnues par le classement (détecteur), jamais une pièce manquante', ['la réunion a été annulée', 'la séance est annulée', 'le match est annulé', 'le dîner est annulé'].every((p) => classer(p).classe === 'claire' && classer(p).indices && classer(p).indices.detecteur), ['la réunion a été annulée', 'la séance est annulée'].map((p) => classer(p).classe + ' ' + (classer(p).question || '')).join(' | '));
  ctx.events = agenda().concat([ev('golf2', 'Partie de golf', 11, 9, 0, 10, 0)]); ctx.charlyIA.history = []; vm.runInContext('_tcSuppressionEnAttente = null; _tcSuppressionChoix = null;', ctx);   // deux golfs : lundi 19 à 14h, lundi 26 à 9h
  await ctx.tcGererInfoAnnulation('le golf du 26 est annulé', 'golf du 26');
  verifie('« le golf du 26 est annulé » : le jour écrit filtre, c est le golf du 26 (9h) qui est proposé', /Je retire « Partie de golf »/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && vm.runInContext('_tcSuppressionEnAttente', ctx)[0].id === 'golf2', ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  ctx.charlyIA.history = []; vm.runInContext('_tcSuppressionEnAttente = null;', ctx);
  await ctx.tcGererInfoAnnulation('le golf de la semaine prochaine est annulé', 'golf de la semaine prochaine');
  verifie('« le golf de la semaine prochaine est annulé » : la période filtre (le golf du 19)', vm.runInContext('_tcSuppressionEnAttente', ctx) && vm.runInContext('_tcSuppressionEnAttente', ctx)[0].id === 'golf', JSON.stringify((vm.runInContext('_tcSuppressionEnAttente', ctx) || []).map((e) => e.id)));
  ctx.charlyIA.history = []; vm.runInContext('_tcSuppressionEnAttente = null; _tcSuppressionChoix = null;', ctx);
  await ctx.tcGererInfoAnnulation('le golf est annulé', 'golf');
  verifie('« le golf est annulé » sans jour, deux golfs : « Lequel ? » numéroté, rien n est retiré', /^Lequel \?\n1\. Partie de golf : .*\n2\. Partie de golf : .*\nDis-moi son numéro/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && vm.runInContext('_tcSuppressionChoix', ctx).length === 2 && vm.runInContext('_tcSuppressionEnAttente', ctx) === null, ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  ctx.events = agenda();
  verifie('la composition ne colle le contexte qu à une pièce : après « Marc est en retard » (choix d action), « préviens Sophie » et « décale le dentiste » partent seuls ; après « Dermatologue », « en fait non, laisse tomber, mes rdv de demain » part seul ; après « golf samedi », « non dimanche plutôt » aussi', !classer('préviens Sophie', bulle('Marc est en retard')).compose && classer('préviens Sophie', bulle('Marc est en retard')).classe === 'claire' && !classer('décale le dentiste', bulle('Marc est en retard')).compose && !classer('en fait non, laisse tomber, mes rdv de demain', h2).compose && classer('en fait non, laisse tomber, mes rdv de demain', h2).classe === 'claire' && !classer('non dimanche plutôt', bulle('golf samedi')).compose, [classer('préviens Sophie', bulle('Marc est en retard')).compose, classer('décale le dentiste', bulle('Marc est en retard')).compose, classer('en fait non, laisse tomber, mes rdv de demain', h2).compose, classer('non dimanche plutôt', bulle('golf samedi')).compose].join(' | '));
  ctx.events = agenda().concat([ev('golf2', 'Partie de golf', 11, 9, 0, 10, 0)]); ctx.charlyIA.history = []; vm.runInContext('_tcSuppressionEnAttente = null; _tcSuppressionChoix = null;', ctx);
  await ctx.tcGererInfoAnnulation('le golf du 20 est annulé', 'golf du 20');
  verifie('« le golf du 20 est annulé » (aucun golf le 20) : Charly le dit et propose le golf du 19 (« c’est celui-là que je retire ? »), rien en silence', /Je ne trouve pas de « golf » (2026-10-20|mardi 20 octobre)\. Tu as « Partie de golf » (2026-10-19|lundi 19 octobre) .* : c’est celui-là que je retire \?/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && vm.runInContext('_tcSuppressionEnAttente', ctx)[0].id === 'golf', ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  verifie('après « Marc est en retard » → « je décale…, ou je préviens quelqu’un ? », « préviens Sophie » est la réponse : prévenir Sophie du retard de Marc (retardAutre), pas une composition', !!classer('préviens Sophie', bulle('Marc est en retard')).retardAutre && classer('préviens Sophie', bulle('Marc est en retard')).retardAutre.texte === 'Marc est en retard' && !classer('préviens Sophie', bulle('Marc est en retard')).compose && !classer('préviens Sophie', h2).retardAutre);
  { const envois = []; ctx.tcConfirm = async () => true; ctx.tcTransmettrePrevenance = async (c, t) => { envois.push([c.name, t]); return 'sms'; }; ctx.tcDirePrevenance = (chemin, nom) => { ctx.charlyIA.history.push({ role: 'assistant', content: 'Envoyé à ' + nom + ' (' + chemin + ').' }); };
    ctx.userAccount = { firstname: 'Inès' }; ctx.events = agenda();
    ctx.charlyIA.history = [];
    await ctx.tcPrevenirRetardAutre('préviens Sophie', classer('préviens Sophie', bulle('Marc est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('tcPrevenirRetardAutre : le message rédigé par Charly « Bonjour Sophie, Inès me demande de te prévenir : Marc Dupont a du retard. » part à Sophie Anceau après confirmation ; le Dentiste de demain (privé) n est jamais cité', envois.length === 1 && envois[0][0] === 'Sophie Anceau' && envois[0][1] === 'Bonjour Sophie, Inès me demande de te prévenir : Marc Dupont a du retard.' && /Le message est prêt pour Sophie Anceau/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && ctx.charlyIA.history.some((m) => /^Je propose d’envoyer à Sophie Anceau : « Bonjour Sophie/.test(String(m.content || ''))), JSON.stringify(envois) + ' | ' + ctx.charlyIA.history.map((m) => m.content).join(' || '));
    ctx.events = agenda().concat([ev('reu', 'Réunion avec Marc et Sophie', 0, 11, 0, 12, 0, { contact: 'c1' }), ev('prive', 'Point avec Marc', 0, 10, 30, 11, 0, { contact: 'c1' })]);   // aujourd hui 10h : réunion à 11h (dans l heure) avec les deux ; un point privé avec Marc seul
    ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcPrevenirRetardAutre('préviens Sophie', classer('préviens Sophie', bulle('Marc est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('un rendez-vous d aujourd hui, proche, où Sophie participe : il est cité (« pour « Réunion avec Marc et Sophie » de 11h à 12h ») ; le point privé avec Marc seul, jamais', envois.length === 1 && envois[0][1] === 'Bonjour Sophie, Inès me demande de te prévenir : Marc Dupont a du retard pour « Réunion avec Marc et Sophie » de 11h à 12h.', JSON.stringify(envois));
    ctx.events = agenda().concat([ev('prive2', 'Point avec Marc', 0, 10, 30, 11, 0, { contact: 'c1' })]);   // aujourd hui, proche, mais Sophie n y est pas
    ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcPrevenirRetardAutre('préviens Sophie', classer('préviens Sophie', bulle('Marc est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('destinataire absent du rendez-vous (un point avec Marc seul, maintenant) : pas de titre, « Marc Dupont a du retard. »', envois.length === 1 && envois[0][1] === 'Bonjour Sophie, Inès me demande de te prévenir : Marc Dupont a du retard.', JSON.stringify(envois));
    ctx.events = agenda().concat([ev('tard', 'Réunion avec Marc et Sophie', 0, 15, 0, 16, 0, { contact: 'c1' })]);   // aujourd hui mais dans 5 heures
    ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcPrevenirRetardAutre('préviens Sophie', classer('préviens Sophie', bulle('Marc est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('un rendez-vous d aujourd hui mais dans cinq heures : pas cité', envois.length === 1 && envois[0][1] === 'Bonjour Sophie, Inès me demande de te prévenir : Marc Dupont a du retard.', JSON.stringify(envois));
    ctx.events = agenda(); ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcPrevenirRetardAutre('préviens Marc', classer('préviens Marc', bulle('Sophie est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('« Sophie est en retard » + « préviens Marc » : le déjeuner avec Sophie de mardi (privé, un autre jour) n est jamais révélé à Marc', envois.length === 1 && envois[0][1] === 'Bonjour Marc, Inès me demande de te prévenir : Sophie Anceau a du retard.', JSON.stringify(envois));
    ctx.events = agenda();
    ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcPrevenirRetardAutre('préviens le', classer('préviens Sophie', bulle('Marc est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('sans personne nommée : « Qui veux-tu prévenir ? », rien ne part', envois.length === 0 && /Qui veux-tu prévenir \?/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content));
    { const hQui = bulle('Marc est en retard').concat([{ role: 'user', content: 'préviens' }, ctx.charlyIA.history[ctx.charlyIA.history.length - 1]]);
      verifie('la réponse « Sophie » ou « Sophie Anceau » à « Qui veux-tu prévenir ? » retrouve le chemin (retardAutre, proposition gardée)', !!classer('Sophie', hQui).retardAutre && classer('Sophie', hQui).retardAutre.texte === 'Marc est en retard' && !!classer('Sophie Anceau', hQui).retardAutre && !classer('mes rdv de demain', hQui).retardAutre, JSON.stringify(classer('Sophie', hQui)));
      ctx.charlyIA.history = []; envois.length = 0;
      await ctx.tcPrevenirRetardAutre('Sophie', classer('Sophie', hQui).retardAutre); await ctx.tcRepondreEnvoi('oui');
      verifie('et « Sophie » envoie bien à Sophie Anceau le message rédigé (sans le Dentiste de demain)', envois.length === 1 && envois[0][1] === 'Bonjour Sophie, Inès me demande de te prévenir : Marc Dupont a du retard.', JSON.stringify(envois)); }
    ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcPrevenirRetardAutre('préviens Sophie', classer('préviens Sophie', bulle('le train est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('« le train est en retard » puis « préviens Sophie » → « Bonjour Sophie, Inès me demande de te prévenir : le train a du retard. »', envois.length === 1 && envois[0][1] === 'Bonjour Sophie, Inès me demande de te prévenir : le train a du retard.', JSON.stringify(envois));
    ctx.userAccount = null; ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcPrevenirRetardAutre('préviens Sophie', classer('préviens Sophie', bulle('le train est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('sans prénom connu : « je suis chargé de te prévenir »', envois.length === 1 && envois[0][1] === 'Bonjour Sophie, je suis chargé de te prévenir : le train a du retard.', JSON.stringify(envois));
    ctx.userAccount = { firstname: 'Inès' };
    verifie('« tu es en retard » tapé à Charly : une remarque, pas un retard à annoncer : Charly demande ce qu il veut dire', classer('tu es en retard').classe === 'doute' && /trop tard, ou que quelqu’un est en retard \?$/.test(classer('tu es en retard').question) && classer('t’es en retard').classe === 'doute', classer('tu es en retard').question);
    ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcPrevenirRetardAutre('préviens Sophie', classer('préviens Sophie', bulle('en retard ?')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('« en retard ? » puis « préviens Sophie » : retardataire inconnu, Charly demande qui est en retard, jamais une question recopiée', envois.length === 0 && /Je ne sais pas qui est en retard/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
    ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcPrevenirRetardAutre('préviens Marc', classer('préviens Marc', bulle('Marc est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('« Marc est en retard » puis « préviens Marc » : « Marc Dupont est en retard ; tu veux prévenir quelqu’un d’autre, ou lui écrire ? », rien ne part', envois.length === 0 && /^Marc Dupont est en retard ; tu veux prévenir quelqu’un d’autre, ou lui écrire \?$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
    ctx.charlyIA.history = []; ctx.tcConfirm = async () => false;
    await ctx.tcPrevenirRetardAutre('préviens Sophie', classer('préviens Sophie', bulle('Marc est en retard')).retardAutre); await ctx.tcRepondreEnvoi('non');
    verifie('s il refuse (« non » à « J’envoie ? ») : rien ne part', envois.length === 0 && /je n’envoie rien/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
    delete ctx.tcConfirm; delete ctx.tcTransmettrePrevenance; delete ctx.tcDirePrevenance; }
  verifie('charlySendMessage appelle tcPrevenirRetardAutre sur la réponse « préviens X »', /if \(_classe\.retardAutre\) \{ await tcPrevenirRetardAutre\(text, _classe\.retardAutre\); return; \}/.test(csm));
  ctx.events = agenda();
  verifie('« Dermatologue » puis « chez le dermato mardi 15h » : l objet est déjà là, pas de titre doublé (le complément part seul)', classer('chez le dermato mardi 15h', h2).classe === 'claire' && !classer('chez le dermato mardi 15h', h2).compose, classer('chez le dermato mardi 15h', h2).compose);
  verifie('mais « mardi 15h » après « Dermatologue », « 14h » après « golf samedi », « demain » après « annule tout » se composent toujours', classer('mardi 15h', h2).compose === 'Dermatologue mardi 15h' && classer('14h', bulle('golf samedi')).compose === 'golf samedi 14h' && classer('demain', bulle('annule tout')).compose === 'annule tout demain');
  // Groupe 1 : les petites phrases sociales, une réponse, jamais « pas compris ».
  const sociaux = { 'tkt': /Merci/, 'mdr': /😄/, 'ptdr': /😄/, '😂': /😊/, '👍': /😊/, 'ras': /Je suis là/, 'ça va et toi': /Très bien, merci/, 'rien': /Je suis là/, 'tu sers à rien': /Pardon, je fais de mon mieux/, 'je t’ai pas parlé': /je me tais/,
    'raconte une blague': /blagues/, 'écris-moi un petit poème': /poésie/, 'mets de la musique': /musique/, 'je m’ennuie': /agenda/, 't’es nul': /Pardon/, 'tu dors jamais ?': /Jamais/, 'tu parles anglais ?': /langue/, 'tu m’aimes ?': /Je t’aime bien/,
    'quelle heure il est': /^Il est 10h00\./, 'quel jour on est': /^Nous sommes le jeudi 15 octobre 2026\./, 'on sera quel jour demain': /^Demain, c’est vendredi 16 octobre\./, 'c’est quand Noël': /25 décembre : dans 71 jours/, 'combien de jours avant Noël': /dans 71 jours/, 'combien font 12 fois 7': /12 fois 7 font 84/ };
  let nbSociaux = 0;
  Object.keys(sociaux).forEach((p) => { const r = classer(p); const ok = r.classe === 'social' && r.nature === 'reponse' && sociaux[p].test(r.question); if (ok) nbSociaux++; else { ko++; console.log('  KO  social « ' + p + ' » → ' + r.classe + ' : ' + r.question); } });
  verifie(nbSociaux + ' phrases sociales sur ' + Object.keys(sociaux).length + ' reçoivent une réponse courte (nature réponse)', nbSociaux === Object.keys(sociaux).length);
  verifie('chaque réponse sociale finit par la question ouverte « Je peux t’aider pour un rendez-vous ? » ou « Je suis là si tu as besoin de moi. »', Object.keys(sociaux).every((p) => /(je peux t’aider pour un rendez-vous \?|Je suis là si tu as besoin de moi\.|pour ton agenda \?|décaler \?)$/i.test(classer(p).question)), Object.keys(sociaux).filter((p) => !/(je peux t’aider pour un rendez-vous \?|Je suis là si tu as besoin de moi\.|pour ton agenda \?|décaler \?)$/i.test(classer(p).question)).map((p) => classer(p).question).join(' | '));
  verifie('après une réponse sociale (question ouverte), « Cv ? » se classe encore', classer('Cv ?', [{ role: 'user', content: 'tkt' }, { role: 'assistant', content: classer('tkt').question, nature: 'reponse', _classement: 'social' }]).classe === 'reaction');
  verifie('« dacc », « ah oui c’est vrai », « t’es génial », « merci bcp » : acquiescement ou remerciement, nature réponse', classer('dacc').classe === 'acquiescement' && classer('dacc').nature === 'reponse' && classer('ah oui c’est vrai').classe === 'acquiescement' && ['remerciement', 'social'].indexOf(classer('t’es génial').classe) > -1 && classer('t’es génial').nature === 'reponse' && classer('merci bcp').classe === 'remerciement' && classer('merci bcp').nature === 'reponse', [classer('dacc').classe, classer('ah oui c’est vrai').classe, classer('t’es génial').classe, classer('merci bcp').classe].join(' '));
  verifie('« c’est pas la question » : contestation ; après une liste, « c’est tout ? » passe (suite)', classer('c’est pas la question').classe === 'contestation' && classer('c’est tout ?', apresResultat).classe === 'claire');
  verifie('« pourquoi jeudi ? » n est plus une consultation de l agenda', !ctx.detecterConsultationAgenda('pourquoi jeudi ?'));
  // Groupe 3 : annuler sans cible.
  verifie('tcDetecterSuppressionSansCible : « Annule », « stp annule », « Annule ça », « Marc a annulé », « supprime stp » oui ; « annule le golf », « annule la suppression », « annule ce que tu viens de faire », « supprime le rendez-vous stp » (l annulation ciblée le prend) non', ['Annule', 'stp annule', 'Annule ça', 'Marc a annulé', 'supprime stp'].every((p) => ctx.tcDetecterSuppressionSansCible(p)) && ['annule le golf', 'annule la suppression', 'annule ce que tu viens de faire', 'supprime le rendez-vous stp'].every((p) => !ctx.tcDetecterSuppressionSansCible(p)), ['Annule', 'stp annule', 'Annule ça', 'Marc a annulé', 'supprime stp'].map((p) => ctx.tcDetecterSuppressionSansCible(p)).join(' '));
  const autresCibles = ['supprime mon compte', 'annule mon abonnement', 'annule la synchro', 'efface le message', 'efface tout', 'annule tout', 'le match est annulé', 'pourquoi tu as annulé ?', 'Hugo a annulé'];
  verifie('un autre objet (compte, abonnement, synchro, message, tout), une information ou une question ne sont pas « sans cible » ; « Hugo a annulé » sans contact Hugo non plus', autresCibles.every((p) => !ctx.tcDetecterSuppressionSansCible(p)), autresCibles.filter((p) => ctx.tcDetecterSuppressionSansCible(p)).join(' | '));
  const noelRdv = ['dîner de Noël chez maman le 24 à 20h', 'réveillon de Noël samedi 19h', 'marché de Noël dimanche 15h'];
  verifie('« Noël » dans un rendez-vous n est pas la question sociale ; « Noël chez mamie » en réponse au modèle passe ; « Noël c’est quand ? » reste social', noelRdv.every((p) => classer(p).classe !== 'social') && classer('Noël chez mamie', apresModele).classe === 'claire' && classer('Noël c’est quand ?').classe === 'social', noelRdv.map((p) => classer(p).classe).join(' '));
  ctx.events = agenda();
  verifie('tcDeplacementLocal ne déplace rien sur une création : « mets un rdv dentiste mardi 15h », « mets dentiste samedi 9h », « remets un golf samedi 10h »', ['mets un rdv dentiste mardi 15h', 'mets dentiste samedi 9h', 'remets un golf samedi 10h'].every((p) => ctx.tcDeplacementLocal(p, new DateFixe()) === null), ['mets un rdv dentiste mardi 15h', 'mets dentiste samedi 9h', 'remets un golf samedi 10h'].map((p) => JSON.stringify(ctx.tcDeplacementLocal(p, new DateFixe()))).join(' '));
  verifie('tcDetecterMarcheArriere : « annule ce que tu viens de faire », « défais ce que tu as fait »', ctx.tcDetecterMarcheArriere('annule ce que tu viens de faire') && ctx.tcDetecterMarcheArriere('défais ce que tu as fait'));
  ctx.charlyIA.history = []; ctx.events = agenda(); vm.runInContext('_tcSuppressionChoix = null; _tcSuppressionEnAttente = null;', ctx);
  await ctx.tcGererSuppressionSansCible('Annule');
  { const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1]; const choix = vm.runInContext('_tcSuppressionChoix', ctx);
    verifie('« Annule » → « Lequel ? » avec les 3 prochains rendez-vous numérotés (Dentiste, Partie de golf, Déjeuner avec Sophie), nature question', /^Lequel \?\n1\. Dentiste : .*\n2\. Partie de golf : .*\n3\. Déjeuner avec Sophie : .*\nDis-moi son numéro, son heure ou son nom\.$/.test(d.content) && d.nature === 'question' && choix && choix.length === 3, d.content);
    verifie('« 2 », « le deuxième », « le golf », « 14h » désignent la Partie de golf', ctx.tcRdvDesigne(choix, '2') === choix[1] && ctx.tcRdvDesigne(choix, 'le deuxième') === choix[1] && ctx.tcRdvDesigne(choix, 'le golf') === choix[1] && ctx.tcRdvDesigne(choix, '14h') === choix[1]); }
  ctx.charlyIA.history = []; vm.runInContext('_tcSuppressionChoix = null;', ctx);
  await ctx.tcGererSuppressionSansCible('Marc a annulé');
  verifie('« Marc a annulé » (un seul rendez-vous avec Marc) : la confirmation oui/non sur le Dentiste (« Je retire ton rendez-vous avec Marc Dupont ? »)', /Je retire ton rendez-vous avec Marc Dupont \?/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && /Dentiste/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && vm.runInContext('_tcSuppressionEnAttente', ctx).length === 1, ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  ctx.charlyIA.history = []; ctx.events = []; vm.runInContext('_tcSuppressionEnAttente = null;', ctx);
  await ctx.tcGererSuppressionSansCible('annule ça');
  verifie('sans rendez-vous à venir : « rien à annuler »', /rien à annuler/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content));
  // Groupe 4 : déplacer un rendez-vous existant, sans le modèle.
  const agendaDep = () => agenda().concat([ev('reunion', 'Réunion équipe', 5, 14, 0, 15, 0)]);   // mardi 20 octobre 14h
  const dep = (t) => { ctx.events = agendaDep(); return ctx.tcDeplacementLocal(t, new DateFixe()); };
  const pl = (r) => r && r.liste ? r.liste[0].ev.title + ' → ' + r.liste[0].p.date + ' ' + r.liste[0].p.startH + ':' + String(r.liste[0].p.startM).padStart(2, '0') + '-' + r.liste[0].p.endH + ':' + String(r.liste[0].p.endM).padStart(2, '0') : JSON.stringify(r);
  verifie('« déplace le dentiste à mercredi à 10h » → Dentiste mercredi 21 octobre 10h-11h (jamais une carte)', pl(dep('déplace le dentiste à mercredi à 10h')) === 'Dentiste → 2026-10-21 10:00-11:00', pl(dep('déplace le dentiste à mercredi à 10h')));
  verifie('« Avance le déjeuner avec Sophie à 11h30 » → même jour, 11h30-13h00', pl(dep('Avance le déjeuner avec Sophie à 11h30')) === 'Déjeuner avec Sophie → ' + iso(5) + ' 11:30-13:00', pl(dep('Avance le déjeuner avec Sophie à 11h30')));
  verifie('« Mets le dentiste de vendredi à 11h » → vendredi 16 octobre 11h-12h', pl(dep('Mets le dentiste de vendredi à 11h')) === 'Dentiste → ' + iso(1) + ' 11:00-12:00', pl(dep('Mets le dentiste de vendredi à 11h')));
  verifie('« Reporte la réunion de mardi à la semaine prochaine même heure » → mardi 27 octobre 14h-15h', pl(dep('Reporte la réunion de mardi à la semaine prochaine même heure')) === 'Réunion équipe → 2026-10-27 14:00-15:00', pl(dep('Reporte la réunion de mardi à la semaine prochaine même heure')));
  verifie('« décale la réunion de mardi à jeudi même heure » → jeudi 22 octobre 14h ; la faute « decalle … a jeudi meme heure » aussi, une fois corrigée', pl(dep('décale la réunion de mardi à jeudi même heure')) === 'Réunion équipe → 2026-10-22 14:00-15:00' && pl(dep(corr('decalle la reunion de mardi a jeudi meme heure'))) === 'Réunion équipe → 2026-10-22 14:00-15:00', pl(dep('décale la réunion de mardi à jeudi même heure')));
  verifie('sans destination (« décale le dentiste »), ou sans rendez-vous connu (« déplace le piano à 10h ») : null, le chemin habituel', dep('décale le dentiste') === null && dep('déplace le piano à 10h') === null);
  ctx.events = agendaDep().concat([ev('dej2', 'Déjeuner équipe', 6, 12, 0, 13, 0)]);
  { const r = ctx.tcDeplacementLocal('décale le déjeuner à 13h', new DateFixe()); verifie('deux déjeuners conviennent : la page demande lequel, rien n est déplacé', r && r.question && /2 rendez-vous qui conviennent/.test(r.question) && /Lequel veux-tu déplacer \?$/.test(r.question), r && r.question); }
  // L exécution : sans contact, déplacé tout de suite ; avec un contact, la question « prévenir ? ».
  ctx.events = agendaDep(); ctx.charlyIA.history = []; vm.runInContext('_tcDeplacementEnAttente = null;', ctx);
  await ctx.tcGererDeplacementLocal('décale le golf à 15h', ctx.tcDeplacementLocal('décale le golf à 15h', new DateFixe()));
  { const golf = ctx.events.find((e) => e.id === 'golf'); const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    verifie('« décale le golf à 15h » : le golf (sans contact) est déplacé à 15h-17h, « C’est fait, rendez-vous déplacé », marche arrière possible', golf.startH === 15 && golf.endH === 17 && golf.date === iso(4) && /C'est fait, rendez-vous déplacé/.test(d.content) && vm.runInContext('_tcMarcheArriere', ctx) && vm.runInContext('_tcMarcheArriere', ctx).type === 'deplacement', d.content); }
  ctx.events = agendaDep(); ctx.charlyIA.history = [];
  await ctx.tcGererDeplacementLocal('déplace le dentiste à mercredi à 10h', ctx.tcDeplacementLocal('déplace le dentiste à mercredi à 10h', new DateFixe()));
  await new Promise((r) => setTimeout(r, 50)); 
  { const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1]; const att = vm.runInContext('_tcDeplacementEnAttente', ctx);
    verifie('« déplace le dentiste à mercredi à 10h » (contact Marc Dupont) : (mission 73) un accord, le nouveau créneau et le message montrés, rien n est déplacé avant la réponse', /^Je déplace ton rendez-vous « Dentiste » avec Marc\.\n[\s\S]*mercredi 21 octobre :\n10h, [\s\S]*\nJe te demande avant de noter son choix dans ton agenda\.\nJe lui envoie \?$/.test(d.content) && d._boutonsEnvoi && d._boutonsEnvoi.oui === 'Oui, envoie' && d.nature === 'question' && att && att.liste.length === 1 && ctx.events.find((e) => e.id === 'dentiste').date === iso(1), d.content); }
  verifie('charlySendMessage : le déplacement local passe après « rendez-vous introuvable » et avant la demande de créneau ; tcTraiterDeplacement partage tcExecuterDeplacement', csm.indexOf('const _local = tcDeplacementLocal(text, new Date());') > csm.indexOf('const introuvable = tcRdvNommeIntrouvable(') && csm.indexOf('const _local = tcDeplacementLocal(text, new Date());') < csm.indexOf('const _creneau = detecterDemandeCreneau(text);') && /tcExecuterDeplacement\(liste\);\s+return true;\s+\}/.test(extraire('tcTraiterDeplacement') || ''));
  verifie('charlySendMessage : après « Lequel ? », le rendez-vous désigné passe par le « oui / non » (jamais de suppression immédiate)', /if \(_tcSuppressionChoix\) \{\s+const choisi = tcRdvDesigne\(_tcSuppressionChoix, text\);\s+_tcSuppressionChoix = null;\s+if \(choisi\) \{\s+tcPousserMessageUtilisateur\(text\);[\s\S]{0,200}_tcSuppressionEnAttente = \[choisi\];/.test(csm) && !/tcSupprimerRdvs\(\[choisi\]\)/.test(csm));
  verifie('charlySendMessage : l annulation sans cible passe juste après l annulation ciblée', csm.indexOf('if (tcDetecterSuppressionSansCible(text)) {') > csm.indexOf('if (detecterSuppressionRdv(text)) {') && csm.indexOf('if (tcDetecterSuppressionSansCible(text)) {') < csm.indexOf('const _consultation = detecterConsultationAgenda(text);'));
  // Groupe 5 : à plusieurs.
  ctx.contactsList = ctx.contactsList.concat([{ id: 'h', name: 'Hugo Besnard', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', referenceCompte: 'GP1' }]);
  verifie('« Trouve-nous un moment avec Hugo, Gaëlle et Paul cette semaine » et « Propose un déjeuner à Hugo et Gaëlle » : rendez-vous à plusieurs (deux comptes), pas les créneaux perso', !!ctx.tcDetecterRdvGroupe('Trouve-nous un moment avec Hugo, Gaëlle et Paul cette semaine') && ctx.tcDetecterRdvGroupe('Trouve-nous un moment avec Hugo, Gaëlle et Paul cette semaine').contacts.length >= 2 && !!ctx.tcDetecterRdvGroupe('Propose un déjeuner à Hugo et Gaëlle'), JSON.stringify(ctx.tcDetecterRdvGroupe('Trouve-nous un moment avec Hugo, Gaëlle et Paul cette semaine')));
  verifie('mais « trouve-moi un moment cette semaine » (personne) reste une demande de créneau perso', !ctx.tcDetecterRdvGroupe('trouve-moi un moment cette semaine'));

  titre('9. Mission 52 : les 28 ratés restants et les réserves');
  // 1. Le bug de date : « 11 heures 30 » est une heure (11h30), jamais le 11 du mois ni une durée.
  verifie('tcHeureDansTexte lit « 11 heures 30 » → 11h30, « 10 heures » → 10h, « 15 heure » → 15h, « 14h30 » → 14h30', JSON.stringify(ctx.tcHeureDansTexte('rendez vous banque mardi 11 heures 30')) === '{"h":11,"m":30}' && JSON.stringify(ctx.tcHeureDansTexte('à 10 heures')) === '{"h":10,"m":null}' && ctx.tcHeureDansTexte('mardi a 15 heure').h === 15 && JSON.stringify(ctx.tcHeureDansTexte('14h30')) === '{"h":14,"m":30}', JSON.stringify(ctx.tcHeureDansTexte('rendez vous banque mardi 11 heures 30')));
  ctx.events = [];   // un agenda vide : un rendez-vous à venir du même nom ferait un déplacement, pas une création
  const cl = (t) => ctx.tcCreationLocale(corr(t), new DateFixe());
  verifie('« rendez vous banque mardi 11 heures 30 » → la carte Banque mardi 20 octobre 11:30-12:30 (jamais « déjà passé »)', /2026-10-20 \| 11:30-12:30 \| Banque/.test(cl('rendez vous banque mardi 11 heures 30')), cl('rendez vous banque mardi 11 heures 30'));
  verifie('plusieurs jours : « rdv dentiste lundi 9 heures » → lundi 19 à 9h ; « rdv coach mercredi 8 heures 15 » → mercredi 21 à 8h15 ; « rdv banque vendredi 17 heures » → vendredi 16 à 17h ; « rdv kiné jeudi prochain 7 heures » → jeudi 22', /2026-10-19 \| 09:00-10:00/.test(cl('rdv dentiste lundi 9 heures')) && /2026-10-21 \| 08:15-09:15/.test(cl('rdv coach mercredi 8 heures 15')) && /2026-10-16 \| 17:00-18:00/.test(cl('rdv banque vendredi 17 heures')) && /2026-10-22 \| 07:00-08:00/.test(cl('rdv kiné jeudi prochain 7 heures')), [cl('rdv dentiste lundi 9 heures'), cl('rdv coach mercredi 8 heures 15'), cl('rdv kiné jeudi prochain 7 heures')].join(' | '));
  verifie('« note coiffeur samedi prochain à 10 heures » et « rendé vous chez le dentisse mardi a 15 heure » → la carte directement (fautes corrigées en interne), sans confirmation inutile', /\[AGENDA\]\n2026-10-17 \| 10:00-11:00 \| Coiffeur/.test(cl('note coiffeur samedi prochain à 10 heures')) && /\[AGENDA\]\n2026-10-20 \| 15:00-16:00 \| Dentiste/.test(cl('rendé vous chez le dentisse mardi a 15 heure')), cl('rendé vous chez le dentisse mardi a 15 heure') + ' || ' + corr('rendé vous chez le dentisse mardi a 15 heure'));
  verifie('une durée reste une durée : « rdv dentiste mardi de 2 heures » et « pendant 2 heures » ne font pas la carte locale', cl('rdv dentiste mardi 15h de 2 heures') === '' && cl('rdv dentiste mardi 15h pendant 2 heures') === '');
  verifie('« mai rendez-vous de cette semaine » → « mes rendez-vous de cette semaine », une consultation « cette semaine » (jamais le mois de mai)', corr('mai rendez-vous de cette semaine') === 'mes rendez-vous de cette semaine' && ctx.detecterConsultationAgenda(corr('mai rendez-vous de cette semaine')) && ctx.detecterConsultationAgenda(corr('mai rendez-vous de cette semaine')).periode.label === 'cette semaine', corr('mai rendez-vous de cette semaine'));
  ctx.events = agenda(); ctx.charlyIA.history = [];
  await ctx.tcGererConsultationAgenda(corr('mai rendez-vous de cette semaine'), ctx.detecterConsultationAgenda(corr('mai rendez-vous de cette semaine')));
  verifie('et la liste sort avec les rendez-vous présents (le Dentiste de vendredi ; le golf et le déjeuner sont la semaine suivante)', /^Voici ce que tu as cette semaine \(1\)/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && /Dentiste/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  // 2. L'aide figée → « Lequel ? ».
  ctx.events = agenda(); vm.runInContext('_tcSuppressionChoix = null; _tcSuppressionEnAttente = null;', ctx);
  { const r = ctx.tcRemplacerAideFigee('Pour le supprimer, écris-moi par exemple : supprime le rdv de lundi 26 octobre à 10h. Ou touche le rendez-vous dans ton agenda, puis 🗑️ Supprimer.');
    verifie('tcRemplacerAideFigee : « Lequel ? » numéroté avec les trois prochains, le choix gardé, nature question', /^Lequel \?\n1\. Dentiste : .*\n2\. Partie de golf : .*\n3\. Déjeuner avec Sophie : .*\nDis-moi son numéro, son heure ou son nom\.$/.test(r) && vm.runInContext('_tcSuppressionChoix', ctx).length === 3 && ctx.tcNatureReponse(r) === 'question', r);
    verifie('une autre réponse du modèle n est pas touchée', ctx.tcRemplacerAideFigee('Tu as un rendez-vous demain à 15h.') === 'Tu as un rendez-vous demain à 15h.'); }
  verifie('charlySendMessage applique tcRemplacerAideFigee à la réponse du modèle avant de l afficher', /reply = tcRemplacerAideFigee\(reply(, text)?\);\s+(\/\/[^\n]*\n\s*const _minuitInvente = [^\n]*\n\s*if \(_minuitInvente\) [^\n]*\n\s*)?const tempId = 'msg_' \+ Date\.now\(\);/.test(csm));
  verifie('« Mets Paul de côté » n’est plus une annulation sans cible (le classement demande ce qu’il veut dire, mission 55) ; « rdv annulé », « Je vais pas y aller », « j’y vais pas » non plus (annulation douteuse, mission 53)', !ctx.tcDetecterSuppressionSansCible('Mets Paul de côté') && ['rdv annulé', 'Je vais pas y aller', 'j’y vais pas'].every((p) => !ctx.tcDetecterSuppressionSansCible(p)), ['rdv annulé', 'Je vais pas y aller', 'j’y vais pas', 'Mets Paul de côté'].map((p) => ctx.tcDetecterSuppressionSansCible(p)).join(' '));
  verifie('« je peux plus aller au dentiste lundi » → information d annulation ciblée (« dentiste lundi »)', ctx.tcDetecterInfoAnnulation('je peux plus aller au dentiste lundi') === 'dentiste lundi' && ctx.tcDetecterInfoAnnulation('je ne pourrai pas venir au rdv de mardi') === 'mardi');
  ctx.charlyIA.history = []; vm.runInContext('_tcSuppressionEnAttente = null;', ctx);
  await ctx.tcGererInfoAnnulation('je peux plus aller au dentiste lundi', 'dentiste lundi');
  verifie('et Charly propose le Dentiste de vendredi (« je ne trouve pas de dentiste lundi… c’est celui-là que je retire ? »), dans une bulle de Charly', /Je ne trouve pas de « dentiste » .*Tu as « Dentiste ».*c’est celui-là que je retire \?/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].role === 'assistant', ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  verifie('« Rappelle Hugo » → « Tu veux que je te mette un rappel pour Hugo Besnard, ou que je lui propose un créneau ? » ; « rappelle-moi le dentiste à 15h » n y va pas', classer('Rappelle Hugo').question === 'Tu veux que je te mette un rappel pour Hugo Besnard, ou que je lui propose un créneau ?' && classer('rappelle-moi le dentiste à 15h').classe !== 'piece_manquante', classer('Rappelle Hugo').classe + ' ' + (classer('Rappelle Hugo').question || ''));
  // 3. Plus d accueil sur une phrase d agenda.
  verifie('« Quand est-ce qu’on se voit ? » → « Avec qui ? … » ; puis « Marc » → « trouve un créneau avec Marc »', classer('Quand est-ce qu’on se voit ?').question === 'Avec qui ? Dis-moi son nom, et je cherche un créneau.' && classer('Marc', bulle('Quand est-ce qu’on se voit ?')).compose === 'trouve un créneau avec Marc', classer('Quand est-ce qu’on se voit ?').classe + ' ' + (classer('Quand est-ce qu’on se voit ?').question || ''));
  verifie('« On remet ça » → « Quel rendez-vous veux-tu remettre, et à quand ? » ; puis « le dentiste à mardi » → « décale le dentiste à mardi »', classer('On remet ça').question === 'Quel rendez-vous veux-tu remettre, et à quand ?' && classer('le dentiste à mardi', bulle('On remet ça')).compose === 'décale le dentiste à mardi');
  verifie('« Je suis à la bourre » = « je suis en retard » (le questionnaire retard)', corr('Je suis à la bourre') === 'Je suis en retard' && !!ctx.tcDetecterPrevenance(corr('Je suis à la bourre')));
  // 5. Humeur, ordinal, correction du contact.
  verifie('« Ça me tue ces réunions », « Je suis malade de ce boulot » : une réponse sociale (courage), ni parcours malade ni pièce manquante', classer('Ça me tue ces réunions').classe === 'social' && classer('Je suis malade de ce boulot').classe === 'social' && /Courage/.test(classer('Ça me tue ces réunions').question), classer('Ça me tue ces réunions').classe + ' ' + classer('Je suis malade de ce boulot').classe);
  verifie('tcDetecterMalade : « je suis malade », « Je suis malade, décale tout », « malade » oui ; « mon chat est malade », « Marc est malade », « je suis malade de ce boulot » non', ['je suis malade', 'Je suis malade, décale tout', 'malade', 'je suis malade demain'].every((p) => ctx.tcDetecterMalade(p)) && ['mon chat est malade', 'Marc est malade', 'je suis malade de ce boulot', 'ma fille est malade'].every((p) => !ctx.tcDetecterMalade(p)));
  ctx.events = agenda(); ctx.charlyIA.history = [{ role: 'user', content: 'qu’est-ce que j’ai cette semaine ?' }, { role: 'assistant', content: 'Voici ce que tu as (3) :\n• ' + iso(1) + ' 15h à 16h — Dentiste\n• ' + iso(4) + ' 14h à 16h — Partie de golf\n• ' + iso(5) + ' 12h30 à 14h — Déjeuner avec Sophie' }];
  verifie('tcDetecterOrdinalListe : « annule le premier » (annule, 1), « décale le deuxième » (decale, 2), « supprime le dernier » (-1) ; « annule le golf » non', JSON.stringify(ctx.tcDetecterOrdinalListe('annule le premier')) === '{"verbe":"annule","rang":1}' && ctx.tcDetecterOrdinalListe('décale le deuxième').rang === 2 && ctx.tcDetecterOrdinalListe('supprime le dernier').rang === -1 && !ctx.tcDetecterOrdinalListe('annule le golf'));
  verifie('tcDernierListeRdv relit la liste affichée : Dentiste, Partie de golf, Déjeuner avec Sophie', ctx.tcDernierListeRdv().map((e) => e.id).join(',') === 'dentiste,golf,dejeuner', ctx.tcDernierListeRdv().map((e) => e.id).join(','));
  vm.runInContext('_tcSuppressionEnAttente = null;', ctx);
  await ctx.tcGererOrdinalListe('annule le premier', ctx.tcDetecterOrdinalListe('annule le premier'));
  verifie('« annule le premier » → la confirmation oui/non sur le Dentiste (bulle de Charly), rien n est retiré avant', /Tu veux annuler ce rendez-vous \?[\s\S]*Dentiste/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].role === 'assistant' && vm.runInContext('_tcSuppressionEnAttente', ctx)[0].id === 'dentiste' && ctx.events.length === 3, ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  ctx.charlyIA.history = ctx.charlyIA.history.slice(0, 2); vm.runInContext('_tcSuppressionEnAttente = null;', ctx);
  await ctx.tcGererOrdinalListe('décale le deuxième', ctx.tcDetecterOrdinalListe('décale le deuxième'));
  { const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    verifie('« décale le deuxième » → « À quand veux-tu décaler « Partie de golf » … ? » ; puis « mardi 11h » → « décale « Partie de golf » mardi 11h » (déplacement local : mardi 20 octobre 11h-13h)', /^À quand veux-tu décaler « Partie de golf » \(/.test(d.content) && classer('mardi 11h', ctx.charlyIA.history).compose === 'décale « Partie de golf » mardi 11h' && pl(ctx.tcDeplacementLocal('décale « Partie de golf » mardi 11h', new DateFixe())) === 'Partie de golf → 2026-10-20 11:00-13:00', d.content + ' || ' + pl(ctx.tcDeplacementLocal('décale « Partie de golf » mardi 11h', new DateFixe()))); }
  ctx.events = agenda().concat([ev('coiffeur', 'Coiffeur', 2, 10, 0, 11, 0)]); ctx.charlyIA.history = [{ role: 'user', content: 'rdv coiffeur samedi 10h' }, { role: 'assistant', content: 'Coiffeur, samedi 17 octobre 2026 à 10h : je te propose ceci.\n[AGENDA]\n2026-10-17 | 10:00-11:00 | Coiffeur | rdv\n[/AGENDA]' }];
  verifie('tcDetecterCorrectionContact : « non c’était pour Hugo » (Hugo Besnard), « en fait c’est avec Marc » ; « non c’était pour rire » non', ctx.tcDetecterCorrectionContact('non c’était pour Hugo').contact.name === 'Hugo Besnard' && ctx.tcDetecterCorrectionContact('en fait c’est avec Marc').contact.name === 'Marc Dupont' && !ctx.tcDetecterCorrectionContact('non c’était pour rire'));
  await ctx.tcGererCorrectionContact('non c’était pour Hugo', ctx.tcDetecterCorrectionContact('non c’était pour Hugo'));
  verifie('« non c’était pour Hugo » après « rdv coiffeur samedi 10h » : le Coiffeur de samedi passe avec Hugo Besnard', ctx.events.find((e) => e.id === 'coiffeur').contact === 'h' && /^D’accord : « Coiffeur » \(.*\) est maintenant avec Hugo Besnard\.$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  ctx.events = agenda().concat([ev('charly_ai_1760000000000', 'Coiffeur', 2, 10, 0, 11, 0)]); ctx.charlyIA.history = [{ role: 'user', content: 'rdv coiffeur samedi 10h' }, { role: 'assistant', content: 'Coiffeur, samedi 17 octobre 2026 à 10h : je te propose ceci.' }, { role: 'user', content: 'oui' }, { role: 'assistant', content: '✅ C’est noté : rendez-vous ajouté à ton agenda.' }];
  await ctx.tcGererCorrectionContact('non c’était pour Hugo', ctx.tcDetecterCorrectionContact('non c’était pour Hugo'));
  verifie('au-delà du « oui » de validation, le Coiffeur créé est retrouvé (par le message précédent, ou le dernier rendez-vous créé charly_ai_)', ctx.events.find((e) => e.id === 'charly_ai_1760000000000').contact === 'h', ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  ctx.events = agenda().concat([ev('charly_ai_1760000000001', 'Piscine', 3, 18, 0, 19, 0)]); ctx.charlyIA.history = [{ role: 'user', content: 'ok' }, { role: 'system_info', content: '✅ C’est noté : rendez-vous ajouté à ton agenda.' }];
  await ctx.tcGererCorrectionContact('en fait c’est avec Marc', ctx.tcDetecterCorrectionContact('en fait c’est avec Marc'));
  verifie('sans message qui décrive le rendez-vous : le dernier rendez-vous créé par Charly (Piscine) reçoit le contact', ctx.events.find((e) => e.id === 'charly_ai_1760000000001').contact === 'c1', ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  ctx.events = agenda(); ctx.charlyIA.history = [{ role: 'user', content: 'le dentiste de demain ?' }, { role: 'assistant', content: 'Demain, tu as Dentiste à 15h.' }];
  { const pris = await ctx.tcGererCorrectionContact('en fait c’est avec Sophie', ctx.tcDetecterCorrectionContact('en fait c’est avec Sophie'));
    const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    verifie('après une simple consultation (pas une création), « en fait c’est avec Sophie » : Charly demande « Je remplace Marc Dupont par Sophie Anceau sur « Dentiste » (…) ? », rien ne change avant « oui »', pris === true && ctx.events.find((e) => e.id === 'dentiste').contact === 'c1' && /^Je remplace Marc Dupont par Sophie Anceau sur « Dentiste » \(.*\) \?$/.test(d.content) && d._proposition && d._proposition.correction && d._proposition.correction.contactId === 'c2', d.content);
    verifie('puis « oui » applique, « non » ne change rien', classer('oui', ctx.charlyIA.history).correctionContact && classer('oui', ctx.charlyIA.history).correctionContact.contactId === 'c2' && classer('non', ctx.charlyIA.history).question === 'D’accord, je ne change rien.'); }
  ctx.charlyIA.history = [{ role: 'user', content: 'déjeuner samedi midi' }, { role: 'assistant', content: 'C’est avec qui, ce déjeuner ?' }];
  verifie('« c’est avec Marc » en réponse à la question du modèle n est pas pris non plus', (await ctx.tcGererCorrectionContact('c’est avec Marc', ctx.tcDetecterCorrectionContact('c’est avec Marc'))) === false && ctx.charlyIA.history.length === 2);
  ctx.events = agenda().concat([ev('charly_ai_1760000000002', 'Dîner', 3, 20, 0, 21, 0, { contact: 'c1' })]); ctx.charlyIA.history = [{ role: 'user', content: 'rdv dîner avec Marc lundi 20h' }, { role: 'assistant', content: '[AGENDA]\n' + iso(3) + ' | 20:00-21:00 | Dîner | rdv\n[/AGENDA]' }, { role: 'user', content: 'oui' }, { role: 'system_info', content: '✅ C’est noté : rendez-vous ajouté à ton agenda.' }];
  await ctx.tcGererCorrectionContact('non c’était pour Hugo', ctx.tcDetecterCorrectionContact('non c’était pour Hugo'));
  { const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    verifie('le rendez-vous créé avait déjà un contact (Marc) : Charly demande avant de changer (« Je remplace Marc Dupont par Hugo Besnard sur « Dîner » … ? »), rien n est changé', /^Je remplace Marc Dupont par Hugo Besnard sur « Dîner » \(.*\) \?$/.test(d.content) && ctx.events.find((e) => e.id === 'charly_ai_1760000000002').contact === 'c1', d.content);
    const r = classer('oui', ctx.charlyIA.history);
    verifie('« oui » → la correction s applique (correctionContact) ; « non » → « D’accord, je ne change rien. »', r.classe === 'claire' && r.correctionContact && r.correctionContact.contactId === 'h' && classer('non', ctx.charlyIA.history).question === 'D’accord, je ne change rien.', JSON.stringify(r.correctionContact));
    ctx.tcAppliquerCorrectionContact(r.correctionContact);
    verifie('tcAppliquerCorrectionContact : le Dîner passe avec Hugo Besnard', ctx.events.find((e) => e.id === 'charly_ai_1760000000002').contact === 'h' && /est maintenant avec Hugo Besnard\.$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content)); }
  verifie('charlySendMessage : la correction du contact ne prend la main que si Charly vient de créer (tcGererCorrectionContact rend faux sinon), et « oui » applique la correction', /if \(_correction && await tcGererCorrectionContact\(text, _correction\)\) return;/.test(csm) && /if \(_classe\.correctionContact\) \{ tcPousserMessageUtilisateur\(text\); tcAppliquerCorrectionContact\(_classe\.correctionContact\); return; \}/.test(csm));
  verifie('« mon chat est malade » → un mot gentil (social), « Marc est malade » → « je décale ou j’annule ton rendez-vous avec lui ? », « je suis malade » reste le parcours malade', classer('mon chat est malade').classe === 'social' && classer('Marc est malade').question === 'Marc Dupont est malade : je décale ou j’annule ton rendez-vous avec lui ?' && classer('je suis malade').classe === 'claire', classer('mon chat est malade').classe + ' / ' + classer('Marc est malade').question);
  verifie('charlySendMessage : l ordinal et la correction du contact sont lus juste après le classement', csm.indexOf('const _ordinal = tcDetecterOrdinalListe(text);') > csm.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);') && csm.indexOf('const _correction = tcDetecterCorrectionContact(text);') > csm.indexOf('const _ordinal = tcDetecterOrdinalListe(text);') && csm.indexOf('const _correction = tcDetecterCorrectionContact(text);') < csm.indexOf("if (_classe.classe !== 'claire') {"));
  // 6. Réserves.
  ctx.events = agenda();
  verifie('« Je suis libre demain » (affirmation) → « Noté. Tu veux que je propose ce créneau à quelqu’un ? » ; « Tu es libre demain ? » → réponse sociale', classer('Je suis libre demain').question === 'Noté. Tu veux que je propose ce créneau à quelqu’un ?' && classer('Tu es libre demain ?').classe === 'social', classer('Je suis libre demain').classe + ' / ' + classer('Tu es libre demain ?').classe);
  verifie('« kiné près de chez moi », « pharmacie à côté », « dentiste dans le coin » : recherche de professionnel', !!ctx.detecterRechercheProfessionnel('kiné près de chez moi') && !!ctx.detecterRechercheProfessionnel('pharmacie à côté') && !!ctx.detecterRechercheProfessionnel('dentiste dans le coin') && !ctx.detecterRechercheProfessionnel('mon kiné près de chez moi'), JSON.stringify(ctx.detecterRechercheProfessionnel('kiné près de chez moi')));
  verifie('mais un lieu avec un jour, une heure ou « rdv » reste un rendez-vous, jamais une recherche payante : « dentiste près de la gare mardi 15h », « rdv dentiste près de la gare jeudi 10h », « avocat en ville vendredi 14h », « rendez-vous chez le kiné près de chez moi lundi 9h »', ['dentiste près de la gare mardi 15h', 'rdv dentiste près de la gare jeudi 10h', 'avocat en ville vendredi 14h', 'rendez-vous chez le kiné près de chez moi lundi 9h', 'rdv kiné près de chez moi'].every((p) => !ctx.detecterRechercheProfessionnel(p)), ['dentiste près de la gare mardi 15h', 'rdv dentiste près de la gare jeudi 10h', 'avocat en ville vendredi 14h', 'rendez-vous chez le kiné près de chez moi lundi 9h'].map((p) => JSON.stringify(ctx.detecterRechercheProfessionnel(p))).join(' '));
  verifie('un retard nié : « je n’aurai pas de retard », « pas de retard pour Marc ? », « je ne serai pas en retard », « je n’ai plus de retard » → « Bien noté, pas de retard. », jamais le questionnaire', ['je n’aurai pas de retard', 'pas de retard pour Marc ?', 'je ne serai pas en retard', 'finalement j’aurai pas de retard', 'je n’ai plus de retard'].every((p) => !ctx.tcDetecterPrevenance(p) && classer(p).classe === 'retard_annule'), ['je n’aurai pas de retard', 'pas de retard pour Marc ?', 'je ne serai pas en retard', 'je n’ai plus de retard'].map((p) => classer(p).classe).join(' '));
  verifie('« j’aurai plus de retard que prévu », « je vais avoir plus de retard » : un retard, pas une négation (le questionnaire retard) ; « encore plus de retard » → « je décale ou je préviens ? » ; « plus de retard du tout » → annulé', ['j’aurai plus de retard que prévu', 'je vais avoir plus de retard'].every((p) => !!ctx.tcDetecterPrevenance(p) && classer(p).classe === 'claire') && classer('encore plus de retard').classe === 'retard_autre' && classer('plus de retard du tout').classe === 'retard_annule' && classer('finalement plus de retard du tout').classe === 'retard_annule', ['j’aurai plus de retard que prévu', 'je vais avoir plus de retard', 'encore plus de retard', 'plus de retard du tout'].map((p) => classer(p).classe).join(' '));
  { const envois = []; ctx.tcConfirm = async () => true; ctx.tcTransmettrePrevenance = async (c, t) => { envois.push(t); return 'sms'; }; ctx.tcDirePrevenance = () => {}; ctx.userAccount = { firstname: 'Inès' };
    ctx.events = agenda().concat([ev('reu', 'Réunion avec Marc et Sophie', 0, 11, 0, 12, 0, { contact: 'c1' })]); ctx.charlyIA.history = [];
    await ctx.tcPrevenirRetardAutre('préviens Sophie', classer('préviens Sophie', bulle('Marc est en retard')).retardAutre); await ctx.tcRepondreEnvoi('oui');
    verifie('« … a du retard pour « Réunion avec Marc et Sophie » de 11h à 12h. » (plus « à 11h à 12h »)', envois.length === 1 && /a du retard pour « Réunion avec Marc et Sophie » de 11h à 12h\.$/.test(envois[0]), envois[0]);
    delete ctx.tcConfirm; delete ctx.tcTransmettrePrevenance; delete ctx.tcDirePrevenance; ctx.events = agenda(); }
  // 7. deployer-web.sh estampille TC_APP_VERSION.
  { const path = require('path'); const script = path.resolve(path.dirname(process.argv[2]), '../../../../scripts/deployer-web.sh'); const s = fs.existsSync(script) ? fs.readFileSync(script, 'utf8') : '';
    verifie('deployer-web.sh estampille TC_APP_VERSION à chaque publication (horodatage de Paris), la source garde sa constante', (!s && process.argv[3] === 'sans-script') || (/VERSION_WEB=\$\(TZ=Europe\/Paris date -d "@\$HORODATAGE" '\+%Y\.%m\.%d-%H%M'\)/.test(s) && /-e "s\/const TC_APP_VERSION = '\[\^'\]\*';\/const TC_APP_VERSION = '\$VERSION_WEB';\/"/.test(s)), s ? 'script lu' : 'script introuvable : ' + script); }
  verifie('la page garde sa constante TC_APP_VERSION inchangée (estampillée seulement à la publication)', /const TC_APP_VERSION = '10\.5\.54';/.test(page));

  titre('10. Mission 53 : les 13 ratés restants');
  // 1. Chaque message reçoit une bulle de Charly (rôle assistant), jamais « rien ».
  ctx.events = agenda(); ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', referenceCompte: 'R3' }, { id: 'h', name: 'Hugo Besnard', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', referenceCompte: 'GP1' }];
  ctx.charlyIA.history = []; vm.runInContext('_tcSuppressionChoix = null; _tcSuppressionEnAttente = null;', ctx);
  await ctx.tcGererSuppressionSansCible('Mets Sophie de côté');
  { const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    verifie('« Mets Sophie de côté » → une bulle de Charly « Je retire ton rendez-vous avec Sophie Anceau ? » (oui/non), jamais rien', d.role === 'assistant' && /^Je retire ton rendez-vous avec Sophie Anceau \?\n• Déjeuner avec Sophie/.test(d.content) && vm.runInContext('_tcSuppressionEnAttente', ctx).length === 1, d.content); }
  const carte = { role: 'assistant', content: 'Coiffeur, samedi 17 octobre 2026 à 10h : je te propose ceci.\n[AGENDA]\n2026-10-17 | 10:00-11:00 | Coiffeur | rdv\n[/AGENDA]', tempId: 'msg_1' };
  ctx.charlyIA.history = [{ role: 'user', content: 'rdv coiffeur samedi 10h' }, carte];
  verifie('tcCorrigerCartePendante : « non c’était pour Hugo » sur la carte pas encore validée refait la carte avec Hugo Besnard et le dit', ctx.tcCorrigerCartePendante(carte, { id: 'h', name: 'Hugo Besnard' }) === true && /2026-10-17 \| 10:00-11:00 \| Coiffeur \| rdv \| - \| Hugo Besnard/.test(carte.content) && ctx.extractAgendaProposals(carte.content)[0].contact === 'Hugo Besnard' && /la proposition est maintenant avec Hugo Besnard/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content), carte.content);
  verifie('charlySendMessage : sur une proposition en attente, la correction du contact passe avant « oui / non »', /if \(proposition && !conflit && typeof tcDetecterCorrectionContact === 'function'\) \{\s+const _corrCarte = tcDetecterCorrectionContact\(text\);\s+if \(_corrCarte\) \{ tcPousserMessageUtilisateur\(text\); if \(tcCorrigerCartePendante\(proposition, _corrCarte\.contact\)\) return; \}\s+\}\s+(\/\/[^\n]*\n\s+if \(proposition && !conflit && typeof tcDetecterChangementJourCarte[\s\S]{0,400}?\}\s+(?:\/\/[^\n]*\n\s+if \(proposition && !conflit && typeof tcAjusterCartePendante[^\n]*\n\s+)?)?const reponse = tcReponseValidation\(text\);/.test(csm));
  // 2. Annulation douteuse : demander d abord, viser l indice.
  ctx.events = agenda();
  verifie('« Je vais pas y aller », « rdv annulé », « j’y vais plus » → « Tu veux l’annuler ou le décaler, et lequel ? » (sans liste)', ['Je vais pas y aller', 'rdv annulé', 'j’y vais plus'].every((p) => classer(p).question === 'Tu veux l’annuler ou le décaler, et lequel ?'), ['Je vais pas y aller', 'rdv annulé'].map((p) => classer(p).classe + ' ' + (classer(p).question || '')).join(' | '));
  verifie('« J’ai encore oublié le dentiste » → « Pour « Dentiste » (…) : tu veux que je l’annule, ou que je le décale ? »', /^Pour « Dentiste » \(.*\) : tu veux que je l’annule, ou que je le décale \?$/.test(classer('J’ai encore oublié le dentiste').question), classer('J’ai encore oublié le dentiste').question);
  { const hD = bulle('J’ai encore oublié le dentiste');
    verifie('puis « annule » → « annule « Dentiste » » (annulation ciblée) ; « décale-le à mardi » → « décale-le à mardi « Dentiste » » (déplacement local : mardi 20 octobre 15h)', classer('annule', hD).compose === 'annule « Dentiste »' && !!ctx.detecterSuppressionRdv('annule « Dentiste »') && classer('décale-le à mardi', hD).compose === 'décale-le à mardi « Dentiste »' && pl(ctx.tcDeplacementLocal('décale-le à mardi « Dentiste »', new DateFixe())) === 'Dentiste → 2026-10-20 15:00-16:00', [classer('annule', hD).compose, classer('décale-le à mardi', hD).compose, pl(ctx.tcDeplacementLocal('décale-le à mardi « Dentiste »', new DateFixe()))].join(' | ')); }
  // 3. « avant lundi » : la période jusqu'à la veille, dans les disponibilités.
  verifie('tcPeriodeAvant : « avant lundi » → d aujourd hui (jeudi 15) à dimanche 18 ; « d’ici vendredi » → jeudi 16 ; « avant demain » → aujourd hui', ctx.tcISO(ctx.tcPeriodeAvant('je dois voir le dentiste avant lundi').fin) === '2026-10-18' && ctx.tcISO(ctx.tcPeriodeAvant('je dois voir le dentiste avant lundi').debut) === '2026-10-15' && ctx.tcISO(ctx.tcPeriodeAvant('il faut que je passe d’ici vendredi').fin) === '2026-10-16' && ctx.tcISO(ctx.tcPeriodeAvant('je dois le voir avant demain').fin) === '2026-10-15', JSON.stringify(ctx.tcPeriodeAvant('je dois voir le dentiste avant lundi')));
  verifie('detecterDemandeCreneau : « Je dois voir le dentiste avant lundi » → une demande de créneau avant lundi ; « Quels sont mes créneaux libres mardi ? » et « je suis libre quand cette semaine » → des créneaux', !!ctx.detecterDemandeCreneau('Je dois voir le dentiste avant lundi') && ctx.detecterDemandeCreneau('Je dois voir le dentiste avant lundi').periode.label === 'avant lundi' && !!ctx.detecterDemandeCreneau('Quels sont mes créneaux libres mardi ?') && !!ctx.detecterDemandeCreneau('je suis libre quand cette semaine'), JSON.stringify(ctx.detecterDemandeCreneau('Je dois voir le dentiste avant lundi')));
  verifie('« je suis libre quand cette semaine » est une question (créneaux), plus « Noté. Tu veux que je propose ce créneau… »', classer('je suis libre quand cette semaine').classe === 'claire' && classer('Je suis libre demain').classe === 'piece_manquante');
  // Mission 159 (Charles, 06/12) : pour soi, sans plage ouverte, les heures de l'agenda tous les jours, week-end compris ; un jour
  // fermé par ses plages reste fermé, et le texte d'un week-end sans plage reste là pour les autres chemins.
  verifie('tcGererDemandeCreneau respecte les disponibilités : pour soi, les heures de l’agenda (week-end compris) sans plage ; le texte du week-end reste', /Sans plages ouvertes dans Mes disponibilités, je ne propose pas de créneau le week-end\./.test(extraire('tcGererDemandeCreneau') || '') && /tcCreneauxDisponibles\(periode, duree \? 40 : 5, \{ tous: _tous159, heuresAgenda: true \}\)/.test(extraire('tcGererDemandeCreneau') || ''));
  // 5. Trop prudent : journée entière, « ajoute quand même ».
  ctx.events = agenda(); ctx.charlyIA.history = [];
  { const j = ctx.tcDetecterJourneeEntiere('Ajoute anniversaire de Gaëlle le 12 novembre');
    verifie('tcDetecterJourneeEntiere : « Ajoute anniversaire de Gaëlle le 12 novembre » → 2026-11-12, « Anniversaire de Gaëlle » ; avec une heure, non ; « ajoute dentiste le 12 novembre », non', j && j.date === '2026-11-12' && j.titre === 'Anniversaire de Gaëlle' && !ctx.tcDetecterJourneeEntiere('Ajoute anniversaire de Gaëlle le 12 novembre à 19h') && !ctx.tcDetecterJourneeEntiere('ajoute dentiste le 12 novembre'), JSON.stringify(j));
    await ctx.tcGererJourneeEntiere('Ajoute anniversaire de Gaëlle le 12 novembre', j);
    const cree = ctx.events.find((e) => e.allDay && e.title === 'Anniversaire de Gaëlle');
    verifie('… notée toute la journée, sans question : « C’est noté : « Anniversaire de Gaëlle », <date>, toute la journée. »', !!cree && cree.date === '2026-11-12' && cree.cat === 'famille' && /^C’est noté : « Anniversaire de Gaëlle », .*, toute la journée\.$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].nature === 'action', ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
    await ctx.tcGererJourneeEntiere('Ajoute anniversaire de Gaëlle le 12 novembre', j);
    verifie('une deuxième fois : « est déjà noté », pas de doublon', ctx.events.filter((e) => e.allDay && e.title === 'Anniversaire de Gaëlle').length === 1 && /est déjà noté/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content)); }
  // Troisième passage (examinateur, chef) : journée entière seulement pour les mots qui le disent, périodes « du X au Y », durées en lettres, « oublié » avec une action.
  verifie('« rdv salon de coiffure samedi », « note examen médical mardi », « rdv déplacement chez le client jeudi », « note voyage à Lyon mardi » ne sont pas des journées entières (l heure se demande)', ['rdv salon de coiffure samedi', 'note examen médical mardi', 'rdv déplacement chez le client jeudi', 'note voyage à Lyon mardi', 'ajoute séminaire lundi'].every((p) => !ctx.tcDetecterJourneeEntiere(p)), ['rdv salon de coiffure samedi', 'note examen médical mardi', 'rdv déplacement chez le client jeudi', 'note voyage à Lyon mardi'].map((p) => JSON.stringify(ctx.tcDetecterJourneeEntiere(p))).join(' '));
  verifie('« rdv salon de coiffure samedi » → niveau 2 : « À quelle heure, pour « salon de coiffure » samedi ? »', classer('rdv salon de coiffure samedi').question === 'À quelle heure, pour « salon de coiffure » samedi ?', classer('rdv salon de coiffure samedi').classe + ' ' + (classer('rdv salon de coiffure samedi').question || ''));
  { const v = ctx.tcDetecterJourneeEntiere('ajoute vacances du 20 au 30 octobre');
    verifie('« ajoute vacances du 20 au 30 octobre » → une période du 20 au 30 octobre, titre « Vacances » (jamais « Vacances du 20 au »)', v && v.date === '2026-10-20' && v.dateFin === '2026-10-30' && v.titre === 'Vacances' && v.libelle === 'du 20 au 30 octobre', JSON.stringify(v));
    const c = ctx.tcDetecterJourneeEntiere('mes congés du 28 décembre au 3 janvier');
    verifie('« mes congés du 28 décembre au 3 janvier » → du 28 décembre 2026 au 3 janvier 2027, titre « Congés »', c && c.date === '2026-12-28' && c.dateFin === '2027-01-03' && c.titre === 'Congés', JSON.stringify(c));
    ctx.events = agenda(); ctx.charlyIA.history = [];
    await ctx.tcGererJourneeEntiere('ajoute vacances du 20 au 30 octobre', v);
    const cree = ctx.events.find((e) => e.allDay && e.title === 'Vacances');
    verifie('… un seul événement sur plusieurs jours (dateFin), « C’est noté : « Vacances », du mardi 20 au vendredi 30 octobre, toute la journée. », où il se voit et comment l’enlever (mission 222)', !!cree && cree.date === '2026-10-20' && cree.dateFin === '2026-10-30' && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content === 'C’est noté : « Vacances », du mardi 20 au vendredi 30 octobre, toute la journée. C’est écrit en haut de chaque jour de ton agenda, comme les jours fériés. Pour l’enlever : touche-le dans ton agenda, puis 🗑️ Supprimer.', ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
    verifie('« note voyage à Lyon du 3 au 5 novembre » est une période notée sur chaque jour (Charles, 27/12 : tout intervalle de plus de 24 h, mission 222), « fête du 3 au 5 novembre » aussi', ctx.tcDetecterJourneeEntiere('note voyage à Lyon du 3 au 5 novembre') && ctx.tcDetecterJourneeEntiere('note voyage à Lyon du 3 au 5 novembre').titre === 'Voyage à Lyon' && ctx.tcDetecterJourneeEntiere('note voyage à Lyon du 3 au 5 novembre').dateFin === '2026-11-05' && ctx.tcDetecterJourneeEntiere('note fête du 3 au 5 novembre') && ctx.tcDetecterJourneeEntiere('note fête du 3 au 5 novembre').dateFin === '2026-11-05');
    { const inv = ctx.tcDetecterJourneeEntiere('ajoute vacances du 30 au 20 octobre');
      verifie('« ajoute vacances du 30 au 20 octobre » (à l envers) : rien ne se crée, Charly demande « c’est à l’envers : tu veux dire du 20 au 30 octobre ? »', inv && inv.question === '« du 30 au 20 octobre », c’est à l’envers : tu veux dire du 20 au 30 octobre ?' && inv.suggestion && inv.suggestion.date === '2026-10-20' && inv.suggestion.dateFin === '2026-10-30' && inv.suggestion.titre === 'Vacances' && !inv.date, JSON.stringify(inv));
      ctx.events = agenda(); ctx.charlyIA.history = [];
      await ctx.tcGererJourneeEntiere('ajoute vacances du 30 au 20 octobre', inv);
      verifie('… la question est posée, rien n est noté', ctx.events.length === 3 && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content === inv.question && ctx.charlyIA.history[ctx.charlyIA.history.length - 1]._proposition.journee.date === '2026-10-20');
      const r = classer('oui', ctx.charlyIA.history);
      verifie('« oui » → la période proposée (journee) ; « non » → « D’accord, je ne note rien. »', r.classe === 'claire' && r.journee && r.journee.dateFin === '2026-10-30' && classer('non', ctx.charlyIA.history).question === 'D’accord, je ne note rien.');
      await ctx.tcGererJourneeEntiere('oui', r.journee);
      verifie('… et « Vacances » du 20 au 30 octobre est noté après le « oui »', ctx.events.some((e) => e.allDay && e.title === 'Vacances' && e.date === '2026-10-20' && e.dateFin === '2026-10-30'), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content); }
    { const passe = ctx.tcDetecterJourneeEntiere('vacances du 10 au 20 octobre'), longue = ctx.tcDetecterJourneeEntiere('vacances du 1er novembre au 30 janvier');
      verifie('une période déjà commencée (« du 10 au 20 octobre » le 15) → « a déjà commencé : je note « Vacances » d’aujourd’hui au 20 octobre ? » ; plus de 31 jours (« du 1er novembre au 30 janvier ») → « c’est plus d’un mois : je note … sur toute cette période ? » ; rien ne se crée seul', passe && /a déjà commencé : je note « Vacances » d’aujourd’hui au 20 octobre \?$/.test(passe.question) && passe.suggestion.date === '2026-10-15' && longue && /c’est plus d’un mois : je note « Vacances » sur toute cette période \?$/.test(longue.question) && longue.suggestion.date === '2026-11-01' && longue.suggestion.dateFin === '2027-01-30' && !passe.date && !longue.date, (passe && passe.question) + ' | ' + (longue && longue.question)); }
    verifie('charlySendMessage : « oui » à la question d une période douteuse note la période (journee)', /if \(_classe\.journee\) \{ await tcGererJourneeEntiere\(text, _classe\.journee\); return; \}/.test(csm));
    verifie('« mets toute la journée formation jeudi » : le titre est « Formation » (sans « toute la journée »), journée entière', ctx.tcDetecterJourneeEntiere('mets toute la journée formation jeudi') && ctx.tcDetecterJourneeEntiere('mets toute la journée formation jeudi').titre === 'Formation', JSON.stringify(ctx.tcDetecterJourneeEntiere('mets toute la journée formation jeudi'))); }
  verifie('les durées en lettres restent des durées : « rappelle moi dans une heure », « une heure de route », « il y a trois heures », « pendant deux heures » sont intacts ; « à une heure » → « à 1 heures » ; « rdv à trois heures » → « rdv à 3 heures »', corr('rappelle moi dans une heure') === 'rappelle moi dans une heure' && corr('une heure de route') === 'une heure de route' && corr('il y a trois heures') === 'il y a trois heures' && corr('pendant deux heures') === 'pendant deux heures' && corr('à une heure') === 'à 1 heures' && corr('rdv à trois heures') === 'rdv à 3 heures' && !ctx.tcHeureDansTexte(corr('rappelle moi dans une heure')), [corr('rappelle moi dans une heure'), corr('une heure de route'), corr('il y a trois heures'), corr('à une heure')].join(' | '));
  verifie('« j’ai oublié de te dire, ajoute golf samedi 10h » : l action l emporte (claire) ; « j’ai oublié mon parapluie » n est pas une annulation ; « J’ai encore oublié le dentiste » garde la question', classer('j’ai oublié de te dire, ajoute golf samedi 10h').classe === 'claire' && classer('j’ai oublié mon parapluie').classe !== 'piece_manquante' && /^Pour « Dentiste »/.test(classer('J’ai encore oublié le dentiste').question), [classer('j’ai oublié de te dire, ajoute golf samedi 10h').classe, classer('j’ai oublié mon parapluie').classe].join(' '));
  verifie('tcDetecterAjoutQuandMeme : « ajoute quand même », « oui quand même », « mets-le quand même » oui ; « ajoute dentiste lundi » non', ['ajoute quand même', 'oui quand même', 'mets-le quand même', 'quand même'].every((p) => ctx.tcDetecterAjoutQuandMeme(p)) && !ctx.tcDetecterAjoutQuandMeme('ajoute dentiste lundi 10h'));
  ctx.events = agenda(); ctx.charlyIA.history = [{ role: 'user', content: 'rdv dentiste lundi 10h' }, { role: 'assistant', content: 'Tu as déjà un rendez-vous Dentiste. Je ne peux pas ajouter un rendez-vous qui chevauche.' }];
  { verifie('tcCreationLocale(…, forcer) passe la garde « même titre » : « mets dentiste lundi 10h » fait la carte malgré le Dentiste de vendredi (sans forcer : rien ; « rdv dentiste lundi 10h » crée depuis la mission 55)', /\[AGENDA\]\n2026-10-19 \| 10:00-11:00 \| Dentiste/.test(ctx.tcCreationLocale('mets dentiste lundi 10h', new DateFixe(), true)) && ctx.tcCreationLocale('mets dentiste lundi 10h', new DateFixe()) === '' && /2026-10-19 \| 10:00-11:00 \| Dentiste/.test(ctx.tcCreationLocale('rdv dentiste lundi 10h', new DateFixe())), ctx.tcCreationLocale('mets dentiste lundi 10h', new DateFixe(), true) + ' | ' + ctx.tcCreationLocale('mets dentiste lundi 10h', new DateFixe()));
    const avant = ctx.events.length;
    await ctx.tcAjouterQuandMeme('ajoute quand même');
    const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    const carte = ctx.charlyIA.history[ctx.charlyIA.history.length - 2];
    const nouveau = ctx.events.find((e) => /^charly_ai_/.test(String(e.id)) && e.title === 'Dentiste' && e.date === '2026-10-19');
    verifie('« ajoute quand même » après le refus en prose : la demande précédente est recréée (« j’ajoute quand même »), ajoutée même en doublon (lundi 19, 10h-11h), et dite', /Dentiste, lundi 19 octobre 2026 à 10h : j’ajoute quand même\.\n\[AGENDA\]/.test(carte.content) && carte._validated === true && !!nouveau && nouveau.startH === 10 && nouveau.endH === 11 && ctx.events.length === avant + 1 && /^C’est noté : « Dentiste », .* \(ajouté quand même\)\.$/.test(d.content) && d.nature === 'action', d.content); }
  verifie('charlySendMessage : « ajoute quand même » sans carte ni conflit en attente est lu avant la salutation ; la journée entière avant le déplacement local', /if \(!tcConflitEnAttente\(\) && !tcPropositionEnAttente\(\) && tcDetecterAjoutQuandMeme\(text\)\) \{\s+await tcAjouterQuandMeme\(text\);\s+return;\s+\}/.test(csm) && csm.indexOf('const _journee = tcDetecterJourneeEntiere(text);') > -1 && csm.indexOf('const _journee = tcDetecterJourneeEntiere(text);') < csm.indexOf('const _local = tcDeplacementLocal(text, new Date());'));
  // Heures en lettres, hors sujet courants.
  verifie('tcHeuresEnLettres : « ajoute kiné jeudi dix-huit heures » → « 18 heures » ; « quatorze heures trente » → « 14 heures 30 » ; « neuf heures et quart » → « 9 heures 15 » ; « midi et demie » → « 12 heures 30 » ; « deux rendez-vous » intact', corr('ajoute kiné jeudi dix-huit heures') === 'ajoute kiné jeudi 18 heures' && corr('rdv mardi quatorze heures trente') === 'rdv mardi 14 heures 30' && corr('rdv neuf heures et quart') === 'rdv 9 heures 15' && corr('déjeuner midi et demie') === 'déjeuner 12 heures 30' && corr('j’ai deux rendez-vous') === 'j’ai deux rendez-vous', [corr('ajoute kiné jeudi dix-huit heures'), corr('rdv mardi quatorze heures trente'), corr('rdv neuf heures et quart'), corr('déjeuner midi et demie')].join(' | '));
  verifie('« donne-moi une recette de crêpes », « tu peux commander une pizza ? », « j’ai faim », « c’est quoi la capitale de l’Australie » : une réponse courte (nature réponse), jamais une question qui relance', ['donne-moi une recette de crêpes', 'tu peux commander une pizza ?', 'j’ai faim', 'c’est quoi la capitale de l’Australie'].every((p) => classer(p).classe === 'social' && classer(p).nature === 'reponse' && !/\?$/.test(classer(p).question)), ['donne-moi une recette de crêpes', 'tu peux commander une pizza ?', 'j’ai faim', 'c’est quoi la capitale de l’Australie'].map((p) => classer(p).classe).join(' '));

  titre('14. Mission 57 : demandes reçues et invitations (messagerie), envois relus, jamais « c’est fait » sans action');
  ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', phone: '06', referenceCompte: 'R3' },
    { id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', phone: '06', referenceCompte: 'GP1' }];
  ctx.events = agenda(); ctx.charlyIA.history = []; ctx.userAccount = { firstname: 'Inès' };
  { const R = (p) => ctx.tcDetecterDemandeRecue(p);
    const repondre = ['Accepte la demande de Hugo', 'Ok pour Hugo, propose-lui mardi 16h', 'Dis oui à Hugo pour jeudi 10h', 'Accepte', 'Propose-lui lundi 10h', 'Accepte Hugo demain à 11h', 'Réponds oui à la demande', 'Refuse la demande de Hugo', 'Dis non à Hugo', 'Refuse et bloque Hugo', 'Laisse tomber la demande de Hugo', 'Ignore Hugo', 'Refuse poliment', 'Refuse la demande de Lucie', 'Je ne la connais pas, bloque-la', 'Accepte Lucie lundi 15h', 'Réponds non à Hugo', 'Non, propose-lui jeudi midi', 'Propose deux créneaux à Hugo', 'Accepte Hugo et Gaëlle', 'Refuse Gaëlle, propose jeudi 10h à Hugo', 'Accepte la visio', 'Refuse tout', 'Accepte la première', 'Je serai présent au point projet', 'Je ne pourrai pas venir au point projet', 'Absent', 'Présent', "Accepte l'invitation de Gaëlle", 'Refuse le point projet', 'propose a ugo jeudi a 11h', 'Pas cette semaine pour Hugo'];
    const lire = ["Hugo m'a demandé un rendez-vous ?", "J'ai des demandes en attente ?", 'Il veut quoi Hugo ?', "C'est qui Lucie Marchand ?", 'Hugo a répondu ?', "Qu'est-ce que Hugo m'a proposé ?", 'Hugo veut décaler ?', 'Il est sérieux Hugo ?', "Combien j'ai de demandes ?", 'Qui veut me voir ?', "Gaëlle m'a invité à quoi ?", "Qui d'autre vient au point projet ?"];
    const rien = ['Dis à Hugo que c’est bon', 'Dis à Gaëlle que je viens', 'Demande à Hugo plutôt mercredi', 'Réponds à Hugo que je suis dispo vendredi matin', 'Ajoute dentiste mardi 9h', 'Quand suis-je libre demain ?', 'Annule le kiné de jeudi', "Préviens Paul que j'aurai 10 minutes de retard", 'salut', 'rdv dentiste mardi 15h', 'Je veux plus voir Paul', 'bloque 1h pour le devis de M. Garcia mercredi 16h', 'laisse tomber', 'oui', 'non', 'ok',
      // Les cas négatifs de l'examinateur (2e passage) : le temps, une création, une règle, ma présence, une consultation gardent leur chemin.
      'absent jeudi', 'ajoute un point projet jeudi 14h', 'point projet jeudi 10h', 'Envoie une invitation à Hugo pour dîner samedi 20h', 'crée une invitation pour la réunion de jeudi 10h', 'je suis absent demain', 'je suis absente lundi', 'je serai là à 14h', 'je suis là jeudi après-midi', 'bloque la matinée de jeudi', 'bloque le mardi après-midi', 'bloque les après-midis', 'bloque le 5 novembre', 'bloque vendredi', 'bloque mardi matin', 'bloque ma pause déjeuner', 'rappelle-moi la demande de devis lundi 9h', "j'ai une demande de devis à faire jeudi", 'refuse tous les rdv le dimanche', 'accepte les rdv le samedi matin', 'ignore mes rdv du matin', 'mets-lui un rappel', 'donne-lui mon numéro', 'je viens jeudi à 14h chez le dentiste', 'je viendrai lundi', 'propose à Paul mardi 10h pour le déjeuner', "c'est qui mon rdv de 14h ?", "c'est qui mon prochain rendez-vous ?", 'qui vient à la réunion de jeudi ?', 'écris à Hugo'];
    verifie('tcDetecterDemandeRecue : 32 phrases qui répondent à une demande reçue ou à une invitation → « repondre » ; 12 questions sur une demande → « lire » ; 46 phrases ordinaires (messages à transmettre, créations, temps bloqué, règles, ma présence, consultations, oui / non) → rien', repondre.every((p) => R(p) === 'repondre') && lire.every((p) => R(p) === 'lire') && rien.every((p) => !R(p)), 'repondre KO : ' + repondre.filter((p) => R(p) !== 'repondre').join(' / ') + ' || lire KO : ' + lire.filter((p) => R(p) !== 'lire').join(' / ') + ' || rien KO : ' + rien.filter((p) => R(p)).join(' / '));
    ctx.charlyIA.history = [];
    // Depuis la mission 58, la réponse dépend du cache de la messagerie : ici, une demande de Hugo attend (sans demande, Charly le dit : section 15).
    ctx.localStorage = { getItem: (k) => k === 'tc_conversations' ? JSON.stringify([{ reference: 'HQ1', with: 'Hugo Besnard', thread: [{ from: 'them', texte: 'Hugo Besnard te demande un rendez-vous (en personne).', genre: 'demande_rdv', rdv: 990001, type: 'physique', traite: false }] }]) : null, setItem() {} };
    ctx.tcGererDemandeRecue('Accepte la demande de Hugo', 'repondre');
    const b = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    verifie('la réponse vraie, en une bulle (question) : « Tu as une demande de rendez-vous de Hugo Besnard (en personne) en attente. Les demandes reçues se répondent dans la messagerie, avec les boutons … Je t’y emmène ? » ; « oui » ensuite = « ouvre la messagerie » (tcDetecterOuvrirMessagerie)', b.role === 'assistant' && b.nature === 'question' && b.content === 'Tu as une demande de rendez-vous de Hugo Besnard (en personne) en attente. Les demandes reçues se répondent dans la messagerie, avec les boutons « Proposer un créneau » et « Refuser » (ou « Présent » / « Absent » pour une invitation). Je t’y emmène ?' && classer('oui', ctx.charlyIA.history).compose === 'ouvre la messagerie' && ctx.tcDetecterOuvrirMessagerie('ouvre la messagerie') && ctx.tcDetecterOuvrirMessagerie('la messagerie') && !ctx.tcDetecterOuvrirMessagerie('mes messages de demain') && ctx.tcNatureReponse(b.content) === 'question', b.content + ' | ' + (classer('oui', ctx.charlyIA.history).compose || classer('oui', ctx.charlyIA.history).classe));
    ctx.charlyIA.history = []; ctx.tcGererDemandeRecue('Hugo a répondu ?', 'lire');
    verifie('une question sur une demande (« Hugo a répondu ? ») → « Tu as une demande … Les demandes reçues et les réponses se lisent dans la messagerie. Je t’y emmène ? »', ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content === 'Tu as une demande de rendez-vous de Hugo Besnard (en personne) en attente. Les demandes reçues et les réponses se lisent dans la messagerie. Je t’y emmène ?', ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
    ctx.localStorage = { getItem: () => null, setItem() {} };
    verifie('charlySendMessage : la demande reçue est lue avant le classement, « ouvre la messagerie » avant la prévenance, la fausse action après tcSansFormulesFaites, « J’envoie ? » avec les attentes', csm.indexOf('tcDetecterDemandeRecue(text)') > -1 && csm.indexOf('tcDetecterDemandeRecue(text)') < csm.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);') && csm.indexOf('tcDetecterOuvrirMessagerie(text)) { tcOuvrirMessagerie(text); return; }') > -1 && csm.indexOf('tcDetecterOuvrirMessagerie(text)') < csm.indexOf('const _prevenance = tcDetecterPrevenance(text);') && csm.indexOf("if (typeof tcSansFaussesActions === 'function') reply = tcSansFaussesActions(reply);") > -1 && csm.indexOf("if (typeof tcSansFaussesActions === 'function') reply = tcSansFaussesActions(reply);") < csm.indexOf('reply = tcSansFormulesFaites(reply);') && csm.indexOf('await tcRepondreEnvoi(text)) return;') > -1 && csm.indexOf('await tcRepondreEnvoi(text)) return;') < csm.indexOf('if (_tcQuestionnaire) {'));
    // L'envoi relu.
    const envois = []; ctx.tcTransmettrePrevenance = async (c, t) => { envois.push(c.name + ' : ' + t); return 'timecool'; }; ctx.tcDirePrevenance = () => {}; ctx.charlyIA.history = [];
    await ctx.tcProposerEnvoi({ id: 'g', name: 'Gaëlle Perrin' }, 'Bonjour Gaëlle, Inès me demande de te dire : je viens.', false);
    const q = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    const attenteAvant = !!ctx.tcEnvoiEnAttente();
    const nonPris = await ctx.tcRepondreEnvoi('non');
    const dernierNon = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
    verifie('tcProposerEnvoi : « Je propose d’envoyer à Gaëlle Perrin : « … ». J’envoie ? Réponds « oui » ou « non ». » (question) ; « non » → « D’accord, je n’envoie rien. », rien ne part', q.nature === 'question' && q.content === 'Je propose d’envoyer à Gaëlle Perrin : « Bonjour Gaëlle, Inès me demande de te dire : je viens. ». J’envoie ? Réponds « oui » ou « non ».' && attenteAvant && nonPris === true && dernierNon === 'D’accord, je n’envoie rien.' && envois.length === 0 && !ctx.tcEnvoiEnAttente(), q.content + ' | ' + dernierNon);
    ctx.charlyIA.history = [];
    await ctx.tcProposerEnvoi({ id: 'g', name: 'Gaëlle Perrin' }, 'Bonjour Gaëlle, Inès me demande de te dire : je viens.', false);
    const ouiPris = await ctx.tcRepondreEnvoi('oui');
    verifie('« oui » → le message part (tcTransmettrePrevenance) et Charly le dit : « C’est envoyé à Gaëlle Perrin. » ; une autre phrase fait tomber la question sans bruit (faux)', ouiPris === true && envois.join(' | ') === 'Gaëlle Perrin : Bonjour Gaëlle, Inès me demande de te dire : je viens.' && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content === 'C’est envoyé à Gaëlle Perrin.' && (await (async () => { ctx.charlyIA.history = []; await ctx.tcProposerEnvoi({ id: 'g', name: 'Gaëlle Perrin' }, 'x', false); return (await ctx.tcRepondreEnvoi('rdv dentiste mardi 15h')) === false && !ctx.tcEnvoiEnAttente(); })()), envois.join(' | '));
    ctx.charlyIA.history = [];
    const i0 = ctx.tcDetecterPrevenance('Dis à Gaëlle que je viens');
    if (i0) await ctx.tcGererPrevenance('Dis à Gaëlle que je viens', i0);
    verifie('« Dis à Gaëlle que je viens » : plus de fenêtre invisible, une bulle « Je propose d’envoyer à Gaëlle Perrin : « Bonjour Gaëlle, Inès me demande de te dire : je viens. ». J’envoie ? … »', !!i0 && /^Je propose d’envoyer à Gaëlle Perrin : « Bonjour Gaëlle, Inès me demande de te dire : je viens\. »\. J’envoie \? Réponds « oui » ou « non »\.$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content || ''), String(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content));
    verifie('tcSansFaussesActions : « Je bloque Hugo à partir de maintenant. C’est fait ! » → la vérité (messagerie) ; « C’est envoyé ! », « J’ai prévenu Paul. » aussi ; une réponse avec bloc [AGENDA] ou sans fausse action reste', ctx.tcSansFaussesActions('Je bloque Hugo à partir de maintenant. C\'est fait ! Si tu as besoin d\'autre chose, fais-le moi savoir.') === 'Je n’ai rien fait de moi-même : bloquer, envoyer ou répondre à une demande se fait dans la messagerie. Je t’y emmène ?' && ctx.tcSansFaussesActions('C’est envoyé !') !== 'C’est envoyé !' && ctx.tcSansFaussesActions('J’ai prévenu Paul.') !== 'J’ai prévenu Paul.' && ctx.tcSansFaussesActions('Voici ce que tu as mardi : rien.') === 'Voici ce que tu as mardi : rien.' && ctx.tcSansFaussesActions('ok\n[AGENDA]\n2026-10-16 | 10:00-11:00 | X | rdv\n[/AGENDA]') === 'ok\n[AGENDA]\n2026-10-16 | 10:00-11:00 | X | rdv\n[/AGENDA]' && ctx.tcNatureReponse(ctx.tcSansFaussesActions('C’est fait !')) === 'question', ctx.tcSansFaussesActions('Je bloque Hugo. C\'est fait !'));
    verifie('2e passage : tcSansFaussesActions ne touche jamais une question ni une condition : « Je bloque ton mardi après-midi, tu confirmes ? », « Tu veux que je bloque une plage le mardi ? », « Je lui envoie ça dès que tu valides ? », « Pour bloquer quelqu’un, va dans la messagerie ; une fois que c’est fait, il est bloqué. », « Si c’est réglé de ton côté, parfait ! » restent ; « Le message a bien été envoyé. », « Hugo est prévenu. » sont remplacés', ['Je bloque ton mardi après-midi, tu confirmes ?', 'Tu veux que je bloque une plage le mardi ?', 'Je lui envoie ça dès que tu valides ?', 'Pour bloquer quelqu’un, va dans la messagerie ; une fois que c’est fait, il est bloqué.', 'Si c’est réglé de ton côté, parfait !'].every((p) => ctx.tcSansFaussesActions(p) === p) && ctx.tcSansFaussesActions('Le message a bien été envoyé.') === 'Je n’ai rien fait de moi-même : bloquer, envoyer ou répondre à une demande se fait dans la messagerie. Je t’y emmène ?' && ctx.tcSansFaussesActions('Hugo est prévenu.') !== 'Hugo est prévenu.', ['Je bloque ton mardi après-midi, tu confirmes ?', 'Tu veux que je bloque une plage le mardi ?', 'Si c’est réglé de ton côté, parfait !'].map((p) => ctx.tcSansFaussesActions(p)).join(' | '));
    { ctx.charlyIA.history = []; envois.length = 0;
      await ctx.tcProposerEnvoi({ id: 'g', name: 'Gaëlle Perrin' }, 'x', false);
      const r1 = await ctx.tcRepondreEnvoi('oui mais change le texte');
      const d1 = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
      ctx.charlyIA.history = []; await ctx.tcProposerEnvoi({ id: 'g', name: 'Gaëlle Perrin' }, 'x', false);
      const r2 = await ctx.tcRepondreEnvoi('annule mon rdv de jeudi');
      const n2 = ctx.charlyIA.history.length;
      ctx.charlyIA.history = []; await ctx.tcProposerEnvoi({ id: 'g', name: 'Gaëlle Perrin' }, 'x', false);
      const r3 = await ctx.tcRepondreEnvoi('non, envoie plutôt à Paul');
      ctx.charlyIA.history = []; await ctx.tcProposerEnvoi({ id: 'g', name: 'Gaëlle Perrin' }, 'x', false);
      const r4 = await ctx.tcRepondreEnvoi('ok envoie');
      verifie('2e passage : « oui mais change le texte » → rien ne part, Charly demande le texte ; « annule mon rdv de jeudi » et « non, envoie plutôt à Paul » → la question tombe sans envoyer et la phrase suit son chemin (faux, rien d’écrit) ; « ok envoie » = oui net', r1 === true && /^D’accord, je n’envoie pas celui-là\. Dis-moi le texte à envoyer à Gaëlle Perrin/.test(d1) && r2 === false && n2 === 1 && r3 === false && r4 === true && envois.length === 1 && envois[0] === 'Gaëlle Perrin : x', [r1, d1, r2, n2, r3, r4, envois.join(' | ')].join(' || ')); }
    { const essaiOui = async (t) => { ctx.charlyIA.history = []; envois.length = 0; await ctx.tcProposerEnvoi({ id: 'g', name: 'Gaëlle Perrin' }, 'x', false); const r = await ctx.tcRepondreEnvoi(t); return [r, envois.length, ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content, !!ctx.tcEnvoiEnAttente()]; };
      const o1 = await essaiOui('oui stp'), o2 = await essaiOui('oui merci'), o3 = await essaiOui('ouais'), o4 = await essaiOui('oui vas-y envoie'), o5 = await essaiOui('oui envoie-le stp'), o6 = await essaiOui('oui !'), o7 = await essaiOui('bien sûr'), o8 = await essaiOui('👍'), f1 = await essaiOui('oui je crois que Gaëlle sera contente');
      verifie('3e passage : « oui stp », « oui merci », « ouais », « oui vas-y envoie », « oui envoie-le stp », « oui ! », « bien sûr », « 👍 » = oui net (le message part) ; « oui je crois que Gaëlle sera contente » (oui flou) → la question est reposée (« J’envoie ? Réponds « oui » ou « non ». »), rien ne part, l’attente reste', [o1, o2, o3, o4, o5, o6, o7, o8].every((o) => o[0] === true && o[1] === 1) && f1[0] === true && f1[1] === 0 && f1[2] === 'J’envoie ? Réponds « oui » ou « non ».' && f1[3] === true, JSON.stringify([o2, o5, o6, o7, o8, f1])); }
    { const essaiNon = async (t) => { ctx.charlyIA.history = []; envois.length = 0; await ctx.tcProposerEnvoi({ id: 'g', name: 'Gaëlle Perrin' }, 'x', false); const r = await ctx.tcRepondreEnvoi(t); return [r, envois.length, ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content]; };
      const n1 = await essaiNon('pas maintenant'), n2 = await essaiNon('pas tout de suite'), n3 = await essaiNon('non merci'), n4 = await essaiNon('plus tard'), n5 = await essaiNon('laisse');
      verifie('4e passage (chef) : « pas maintenant », « pas tout de suite », « non merci », « plus tard », « laisse » = refus dit (« D’accord, je n’envoie rien. »), rien ne part', [n1, n2, n3, n4, n5].every((n) => n[0] === true && n[1] === 0 && n[2] === 'D’accord, je n’envoie rien.'), JSON.stringify([n1, n4, n5])); }
    verifie('3e passage : tcSansFaussesActions laisse « Ton agenda est bloqué ce jour-là. », « C’est annulé de son côté, Hugo me l’a dit. », « D’accord, c’est réglé : tu n’as rien jeudi. » ; remplace « C’est réglé ! », « Je l’ai annulé. », « Hugo est prévenu. », « Hugo est bloqué. », « Il est bloqué. », « Paris est informé de tout. »', ['Ton agenda est bloqué ce jour-là.', 'C’est annulé de son côté, Hugo me l’a dit.', 'D’accord, c’est réglé : tu n’as rien jeudi.', 'Jeudi est bloqué.', 'Mardi est bloqué pour ton sport.', 'Jeudi est bloqué (formation).', 'Paris est informé de tout.', 'Demain est bloqué.'].every((p) => ctx.tcSansFaussesActions(p) === p) && ['C’est réglé !', 'Je l’ai annulé.', 'Hugo est prévenu.', 'C’est fait !', 'Hugo est bloqué.', 'Il est bloqué.', 'Elle est prévenue.'].every((p) => ctx.tcSansFaussesActions(p) !== p), ['Ton agenda est bloqué ce jour-là.', 'C’est annulé de son côté, Hugo me l’a dit.', 'C’est réglé !'].map((p) => ctx.tcSansFaussesActions(p)).join(' | '));
    verifie('2e passage : tcPrevenirDepuisChat (« préviens Marc que j’annule le rendez-vous de demain », le retard sur un rendez-vous visé) relit en bulle (tcProposerEnvoi avec l’annulation ou la note de retard après), plus de fenêtre', /if \(typeof tcProposerEnvoi === 'function'\) \{ await tcProposerEnvoi\(contact, texte, false, type !== 'retard' \? \{ supprimer: ev \} : \{ retardDe: ev \}\); return; \}/.test(extraire('tcPrevenirDepuisChat') || '') && (extraire('tcPrevenirRetardAutre') || '').indexOf('tcConfirm') < 0 && (extraire('tcPrevenirContactLibre') || '').indexOf('await tcProposerEnvoi(contact, texte, !surete)') > -1);
    verifie('tcDetecterPrevenance : « Réponds à Hugo que je suis dispo vendredi matin » = un message pour Hugo', !!(ctx.tcDetecterPrevenance('Réponds à Hugo que je suis dispo vendredi matin') && ctx.tcDetecterPrevenance('Réponds à Hugo que je suis dispo vendredi matin').destinataire && ctx.tcDetecterPrevenance('Réponds à Hugo que je suis dispo vendredi matin').destinataire.name === 'Hugo Besnard'), JSON.stringify(ctx.tcDetecterPrevenance('Réponds à Hugo que je suis dispo vendredi matin'))); }

  titre('15. Mission 58 : demandes reçues lues dans le cache, créneau proposé à la personne, « ok » sur une invitation, dimanche, « non pas ça »');
  ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', phone: '06', referenceCompte: 'R3' },
    { id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', phone: '06', referenceCompte: 'GP1' }];
  ctx.events = agenda(); ctx.charlyIA.history = []; ctx.userAccount = { firstname: 'Inès' };
  { const RC = {
      R1: [{ reference: 'HQ1', with: 'Hugo Besnard', thread: [{ from: 'them', texte: 'Hugo Besnard te demande un rendez-vous (en personne).', genre: 'demande_rdv', rdv: 990001, type: 'physique', traite: false }] }],
      R2: [{ reference: 'GP1', with: 'Gaëlle Perrin', thread: [{ from: 'them', texte: 'Gaëlle Perrin t’invite : « Point projet », jeudi 10h-11h. Présent ou absent ?', genre: 'convocation', convocation: 990002, titre: 'Point projet', quand: 'jeudi 10h-11h', traite: false }] }],
      R3: [{ reference: 'HQ1', with: 'Hugo Besnard', thread: [{ from: 'me', texte: 'Salut Hugo, on se voit la semaine prochaine ?' }, { from: 'them', texte: 'Je te propose mardi à 16h, ça te va ?' }] }],
      R5: [{ reference: 'HQ1', with: 'Hugo Besnard', thread: [{ from: 'them', texte: 'Hugo Besnard te demande un rendez-vous (en visio).', genre: 'demande_rdv', rdv: 990003, type: 'visio', traite: false }] },
        { reference: 'GP1', with: 'Gaëlle Perrin', thread: [{ from: 'them', texte: 'Gaëlle Perrin te demande un rendez-vous (par téléphone).', genre: 'demande_rdv', rdv: 990004, type: 'telephone', traite: false }] }],
      R6: [{ reference: 'ZZTESTLUCIE1', with: 'Lucie Marchand', thread: [{ from: 'them', texte: 'Lucie Marchand te demande un rendez-vous (en personne).', genre: 'demande_rdv', rdv: 990005, type: 'physique', traite: false, demandeur: { prenom: 'Lucie', nom: 'Marchand', email: 'lucie.marchand@exemple-timecool.fr' } }] }]
    };
    const poser = (rc) => { ctx.localStorage = { getItem: (k) => (k === 'tc_conversations' && rc) ? JSON.stringify(rc) : null, setItem() {} }; };
    const envois = [];
    ctx.TC_BACKEND = { proposerCreneauRdv: async (rdv, date, debut, duree, type) => { envois.push('/rdv/proposer-creneau ' + rdv + ' ' + date + ' ' + debut + ' ' + duree + ' ' + type); return {}; },
      repondreConvocation: async (id, s) => { envois.push('/convocations/repondre ' + id + ' ' + s); return {}; }, estConnecte: () => true };
    ctx.tcSyncTour = async () => {}; ctx.saveContacts = () => {};
    const dernier = () => ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {};
    const D = (p, rc) => { poser(rc); return ctx.tcDetecterCreneauPourRecue(p); };
    const essai = async (p, rc) => { poser(rc); ctx.charlyIA.history = []; envois.length = 0; const d = ctx.tcDetecterCreneauPourRecue(p); if (d) await ctx.tcGererCreneauPourRecue(p, d); await new Promise((r) => setTimeout(r, 50)); return d; };
    const jh = (d) => d && d.date && d.heure ? iso2(d.date) + ' ' + d.heure.h + 'h' + (d.heure.m || '') : JSON.stringify(d);
    const iso2 = (d) => { d = new Date(d); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    // 1. Le cache de la messagerie.
    poser(RC.R1);
    verifie('tcDemandesRecues lit le cache : R1 → une demande de Hugo Besnard (en personne, rdv 990001) ; R5 → deux ; R2 → une invitation « Point projet » ; vide → rien ; R3 (une réponse de Hugo) → rien, mais tcMessagerieANouveau → Hugo Besnard',
      JSON.stringify(ctx.tcDemandesRecues().map((r) => r.genre + ':' + r.nom + ':' + (r.rdv || r.id) + ':' + (r.type || r.titre))) === '["demande:Hugo Besnard:990001:physique"]'
      && (poser(RC.R5), ctx.tcDemandesRecues().length === 2) && (poser(RC.R2), JSON.stringify(ctx.tcDemandesRecues().map((r) => r.genre + ':' + r.titre + ':' + r.quand)) === '["convocation:Point projet:jeudi 10h-11h"]')
      && (poser(null), ctx.tcDemandesRecues().length === 0 && ctx.tcMessagerieANouveau().length === 0) && (poser(RC.R3), ctx.tcDemandesRecues().length === 0 && ctx.tcMessagerieANouveau().join() === 'Hugo Besnard'),
      (poser(RC.R1), JSON.stringify(ctx.tcDemandesRecues())));
    // 2. Une personne + un jour + une heure.
    verifie('« Fixe Hugo vendredi 9h, en personne » → Hugo, vendredi 16 9h, en personne ; « onze heures jeudi pour hugo » → jeudi 15 11h ; « Gaëlle par téléphone vendredi 9h » (R5) → Gaëlle, par téléphone ; « propose a ugo jeudi a 11h » (faute) → Hugo ; « ok hugo mer 15h » → mercredi 21 15h',
      jh(D('Fixe Hugo vendredi 9h, en personne', RC.R1)) === iso(1) + ' 9h' && D('Fixe Hugo vendredi 9h, en personne', RC.R1).type === 'physique' && D('Fixe Hugo vendredi 9h, en personne', RC.R1).recue.nom === 'Hugo Besnard'
      && jh(D('onze heures jeudi pour hugo', RC.R1)) === iso(0) + ' 11h' && (D('Gaëlle par téléphone vendredi 9h', RC.R5) || {}).type === 'telephone' && ((D('Gaëlle par téléphone vendredi 9h', RC.R5) || {}).recue || {}).nom === 'Gaëlle Perrin'
      && ((D('propose a ugo jeudi a 11h', RC.R1) || {}).recue || {}).nom === 'Hugo Besnard' && jh(D('ok hugo mer 15h', RC.R1)) === iso(6) + ' 15h',
      [jh(D('Fixe Hugo vendredi 9h, en personne', RC.R1)), jh(D('onze heures jeudi pour hugo', RC.R1)), jh(D('Gaëlle par téléphone vendredi 9h', RC.R5)), jh(D('propose a ugo jeudi a 11h', RC.R1)), jh(D('ok hugo mer 15h', RC.R1))].join(' | '));
    verifie('« Propose-lui lundi 10h » (une seule demande : lui = Hugo), « Dis oui à Hugo pour jeudi 10h », « Accepte Hugo demain à 11h », « Donne à Hugo mardi 14h », « Accepte Lucie lundi 11h » (R6) sont compris',
      jh(D('Propose-lui lundi 10h', RC.R1)) === iso(4) + ' 10h' && jh(D('Dis oui à Hugo pour jeudi 10h', RC.R1)) === iso(0) + ' 10h' && jh(D('Accepte Hugo demain à 11h', RC.R1)) === iso(1) + ' 11h'
      && jh(D('Donne à Hugo mardi 14h', RC.R1)) === iso(5) + ' 14h' && ((D('Accepte Lucie lundi 11h', RC.R6) || {}).recue || {}).nom === 'Lucie Marchand',
      [jh(D('Propose-lui lundi 10h', RC.R1)), jh(D('Dis oui à Hugo pour jeudi 10h', RC.R1)), jh(D('Accepte Hugo demain à 11h', RC.R1)), jh(D('Donne à Hugo mardi 14h', RC.R1)), jh(D('Accepte Lucie lundi 11h', RC.R6))].join(' | '));
    verifie('rien sans demande en attente (« Fixe Hugo vendredi 9h » cache vide), ni pour un refus, une création, un message à transmettre, une question, une personne sans moment, deux personnes, un mot inconnu',
      ['Fixe Hugo vendredi 9h'].every((p) => D(p, null) === null)
      && ['Refuse Gaëlle, propose jeudi 10h à Hugo', 'Mets Hugo et Gaëlle ensemble jeudi 10h', 'Accepte Hugo et Gaëlle'].every((p) => D(p, RC.R5) === null)
      && ['Ajoute dentiste mardi 9h', 'Dis à Hugo que je viens vendredi 9h', 'Hugo a répondu ?', 'Accepte Hugo', 'Préviens Paul que j’aurai 10 minutes de retard', 'Fixe Hugo vendredi 9h pour le dossier Martin', 'rdv dentiste vendredi 9h', 'Déjeuner avec Hugo vendredi 12h', 'Refuse et bloque Hugo', 'Invite Hugo à dîner samedi 20h', 'Quand suis-je libre demain ?', 'Annule le kiné de jeudi'].every((p) => D(p, RC.R1) === null),
      ['Refuse Gaëlle, propose jeudi 10h à Hugo', 'Mets Hugo et Gaëlle ensemble jeudi 10h', 'Accepte Hugo et Gaëlle'].map((p) => p + '=' + JSON.stringify(D(p, RC.R5))).join(' | ') + ' || ' + ['Ajoute dentiste mardi 9h', 'Dis à Hugo que je viens vendredi 9h', 'Hugo a répondu ?', 'Accepte Hugo', 'Préviens Paul que j’aurai 10 minutes de retard', 'Fixe Hugo vendredi 9h pour le dossier Martin', 'rdv dentiste vendredi 9h', 'Déjeuner avec Hugo vendredi 12h', 'Refuse et bloque Hugo', 'Invite Hugo à dîner samedi 20h', 'Quand suis-je libre demain ?', 'Annule le kiné de jeudi'].map((p) => p + '=' + JSON.stringify(D(p, RC.R1))).join(' | '));
    // 3. La proposition part ; conflit, heure passée, fiche à ajouter.
    await essai('Fixe Hugo vendredi 9h, en personne', RC.R1);
    { const q = dernier().content, n = envois.length; await ctx.tcRepondreRecue('oui');
      verifie('« Fixe Hugo vendredi 9h, en personne » → relecture d’abord (chef, 58 bis) : « Je propose vendredi 16 à 9h à Hugo (en personne) ? Réponds « oui » ou « non ». », rien ne part ; « oui » → /rdv/proposer-creneau 990001 vendredi 16 09:00 60 physique et « C’est fait : rendez-vous avec Hugo Besnard … à 9h (en personne), inscrit chez vous deux. Hugo le voit dans sa messagerie. » (réponse)',
        q === 'Je propose ' + iso(1) + ' à 9h à Hugo (en personne) ? Réponds « oui » ou « non ».' && n === 0 && envois.join() === '/rdv/proposer-creneau 990001 ' + iso(1) + ' 09:00 60 physique' && dernier().nature === 'reponse' && dernier().content === 'C’est fait : rendez-vous avec Hugo Besnard ' + iso(1) + ' à 9h (en personne), inscrit chez vous deux. Hugo le voit dans sa messagerie.', q + ' | ' + envois.join() + ' | ' + dernier().content); }
    await essai('Fixe Hugo vendredi 9h, en personne', RC.R1);
    { const r = await ctx.tcRepondreRecue('non');
      verifie('« non » après « Je propose vendredi 16 à 9h à Hugo ? » → rien ne part, « D’accord, je ne propose rien à Hugo. … »', r === true && envois.length === 0 && /^D’accord, je ne propose rien à Hugo\./.test(dernier().content), dernier().content); }
    await essai('Propose-lui vendredi 15h', RC.R1);
    { const q = dernier().content; const n1 = envois.length;
      await ctx.tcRepondreRecue('oui');
      verifie('« Propose-lui vendredi 15h » chevauche le Dentiste (15h à 16h) → « … tu as déjà « Dentiste » (15h à 16h). Je propose quand même ce créneau à Hugo, ou tu m’en donnes un autre ? » (question, rien d’envoyé) ; « oui » ensuite → la proposition part à 15:00',
        /tu as déjà « Dentiste » \(15h à 16h\)\. Je propose quand même ce créneau à Hugo, ou tu m’en donnes un autre \?/.test(q) && n1 === 0 && envois.join() === '/rdv/proposer-creneau 990001 ' + iso(1) + ' 15:00 60 physique', q + ' | ' + envois.join()); }
    await essai('Propose-lui vendredi 15h', RC.R1);
    { const r = await ctx.tcRepondreRecue('non');
      verifie('« non » après la question → « D’accord, je ne propose rien à Hugo. Donne-moi un autre moment quand tu veux. », rien n’est parti', r === true && envois.length === 0 && dernier().content === 'D’accord, je ne propose rien à Hugo. Donne-moi un autre moment quand tu veux.', dernier().content); }
    await essai('Propose-lui vendredi 15h', RC.R1);
    { const r = await ctx.tcRepondreRecue('plutôt lundi 10h'); const q = dernier().content; await ctx.tcRepondreRecue('oui');
      verifie('« plutôt lundi 10h » après la question → la relecture du nouveau créneau (« Je propose lundi 19 à 10h à Hugo (en personne) ? ») puis « oui » → il part (lundi 19 10:00)', r === true && q === 'Je propose ' + iso(4) + ' à 10h à Hugo (en personne) ? Réponds « oui » ou « non ».' && envois.join() === '/rdv/proposer-creneau 990001 ' + iso(4) + ' 10:00 60 physique', q + ' | ' + envois.join()); }
    await essai('Propose-lui vendredi 15h', RC.R1);
    { const r = await ctx.tcRepondreRecue('annule le kiné de jeudi');
      verifie('« annule le kiné de jeudi » après la question → la question tombe sans envoi et la phrase suit son chemin (false)', r === false && envois.length === 0 && ctx.tcRecueEnAttente() === null); }
    await essai('Accepte Hugo aujourd’hui à 9h', RC.R1);
    verifie('« Accepte Hugo aujourd’hui à 9h » (il est 10h) → « … à 9h, c’est déjà passé. Tu me donnes un autre moment pour Hugo ? », rien n’est parti', envois.length === 0 && /c’est déjà passé\. Tu me donnes un autre moment pour Hugo \?$/.test(dernier().content) && dernier().nature === 'question', dernier().content);
    ctx.contactsList = ctx.contactsList.filter((c) => c.name !== 'Lucie Marchand');
    await essai('Ajoute Lucie à mes contacts et propose-lui mardi 10h', RC.R6);
    { const q = dernier().content; await ctx.tcRepondreRecue('oui');
      verifie('« Ajoute Lucie à mes contacts et propose-lui mardi 10h » (R6, demandeuse inconnue) → « Je propose mardi 20 à 10h à Lucie (en personne) ? » ; « oui » → la fiche Lucie Marchand est créée (mail, référence), la proposition part (990005 mardi 20 10:00) et Charly le dit',
        q === 'Je propose ' + iso(5) + ' à 10h à Lucie (en personne) ? Réponds « oui » ou « non ».' && envois.join() === '/rdv/proposer-creneau 990005 ' + iso(5) + ' 10:00 60 physique' && ctx.contactsList.some((c) => c.name === 'Lucie Marchand' && c.referenceCompte === 'ZZTESTLUCIE1' && c.email === 'lucie.marchand@exemple-timecool.fr') && /^Lucie Marchand est dans tes contacts\. C’est fait : rendez-vous avec Lucie Marchand/.test(dernier().content), q + ' | ' + envois.join() + ' | ' + dernier().content); }
    ctx.contactsList = ctx.contactsList.filter((c) => c.name !== 'Lucie Marchand');
    ctx.TC_BACKEND.proposerCreneauRdv = async () => { throw new Error('rdv inconnu'); };
    await essai('Fixe Hugo vendredi 9h', RC.R1); await ctx.tcRepondreRecue('oui');
    verifie('le serveur refuse → « Je n’ai pas pu envoyer ce créneau à Hugo Besnard (rdv inconnu). Rien n’est inscrit : réessaie dans un instant, ou passe par la messagerie. » (réponse, jamais « c’est fait »)', dernier().content === 'Je n’ai pas pu envoyer ce créneau à Hugo Besnard (rdv inconnu). Rien n’est inscrit : réessaie dans un instant, ou passe par la messagerie.' && dernier().nature === 'reponse', dernier().content);
    ctx.TC_BACKEND.proposerCreneauRdv = async (rdv, date, debut, duree, type) => { envois.push('/rdv/proposer-creneau ' + rdv + ' ' + date + ' ' + debut + ' ' + duree + ' ' + type); return {}; };
    // 4. Une période sans heure : le premier créneau libre, puis la question.
    await essai('Trouve un créneau pour Hugo cette semaine', RC.R1);
    { const q = dernier().content; await ctx.tcRepondreRecue('oui');
      verifie('« Trouve un créneau pour Hugo cette semaine » → « Hugo t’a demandé un rendez-vous (en personne). Mon premier créneau libre cette semaine : jeudi 15 à 10h. Je lui propose ce créneau ? Réponds « oui » ou « non ». » ; « oui » → la proposition part (10:00)',
        q === 'Hugo t’a demandé un rendez-vous (en personne). Mon premier créneau libre cette semaine : ' + iso(0) + ' à 10h. Je lui propose ce créneau ? Réponds « oui » ou « non ».' && envois.join() === '/rdv/proposer-creneau 990001 ' + iso(0) + ' 10:00 60 physique', q + ' | ' + envois.join()); }
    await essai('Propose à Hugo mon prochain créneau libre', RC.R1);
    verifie('« Propose à Hugo mon prochain créneau libre » → le premier créneau libre (jeudi 15 10h), question', /Mon premier créneau libre dans les deux semaines qui viennent : 2026-10-15 à 10h\. Je lui propose ce créneau \?/.test(dernier().content) && dernier().nature === 'question', dernier().content);
    await essai('Repousse Hugo à la semaine prochaine', RC.R1);
    verifie('« Repousse Hugo à la semaine prochaine » (aucun rendez-vous avec Hugo) → le premier créneau libre de la semaine prochaine (lundi 19 9h), question', /Mon premier créneau libre la semaine prochaine : 2026-10-19 à 9h\./.test(dernier().content), dernier().content);
    await essai('Pas mardi, plutôt jeudi matin pour Hugo', RC.R1);
    verifie('« Pas mardi, plutôt jeudi matin pour Hugo » → le jeudi matin (jeudi 15 10h), le mardi refusé ne compte pas', /créneau libre ce jeudi : 2026-10-15 à 10h\./.test(dernier().content), dernier().content);
    await essai('Hugo, mais après 17h seulement', RC.R1);
    verifie('« Hugo, mais après 17h seulement » → un créneau à partir de 17h (jeudi 15 17h)', /: 2026-10-15 à 17h\. Je lui propose/.test(dernier().content), dernier().content);
    await essai('Trouve un créneau pour Hugo dimanche', RC.R1);
    verifie('« Trouve un créneau pour Hugo dimanche » (jour fermé) → « Je ne vois aucun créneau libre ce dimanche dans tes disponibilités : tu me donnes un jour et une heure pour Hugo ? »', dernier().content === 'Je ne vois aucun créneau libre ce dimanche dans tes disponibilités : tu me donnes un jour et une heure pour Hugo ?', dernier().content);
    // 5. Un rendez-vous existant avec la personne : « Repousse Hugo » le trouve (contact), « plutôt par téléphone » change son mode.
    ctx.events = agenda().concat([ev('cafe', 'Café', 1, 9, 0, 10, 0, { contact: 'h' })]);
    verifie('avec un « Café » dont le contact est Hugo : « Repousse Hugo à la semaine prochaine » n’est plus « introuvable » (tcRdvNommeIntrouvable → null), le détecteur de la demande reçue se retire, et tcDeplacementLocal le déplace au vendredi 23',
      ctx.tcRdvNommeIntrouvable('Repousse Hugo à la semaine prochaine', new DateFixe(), ctx.events, 'user') === null && D('Repousse Hugo à la semaine prochaine', RC.R1) === null
      && JSON.stringify((ctx.tcDeplacementLocal('Repousse Hugo à la semaine prochaine', new DateFixe()) || {}).liste || []).indexOf('"date":"' + iso(8) + '"') > -1,
      ctx.tcRdvNommeIntrouvable('Repousse Hugo à la semaine prochaine', new DateFixe(), ctx.events, 'user') + ' | ' + JSON.stringify(ctx.tcDeplacementLocal('Repousse Hugo à la semaine prochaine', new DateFixe())));
    { const d = D('Plutôt par téléphone avec Hugo vendredi 11h', RC.R1); await essai('Plutôt par téléphone avec Hugo vendredi 11h', RC.R1);
      verifie('« Plutôt par téléphone avec Hugo vendredi 11h » → le Café existant passe par téléphone et à 11h (déplacement, question « prévenir ? »), rien n’est créé ni proposé', !!d && d.mode === 'modifier' && d.type === 'telephone' && ctx.events.find((e) => e.id === 'cafe').type === 'telephone' && envois.length === 0 && /^Je déplace ton rendez-vous « Café » avec Hugo\.\n/.test(dernier().content) && ctx.events.length === 4, JSON.stringify(d) + ' | ' + dernier().content); }
    vm.runInContext('_tcDeplacementEnAttente = null', ctx);
    ctx.events = agenda().concat([ev('cafe', 'Café', 1, 9, 0, 10, 0, { contact: 'h' })]);
    await essai('Plutôt en visio avec Hugo', RC.R1);
    verifie('« Plutôt en visio avec Hugo » (sans moment) → « D’accord : « Café » (vendredi 16 9h à 10h) passe en visio. Rien d’autre ne change. »', dernier().content === 'D’accord : « Café » (' + iso(1) + ' 09h à 10h) passe en visio. Rien d’autre ne change.' && ctx.events.find((e) => e.id === 'cafe').type === 'visio', dernier().content);
    ctx.events = agenda();
    // 6. « ok » quand une invitation attend.
    poser(RC.R2); ctx.charlyIA.history = [];
    verifie('tcDetecterAccordConvocation : « ok », « je viens », « Je viens mais j’arriverai à 10h15 » (retard 10h15) avec l’invitation R2 ; rien avec R1 (pas d’invitation), rien après une question précise de Charly, rien pour « ok hugo mer 15h »',
      !!ctx.tcDetecterAccordConvocation('ok') && !!ctx.tcDetecterAccordConvocation('je viens') && (ctx.tcDetecterAccordConvocation('Je viens mais j’arriverai à 10h15') || {}).retard === '10h15'
      && (poser(RC.R1), ctx.tcDetecterAccordConvocation('ok') === null) && (poser(RC.R2), ctx.charlyIA.history = [{ role: 'assistant', content: 'Quel jour et à quelle heure, pour « Coach » ?' }], ctx.tcDetecterAccordConvocation('ok') === null)
      && (ctx.charlyIA.history = [], ctx.tcDetecterAccordConvocation('ok hugo mer 15h') === null), JSON.stringify(ctx.tcDetecterAccordConvocation('Je viens mais j’arriverai à 10h15')));
    poser(RC.R2); ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcGererAccordConvocation('ok', ctx.tcDetecterAccordConvocation('ok'));
    { const q = dernier().content; await ctx.tcRepondreRecue('oui');
      verifie('« ok » → « Tu as une invitation de Gaëlle Perrin : « Point projet », jeudi 10h-11h. Je réponds « présent » de ta part ? Réponds « oui » ou « non ». » ; « oui » → /convocations/repondre 990002 present et « C’est envoyé à Gaëlle Perrin : présent au « Point projet » (jeudi 10h-11h). »',
        q === 'Tu as une invitation de Gaëlle Perrin : « Point projet », jeudi 10h-11h. Je réponds « présent » de ta part ? Réponds « oui » ou « non ».' && envois.join() === '/convocations/repondre 990002 present' && dernier().content === 'C’est envoyé à Gaëlle Perrin : présent au « Point projet » (jeudi 10h-11h).', q + ' | ' + envois.join() + ' | ' + dernier().content); }
    ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcGererAccordConvocation('Je viens mais j’arriverai à 10h15', ctx.tcDetecterAccordConvocation('Je viens mais j’arriverai à 10h15'));
    { const q = dernier().content; await ctx.tcRepondreRecue('non');
      verifie('« Je viens mais j’arriverai à 10h15 » → la même question, avec l’arrivée à 10h15 à écrire dans la messagerie ; « non » → « D’accord, je ne réponds rien : tu pourras le faire dans la messagerie. », rien n’est parti', /\(pour ton arrivée à 10h15, tu le lui écriras dans la messagerie\) \? Réponds « oui » ou « non »\.$/.test(q) && envois.length === 0 && dernier().content === 'D’accord, je ne réponds rien : tu pourras le faire dans la messagerie.', q + ' | ' + dernier().content); }
    // 7. Sans demande en attente, Charly le dit ; avec, il nomme qui attend.
    const gerer = (p, t, rc) => { poser(rc); ctx.charlyIA.history = []; ctx.tcGererDemandeRecue(p, t); return dernier(); };
    verifie('cache vide : « Accepte la demande de Hugo » → « Tu n’as aucune demande en attente : rien à accepter, refuser ou bloquer pour le moment. » (réponse) ; « Hugo a répondu ? » → « Rien de nouveau dans la messagerie : aucune demande ni réponse en attente. » ; « Je serai présent au point projet » → aucune demande',
      gerer('Accepte la demande de Hugo', 'repondre', null).content === 'Tu n’as aucune demande en attente : rien à accepter, refuser ou bloquer pour le moment.' && dernier().nature === 'reponse' && !dernier()._proposition
      && gerer('Hugo a répondu ?', 'lire', null).content === 'Rien de nouveau dans la messagerie : aucune demande ni réponse en attente.' && dernier().nature === 'reponse'
      && gerer('Je serai présent au point projet', 'repondre', null).content === 'Tu n’as aucune demande en attente : rien à accepter, refuser ou bloquer pour le moment.', gerer('Hugo a répondu ?', 'lire', null).content);
    verifie('R3 (Hugo a répondu à MA demande, mission 60) : « Hugo a répondu ? » → sa réponse citée (réponse), plus jamais « Je t’y emmène ? » ; R5 : « Tu as 2 demandes de rendez-vous en attente : Hugo Besnard (en visio), Gaëlle Perrin (par téléphone). … » ; R2 : « Tu as une invitation de Gaëlle Perrin : « Point projet », jeudi 10h-11h. … »',
      /^Hugo Besnard t’a répondu : « Je te propose mardi à 16h, ça te va \? »\. Pour lui répondre, dis-moi/.test(gerer('Hugo a répondu ?', 'lire', RC.R3).content) && dernier().nature === 'reponse'
      && /^Tu as 2 demandes de rendez-vous en attente : Hugo Besnard \(en visio\), Gaëlle Perrin \(par téléphone\)\. Les demandes reçues se répondent/.test(gerer('Refuse tout', 'repondre', RC.R5).content)
      && /^Tu as une invitation de Gaëlle Perrin : « Point projet », jeudi 10h-11h\. Les demandes reçues et les réponses se lisent/.test(gerer('Gaëlle m’a invité à quoi ?', 'lire', RC.R2).content),
      gerer('Hugo a répondu ?', 'lire', RC.R3).content + ' | ' + gerer('Refuse tout', 'repondre', RC.R5).content + ' | ' + gerer('Gaëlle m’a invité à quoi ?', 'lire', RC.R2).content);
    poser(null); ctx.charlyIA.history = [];
    // 8. Le classement : « je suis triste », « Je dois annuler ? », « non pas ça » sur une carte.
    verifie('« je suis triste », « je suis fatigué », « ça va pas » → social (réponse sans question) : « Je suis désolé que ça n’aille pas. Je ne suis qu’un agenda, mais je suis là : … » ; « je suis en retard » reste un retard',
      ['je suis triste', 'je suis fatigué', 'ça va pas', 'Je suis triste aujourd’hui'].every((p) => classer(p).classe === 'social' && classer(p).nature === 'reponse' && /^Je suis désolé que ça n’aille pas\./.test(classer(p).question) && classer(p).question.indexOf('?') < 0) && classer('je suis en retard').classe !== 'social',
      ['je suis triste', 'je suis fatigué', 'ça va pas', 'Je suis triste aujourd’hui', 'je suis en retard'].map((p) => classer(p).classe).join(' '));
    verifie('« Je dois annuler ? », « Faut-il décaler ? », « est-ce que je dois tout annuler ? » → « Ça, c’est toi qui le sais : je ne connais pas la raison. Si tu veux annuler ou décaler un rendez-vous, dis-moi lequel. » (réponse, rien d’armé) ; « Je dois annuler le dentiste » (sans ?) garde son chemin',
      ['Je dois annuler ?', 'Faut-il décaler ?', 'est-ce que je dois tout annuler ?'].every((p) => classer(p).classe === 'conseil' && classer(p).nature === 'reponse' && classer(p).question === 'Ça, c’est toi qui le sais : je ne connais pas la raison. Si tu veux annuler ou décaler un rendez-vous, dis-moi lequel.') && classer('Je dois annuler le dentiste').classe !== 'conseil',
      ['Je dois annuler ?', 'Faut-il décaler ?', 'est-ce que je dois tout annuler ?', 'Je dois annuler le dentiste'].map((p) => classer(p).classe).join(' '));
    verifie('tcQuestionApresRefusCarte : « non pas ça », « pas celui-là », « c’est pas ça » → « D’accord, je n’ajoute rien. Qu’est-ce que tu voulais ? » ; « non », « non merci », « laisse tomber » → rien (la carte système d’avant)',
      ['non pas ça', 'pas celui-là', 'c’est pas ça', 'Non, pas ça !'].every((p) => ctx.tcQuestionApresRefusCarte(p) === 'D’accord, je n’ajoute rien. Qu’est-ce que tu voulais ?') && ['non', 'non merci', 'laisse tomber', 'non non'].every((p) => ctx.tcQuestionApresRefusCarte(p) === null),
      ['non pas ça', 'pas celui-là', 'c’est pas ça', 'Non, pas ça !', 'non', 'non merci', 'laisse tomber'].map((p) => ctx.tcQuestionApresRefusCarte(p)).join(' | '));
    // 9. « Ajoute dentiste mardi 9h » avec un Dentiste déjà là ; « cette semaine » un dimanche ; deux noms = groupe.
    verifie('« Ajoute dentiste mardi 9h » (Dentiste déjà vendredi) → la carte Dentiste mardi 20 09:00-10:00 ; « crée coach lundi 9h » aussi ; « mets le dentiste à jeudi 10h » reste un déplacement (rien en local)',
      /\[AGENDA\]\n2026-10-20 \| 09:00-10:00 \| Dentiste \| rdv/.test(ctx.tcCreationLocale('Ajoute dentiste mardi 9h', new DateFixe())) && /2026-10-19 \| 09:00-10:00 \| Coach/.test(ctx.tcCreationLocale('crée coach lundi 9h', new DateFixe())) && ctx.tcCreationLocale('mets le dentiste à jeudi 10h', new DateFixe()) === '',
      ctx.tcCreationLocale('Ajoute dentiste mardi 9h', new DateFixe()));
    { const DIM = new Date(2026, 9, 25, 8, 40, 0);
      class DateDimanche extends Date { constructor(...a) { if (a.length) super(...a); else super(DIM.getTime()); } static now() { return DIM.getTime(); } }
      ctx.Date = DateDimanche;
      const s = ctx.tcPeriodeAgenda('cette semaine'), p = ctx.tcPeriodeAgenda('la semaine prochaine');
      ctx.Date = DateFixe;
      verifie('un dimanche (25 octobre), « cette semaine » = du lundi 26 au dimanche 1er novembre (plus le seul dimanche), et le libellé dit les dates (« cette semaine (du lundi 26 octobre au dimanche 1er novembre) », chef 58 bis) ; « la semaine prochaine » inchangée (lundi 26 au dimanche 1er)', s && iso2(s.debut) === '2026-10-26' && iso2(s.fin) === '2026-11-01' && s.label === 'cette semaine (du lundi 26 octobre au dimanche 1er novembre)' && p && iso2(p.debut) === '2026-10-26' && iso2(p.fin) === '2026-11-01', JSON.stringify([s, p])); }
    verifie('« Mets Hugo et Gaëlle ensemble jeudi 10h » → un rendez-vous à plusieurs (tcDetecterRdvGroupe : 2 contacts) ; « Trouve un créneau pour Hugo cette semaine » sans demande en attente reste le chemin d’avant (groupe à un)', (ctx.tcDetecterRdvGroupe('Mets Hugo et Gaëlle ensemble jeudi 10h') || {}).contacts && ctx.tcDetecterRdvGroupe('Mets Hugo et Gaëlle ensemble jeudi 10h').contacts.length === 2 && !!ctx.tcDetecterRdvGroupe('Trouve un créneau pour Hugo cette semaine'), JSON.stringify(ctx.tcDetecterRdvGroupe('Mets Hugo et Gaëlle ensemble jeudi 10h')));
    verifie('charlySendMessage : le créneau pour une demande reçue et l’accord sur une invitation sont lus avant la réponse « messagerie » ; « Je lui propose ? » avec les attentes (après « J’envoie ? ») ; « non pas ça » sur une carte ; la création locale ne garde plus le même titre après « ajoute » ; dimanche ; contact du rendez-vous introuvable',
      csm.indexOf('tcDetecterCreneauPourRecue(text)') > -1 && csm.indexOf('tcDetecterCreneauPourRecue(text)') < csm.indexOf('tcDetecterAccordConvocation(text)') && csm.indexOf('tcDetecterAccordConvocation(text)') < csm.indexOf('tcDetecterDemandeRecue(text)')
      && csm.indexOf('await tcRepondreRecue(text)') > csm.indexOf('await tcRepondreEnvoi(text)') && csm.indexOf('await tcRepondreRecue(text)') < csm.indexOf('tcQuestionTypeEnAttente()') && csm.indexOf('tcQuestionApresRefusCarte(text)') > -1
      && (extraire('tcCreationLocale') || '').indexOf('const verbeCreation = ') > -1 && (extraire('tcPeriodeAgenda') || '').indexOf('indexSemaineLundi(debutJour) === 6') > -1 && (extraire('tcRdvNommeIntrouvable') || '').indexOf('cRdv.name') > -1 && (extraire('tcRdvViseIntrouvable') || '').indexOf('cRdv.name') > -1);
    // 10. Deuxième passage (examinateur) : « oui mais », « non, plutôt », un mois n'est pas un prénom, « ok » sans rapport, jour ou heure seuls, deux moments, « mets » sur un rendez-vous existant.
    ctx.events = agenda(); ctx.charlyIA.history = []; envois.length = 0;
    await essai('Trouve un créneau pour Hugo cette semaine', RC.R1);
    { await ctx.tcRepondreRecue('oui mais plutôt vendredi 15h');
      const r1 = envois.join() + ' | ' + dernier().content;
      await essai('Trouve un créneau pour Hugo cette semaine', RC.R1);
      const r2 = await ctx.tcRepondreRecue('ok mais pas cette semaine'); const q2 = dernier().content; const n2 = envois.length; const encore = ctx.tcRecueEnAttente() !== null;
      await essai('Trouve un créneau pour Hugo cette semaine', RC.R1);
      await ctx.tcRepondreRecue('non, plutôt jeudi 15h'); const r3 = dernier().content; await ctx.tcRepondreRecue('oui'); const e3 = envois.join();
      verifie('(2e passage) « oui mais plutôt vendredi 15h » → le créneau d’origine ne part pas, vendredi 15h chevauche le Dentiste → la question du conflit ; « ok mais pas cette semaine » → « D’accord, pas celui-là. Quel jour et quelle heure pour Hugo ? » (rien n’est parti, la question reste) ; « non, plutôt jeudi 15h » → la relecture du nouveau créneau, « oui » → il part (jeudi 15 15:00)',
        /tu as déjà « Dentiste » \(15h à 16h\)/.test(r1) && r1.indexOf('/rdv/proposer-creneau') < 0 && r2 === true && q2 === 'D’accord, pas celui-là. Quel jour et quelle heure pour Hugo ?' && n2 === 0 && encore && r3 === 'Je propose ' + iso(0) + ' à 15h à Hugo (en personne) ? Réponds « oui » ou « non ».' && e3 === '/rdv/proposer-creneau 990001 ' + iso(0) + ' 15:00 60 physique', r1 + ' || ' + q2 + ' || ' + r3 + ' || ' + e3); }
    { ctx.charlyIA.history = []; envois.length = 0; poser(RC.R1);
      await ctx.tcGererCreneauPourRecue('Trouve un créneau pour Hugo cette semaine', ctx.tcDetecterCreneauPourRecue('Trouve un créneau pour Hugo cette semaine'));
      await ctx.tcRepondreRecue('jeudi 15h'); const q = dernier().content; await ctx.tcRepondreRecue('oui');
      verifie('(2e passage) « jeudi 15h » seul après « Je lui propose ? » → la relecture, puis « oui » → le nouveau créneau part pour Hugo', q === 'Je propose ' + iso(0) + ' à 15h à Hugo (en personne) ? Réponds « oui » ou « non ».' && envois.join() === '/rdv/proposer-creneau 990001 ' + iso(0) + ' 15:00 60 physique', q + ' | ' + envois.join()); }
    { const RM = [{ reference: 'MD1', with: 'Marc Dupont', thread: [{ from: 'them', texte: 'Marc Dupont te demande un rendez-vous (en personne).', genre: 'demande_rdv', rdv: 990009, type: 'physique', traite: false }] }];
      verifie('(2e passage) avec une demande de Marc : « Cale un rendez-vous le 3 mars à 10h », « rdv le 3 mars 10h », « mardi 10h pour mars » ne visent pas Marc (un mois n’est pas un prénom à une lettre près) ; « Cale Marc le 3 mars à 10h » oui',
        D('Cale un rendez-vous le 3 mars à 10h', RM) === null && D('rdv le 3 mars 10h', RM) === null && D('mardi 10h pour mars', RM) === null && ((D('Cale Marc le 3 mars à 10h', RM) || {}).recue || {}).nom === 'Marc Dupont',
        JSON.stringify([D('Cale un rendez-vous le 3 mars à 10h', RM), D('Cale Marc le 3 mars à 10h', RM)])); }
    poser(RC.R2);
    verifie('(2e passage) une invitation attend : « ok merci » après « C’est fait : Dentiste… », « parfait » après « C’est noté. », « oui » après « 😄 Je peux t’aider pour un rendez-vous ? » → rien ; « ok » après « Tu as une invitation de Gaëlle Perrin … » ou sans aucun échange → oui ; « je viens » après « C’est fait » → oui (large)',
      (ctx.charlyIA.history = [{ role: 'user', content: 'rdv dentiste mardi 9h' }, { role: 'assistant', content: 'C’est fait : Dentiste mardi 20 à 9h est dans ton agenda.' }], ctx.tcDetecterAccordConvocation('ok merci') === null && ctx.tcDetecterAccordConvocation('parfait') === null && !!ctx.tcDetecterAccordConvocation('je viens'))
      && (ctx.charlyIA.history = [{ role: 'assistant', content: '😄 Je peux t’aider pour un rendez-vous ?' }], ctx.tcDetecterAccordConvocation('oui') === null)
      && (ctx.charlyIA.history = [{ role: 'assistant', content: 'Tu as une invitation de Gaëlle Perrin : « Point projet », jeudi 10h-11h. Les demandes reçues se répondent dans la messagerie.' }], !!ctx.tcDetecterAccordConvocation('ok'))
      && (ctx.charlyIA.history = [], !!ctx.tcDetecterAccordConvocation('ok')));
    { ctx.charlyIA.history = []; envois.length = 0;
      await ctx.tcGererAccordConvocation('ok', ctx.tcDetecterAccordConvocation('ok'));
      await ctx.tcRepondreRecue('absent');
      verifie('(2e passage) « absent » après « Je réponds présent ? » → la réponse part : /convocations/repondre 990002 absent, « C’est envoyé à Gaëlle Perrin : absent au « Point projet » (jeudi 10h-11h). »', envois.join() === '/convocations/repondre 990002 absent' && dernier().content === 'C’est envoyé à Gaëlle Perrin : absent au « Point projet » (jeudi 10h-11h).', envois.join() + ' | ' + dernier().content);
      ctx.charlyIA.history = []; envois.length = 0;
      await ctx.tcGererAccordConvocation('ok', ctx.tcDetecterAccordConvocation('ok'));
      const r = await ctx.tcRepondreRecue('oui mais je serai en retard');
      verifie('(2e passage) « oui mais je serai en retard » après « Je réponds présent ? » → pas un oui net : rien ne part, la phrase suit son chemin', r === false && envois.length === 0, envois.join()); }
    ctx.events = agenda().concat([ev('cafe', 'Café', 1, 9, 0, 10, 0, { contact: 'h' })]); ctx.charlyIA.history = []; envois.length = 0;
    { const d1 = D('Plutôt par téléphone avec Hugo lundi', RC.R1); await essai('Plutôt par téléphone avec Hugo lundi', RC.R1); const m1 = dernier().content; const e1 = ctx.events.find((e) => e.id === 'cafe');
      vm.runInContext('_tcDeplacementEnAttente = null', ctx); ctx.events = agenda().concat([ev('cafe', 'Café', 1, 9, 0, 10, 0, { contact: 'h' })]);
      const d2 = D('Plutôt par téléphone avec Hugo à 18h', RC.R1); await essai('Plutôt par téléphone avec Hugo à 18h', RC.R1); const m2 = dernier().content;
      vm.runInContext('_tcDeplacementEnAttente = null', ctx);
      verifie('(2e passage) « Plutôt par téléphone avec Hugo lundi » → le Café passe par téléphone ET lundi 19 à la même heure (9h, créneaux proposés à Hugo, mission 73) ; « … à 18h » → le même jour (vendredi 16) à 18h ; jamais « rien d’autre ne change »',
        !!d1 && d1.mode === 'modifier' && e1.type === 'telephone' && /^Je déplace ton rendez-vous « Café » avec Hugo\.\n/.test(m1) && /2026-10-19|lundi 19/i.test(m1) && /09h|9h/.test(m1) && m1.indexOf('rien d’autre ne change') < 0
        && !!d2 && d2.mode === 'modifier' && /^Je déplace ton rendez-vous « Café » avec Hugo\.\n/.test(m2) && /18h/.test(m2) && /2026-10-16|vendredi 16/i.test(m2) && m2.indexOf('rien d’autre ne change') < 0, m1 + ' || ' + m2); }
    ctx.events = agenda(); envois.length = 0;
    { await essai('Fixe Hugo vendredi 9h et samedi 10h', RC.R1);
      const q = dernier().content, n = envois.length;
      await ctx.tcRepondreRecue('oui'); const q2 = dernier().content;
      await ctx.tcRepondreRecue('samedi 10h'); const q3 = dernier().content; await ctx.tcRepondreRecue('oui');
      verifie('(2e passage) « Fixe Hugo vendredi 9h et samedi 10h » → « Tu me donnes deux moments pour Hugo : lequel je lui propose ? Dis-moi le jour et l’heure. », rien ne part ; « oui » → « Lequel ? … » ; « samedi 10h » → la relecture, « oui » → la proposition part (samedi 17 10:00)',
        q === 'Tu me donnes deux moments pour Hugo : lequel je lui propose ? Dis-moi le jour et l’heure.' && n === 0 && q2 === 'Lequel ? Donne-moi le jour et l’heure pour Hugo.' && q3 === 'Je propose ' + iso(2) + ' à 10h à Hugo (en personne) ? Réponds « oui » ou « non ».' && envois.join() === '/rdv/proposer-creneau 990001 ' + iso(2) + ' 10:00 60 physique', q + ' || ' + q2 + ' || ' + q3 + ' || ' + envois.join()); }
    ctx.events = agenda().concat([ev('cafe', 'Café Hugo', 2, 10, 0, 11, 0)]);
    verifie('(2e passage) « Mets Hugo vendredi 9h », « Bouge Hugo à vendredi 9h », « Change Hugo pour vendredi 9h » quand « Café Hugo » existe samedi → rien ne part (le déplacement local garde la main) ; sans rendez-vous avec Hugo, « Mets Hugo vendredi 9h » reste une proposition',
      D('Mets Hugo vendredi 9h', RC.R1) === null && D('Bouge Hugo à vendredi 9h', RC.R1) === null && D('Change Hugo pour vendredi 9h', RC.R1) === null && (ctx.events = agenda(), !!D('Mets Hugo vendredi 9h', RC.R1)), JSON.stringify(D('Mets Hugo vendredi 9h', RC.R1)));
    // 11. Troisième passage (examinateur) : le créneau refusé ne part plus sur « ok » ; « non » en dernier mot rend la main.
    ctx.events = agenda(); envois.length = 0;
    await essai('Trouve un créneau pour Hugo cette semaine', RC.R1);
    { await ctx.tcRepondreRecue('ok mais pas cette semaine'); const r = await ctx.tcRepondreRecue('ok'); const q = dernier().content; const n = envois.length;
      await ctx.tcRepondreRecue('lundi 10h'); const q4 = dernier().content; await ctx.tcRepondreRecue('oui');
      verifie('(3e passage) « ok mais pas cette semaine » puis « ok » → « Lequel ? Donne-moi le jour et l’heure pour Hugo. », le créneau refusé (jeudi 10h) ne part pas ; « lundi 10h » ensuite → la relecture, « oui » → part (lundi 19 10:00)',
        r === true && q === 'Lequel ? Donne-moi le jour et l’heure pour Hugo.' && n === 0 && q4 === 'Je propose ' + iso(4) + ' à 10h à Hugo (en personne) ? Réponds « oui » ou « non ».' && envois.join() === '/rdv/proposer-creneau 990001 ' + iso(4) + ' 10:00 60 physique', q + ' | ' + q4 + ' | ' + envois.join()); }
    await essai('Trouve un créneau pour Hugo cette semaine', RC.R1);
    { await ctx.tcRepondreRecue('non pas ce jour-là'); const r = await ctx.tcRepondreRecue('oui');
      verifie('(3e passage) « non pas ce jour-là » puis « oui » → « Lequel ? … », rien ne part', r === true && envois.length === 0 && dernier().content === 'Lequel ? Donne-moi le jour et l’heure pour Hugo.', dernier().content + ' | ' + envois.join()); }
    verifie('(3e passage) « Fixe Hugo vendredi 9h non », « Hugo vendredi 9h non merci » rendent la main (null) ; « Fixe Hugo vendredi 9h » reste compris', D('Fixe Hugo vendredi 9h non', RC.R1) === null && D('Hugo vendredi 9h non merci', RC.R1) === null && !!D('Fixe Hugo vendredi 9h', RC.R1), JSON.stringify(D('Fixe Hugo vendredi 9h non', RC.R1)));
    ctx.events = agenda(); ctx.charlyIA.history = []; poser(null);
    verifie('pas de tiret long ni d assertion arrière dans le bloc 58', bloc.indexOf('tcDetecterCreneauPourRecue') > -1 && !/\(\?<[=!]/.test(bloc) && bloc.indexOf('—') < 0);
  }

  titre('16. Mission 59 : un message à envoyer sans son texte (« tu peux envoyer un message à ma mère ? »), jamais « pas encore » ; « Cv » n’abandonne rien');
  ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', phone: '06', referenceCompte: 'R3' },
    { id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', phone: '06', referenceCompte: 'GP1' }, { id: 'm', name: 'Marie Dupont', phone: '06', categories: ['famille'] }];
  ctx.events = agenda(); ctx.charlyIA.history = []; ctx.userAccount = { firstname: 'Inès' }; ctx.localStorage = { getItem: () => null, setItem() {} };
  { const D = (p) => ctx.tcDetecterMessageSansTexte(p);
    const nom = (p) => { const d = D(p); return d ? (d.contact ? d.contact.name : (d.candidats && d.candidats.length ? 'candidats:' + d.candidats.map((c) => c.name).join('+') : 'inconnu:' + (d.lien || d.nom))) : 'null'; };
    verifie('« Tu peux envoyer un message à ma mère qui se trouve dans ma messagerie via ma messagerie sécurisée TimeCool ? » → Marie Dupont proposée (seule fiche Famille, à confirmer) ; « envoie un message à ma mère », « écris à maman », « tu peux écrire à ma mère stp ? », « j’aimerais envoyer un mot à ma mère par la messagerie » aussi',
      ['Tu peux envoyer un message à ma mère qui se trouve dans ma messagerie via ma messagerie sécurisée TimeCool ?', 'envoie un message à ma mère', 'écris à maman', 'tu peux écrire à ma mère stp ?', 'j’aimerais envoyer un mot à ma mère par la messagerie'].every((p) => nom(p) === 'candidats:Marie Dupont' && D(p).parCategorie === true && D(p).lien === 'ta mère'),
      ['Tu peux envoyer un message à ma mère qui se trouve dans ma messagerie via ma messagerie sécurisée TimeCool ?', 'envoie un message à ma mère', 'écris à maman', 'tu peux écrire à ma mère stp ?', 'j’aimerais envoyer un mot à ma mère par la messagerie'].map(nom).join(' | '));
    verifie('« écris à Paul », « envoie un sms à Hugo », « tu peux envoyer un message à Gaëlle ? », « dis quelque chose à Paul », « préviens Hugo » → le contact ; « envoie un message à Dupont » → deux candidats (Marc, Marie) ; « écris à Lucie » (pas de fiche) → inconnu ; « écris à mon père » (aucune fiche père, Marie seule Famille) → Marie proposée',
      nom('écris à Paul') === 'Paul Martin' && nom('envoie un sms à Hugo') === 'Hugo Besnard' && nom('tu peux envoyer un message à Gaëlle ?') === 'Gaëlle Perrin' && nom('dis quelque chose à Paul') === 'Paul Martin' && nom('préviens Hugo') === 'Hugo Besnard'
      && nom('envoie un message à Dupont') === 'candidats:Marc Dupont+Marie Dupont' && nom('écris à Lucie') === 'inconnu:lucie' && nom('écris à mon père') === 'candidats:Marie Dupont' && D('écris à mon père').parCategorie === true,
      ['écris à Paul', 'envoie un sms à Hugo', 'tu peux envoyer un message à Gaëlle ?', 'dis quelque chose à Paul', 'préviens Hugo', 'envoie un message à Dupont', 'écris à Lucie', 'écris à mon père'].map(nom).join(' | '));
    verifie('rien pour un message qui a déjà son texte ou pour autre chose : « dis à Paul que j’arrive », « envoie à Hugo que je suis en retard », « préviens Marc que j’annule », « demande à Hugo s’il est libre », « envoie une invitation à Hugo pour dîner samedi 20h », « mets Paul de côté », « rdv dentiste mardi 9h », « tu peux envoyer des emails ? », « écris-moi un poème », « Cv »',
      ['dis à Paul que j’arrive', 'envoie à Hugo que je suis en retard', 'préviens Marc que j’annule', 'demande à Hugo s’il est libre', 'envoie une invitation à Hugo pour dîner samedi 20h', 'mets Paul de côté', 'rdv dentiste mardi 9h', 'tu peux envoyer des emails ?', 'écris-moi un poème', 'Cv', 'envoie le dossier à la compta', 'passe le bonjour à Paul'].every((p) => D(p) === null),
      ['dis à Paul que j’arrive', 'envoie à Hugo que je suis en retard', 'préviens Marc que j’annule', 'demande à Hugo s’il est libre', 'envoie une invitation à Hugo pour dîner samedi 20h', 'mets Paul de côté', 'rdv dentiste mardi 9h', 'tu peux envoyer des emails ?', 'écris-moi un poème', 'Cv', 'envoie le dossier à la compta', 'passe le bonjour à Paul'].map(nom).join(' | '));
    verifie('la prévenance (mission 55) ne prend ni « Tu peux envoyer un message à ma mère … ? » ni « écris à Paul » (pas de texte) : c’est ce détecteur qui répond ; elle garde « dis à Paul que j’arrive »', ctx.tcDetecterPrevenance('Tu peux envoyer un message à ma mère qui se trouve dans ma messagerie via ma messagerie sécurisée TimeCool ?') === null && ctx.tcDetecterPrevenance('écris à Paul') === null && !!ctx.tcDetecterPrevenance('dis à Paul que j’arrive'), JSON.stringify(ctx.tcDetecterPrevenance('écris à Paul')));
    const dernier = () => ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {};
    const envois = []; ctx.tcTransmettrePrevenance = async (c, t) => { envois.push(c.name + ' : ' + t); return 'timecool'; }; ctx.tcDirePrevenance = () => {};
    ctx.charlyIA.history = [];
    await ctx.tcGererMessageSansTexte('Tu peux envoyer un message à ma mère via ma messagerie sécurisée TimeCool ?', D('Tu peux envoyer un message à ma mère via ma messagerie sécurisée TimeCool ?'));
    { const q0 = dernier().content;
      const r0 = await ctx.tcRepondreMessageSansTexte('oui'); const q1 = dernier().content;
      const r = await ctx.tcRepondreMessageSansTexte('je passe te voir dimanche midi'); const q2 = dernier().content;
      const r2 = await ctx.tcRepondreEnvoi('oui');
      verifie('→ « C’est qui, ta mère : Marie Dupont ? Réponds « oui », ou donne-moi son nom. » ; « oui » → « Que veux-tu dire à Marie ? Je te relis le message avant de l’envoyer. » ; « je passe te voir dimanche midi » → « Je propose d’envoyer à Marie Dupont : « Bonjour Marie, Inès me demande de te dire : je passe te voir dimanche midi. ». J’envoie ? … » ; « oui » → envoyé par la messagerie',
        q0 === 'C’est qui, ta mère : Marie Dupont ? Réponds « oui », ou donne-moi son nom.' && r0 === true && q1 === 'Que veux-tu dire à Marie ? Je te relis le message avant de l’envoyer.' && r === true && q2 === 'Je propose d’envoyer à Marie Dupont : « Bonjour Marie, Inès me demande de te dire : je passe te voir dimanche midi. ». J’envoie ? Réponds « oui » ou « non ».' && r2 === true && envois.join() === 'Marie Dupont : Bonjour Marie, Inès me demande de te dire : je passe te voir dimanche midi.', q0 + ' || ' + q1 + ' || ' + q2 + ' || ' + envois.join()); }
    ctx.contactsList.push({ id: 'mm', name: 'Maman', phone: '06' }); ctx.charlyIA.history = [];
    await ctx.tcGererMessageSansTexte('écris à ma mère', D('écris à ma mère'));
    verifie('avec une fiche nommée « Maman » : « écris à ma mère » → directement « Que veux-tu dire à Maman (Maman, ta mère) ? … » (la fiche porte le nom, pas besoin de confirmer)', dernier().content === 'Que veux-tu dire à Maman (Maman, ta mère) ? Je te relis le message avant de l’envoyer.', dernier().content);
    ctx.contactsList = ctx.contactsList.filter((c) => c.id !== 'mm');
    ctx.charlyIA.history = []; envois.length = 0;
    await ctx.tcGererMessageSansTexte('envoie un message à Dupont', D('envoie un message à Dupont'));
    { const q1 = dernier().content; await ctx.tcRepondreMessageSansTexte('Marie'); const q2 = dernier().content; await ctx.tcRepondreMessageSansTexte('non');
      verifie('« envoie un message à Dupont » → « Lequel : Marc Dupont ou Marie Dupont ? » ; « Marie » → « Que veux-tu dire à Marie ? … » ; « non » → « D’accord, je n’envoie rien. »', q1 === 'Lequel : Marc Dupont ou Marie Dupont ?' && q2 === 'Que veux-tu dire à Marie ? Je te relis le message avant de l’envoyer.' && dernier().content === 'D’accord, je n’envoie rien.' && envois.length === 0, q1 + ' || ' + q2 + ' || ' + dernier().content); }
    ctx.charlyIA.history = [];
    await ctx.tcGererMessageSansTexte('écris à Lucie', D('écris à Lucie'));
    { const q1 = dernier().content; const r = await ctx.tcRepondreMessageSansTexte('Paul'); const q2 = dernier().content;
      verifie('« écris à Lucie » (pas de fiche) → « Je ne trouve pas « lucie » dans tes contacts : vérifie le nom, ou ajoute la fiche. » ; « Paul » ensuite → « Que veux-tu dire à Paul ? … »', q1 === 'Je ne trouve pas « lucie » dans tes contacts : vérifie le nom, ou ajoute la fiche.' && r === true && q2 === 'Que veux-tu dire à Paul ? Je te relis le message avant de l’envoyer.', q1 + ' || ' + q2); }
    ctx.charlyIA.history = [];
    await ctx.tcGererMessageSansTexte('écris à Paul', D('écris à Paul'));
    { const r = await ctx.tcRepondreMessageSansTexte('non c’est Hugo'); const q = dernier().content;
      verifie('« non c’est Hugo » après « Que veux-tu dire à Paul ? » → le contact change : « Que veux-tu dire à Hugo ? … »', r === true && q === 'Que veux-tu dire à Hugo ? Je te relis le message avant de l’envoyer.', q); }
    ctx.contactsList = ctx.contactsList.filter((c) => c.id !== 'm'); ctx.charlyIA.history = [];
    await ctx.tcGererMessageSansTexte('envoie un message à ma mère', D('envoie un message à ma mère'));
    verifie('sans fiche Famille : « Je ne trouve pas ta mère dans tes contacts : dis-moi son nom, ou classe sa fiche dans « Ma famille ». »', dernier().content === 'Je ne trouve pas ta mère dans tes contacts : dis-moi son nom, ou classe sa fiche dans « Ma famille ».', dernier().content);
    ctx.charlyIA.history = [];
    verifie('la réponse figée aux mots « message », « sms » : « Oui, par la messagerie TimeCool : dis-moi à qui et quoi … » ; « tu peux envoyer » n’est plus un e-mail ; WhatsApp reste « pas encore »', csm.indexOf("keys: ['sms','texto','message','envoyer un message','envoie un sms','envoie un texto'],\n      reply: 'Oui, par la messagerie TimeCool : dis-moi à qui et quoi") > -1 && csm.indexOf("'tu peux envoyer'") < 0 && csm.indexOf("keys: ['whatsapp'],") > -1);
    verifie('charlySendMessage : le message sans texte est lu avant la demande reçue et le classement ; sa réponse avec les attentes après « Je lui propose ? » ; « J’ai laissé tomber la proposition précédente » seulement si le classement dit « claire »', csm.indexOf('tcDetecterMessageSansTexte(text)') > -1 && csm.indexOf('tcDetecterMessageSansTexte(text)') < csm.indexOf('tcDetecterDemandeRecue(text)') && csm.indexOf('await tcRepondreMessageSansTexte(text, texteTape)') > csm.indexOf('await tcRepondreRecue(text)') && csm.indexOf("const _pasUneDemande = reponse === null && ((typeof tcClasserMessage === 'function' && tcClasserMessage(text, charlyIA.history).classe !== 'claire')\n        || (typeof tcQuestionSurLaCarte163 === 'function' && tcQuestionSurLaCarte163(text, ") > -1 && csm.indexOf("   // mission 163 ter (#194)\n      if (!_pasUneDemande) {\n      if (reponse === null && tcEstUneNouvelleDemande(text)) {") > -1);
    verifie('« Cv », « ok merci », « Cv bien ou quoi ? » ne sont pas « claire » (rien à abandonner) ; « annule le kiné de jeudi » l’est', classer('Cv').classe !== 'claire' && classer('ok merci').classe !== 'claire' && classer('Cv bien ou quoi ?').classe !== 'claire' && classer('annule le kiné de jeudi').classe === 'claire', [classer('Cv').classe, classer('ok merci').classe, classer('Cv bien ou quoi ?').classe].join(' '));
    // 2e passage (examinateur) : l'ordre avec le retard d'un autre, un texte sans « que », le lien deviné par la catégorie, l'étape « texte ».
    ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', phone: '06', referenceCompte: 'R3' },
      { id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', phone: '06', referenceCompte: 'GP1' }, { id: 'm', name: 'Marie Dupont', phone: '06', categories: ['famille'] }, { id: 'b', name: 'Bruno Lemaire', phone: '06', blocked: true }];
    ctx.charlyIA.history = [{ role: 'user', content: 'Marc est en retard' }, { role: 'assistant', content: 'Marc Dupont est en retard : je décale ton rendez-vous avec lui, ou je préviens quelqu’un ?', nature: 'question', _classement: 'retard_autre' }];
    verifie('(2e passage) après « Marc est en retard → … je préviens quelqu’un ? » (retard_autre), « préviens Sophie », « écris à Sophie », « dis à Sophie » ne sont pas pris (la mission 51 répond) ; sans ce fil, « écris à Sophie » l’est',
      D('préviens Sophie') === null && D('écris à Sophie') === null && D('dis à Sophie') === null && (ctx.charlyIA.history = [], nom('écris à Sophie') === 'Sophie Anceau'), nom('écris à Sophie'));
    verifie('(2e passage) un texte présent sans « que », ou autre chose avec la fiche : « préviens Hugo de mon retard », « préviens Hugo du retard », « préviens Paul de mon arrivée », « dis à Paul bonjour », « dis à Paul bon anniversaire », « écris à Paul : j’arrive », « dis à Paul : à demain », « envoie un message à Paul demain », « préviens Hugo demain », « dis à Hugo ok », « envoie un message à Paul pour le rdv », « dis à Paul de venir », « écris à Paul et Hugo » → null, jamais « je ne trouve pas »',
      ['préviens Hugo de mon retard', 'préviens Hugo du retard', 'préviens Paul de mon arrivée', 'dis à Paul bonjour', 'dis à Paul bon anniversaire', 'écris à Paul : j’arrive', 'dis à Paul : à demain', 'envoie un message à Paul demain', 'préviens Hugo demain', 'dis à Hugo ok', 'envoie un message à Paul pour le rdv', 'dis à Paul de venir', 'écris à Paul et Hugo'].every((p) => D(p) === null),
      ['préviens Hugo de mon retard', 'préviens Hugo du retard', 'préviens Paul de mon arrivée', 'dis à Paul bonjour', 'dis à Paul bon anniversaire', 'écris à Paul : j’arrive', 'dis à Paul : à demain', 'envoie un message à Paul demain', 'préviens Hugo demain', 'dis à Hugo ok', 'envoie un message à Paul pour le rdv', 'dis à Paul de venir', 'écris à Paul et Hugo'].map(nom).join(' | '));
    verifie('(2e passage) « écris à Bruno » (fiche bloquée) → null ; « préviens Hugo de mon retard » reste un retard pour la prévenance', D('écris à Bruno') === null && !!ctx.tcDetecterPrevenance('préviens Hugo de mon retard') && ctx.tcDetecterPrevenance('préviens Hugo de mon retard').type === 'retard', nom('écris à Bruno'));
    ctx.charlyIA.history = [];
    await ctx.tcGererMessageSansTexte('écris à mon père', D('écris à mon père'));
    { const q1 = dernier().content; await ctx.tcRepondreMessageSansTexte('oui'); const q2 = dernier().content;
      verifie('(2e passage) « écris à mon père » (Marie seule fiche Famille, pas nommée ainsi) → « C’est qui, ton père : Marie Dupont ? Réponds « oui », ou donne-moi son nom. » ; « oui » → « Que veux-tu dire à Marie ? … » ; le lien n’est jamais collé sur la fiche', q1 === 'C’est qui, ton père : Marie Dupont ? Réponds « oui », ou donne-moi son nom.' && q2 === 'Que veux-tu dire à Marie ? Je te relis le message avant de l’envoyer.', q1 + ' || ' + q2); }
    ctx.charlyIA.history = [];
    await ctx.tcGererMessageSansTexte('écris à mon père', D('écris à mon père'));
    { await ctx.tcRepondreMessageSansTexte('Paul'); verifie('(2e passage) « Paul » sur « C’est qui, ton père : Marie Dupont ? » → Paul', dernier().content === 'Que veux-tu dire à Paul ? Je te relis le message avant de l’envoyer.', dernier().content); }
    const etapeTexte = async (reponse) => { ctx.charlyIA.history = []; envois.length = 0; await ctx.tcGererMessageSansTexte('écris à Paul', D('écris à Paul')); const r = await ctx.tcRepondreMessageSansTexte(reponse); return { r, d: dernier().content, encore: ctx.tcMessageSansTexteEnAttente() !== null }; };
    { const a1 = await etapeTexte('finalement non'), a2 = await etapeTexte('non finalement'), a3 = await etapeTexte('rien du tout'), a4 = await etapeTexte('annule'), a5 = await etapeTexte('laisse');
      verifie('(2e passage) étape « texte » : « finalement non », « non finalement », « rien du tout », « annule », « laisse » → « D’accord, je n’envoie rien. »', [a1, a2, a3, a4, a5].every((x) => x.r === true && x.d === 'D’accord, je n’envoie rien.' && !x.encore), [a1, a2, a3, a4, a5].map((x) => x.d).join(' | ')); }
    { const o1 = await etapeTexte('oui'), o2 = await etapeTexte('ok');
      verifie('(2e passage) « oui », « ok » seuls → « Dis-moi le texte du message pour Paul, je te le relis avant de l’envoyer. », la question reste', o1.r === true && o1.d === 'Dis-moi le texte du message pour Paul, je te le relis avant de l’envoyer.' && o1.encore && o2.d === o1.d && o2.encore, o1.d); }
    { const g1 = await etapeTexte('ajoute dentiste mardi 9h'), g2 = await etapeTexte('annule mon rdv de demain'), g3 = await etapeTexte('quand suis-je libre demain ?');
      verifie('(2e passage) une demande d’agenda (« ajoute dentiste mardi 9h », « annule mon rdv de demain », « quand suis-je libre demain ? ») → « D’accord, je laisse tomber le message pour Paul. Je passe à ta demande. » et la phrase suit son chemin (false), rien n’est relu', [g1, g2, g3].every((x) => x.r === false && x.d === 'D’accord, je laisse tomber le message pour Paul. Je passe à ta demande.' && !x.encore), [g1, g2, g3].map((x) => x.r + ':' + x.d).join(' | ')); }
    { const n1 = await etapeTexte('non, dis-lui que je serai en retard'), n2 = await etapeTexte('dis-lui que j’arrive à 15h'), n3 = await etapeTexte('je passe te voir dimanche midi');
      verifie('(2e passage) « non, dis-lui que je serai en retard » → le message « je serai en retard » (relu) ; « dis-lui que j’arrive à 15h » → « j’arrive à 15h » ; un texte simple reste tel quel', /« Bonjour Paul, Inès me demande de te dire : je serai en retard\. »/.test(n1.d) && /: j’arrive à 15h\. »/.test(n2.d) && /: je passe te voir dimanche midi\. »/.test(n3.d), n1.d + ' || ' + n2.d); }
    ctx.contactsList = ctx.contactsList.filter((c) => c.id !== 'b'); ctx.charlyIA.history = [];
    verifie('pas de tiret long ni d assertion arrière dans le bloc 59', bloc.indexOf('tcDetecterMessageSansTexte') > -1 && !/\(\?<[=!]/.test(bloc) && bloc.indexOf('—') < 0); }

  titre('17. Mission 60 : un réglage changé pour de vrai (jamais « c’est appliqué » sans rien faire), la réponse de Hugo à MA demande, le numéro d’un contact, « le dentiste de lundi » un lundi');
  {
    // Les réglages de la page (constantes et fonctions des Paramètres), sur une mémoire locale qu'on peut relire.
    ['TC_RAPPELS_KEY', 'TC_RAPPEL_DELAI_KEY', 'TC_SONNERIES_KEY', 'TC_RAPPEL_EMAIL_CLE'].forEach((c) => { const src = extraireConst(c); if (src) vm.runInContext(src, ctx); else { ko++; console.log('  KO  constante introuvable : ' + c); } });
    { const src = extraireConst('TC_DELAIS_RAPPEL', '\\];\\n'); if (src) vm.runInContext(src, ctx); else { ko++; console.log('  KO  constante introuvable : TC_DELAIS_RAPPEL'); } }
    ['tcRappelsActifs', 'tcSonneriesActives', 'tcDelaiRappel', 'tcDelaiRappelTexte', 'tcBasculerRappels', 'tcBasculerSonneries', 'tcRappelEmail', 'tcDefinirRappelEmail', 'tcResoudreContact', 'tcClasserContacts', 'tcDeplacementLocal']
      .forEach((n) => { const src = extraire(n); if (src) vm.runInContext(src, ctx); else { ko++; console.log('  KO  ' + n + ' introuvable'); } });
    const store = {};
    const remettre = () => { Object.keys(store).forEach((k) => delete store[k]); Object.assign(store, { tc_rappels_actifs: '1', tc_rappel_delai: '60', tc_sonneries: '1', timecool_language: 'fr', tc_theme: 'light' }); };
    ctx.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
    ctx.window = {}; ctx.tcProgrammerRappels = () => {}; ctx.renderSettings = () => {}; ctx.tcSyncTour = async () => {}; ctx.tcSyncBientot = () => {};
    ctx.applyTheme = (t) => { ctx.currentTheme = t; store.tc_theme = t; };
    ctx.currentTheme = 'light'; ctx.currentLanguage = 'fr';
    ctx.SUPPORTED_LANGUAGES = [{ code: 'fr', active: true, label: 'Français' }, { code: 'en', active: true, label: 'English' }, { code: 'es', active: true, label: 'Español' }];
    ctx.selectLanguageFromSettings = (code) => { store.timecool_language = code; };
    const dernier = () => ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {};
    const R = (p) => { const d = ctx.tcDetecterReglage(p); return d ? d.quoi + (d.minutes !== undefined ? ':' + d.minutes : '') + (d.absent !== undefined ? ':absent' + d.absent : '') + (d.valeur !== undefined ? ':' + d.valeur : '') + (d.code ? ':' + d.code : '') : 'null'; };
    const attendus = {
      'Quelles sont toutes les fréquences possibles ?': 'options', 'Quels délais pour mes rappels ?': 'options', 'combien de temps avant tu peux me prévenir ?': 'options', 'c’est quoi les choix pour les rappels ?': 'options',
      'Mets mes rappels la veille': 'delai:1440', 'règle le délai du rappel sur la veille': 'delai:1440', 'tu peux mettre mes rappels la veille ?': 'delai:1440', 'mes rappels la veille stp': 'delai:1440',
      'Mets mes rappels 30 minutes avant': 'delai:30', 'mets mes rappels 2h avant': 'delai:120', 'je veux mes rappels une heure avant': 'delai:60', 'mets mes rappels 5 min avant pour tous mes rdv': 'delai:5', 'je ne veux aucun rappel avant mes rdv': 'delai:0',
      'mets mes rappels 15 minutes avant': 'delai:absent15', 'mets mes rappels 3 jours avant': 'delai:absent4320',
      'désactive mes rappels': 'actifs:false', 'plus de rappels': 'actifs:false', 'coupe mes notifications': 'actifs:false', 'active mes rappels': 'actifs:true', 'réactive mes notifications': 'actifs:true',
      'coupe les sonneries': 'sonneries:false', 'mets mes rappels en silencieux': 'sonneries:false', 'remets les sonneries': 'sonneries:true',
      'envoie-moi aussi mes rappels par mail': 'email:true', 'plus de rappels par email': 'email:false',
      'mets le thème sombre': 'theme:dark', 'passe en mode nuit': 'theme:dark', 'mode clair': 'theme:light',
      'passe l’application en anglais': 'langue:en', 'remets en français': 'langue:fr', 'change la langue en espagnol': 'langue:es', 'mets l’application en chinois': 'langue:zh',
      'mes rappels sont activés ?': 'etat', 'c’est quoi mon délai de rappel ?': 'etat',
      'change le format des dates': 'ailleurs', 'active mon message d’absence': 'ailleurs', 'change mon fuseau horaire': 'ailleurs', 'change mon mot de passe': 'ailleurs'
    };
    const faux = Object.keys(attendus).filter((p) => R(p) !== attendus[p]);
    verifie('tcDetecterReglage : ' + Object.keys(attendus).length + ' demandes de réglage comprises (délai de la page ou absent, activer, sonneries, email, thème, langue, état, ailleurs)', !faux.length, faux.map((p) => p + ' → ' + R(p)).join(' | '));
    const rien = ['Rappelle-moi de payer l’URSSAF le 5 novembre', 'mets un rappel la veille pour le dentiste', 'rdv dentiste mardi 15h', 'traduis bonjour en anglais', 'mets mon téléphone en silencieux', 'quel temps fera-t-il demain ?',
      'Préviens Paul que j’aurai 10 minutes de retard', 'décale le dentiste de 30 minutes', 'annule mes rdv de demain', 'quels sont mes rdv demain ?', 'mets-moi un rdv la veille du mariage', 'le thème de la réunion c’est le budget',
      'quelles sont mes disponibilités ?', 'ajoute dentiste lundi 10h avec rappel', 'tu parles anglais ?', 'dis à Hugo que c’est bon', 'quelle heure est-il ?', 'Quelles sont toutes les fréquences possibles pour la sauvegarde ?', 'mets le rappel du dentiste à 30 minutes'];
    const pris = rien.filter((p) => R(p) !== 'null');
    verifie('tcDetecterReglage ne prend rien d’autre : ' + rien.length + ' phrases (un rappel pour UN rendez-vous, « rappelle-moi de… », traduction, téléphone en silencieux, la veille d’un mariage, agenda, prévenir) gardent leur chemin', !pris.length, pris.map((p) => p + ' → ' + R(p)).join(' | '));

    // La capture de Charles : « Quelles sont toutes les fréquences possibles ? » → « Oui » → « La veille ».
    remettre(); ctx.charlyIA.history = [];
    await ctx.tcGererReglage('Quelles sont toutes les fréquences possibles ?', ctx.tcDetecterReglage('Quelles sont toutes les fréquences possibles ?'));
    const liste = dernier().content;
    await ctx.tcRepondreReglage('Oui');
    const lequel = dernier().content;
    const pris2 = await ctx.tcRepondreReglage('La veille');
    verifie('capture du 26/10 : « Quelles sont toutes les fréquences possibles ? » → les délais de la page (5, 10, 30 minutes, 1 heure, 2 heures avant, la veille, aucun rappel ; jamais « 15 min »), l’actuel, « Lequel je mets ? » ; « Oui » → « Lequel ? … » ; « La veille » → tc_rappel_delai = 1440 RELU et « C’est fait : tes rappels sont maintenant la veille. »',
      liste === 'Pour tes rappels, je peux mettre : 5 minutes avant, 10 minutes avant, 30 minutes avant, 1 heure avant, 2 heures avant, la veille, ou aucun rappel. En ce moment : 1 heure avant. Lequel je mets ?'
      && /^Lequel \? 5 minutes avant, .*la veille, ou aucun rappel\.$/.test(lequel) && pris2 === true && store.tc_rappel_delai === '1440' && dernier().content === 'C’est fait : tes rappels sont maintenant la veille.' && dernier().nature === 'action',
      liste + ' | ' + lequel + ' | ' + store.tc_rappel_delai + ' | ' + dernier().content);
    // La liste donnée par le modèle juste avant (sans question de Charly en attente) : « La veille » règle aussi pour de vrai.
    remettre(); ctx.charlyIA.history = [{ role: 'user', content: 'Quelles sont toutes les fréquences possibles ?' }, { role: 'assistant', content: 'Pour tes rappels : 5 min, 15 min, 30 min, 1h, ou la veille.' }];
    const pris3 = await ctx.tcRepondreReglage('La veille');
    remettre(); ctx.charlyIA.history = [{ role: 'assistant', content: 'Tu as un rendez-vous demain à 10h.' }];
    const pas = await ctx.tcRepondreReglage('La veille');
    remettre(); ctx.charlyIA.history = [];
    verifie('après une liste de rappels du modèle, « La veille » → réglé pour de vrai (1440) ; après une autre réponse, « La veille » garde son chemin ; sans rien avant, rien', pris3 === true && pas === false && (await ctx.tcRepondreReglage('La veille')) === false, String(pris3) + ' ' + String(pas));
    // Chaque réglage, fait et relu.
    const essai = async (p) => { remettre(); ctx.charlyIA.history = []; ctx.currentTheme = 'light'; await ctx.tcGererReglage(p, ctx.tcDetecterReglage(p)); return dernier().content; };
    const c1 = await essai('Mets mes rappels 30 minutes avant'); const s1 = store.tc_rappel_delai;
    const c2 = await essai('mets mes rappels 15 minutes avant'); const s2 = store.tc_rappel_delai;
    const c3 = await essai('désactive mes rappels'); const s3 = store.tc_rappels_actifs;
    const c4 = await essai('coupe les sonneries'); const s4 = store.tc_sonneries;
    const c5 = await essai('mets le thème sombre'); const s5 = store.tc_theme;
    const c6 = await essai('passe l’application en anglais'); const s6 = store.timecool_language;
    const c7 = await essai('mets l’application en chinois'); const s7 = store.timecool_language;
    const c8 = await essai('change le format des dates');
    const c9 = await essai('active mes rappels');
    const c10 = await essai('envoie-moi aussi mes rappels par mail'); const s10 = store.tc_rappel_email;
    const c11 = await essai('mes rappels sont activés ?');
    verifie('chaque réglage est fait, relu et dit : 30 minutes (30) ; 15 minutes → rien ne change, la liste et « Lequel je mets ? » ; désactiver (0) ; sonneries (0) ; thème sombre (dark) ; anglais (en) ; chinois → pas proposé, rien ne change ; format des dates → Paramètres ; activer déjà actif ; email (1) ; l’état lu',
      c1 === 'C’est fait : tes rappels sont maintenant 30 minutes avant le rendez-vous.' && s1 === '30'
      && /^Je ne peux pas mettre 15 minutes avant : les rappels se règlent sur 5 minutes avant, .*\. Lequel je mets \?$/.test(c2) && s2 === '60'
      && c3 === 'C’est fait : tes rappels sont désactivés. Dis-moi « active mes rappels » pour les remettre.' && s3 === '0'
      && c4 === 'C’est fait : sonneries coupées, tes rappels arrivent en silencieux.' && s4 === '0'
      && c5 === 'C’est fait : l’application est en thème sombre.' && s5 === 'dark'
      && c6 === 'C’est fait : l’application passe en anglais. Pour revenir, dis-moi « remets en français ».' && s6 === 'en'
      && /^TimeCool n’existe pas encore en chinois/.test(c7) && s7 === 'fr'
      && c8 === 'Le format des dates suit la langue de l’application, il ne se change pas à part : Paramètres > Langue & Région.'
      && c9 === 'Tes rappels sont déjà activés (1 heure avant).'
      && c10 === 'C’est fait : tu reçois aussi tes rappels par email.' && s10 === '1'
      && c11 === 'Tes rappels sont activés, 1 heure avant, avec son et vibration. Dis-moi si tu veux changer quelque chose.',
      [c1, s1, c2, s2, c3, s3, c4, s4, c5, s5, c6, s6, c7, s7, c8, c9, c10, s10, c11].join(' | '));
    remettre(); store.tc_rappels_actifs = '0';
    ctx.charlyIA.history = []; await ctx.tcGererReglage('active mes rappels', ctx.tcDetecterReglage('active mes rappels'));
    verifie('« active mes rappels » sur le site (pas d’application Android) : la vérité, rien ne change (tc_rappels_actifs reste 0)', /^Les rappels sonnent sur le téléphone : ici, je ne peux pas les activer\./.test(dernier().content) && store.tc_rappels_actifs === '0', dernier().content);

    // Le filet : une réponse du modèle qui dit avoir changé un réglage.
    const F = (r, t) => ctx.tcSansFauxReglage(r, t || '');
    const menteurs = [
      ['Noté, je règle tes rappels sur "la veille" pour tes rendez-vous. C\'est appliqué ! 👍', /^Je n’ai rien changé à tes rappels\./],
      ['C\'est fait ! Tes rappels sont maintenant réglés sur 15 minutes avant.', /^Je n’ai rien changé à tes rappels\./],
      ['J\'ai activé le mode sombre 🌙', /^Je n’ai rien changé à l’affichage\./],
      ['Tes notifications sont maintenant désactivées.', /^Je n’ai rien changé à tes rappels\./],
      ['Parfait, j\'ai coupé les sonneries.', /^Je n’ai rien changé aux sonneries\./],
      ['C\'est noté, la langue est maintenant l\'anglais.', /^Je n’ai rien changé à la langue\./],
      ['J\'ai activé ton message d\'absence du 1er au 5 novembre.', /^Je n’ai rien changé : ce réglage se fait dans les Paramètres/],
      ['Noté !', null], ['C\'est appliqué !', /^Je n’ai rien changé de moi-même/], ['J\'ai bien enregistré ta préférence.', /^Je n’ai rien changé à tes réglages/]
    ];
    const ratés = menteurs.filter(([r, re]) => re ? !re.test(F(r)) : F(r) !== r);
    verifie('tcSansFauxReglage : 9 réponses du modèle qui disent avoir réglé / appliqué / activé / coupé / enregistré → la vérité, avec le moyen de le faire (« Noté ! » seul, sans réglage, reste)', !ratés.length, ratés.map(([r]) => r + ' → ' + F(r)).join(' | '));
    const vrais = ['Tu veux que je règle tes rappels sur la veille ?', 'Pour régler tes rappels, va dans Paramètres > Notifications.', 'Tu as un rendez-vous demain à 10h.', 'C\'est noté ! Quel créneau souhaites-tu pour vendredi après-midi ?',
      'C\'est fait : rendez-vous ajouté.\n[AGENDA]\n2026-10-16 | 10:00-11:00 | Dentiste | rdv\n[/AGENDA]', 'Je te rappelle que tu as le dentiste demain.', 'Si tu veux, je peux activer tes rappels : dis-moi lequel.', 'Tes rappels se règlent dans Paramètres > Notifications > Délai du rappel.'];
    const casses = vrais.filter((r) => F(r) !== r);
    verifie('tcSansFauxReglage laisse ' + vrais.length + ' réponses honnêtes (questions, conditions, chemin des Paramètres, bloc [AGENDA], « je te rappelle que… »)', !casses.length, casses.map((r) => r + ' → ' + F(r)).join(' | '));
    verifie('« Je décale ton rendez-vous à 11h, c’est modifié. » après « décale le dentiste à 11h » : la page exécute le déplacement juste après, la réponse reste', F('Je décale ton rendez-vous à 11h, c’est modifié.', 'décale le dentiste à 11h') === 'Je décale ton rendez-vous à 11h, c’est modifié.');
    const csm60 = extraire('charlySendMessage') || '';
    verifie('charlySendMessage : « Lequel je mets ? » lu avec les attentes ; le réglage et le numéro avant le créneau pour une demande reçue (donc avant le classement et le modèle) ; le filet avant tcSansFaussesActions',
      csm60.indexOf('await tcRepondreReglage(text)') > csm60.indexOf('await tcRepondreMessageSansTexte(text, texteTape)') && csm60.indexOf('const _reglage = tcDetecterReglage(text);') > -1
      && csm60.indexOf('const _reglage = tcDetecterReglage(text);') < csm60.indexOf('const _coord = tcDetecterCoordonnees(text);') && csm60.indexOf('const _coord = tcDetecterCoordonnees(text);') < csm60.indexOf('tcDetecterCreneauPourRecue(text);')
      && csm60.indexOf('tcDetecterCreneauPourRecue(text);') < csm60.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);')
      && csm60.indexOf('reply = tcSansFauxReglage(reply, text);') > -1 && csm60.indexOf('reply = tcSansFauxReglage(reply, text);') < csm60.indexOf('reply = tcSansFaussesActions(reply);'));

    // La réponse de Hugo à MA demande (passage 15 : #539, #541, #544, #548, #549).
    ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c3', name: 'Paul Martin', phone: '06', referenceCompte: 'R3' },
      { id: 'h', name: 'Hugo Besnard', phone: '06 11 22 33 44', email: 'hugo.besnard@exemple-timecool.fr', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', referenceCompte: 'GP1' }];
    ctx.events = agenda().concat([ev('dej', 'Déjeuner avec Paul', 6, 12, 0, 13, 30, { contact: 'c3' })]);
    const RR = {
      R3: [{ reference: 'HQ1', with: 'Hugo Besnard', thread: [{ from: 'me', texte: 'Salut Hugo, on se voit la semaine prochaine ?' }, { from: 'them', texte: 'Je te propose mardi à 16h, ça te va ?' }] }],
      R4: [{ reference: 'HQ1', with: 'Hugo Besnard', thread: [{ from: 'me', texte: 'On garde le déjeuner de mercredi ?' }, { from: 'them', texte: 'Désolé, je ne peux plus mercredi midi. On décale à vendredi même heure ?' }] }]
    };
    const poser = (rc) => { store.tc_conversations = JSON.stringify(rc || []); };
    const envoyes = [];
    ctx.tcTransmettrePrevenance = async (c, t) => { envoyes.push(c.name + ' : ' + t); return 'timecool'; };
    ctx.tcDirePrevenance = () => {};
    const repondre = (p, rc) => { poser(rc); ctx.charlyIA.history = []; ctx.tcGererDemandeRecue(p, ctx.tcDetecterDemandeRecue(p) || 'repondre'); return dernier(); };
    const b1 = repondre('Accepte la proposition de Hugo', RR.R3);
    envoyes.length = 0; await ctx.tcRepondreEnvoi('oui');
    const cree = ctx.events.find((e) => e.title === 'Rendez-vous avec Hugo Besnard');
    verifie('R3 « Accepte la proposition de Hugo » : sa réponse citée, la mienne relue (« Je lui réponds : « C’est d’accord pour 2026-10-20 à 16h. » Puis je l’inscris dans ton agenda. J’envoie ? ») ; « oui » → envoyé ET inscrit (mardi 16h-17h, fiche de Hugo)',
      b1.content === 'Hugo Besnard t’a répondu : « Je te propose mardi à 16h, ça te va ? ». Je lui réponds : « C’est d’accord pour 2026-10-20 à 16h. » Puis je l’inscris dans ton agenda. J’envoie ? Réponds « oui » ou « non ».' && b1.nature === 'question'
      && envoyes.join() === 'Hugo Besnard : C’est d’accord pour 2026-10-20 à 16h.' && cree && cree.date === '2026-10-20' && cree.startH === 16 && cree.endH === 17 && cree.contact === 'h', b1.content + ' | ' + envoyes.join() + ' | ' + JSON.stringify(cree || null));
    ctx.events = ctx.events.filter((e) => e.title !== 'Rendez-vous avec Hugo Besnard');
    const b2 = repondre('Réponds non à Hugo', RR.R3);
    const b3 = repondre('Mardi 16h ça me va pas, propose-lui 17h', RR.R3);
    const b4 = repondre('Non, propose-lui jeudi midi', RR.R4);
    envoyes.length = 0; await ctx.tcRepondreEnvoi('non');
    verifie('R3 « Réponds non à Hugo » → « Désolé, 2026-10-20 à 16h ne me va pas. » ; « Mardi 16h ça me va pas, propose-lui 17h » → « Je te propose plutôt 2026-10-20 à 17h, ça te va ? » ; R4 « Non, propose-lui jeudi midi » → « … jeudi à 12h … » ; « non » → rien ne part',
      /Je lui réponds : « Désolé, 2026-10-20 à 16h ne me va pas\. » J’envoie \?/.test(b2.content) && /Je lui réponds : « Je te propose plutôt 2026-10-20 à 17h, ça te va \? » J’envoie \?/.test(b3.content)
      && /Je lui réponds : « Je te propose plutôt 2026-10-15 à 12h, ça te va \? » J’envoie \?/.test(b4.content) && envoyes.length === 0 && dernier().content === 'D’accord, je n’envoie rien.',
      b2.content + ' | ' + b3.content + ' | ' + b4.content);
    const b5 = repondre('Accepte ce que propose Hugo', RR.R4);
    envoyes.length = 0; await ctx.tcRepondreEnvoi('oui');
    const dej = ctx.events.find((e) => e.id === 'dej');
    verifie('R4 « Accepte ce que propose Hugo » (« On garde le déjeuner de mercredi ? » / « On décale à vendredi même heure ? ») → « C’est d’accord pour 2026-10-23 à 12h. » puis je déplace « Déjeuner avec Paul » ; « oui » → envoyé ET déplacé au vendredi qui suit, même heure',
      /Je lui réponds : « C’est d’accord pour 2026-10-23 à 12h\. » Puis je déplace « Déjeuner avec Paul » à 2026-10-23 à 12h\. J’envoie \?/.test(b5.content) && envoyes.length === 1 && dej.date === '2026-10-23' && dej.startH === 12 && dej.endH === 13 && dej.endM === 30,
      b5.content + ' | ' + JSON.stringify(dej));
    poser(RR.R3.concat([{ reference: 'R3', with: 'Paul Martin', thread: [{ from: 'me', texte: 'Tu es libre jeudi ?' }, { from: 'them', texte: 'Oui, jeudi 18h ?' }] }]));
    ctx.charlyIA.history = []; ctx.tcGererDemandeRecue('Accepte la proposition', 'repondre');
    const deux = dernier().content;
    verifie('deux réponses et aucun nom : les deux citées et « À qui je réponds ? », rien ne part', /^Hugo Besnard t’a répondu : « .* »\. Paul Martin t’a répondu : « Oui, jeudi 18h \? »\. À qui je réponds \?$/.test(deux) && !dernier()._envoiEnAttente, deux);
    // Mission 61 : « non c'est parfait », « je ne dis pas non » à la réponse de Hugo sont un accord ; « non, ça ne me va pas » reste un refus.
    { const acc = ['Non c’est parfait', 'je ne dis pas non', 'non non, ça me va', 'non c’est parfait pour Hugo', 'non, ça me va très bien'].map((p) => repondre(p, RR.R3).content), ref = ['non, ça ne me va pas', 'non c’est bon', 'non ça va', 'non c’est bon pour moi', 'non non c’est bon'].map((p) => repondre(p, RR.R3).content);
      verifie('(mission 61) « Non c’est parfait », « je ne dis pas non », « non non, ça me va » → « C’est d’accord pour 2026-10-20 à 16h. » ; « non, ça ne me va pas », « non c’est bon », « non ça va » (souvent un refus poli) → le refus',
        acc.every((c) => /Je lui réponds : « C’est d’accord pour 2026-10-20 à 16h\. »/.test(c)) && ref.every((c) => /Je lui réponds : « Désolé, /.test(c)), acc.concat(ref).join(' | ')); }
    poser(null);

    // Le numéro, le mail d'un contact (#247).
    const C = (p) => { ctx.charlyIA.history = []; const d = ctx.tcDetecterCoordonnees(p); if (!d) return 'null'; ctx.tcGererCoordonnees(p, d); return dernier().content; };
    verifie('« donne-moi le numéro de Hugo » → lu dans la fiche ; « c’est quoi le mail de Hugo ? » ; « Quel est le numéro de Gaëlle ? » (fiche sans numéro) ; « t’as le tel de Zorglub ? » → « Je ne trouve pas … » ; jamais « je ne peux pas accéder à tes contacts »',
      C('donne-moi le numéro de Hugo') === 'Le numéro de Hugo Besnard : 06 11 22 33 44.' && C('c’est quoi le mail de Hugo ?') === 'L’email de Hugo Besnard : hugo.besnard@exemple-timecool.fr.'
      && C('Quel est le numéro de Gaëlle ?') === 'Je n’ai pas de numéro dans la fiche de Gaëlle Perrin.' && C('t’as le tel de Zorglub ?') === 'Je ne trouve pas « Zorglub » dans tes contacts.',
      [C('donne-moi le numéro de Hugo'), C('c’est quoi le mail de Hugo ?'), C('Quel est le numéro de Gaëlle ?'), C('t’as le tel de Zorglub ?')].join(' | '));
    const pasCoord = ['quel est le numéro de semaine ?', 'donne-moi le numéro du rdv', 'appelle Hugo', 'dis à Hugo de m’envoyer son numéro', 'quel est le numéro des urgences ?', 'ajoute le numéro de Hugo'].filter((p) => ctx.tcDetecterCoordonnees(p));
    verifie('tcDetecterCoordonnees ne prend rien d’autre (numéro de semaine, du rdv, appeler, un message, les urgences, ajouter)', !pasCoord.length, pasCoord.join(' | '));

    // Deuxième passage (examinateur, 5 points).
    // 1. Une plainte, un jour, une personne, la messagerie, une période : jamais la bascule de tous les rappels.
    { const plaintes = { 'j’ai plus de rappels': 'etat', 'je n’ai plus de rappels depuis hier': 'etat', 'pourquoi j’ai plus de notifications ?': 'etat', 'je reçois plus de rappels': 'etat',
        'les rappels ne marchent plus': 'etat', 'mes rappels sonnent pas': 'etat', 'j’ai trop de notifications': 'etat', 'je veux plus de rappels': 'null', 'supprime mes rappels de demain': 'null',
        'coupe mes rappels pendant les vacances': 'null', 'plus de notifications de Paul': 'null', 'arrête les notifications de la messagerie': 'null', 'désactive le rappel du dentiste': 'null',
        'je ne veux plus de rappels': 'actifs:false', 'tu peux couper mes rappels ?': 'actifs:false' };
      const mal = Object.keys(plaintes).filter((p) => R(p) !== plaintes[p]);
      verifie('2e passage, point 1 : « j’ai plus de rappels », « pourquoi j’ai plus de notifications ? »… → l’état, rien ne change ; « supprime mes rappels de demain », « plus de notifications de Paul », « pendant les vacances », la messagerie, « je veux plus de rappels » → rien ; « je ne veux plus de rappels » coupe', !mal.length, mal.map((p) => p + ' → ' + R(p)).join(' | '));
      remettre(); ctx.charlyIA.history = []; await ctx.tcGererReglage('j’ai plus de rappels', ctx.tcDetecterReglage('j’ai plus de rappels'));
      verifie('« j’ai plus de rappels » : tc_rappels_actifs reste 1, Charly dit l’état', store.tc_rappels_actifs === '1' && /^Tes rappels sont activés/.test(dernier().content), dernier().content); }
    // 2. Sans « Lequel je mets ? », un délai seul ne règle tout que juste après une liste des délais de TOUS les rappels.
    { const hist = [
        [[{ role: 'user', content: 'ajoute dentiste demain 10h' }, { role: 'assistant', content: 'Dentiste ajouté demain à 10h. Tu veux un rappel pour ce rendez-vous : la veille ou 1 heure avant ?' }], 'La veille'],
        [[{ role: 'user', content: 'ajoute réunion jeudi' }, { role: 'assistant', content: 'À quelle heure, et combien de temps ? (ton rappel sera envoyé 1 heure avant)' }], '2 heures'],
        [[{ role: 'user', content: 'mon rdv dentiste ?' }, { role: 'assistant', content: 'Dentiste demain 10h, rappel 1 heure avant.' }], '30 minutes plus tard'],
        [[{ role: 'assistant', content: 'Tes rappels sont activés, 1 heure avant.' }], '10 minutes'],
        [[{ role: 'assistant', content: 'Tes rappels sont activés, 1 heure avant.' }], 'j’ai 10 minutes de retard']];
      const pris = [];
      for (const [h, p] of hist) { remettre(); ctx.charlyIA.history = h.slice(); if ((await ctx.tcRepondreReglage(p)) !== false || store.tc_rappel_delai !== '60') pris.push(p); }
      remettre(); ctx.charlyIA.history = [{ role: 'assistant', content: ctx.tcSansFauxReglage('Noté, je règle tes rappels sur la veille. C\'est appliqué !', '') }];
      const apresFilet = await ctx.tcRepondreReglage('La veille');
      verifie('2e passage, point 2 : après une question sur UN rendez-vous, une durée, un décalage, un état → le délai de tous les rappels ne bouge pas ; après la vérité du filet (qui liste les délais), « La veille » règle pour de vrai', !pris.length && apresFilet === true && store.tc_rappel_delai === '1440', pris.join(' | ') + ' / ' + store.tc_rappel_delai); }
    // 3. Un état décrit n'est pas une action ; seule la phrase qui ment part, le reste de la réponse reste.
    { const etats = ['Tu as 3 rendez-vous demain. Tes rappels sont activés 1 heure avant chacun.', 'Oui, tes rappels sont activés : tu seras prévenu 1 heure avant.', 'Ton rappel pour l’URSSAF est programmé le 5 novembre à 9h.',
        'Le mode sombre est activé automatiquement le soir.', 'La réunion a été modifiée par Paul hier.', 'Hugo a accepté, c’est confirmé.', 'C’est noté, je te le rappellerai demain.', 'Ta réservation est enregistrée chez le coiffeur.',
        'J’ai changé d’avis, voici une meilleure idée : mardi 10h.', 'Je passe en revue ton agenda : tu es libre jeudi.', 'Je te mets en relation avec le support.', 'Je change de sujet : as-tu pensé à l’anniversaire de Marc ?',
        'Tes notifications sont gérées par ton téléphone : regarde dans ses réglages.', 'C’est bon, tu es libre demain après-midi.', 'Noté ! Tu as rendez-vous avec Paul demain.'];
      const touches = etats.filter((r) => F(r, 'question') !== r);
      const mixte = F('Tu as 3 rendez-vous demain. J’ai activé tes rappels la veille.', 'quoi demain ?');
      verifie('2e passage, point 3 : 15 réponses vraies (états décrits, rendez-vous, « c’est confirmé ») restent ; « Tu as 3 rendez-vous demain. J’ai activé tes rappels la veille. » garde la première phrase et remplace seulement la seconde',
        !touches.length && /^Tu as 3 rendez-vous demain\.\nJe n’ai rien changé à tes rappels\./.test(mixte) && mixte.indexOf('J’ai activé') < 0, touches.join(' | ') + ' / ' + mixte); }
    // 4. « oui mais pas cette semaine », « ok mais pas mardi » : jamais l'accord ni le jour refusé ; « Réponds à Hugo que je suis malade » : ce texte.
    { const D4 = (p) => { poser(RR.R3); ctx.charlyIA.history = []; ctx.tcGererDemandeRecue(p, 'repondre'); return dernier(); };
      const a = D4('oui mais pas cette semaine'), b = D4('ok mais pas mardi'), c = D4('Réponds à Hugo que je suis malade'), d = D4('Accepte mais à 17h'), e = D4('oui pour Hugo mais plutôt mercredi');
      verifie('2e passage, point 4 : « oui mais pas cette semaine », « ok mais pas mardi » → « Quel autre moment je lui propose ? », rien à envoyer ; « Réponds à Hugo que je suis malade » → « Je suis malade. » relu ; « Accepte mais à 17h » → 17h ; « mais plutôt mercredi » → mercredi',
        /Quel autre moment je lui propose \?/.test(a.content) && !a._envoiEnAttente && /Quel autre moment je lui propose \?/.test(b.content) && !b._envoiEnAttente
        && c._envoiEnAttente && c._envoiEnAttente.texte === 'Je suis malade.' && d._envoiEnAttente && d._envoiEnAttente.texte === 'Je te propose plutôt 2026-10-20 à 17h, ça te va ?'
        && e._envoiEnAttente && e._envoiEnAttente.texte === 'Je te propose plutôt 2026-10-21, ça te va ?', [a.content, b.content, c.content, d.content, e.content].join(' | '));
      poser(null); }
    // 5. Le nom tel que tapé ; « ma mère » par le lien de famille ; « Marc et Paul » chacun.
    { const garde = ctx.contactsList;
      ctx.contactsList = [{ id: 'h', name: 'Hugo Besnard', phone: '06 11' }, { id: 'm', name: 'Marie Dupont', phone: '06 22', categories: ['famille'] }, { id: 'z', name: 'Zoé Lefèvre', phone: '06 33' }, { id: 'p', name: 'Paul Martin', email: 'paul@exemple-timecool.fr' }];
      const r1 = C('le numéro de Hélène'), r2 = C('le numéro de ma mère'), r3 = C('le mail de Marc et Paul'), r4 = C('tu as le numéro du plombier ?'), r5 = C('donne-moi le numéro de Zoé');
      ctx.contactsList.push({ id: 'mm', name: 'Maman', phone: '06 44' });
      const r6 = C('le numéro de ma mère');
      ctx.contactsList = garde;
      verifie('2e passage, point 5 : « Hélène » gardé tel que tapé ; « ma mère » → la famille (Marie Dupont, à confirmer), puis la fiche « Maman » directement ; « Marc et Paul » → chacun ; « du plombier » → « plombier »',
        r1 === 'Je ne trouve pas « Hélène » dans tes contacts.' && r2 === 'Je ne sais pas qui est ta mère dans tes contacts. Dans ta famille, j’ai :\n• Le numéro de Marie Dupont : 06 22.'
        && r3 === 'Je ne trouve pas Marc dans tes contacts.\nL’email de Paul Martin : paul@exemple-timecool.fr.' && r4 === 'Je ne trouve pas « plombier » dans tes contacts.' && r5 === 'Le numéro de Zoé Lefèvre : 06 33.'
        && r6 === 'Le numéro de Maman : 06 44.', [r1, r2, r3, r4, r5, r6].join(' | ')); }
    { remettre(); ctx.charlyIA.history = []; await ctx.tcGererReglage('mets mes rappels 1h avant et la veille', ctx.tcDetecterReglage('mets mes rappels 1h avant et la veille'));
      verifie('« mets mes rappels 1h avant et la veille » → « Je ne peux en mettre qu’un seul … Lequel je mets ? », rien ne change', /^Je ne peux en mettre qu’un seul pour tous tes rappels : .*Lequel je mets \?$/.test(dernier().content) && store.tc_rappel_delai === '60', dernier().content); }

    // Troisième passage (examinateur, 4 points).
    { // 1. « accepte pas », « n’accepte pas » : un refus ; « mardi non, jeudi oui » : jeudi ; « oui, mais préviens-le que je serai en retard » : un oui.
      const D5 = (p) => { poser(RR.R3); ctx.charlyIA.history = []; ctx.tcGererDemandeRecue(p, 'repondre'); return dernier(); };
      const a = D5('accepte pas'), b = D5('n’accepte pas'), c = D5('mardi non, jeudi oui'), e = D5('oui, mais préviens-le que je serai en retard');
      verifie('3e passage, point 1 : « accepte pas », « n’accepte pas » → « Désolé, 2026-10-20 à 16h ne me va pas. » ; « mardi non, jeudi oui » → jeudi proposé ; « oui, mais préviens-le… » reste un accord',
        a._envoiEnAttente && a._envoiEnAttente.texte === 'Désolé, 2026-10-20 à 16h ne me va pas.' && b._envoiEnAttente && b._envoiEnAttente.texte === 'Désolé, 2026-10-20 à 16h ne me va pas.'
        && c._envoiEnAttente && /^Je te propose plutôt 2026-10-(15|22), ça te va \?$/.test(c._envoiEnAttente.texte) && e._envoiEnAttente && /^C’est d’accord pour 2026-10-20 à 16h\.$/.test(e._envoiEnAttente.texte),
        [a.content, b.content, c.content, e.content].join(' | '));
      poser(null);
      // 2. Une partie des rendez-vous : pas de réglage global.
      const partie = ['mets mes rappels la veille pour les rdv pro', 'mets mes rappels la veille sauf le dentiste', 'mets mes rappels 30 minutes avant seulement pour le travail', 'mets mes rappels la veille pour mes rdv perso'];
      const mal = partie.filter((p) => R(p) !== 'delai');
      remettre(); ctx.charlyIA.history = []; await ctx.tcGererReglage(partie[0], ctx.tcDetecterReglage(partie[0]));
      verifie('3e passage, point 2 : « la veille pour les rdv pro », « sauf le dentiste », « seulement pour le travail » → « Je ne peux régler qu’un seul délai, le même pour tous tes rappels … », rien ne change ; « pour tous mes rdv » reste global',
        !mal.length && ctx.tcDetecterReglage(partie[1]).partie === 1440 && /^Je ne peux régler qu’un seul délai, le même pour tous tes rappels \(en ce moment : 1 heure avant\)\. Si tu le veux pour tous, dis-moi « mets mes rappels la veille »\.$/.test(dernier().content)
        && store.tc_rappel_delai === '60' && R('mets mes rappels 5 min avant pour tous mes rdv') === 'delai:5', mal.join(' | ') + ' / ' + dernier().content);
      // 3. « je préfère la veille pour mes rappels » → réglé ; « Noté ! Tes rappels sont réglés sur la veille. » → la vérité ; « Tes rappels sont activés » seul reste.
      remettre(); ctx.charlyIA.history = []; await ctx.tcGererReglage('je préfère la veille pour mes rappels', ctx.tcDetecterReglage('je préfère la veille pour mes rappels'));
      const f1 = F('Noté ! Tes rappels sont réglés sur la veille.'), f2 = F('Tes rappels sont programmés à 30 minutes avant.'), f3 = F('Tes rappels sont activés.');
      verifie('3e passage, point 3 : « je préfère la veille pour mes rappels » → 1440 relu ; « ce serait mieux la veille pour mes rappels » aussi ; « Noté ! Tes rappels sont réglés sur la veille. » et « … programmés à 30 minutes » → la vérité ; « Tes rappels sont activés. » reste',
        store.tc_rappel_delai === '1440' && R('ce serait mieux la veille pour mes rappels') === 'delai:1440' && /^Je n’ai rien changé à tes rappels\./.test(f1) && /^Je n’ai rien changé à tes rappels\./.test(f2) && f3 === 'Tes rappels sont activés.',
        [store.tc_rappel_delai, R('ce serait mieux la veille pour mes rappels'), f1, f2, f3].join(' | '));
      verifie('après une bulle sur les rappels, « quelles options pour le restaurant ? » et « … pour mon abonnement ? » ne donnent pas les délais', (ctx.charlyIA.history = [{ role: 'assistant', content: 'Tes rappels sont activés, 1 heure avant.' }], R('quelles options pour le restaurant ?') === 'null' && R('quelles options pour mon abonnement ?') === 'null'));
      // 4. « ma sœur » : la ligature, le lien de famille.
      const garde = ctx.contactsList;
      ctx.contactsList = [{ id: 'm', name: 'Marie Dupont', phone: '06 22', categories: ['famille'] }];
      const s1 = C('le numéro de ma sœur');
      ctx.contactsList = garde;
      verifie('3e passage, point 4 : « le numéro de ma sœur » → par la famille (« Je ne sais pas qui est ta sœur … Marie Dupont »), jamais « de ma sœur »', /^Je ne sais pas qui est ta sœur dans tes contacts\. Dans ta famille, j’ai :\n• Le numéro de Marie Dupont : 06 22\.$/.test(s1), s1);
      ctx.charlyIA.history = []; }

    // Un lundi après-midi, « le dentiste de lundi » (#263, #267, #352).
    const garde = FIXE.getTime();
    FIXE.setTime(new Date(2026, 9, 26, 15, 0, 0).getTime());
    const evL = (id, title, d, h, hf, extra) => Object.assign({ id, title, date: d, startH: h, startM: 0, endH: hf, endM: 0, mode: 'user' }, extra || {});
    ctx.events = [evL('dent', 'Dentiste', '2026-11-02', 10, 11), evL('reu', 'Réunion', '2026-10-27', 14, 15)];
    const L = (p) => { const d = ctx.tcDeplacementLocal(p, new DateFixe()); return d && d.liste ? d.liste[0].ev.id + ' ' + d.liste[0].p.date + ' ' + d.liste[0].p.startH + 'h' + (d.liste[0].p.startM || '') : JSON.stringify(d); };
    const l1 = L('Mets le dentiste de lundi à 11h'), l2 = L('Décale le dentiste de lundi à mardi 10h'), l3 = L('le dentiste de lundi tu peux le mettre à onze heures');
    ctx.events.push(evL('dent2', 'Dentiste', '2026-10-26', 17, 18));
    const l4 = L('Mets le dentiste de lundi à 18h');
    ctx.events = [evL('dent', 'Dentiste', '2026-11-02', 10, 11), evL('dent0', 'Dentiste', '2026-10-26', 16, 17)];
    const l5 = L('Mets le dentiste d’aujourd’hui à 18h');
    FIXE.setTime(garde);
    verifie('un lundi à 15h : « Mets le dentiste de lundi à 11h » → le dentiste de lundi prochain (2/11) à 11h ; « Décale le dentiste de lundi à mardi 10h » → mardi 3/11 10h ; « … tu peux le mettre à onze heures » → 2/11 11h ; un dentiste encore à venir aujourd’hui → celui d’aujourd’hui ; « d’aujourd’hui » reste aujourd’hui',
      l1 === 'dent 2026-11-02 11h' && l2 === 'dent 2026-11-03 10h' && l3 === 'dent 2026-11-02 11h' && l4 === 'dent2 2026-10-26 18h' && l5 === 'dent0 2026-10-26 18h', [l1, l2, l3, l4, l5].join(' | '));
    ctx.events = agenda(); ctx.charlyIA.history = []; ctx.localStorage = { getItem: () => null, setItem() {} };
    ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', referenceCompte: 'R3' }];
  }

  titre('18. Mission 61 : « Rappelle-moi » seul, « comment j’ajoute un contact », « sans Hugo », « l’heure de Londres »');
  {
    const TQ = vm.runInContext('TC_RAPPEL_SEUL_QUESTION', ctx);
    // 1. « Rappelle-moi » seul (#134, #448) : une question, jamais un rappel à l'heure qu'il est.
    const seuls = ['Rappelle-moi', 'rappelle moi', 'Rappelle-moi stp', 'Fais-moi penser', 'Mets-moi un rappel', 'tu peux me rappeler ?', 'un rappel', 'Charly, rappelle-moi !', 'ajoute un rappel'];
    const malLus = seuls.filter((p) => { const r = classer(p); return !(r.classe === 'piece_manquante' && r.question === TQ && estQuestion(r)); });
    verifie('« Rappelle-moi » seul et ses variantes (' + seuls.length + ') → « ' + TQ + ' » (une question, rien n’est créé)', !malLus.length, malLus.map((p) => p + ' → ' + classer(p).classe + ' ' + classer(p).question).join(' | '));
    const autres = ['Rappelle-moi de payer l’URSSAF le 5 novembre', 'Rappelle-moi demain 9h', 'rappelle Paul', 'rappelle-moi le numéro de Paul'];
    const pris = autres.filter((p) => classer(p).question === TQ);
    verifie('« rappelle-moi de payer… », « rappelle-moi demain 9h », « rappelle Paul », « rappelle-moi le numéro de Paul » gardent leur chemin ; « rappel » après une question de Charly (un titre) aussi', !pris.length && classer('rappel', [{ role: 'assistant', content: 'Comment j’appelle ce rendez-vous ?' }]).question !== TQ, pris.join(' | '));
    // 2. La réponse à la question : le rappel daté de la mission 56, lu avec la question.
    const apres = (texte, r) => [{ role: 'user', content: texte }, { role: 'assistant', content: r.question, nature: 'question', _classement: r.classe, _proposition: r.proposition || null, _texte: texte }];
    const q0 = classer('Rappelle-moi');
    const s1 = classer('payer le loyer demain à 9h', apres('Rappelle-moi', q0)), s2 = classer('d’appeler Hugo lundi', apres('Rappelle-moi', q0));
    const c1 = s1.compose ? ctx.tcDetecterRappelDate(s1.compose, new DateFixe()) : null, c2 = s2.compose ? ctx.tcDetecterRappelDate(s2.compose, new DateFixe()) : null;
    verifie('« Rappelle-moi » → « payer le loyer demain à 9h » → « Rappelle-moi de payer le loyer demain à 9h » (carte demain 9h « Rappel : payer le loyer ») ; « d’appeler Hugo lundi » → journée de lundi « Rappel : appeler Hugo »',
      s1.classe === 'claire' && s1.compose === 'Rappelle-moi de payer le loyer demain à 9h' && !!(c1 && c1.carte && /2026-10-16 \| 09:00-10:00 \| Rappel : payer le loyer \| rdv/.test(c1.carte))
      && s2.compose === 'Rappelle-moi d’appeler Hugo lundi' && !!(c2 && c2.allDay && c2.allDay.date === iso(4) && c2.allDay.titre === 'Rappel : appeler Hugo'), JSON.stringify([s1.compose, c1 && c1.carte, s2.compose, c2]));
    const s3 = classer('payer le loyer', apres('Rappelle-moi', q0));
    const s4 = s3.proposition ? classer('demain 9h', apres('payer le loyer', s3)) : {};
    const s5 = classer('appeler le plombier à 9h', apres('Rappelle-moi', q0));
    const s6 = s5.proposition ? classer('vendredi', apres('appeler le plombier à 9h', s5)) : {};
    const c6 = s6.compose ? ctx.tcDetecterRappelDate(s6.compose, new DateFixe()) : null;
    verifie('sans jour : « payer le loyer » → « Quel jour je te fais penser à « payer le loyer » … ? » puis « demain 9h » → le rappel complet ; « appeler le plombier à 9h » puis « vendredi » → vendredi 9h (l’heure gardée)',
      s3.question === 'Quel jour je te fais penser à « payer le loyer » (par exemple « demain à 9h ») ?' && estQuestion(s3) && s4.compose === 'Rappelle-moi de payer le loyer demain 9h'
      && s5.question === 'Quel jour je te fais penser à « appeler le plombier » (par exemple « demain ») ?' && s6.compose === 'Rappelle-moi de appeler le plombier vendredi à 9h' && !!(c6 && c6.carte && /2026-10-16 \| 09:00-10:00 \| Rappel : appeler le plombier/.test(c6.carte)),
      JSON.stringify([s3.question, s4.compose, s5.question, s6.compose, c6 && c6.carte]));
    const s7 = classer('laisse tomber', apres('Rappelle-moi', q0)), s8 = classer('annule le golf', apres('Rappelle-moi', q0)), s9 = classer('chaque lundi faire le planning', apres('Rappelle-moi', q0));
    // Examen : une réponse sans verbe, un moment seul.
    { const t1 = classer('le loyer demain 9h', apres('Rappelle-moi', q0)), t2 = classer('pour le loyer demain 9h', apres('Rappelle-moi', q0)), t3 = classer('Hugo demain 9h', apres('Rappelle-moi', q0));
      const c3 = t3.compose ? ctx.tcDetecterRappelDate(t3.compose, new DateFixe()) : null;
      const t4 = classer('demain à 9h', apres('Rappelle-moi', q0)), t5 = t4.proposition ? classer('le loyer', apres('demain à 9h', t4)) : {};
      const c5 = t5.compose ? ctx.tcDetecterRappelDate(t5.compose, new DateFixe()) : null;
      const t6 = classer('à 9h demain', apres('Rappelle-moi', q0)), t7 = classer('le loyer', apres('Rappelle-moi', q0)), t8 = t7.proposition ? classer('vendredi', apres('le loyer', t7)) : {};
      const t9 = classer('je sais pas', apres('Rappelle-moi', q0));
      verifie('(examen) « le loyer demain 9h », « pour le loyer demain 9h » → « Rappelle-moi de penser au loyer demain 9h » ; « Hugo demain 9h » → carte « Rappel : penser à Hugo » ; « demain à 9h » seul → « Je te fais penser à quoi, demain à 9h ? » puis « le loyer » → le rappel demain 9h ; « le loyer » seul → « Quel jour je te fais penser au loyer … ? » ; « je sais pas » n’est pas un objet',
        t1.compose === 'Rappelle-moi de penser au loyer demain 9h' && t2.compose === 'Rappelle-moi de penser au loyer demain 9h' && !!(c3 && c3.carte && /2026-10-16 \| 09:00-10:00 \| Rappel : penser à Hugo \| rdv/.test(c3.carte))
        && t4.question === 'Je te fais penser à quoi, demain à 9h ?' && t5.compose === 'Rappelle-moi de penser au loyer demain à 9h' && !!(c5 && c5.carte && /Rappel : penser au loyer \| rdv/.test(c5.carte))
        && t6.question === 'Je te fais penser à quoi, à 9h demain ?' && t7.question === 'Quel jour je te fais penser au loyer (par exemple « demain à 9h ») ?' && t8.compose === 'Rappelle-moi de penser au loyer vendredi' && !t9.compose && t9.classe !== 'piece_manquante',
        JSON.stringify([t1.compose, t2.compose, c3 && c3.carte, t4.question, t5.compose, t6.question, t7.question, t8.compose, t9.classe, t9.compose])); }
    // Examen, 3e passage : jamais un rappel « Rappel : penser » ; un moment remplace le moment gardé ; un verbe plus loin dans la phrase.
    { const m0 = classer('demain à 9h', apres('Rappelle-moi', q0));
      const u1 = classer('vendredi plutôt', apres('demain à 9h', m0)), u2 = classer('à 10h', apres('demain à 9h', m0));
      const u3 = u1.proposition ? classer('le loyer', apres('vendredi plutôt', u1)) : {};
      const c3 = u3.compose ? ctx.tcDetecterRappelDate(u3.compose, new DateFixe()) : null;
      const u4 = classer('demain je dois appeler Paul', apres('Rappelle-moi', q0));
      const c4 = u4.compose ? ctx.tcDetecterRappelDate(u4.compose, new DateFixe()) : null;
      const u5 = classer('oui demain 9h', apres('Rappelle-moi', q0)), u6 = classer('c’est pour demain', apres('Rappelle-moi', q0)), u7 = classer('bah le loyer demain', apres('Rappelle-moi', q0));
      const u8 = classer('rdv dentiste mardi 15h', apres('Rappelle-moi', q0));
      verifie('(examen) après « Je te fais penser à quoi, demain à 9h ? » : « vendredi plutôt » → « …, vendredi à 9h ? » puis « le loyer » → vendredi 9h « Rappel : penser au loyer » ; « à 10h » → « …, demain à 10h ? » ; « demain je dois appeler Paul » → « Rappel : appeler Paul » demain ; « oui demain 9h », « c’est pour demain » → quoi ? ; « bah le loyer demain » → penser au loyer ; « rdv dentiste mardi 15h » suit son chemin',
        u1.question === 'Je te fais penser à quoi, vendredi à 9h ?' && !!(c3 && c3.carte && /2026-10-16 \| 09:00-10:00 \| Rappel : penser au loyer \| rdv/.test(c3.carte)) && u2.question === 'Je te fais penser à quoi, demain à 10h ?'
        && !!(c4 && c4.allDay && c4.allDay.titre === 'Rappel : appeler Paul' && c4.allDay.date === iso(1)) && u5.question === 'Je te fais penser à quoi, demain 9h ?' && u6.question === 'Je te fais penser à quoi, demain ?'
        && u7.compose === 'Rappelle-moi de penser au loyer demain' && !u8.compose && u8.question !== TQ,
        JSON.stringify([u1.question, u3.compose, c3 && c3.carte, u2.question, u4.compose, c4, u5.question, u6.question, u7.compose, u8.classe])); }
    // Examen, 4e passage : un moment devant l'infinitif, sans modal ; sinon le moment reste dans la question.
    { const v1 = classer('samedi 10h faire les courses', apres('Rappelle-moi', q0)), v2 = classer('demain matin prendre mes médicaments', apres('Rappelle-moi', q0));
      const cv1 = v1.compose ? ctx.tcDetecterRappelDate(v1.compose, new DateFixe()) : null;
      const v3 = classer('vendredi je vais chez le médecin', apres('Rappelle-moi', q0));
      verifie('(examen) « samedi 10h faire les courses » → « Rappelle-moi de faire les courses samedi 10h » (carte samedi 10h « Rappel : faire les courses ») ; « demain matin prendre mes médicaments » → composé ; « vendredi je vais chez le médecin » → « Je te fais penser à quoi, vendredi ? », le moment gardé',
        v1.compose === 'Rappelle-moi de faire les courses samedi 10h' && !!(cv1 && cv1.carte && /\| 10:00-11:00 \| Rappel : faire les courses \| rdv/.test(cv1.carte)) && v2.compose === 'Rappelle-moi de prendre mes médicaments demain matin'
        && v3.question === 'Je te fais penser à quoi, vendredi ?' && v3.proposition && v3.proposition.momentDit === 'vendredi', JSON.stringify([v1.compose, cv1 && cv1.carte, v2.compose, v3.question, v3.proposition])); }
    { const csmR = extraire('charlySendMessage') || '';
      verifie('un rappel daté avec une heure (« Rappelle-moi de payer le loyer demain à 9h », « … d’appeler le taxi ») échappe à la liste « Pas encore » (« payer », « taxi »), avant la carte du rappel',
        csmR.indexOf('const _unavailMatch = !_isChecklistMsg && !_rappelDit && _unavailable.find(') > -1 && csmR.indexOf('const _rappelDit = (typeof tcDetecterRappelDate === ') > -1 && csmR.indexOf('const _rappelDit') < csmR.indexOf('const _rappelHeure')); }
    verifie('après la question : « laisse tomber » ne crée rien ; « annule le golf » part seul (sans « rappelle-moi ») ; « chaque lundi faire le planning » → la phrase entière au modèle',
      !s7.compose && !(s8.compose || '').startsWith('Rappelle') && s9.compose === 'Rappelle-moi chaque lundi faire le planning',JSON.stringify([s7.classe, s7.compose, s8.classe, s8.compose, s9.compose]));

    // 3. « comment j'ajoute un contact » (#243) : le vrai chemin.
    const aide = ['comment j’ajoute un contact', 'Comment ajouter un contact ?', 'comment je fais pour créer un nouveau contact', 'je veux ajouter un contact', 'ajoute un contact', 'où j’ajoute un contact ?', 'Comment on ajoute des contacts dans l’appli ?'];
    const sansChemin = aide.filter((p) => { const r = classer(p); return !(r.classe === 'aide' && r.nature === 'reponse' && /^Menu ☰ > Mes contacts, puis le bouton vert « \+ Ajouter un contact manuellement » en haut de la page/.test(r.question)); });
    const imp = classer('comment j’importe mes contacts ?');
    verifie('« comment j’ajoute un contact » et ses variantes (' + aide.length + ') → « Menu ☰ > Mes contacts, puis le bouton vert « + Ajouter un contact manuellement » … » (une réponse) ; « comment j’importe mes contacts ? » → « … « 📱 Importer mes contacts » … »',
      !sansChemin.length && imp.classe === 'aide' && /^Menu ☰ > Mes contacts, puis le bouton « 📱 Importer mes contacts »/.test(imp.question), sansChemin.map((p) => p + ' → ' + classer(p).classe).join(' | ') + ' | ' + imp.question);
    verifie('le chemin dit existe dans la page : « Mes contacts » au menu, « + Ajouter un contact manuellement » et « Importer mes contacts » en haut de la page Contacts, « Enregistrer » au formulaire',
      page.indexOf("{id:'contacts', icon:'👥', label:'Mes contacts'}") > -1 && page.indexOf('onclick="addContactManually()"') > -1 && page.indexOf('+ Ajouter un contact manuellement</button>') > -1 && page.indexOf(' Importer mes contacts</button>') > -1 && page.indexOf('>Enregistrer') > -1);
    const pasAide = ['ajoute le numéro de Hugo', 'comment ajouter un rdv', 'ajoute Paul à mes contacts', 'comment j’ajoute un rendez-vous avec Paul'].filter((p) => classer(p).classe === 'aide');
    verifie('« ajoute le numéro de Hugo », « comment ajouter un rdv », « ajoute Paul à mes contacts » ne sont pas l’aide', !pasAide.length, pasAide.join(' | '));

    // 4. « sans Hugo » (#493).
    ctx.contactsList = [{ id: 'h', name: 'Hugo Besnard', referenceCompte: 'R1' }, { id: 'g', name: 'Gaëlle Perrin', referenceCompte: 'R2' }, { id: 'p', name: 'Paul Martin', referenceCompte: 'R3' }];
    const appels = [];
    ctx.tcProposerRdvGroupe = async (refs, duree, preambule, type) => { appels.push(refs.join(',') + ' ' + duree + ' ' + type + ' ' + preambule); };
    const dernier = () => ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {};
    const question = (refs) => { ctx.charlyIA.history = [{ role: 'user', content: 'propose un rendez-vous à Hugo et Gaëlle jeudi après-midi' }, { role: 'assistant', content: 'Par téléphone, en personne ou en visio ?', _questionType: { id: 'q1', references: refs, duree: 1, etat: 'choix' } }]; return ctx.charlyIA.history[1]; };
    let q = question(['R1', 'R2']);
    const g1 = await ctx.tcRetirerDuGroupe('sans Hugo');
    verifie('« propose un rendez-vous à Hugo et Gaëlle jeudi après-midi » → « Par téléphone… ? » → « sans Hugo » : Hugo retiré, relu (« D’accord, sans Hugo Besnard : le rendez-vous est maintenant avec Gaëlle Perrin uniquement. ») et la même question, pour Gaëlle seule ; l’ancienne question est close',
      g1 === true && q._questionType.etat === 'retire' && dernier().content === 'D’accord, sans Hugo Besnard : le rendez-vous est maintenant avec Gaëlle Perrin uniquement. Par téléphone, en personne ou en visio ?'
      && dernier().nature === 'question' && dernier()._questionType.references.join() === 'R2' && dernier()._questionType.etat === 'choix' && /^D’accord, sans Hugo/.test(dernier()._questionType.preambule), dernier().content);
    question(['R1', 'R2']); appels.length = 0;
    const g2 = await ctx.tcRetirerDuGroupe('sans Hugo, en visio');
    question(['R1', 'R2', 'R3']);
    const g3 = await ctx.tcRetirerDuGroupe('juste avec Gaëlle');
    const g3c = dernier().content;
    ctx.charlyIA.history = [{ role: 'assistant', content: 'Rendez-vous à plusieurs', _groupe: { id: 'g1', references: ['R1', 'R2', 'R3'], duree: 2, etat: 'choix', type: 'telephone', creneaux: [] } }];
    const g4 = await ctx.tcRetirerDuGroupe('retire Hugo');
    verifie('« sans Hugo, en visio » → la recherche part pour Gaëlle, en visio, avec la relecture ; « juste avec Gaëlle » (Hugo, Gaëlle, Paul) → Gaëlle seule ; sur la carte des créneaux, « retire Hugo » → la recherche repart pour Gaëlle et Paul (2 h, par téléphone)',
      g2 === true && appels[0] === 'R2 1 visio D’accord, sans Hugo Besnard : le rendez-vous est maintenant avec Gaëlle Perrin uniquement.'
      && g3 === true && /^D’accord, sans Hugo Besnard et Paul Martin : le rendez-vous est maintenant avec Gaëlle Perrin uniquement\./.test(g3c)
      && g4 === true && appels[1] === 'R2,R3 2 telephone D’accord, sans Hugo Besnard : le rendez-vous est maintenant avec Gaëlle Perrin et Paul Martin.', JSON.stringify(appels) + ' | ' + g3c);
    question(['R1', 'R2']);
    const n1 = await ctx.tcRetirerDuGroupe('pas en visio'), n2 = await ctx.tcRetirerDuGroupe('pas jeudi'), n3 = await ctx.tcRetirerDuGroupe('sans lui');
    const n4 = await ctx.tcRetirerDuGroupe('sans Paul'); const n4c = dernier().content;
    question(['R1', 'R2']);
    const n5 = await ctx.tcRetirerDuGroupe('sans Hugo et Gaëlle'); const n5c = dernier().content;
    ctx.charlyIA.history = [{ role: 'assistant', content: 'Tu as un rendez-vous demain.' }];
    const n6 = await ctx.tcRetirerDuGroupe('sans Hugo');
    verifie('« pas en visio », « pas jeudi », « sans lui » gardent leur chemin ; « sans Paul » (pas invité) → « Paul Martin ne fait pas partie de ce rendez-vous… » ; « sans Hugo et Gaëlle » → « Il ne reste personne… » ; sans rendez-vous à plusieurs ouvert, rien',
      n1 === false && n2 === false && n3 === false && n4 === true && n4c === 'Paul Martin ne fait pas partie de ce rendez-vous : il est avec Hugo Besnard et Gaëlle Perrin.' && n5 === true && /^Il ne reste personne/.test(n5c) && n6 === false, [n1, n2, n3, n4c, n5c, n6].join(' | '));
    // Examen : deux Hugo invités.
    ctx.contactsList.push({ id: 'h2', name: 'Hugo Martin', referenceCompte: 'R4' });
    q = question(['R1', 'R4', 'R2']);
    const h1 = await ctx.tcRetirerDuGroupe('sans Hugo'); const h1c = dernier().content; const h1e = q._questionType.etat;
    const h2 = await ctx.tcRetirerDuGroupe('sans Hugo Martin'); const h2c = dernier().content;
    verifie('(examen) deux Hugo invités : « sans Hugo » → « Lequel : Hugo Besnard ou Hugo Martin ? … », rien ne change ; puis « sans Hugo Martin » → Hugo Martin retiré',
      h1 === true && /^Lequel : Hugo Besnard ou Hugo Martin \?/.test(h1c) && h1e === 'choix' && h2 === true && /^D’accord, sans Hugo Martin : le rendez-vous est maintenant avec Hugo Besnard et Gaëlle Perrin\./.test(h2c), h1c + ' | ' + h2c);
    ctx.contactsList = ctx.contactsList.filter((c) => c.id !== 'h2');
    verifie('(examen) « où sont mes contacts ? » → Menu ☰ > Mes contacts (une réponse)', classer('où sont mes contacts ?').classe === 'aide' && /^Tes contacts sont dans Menu ☰ > Mes contacts/.test(classer('où sont mes contacts ?').question), classer('où sont mes contacts ?').question);
    const qt = extraire('tcRendreQuestionType') || '';
    const csm61 = extraire('charlySendMessage') || '';
    verifie('la question du type affiche la relecture d’abord ; « sans Hugo » est lu avant la réponse tapée au type',
      qt.indexOf("(q.preambule ? escapeHTMLSafe(q.preambule) + '<br>' : '') + 'Par téléphone") > -1 && csm61.indexOf('await tcRetirerDuGroupe(text)') > -1 && csm61.indexOf('await tcRetirerDuGroupe(text)') < csm61.indexOf('const _qt = tcQuestionTypeEnAttente();'));

    // 5. « mets-moi à l'heure de Londres » (#612) : le chemin du fuseau.
    const RF = (p) => { const d = ctx.tcDetecterReglage(p); return d ? d.quoi + ' ' + (d.phrase || '') : 'null'; };
    const fus = ['mets-moi à l’heure de Londres', 'passe à l’heure de New York', 'mets l’application à l’heure de Tokyo', 'passe à l’heure anglaise', 'change mon fuseau horaire'];
    const sansFus = fus.filter((p) => RF(p) !== 'ailleurs Je ne peux pas encore le faire d’ici : Paramètres > Affichage > Fuseau horaire.');
    const pasFus = ['quelle heure est-il à Londres ?', 'mets le dentiste à l’heure de Paul', 'mets mon rdv à l’heure de midi', 'mets-moi à l’heure de la réunion', 'décale le dentiste à l’heure de Londres', 'mets-moi à l’heure de pointe'].filter((p) => RF(p) !== 'null');
    verifie('« mets-moi à l’heure de Londres », « passe à l’heure anglaise »… (' + fus.length + ') → « Je ne peux pas encore le faire d’ici : Paramètres > Affichage > Fuseau horaire. » ; « quelle heure est-il à Londres ? », « mets le dentiste à l’heure de Paul »… gardent leur chemin',
      !sansFus.length && !pasFus.length, sansFus.map((p) => p + ' → ' + RF(p)).concat(pasFus.map((p) => p + ' → ' + RF(p))).join(' | '));
    verifie('pas de tiret long ni d assertion arrière dans le bloc 61', bloc.indexOf('MISSION 61') > -1 && !/\(\?<[=!]/.test(bloc) && bloc.indexOf('—') < 0);
    ctx.charlyIA.history = [];
    ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', referenceCompte: 'R3' }];
  }

  titre('19. Mission 62 : une durée n’est pas une heure, le mode d’une demande reçue, les restes du rappel seul');
  {
    // 1. « bloque 1h pour le devis de M. Garcia mercredi 16h » (#405) : l'heure est 16h, la durée 1h.
    const H = (t) => { const h = ctx.tcHeureDansTexte(ctx.tcSansAccents(t)); return h ? h.h + 'h' + (h.m || '') : 'null'; };
    verifie('« bloque 1h pour le devis de M. Garcia mercredi 16h » → 16h ; « réserve-moi 1h30 vendredi à 9h » → 9h ; « pendant 2 heures jeudi 15h » → 15h ; seules, « bloque 1h demain », « dans 2h », « rdv demain 10h », « de 14h à 16h » ne changent pas',
      H('bloque 1h pour le devis de M. Garcia mercredi 16h') === '16h' && H('réserve-moi 1h30 vendredi à 9h') === '9h' && H('pendant 2 heures jeudi 15h') === '15h'
      && H('bloque 1h demain') === '1h' && H('dans 2h') === '2h' && H('rdv demain 10h') === '10h' && H('de 14h à 16h') === '14h',
      ['bloque 1h pour le devis de M. Garcia mercredi 16h', 'réserve-moi 1h30 vendredi à 9h', 'pendant 2 heures jeudi 15h', 'bloque 1h demain', 'dans 2h', 'rdv demain 10h', 'de 14h à 16h'].map(H).join(' '));
    verifie('la durée demandée : « bloque 1h30 pour le devis mercredi 16h » → 90 min, « bloque 2h … 16h » → 120 ; sans heure de début ou sans durée → 0 ; « de 14h à 16h » → 120 (la plage)',
      ctx.tcDureeDemandee('bloque 1h30 pour le devis mercredi 16h') === 90 && ctx.tcDureeDemandee('bloque 2h pour le devis mercredi 16h') === 120
      && ctx.tcDureeDemandee('bloque 2h demain') === 0 && ctx.tcDureeDemandee('rdv mercredi 16h') === 0 && ctx.tcDureeDemandee('de 14h à 16h') === 120);
    verifie('le modèle qui dit « à 16h, tu as … le déjeuner de 12h à 13h. Je te propose donc … 15h-16h » annonce un autre créneau ; « 16h est libre, je te propose : » non',
      ctx.tcAnnonceAutreCreneau('Mercredi 28 octobre 2026 à 16h, tu as une rencontre avec Paul pour le déjeuner de 12h à 13h. Je te propose donc de bloquer le créneau suivant : 15h-16h pour le devis de M. Garcia. Ça te convient ?')
      && !ctx.tcAnnonceAutreCreneau('16h est libre, je te propose ce créneau :'));

    // 2. « C'est en visio ou en vrai avec Hugo ? » (#514) : le mode de la demande reçue, puis des rendez-vous.
    ctx.contactsList = [{ id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', phone: '06', referenceCompte: 'GP1' }, { id: 'p', name: 'Paul Martin', phone: '06' }];
    const R1 = [{ reference: 'HQ1', with: 'Hugo Besnard', thread: [{ from: 'them', texte: 'Hugo Besnard te demande un rendez-vous (en personne).', genre: 'demande_rdv', rdv: 990001, type: 'physique', traite: false }] }];
    const R5 = [{ reference: 'HQ1', with: 'Hugo Besnard', thread: [{ from: 'them', texte: 'Hugo Besnard te demande un rendez-vous (en visio).', genre: 'demande_rdv', rdv: 990003, type: 'visio', traite: false }] }];
    const poser = (rc) => { ctx.localStorage = { getItem: (k) => (k === 'tc_conversations' && rc) ? JSON.stringify(rc) : null, setItem() {} }; };
    const M = (t, rc, evs) => { poser(rc); ctx.events = evs || agenda(); ctx.charlyIA.history = []; const r = ctx.tcRepondreModeRdv(t); const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {}; return r ? d.content : 'false'; };
    const m1 = M('C’est en visio ou en vrai avec Hugo ?', R1), m2 = M('le rdv avec Hugo c’est en visio ?', R5), m3 = M('Hugo, c’est par téléphone ou en personne ?', R1);
    verifie('« C’est en visio ou en vrai avec Hugo ? » (demande reçue en personne) → « La demande de rendez-vous de Hugo Besnard est en personne. Elle attend ta réponse dans la messagerie. » ; en visio → « … est en visio. » ; « Hugo, c’est par téléphone ou en personne ? » → la même lecture',
      m1 === 'La demande de rendez-vous de Hugo Besnard est en personne. Elle attend ta réponse dans la messagerie.' && m2 === 'La demande de rendez-vous de Hugo Besnard est en visio. Elle attend ta réponse dans la messagerie.' && m3 === m1, [m1, m2, m3].join(' | '));
    const visio = agenda().concat([ev('hv', 'Point avec Hugo', 2, 11, 0, 12, 0, { contact: 'h', type: 'visio' })]);
    const sansType = agenda().concat([ev('hp', 'Café Hugo', 3, 9, 0, 10, 0)]);
    const m4 = M('C’est en visio ou en vrai avec Hugo ?', null, visio), m5 = M('mon rendez-vous avec Hugo, c’est en personne ?', null, sansType), m6 = M('C’est en visio ou en vrai avec Hugo ?', null, agenda());
    const m7 = M('Comment se passe le rendez-vous avec Hugo ?', R1, visio);
    verifie('sans demande : le rendez-vous à venir avec Hugo → « Ton rendez-vous « Point avec Hugo », … : en visio. » ; sans type noté → « aucun mode noté, donc en personne » ; rien avec Hugo → « Je ne vois ni demande reçue ni rendez-vous à venir avec Hugo Besnard … » ; demande ET rendez-vous → les deux',
      /^Ton rendez-vous « Point avec Hugo », .+ \(11h à 12h\) : en visio\.$/.test(m4) && /^Ton rendez-vous « Café Hugo », .+ : aucun mode noté, donc en personne\.$/.test(m5)
      && m6 === 'Je ne vois ni demande reçue ni rendez-vous à venir avec Hugo Besnard : il n’y a pas de mode à lire.'
      && /^La demande de rendez-vous de Hugo Besnard est en personne\. .+ Ton rendez-vous déjà prévu, « Point avec Hugo », .+ : en visio\.$/.test(m7), [m4, m5, m6, m7].join(' | '));
    const pas = ['propose à Hugo un rdv en visio ?', 'passe le rdv avec Hugo en visio', 'Rdv avec Hugo en visio jeudi 10h', 'c’est en visio ?', 'En vrai, c’est quand mon rdv avec Hugo ?', 'comment ça se passe avec Hugo ?',
      'tu peux demander à Hugo si c’est en visio ?', 'Demande à Hugo si c’est en visio', 'on fait ça en visio avec Hugo jeudi 10h ?', 'appelle Hugo'].filter((t) => M(t, R1) !== 'false');
    verifie('pas une question de mode : « propose à Hugo un rdv en visio ? », « passe le rdv avec Hugo en visio », « c’est en visio ? » (personne), « En vrai, c’est quand… », « comment ça se passe avec Hugo ? », « demande à Hugo si… », « appelle Hugo »', !pas.length, pas.join(' | '));
    { poser(R1); ctx.events = agenda(); ctx.charlyIA.history = [{ role: 'assistant', content: 'Par téléphone, en personne ou en visio ?', _questionType: { id: 'q', references: ['HQ1'], duree: 1, etat: 'choix' } }];
      verifie('« Par téléphone, en personne ou en visio ? » en attente : « en visio avec Hugo ? » est sa réponse, pas une question de mode', ctx.tcRepondreModeRdv('en visio ou en vrai avec Hugo ?') === false); }
    // Examen, 1er passage : un nom complet ne désigne que cette personne ; un nom de famille partagé → lequel ; pas une question de mode.
    { const avecMartin = [{ id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'hm', name: 'Hugo Martin', phone: '06' }, { id: 'p', name: 'Paul Martin', phone: '06' }];
      ctx.contactsList = avecMartin;
      const evs = agenda().concat([ev('hmv', 'Point Hugo', 2, 11, 0, 12, 0, { contact: 'hm', type: 'visio' }), ev('pc', 'Café Paul', 3, 9, 0, 10, 0, { contact: 'p', type: 'visio' })]);
      const n1 = M('C’est en visio avec Hugo Martin ?', R5, evs), n2 = M('C’est en visio ou en vrai avec Martin ?', R5, evs), n3 = M('c’est en visio, Paul et Hugo ?', R5, evs);
      verifie('(examen) « C’est en visio avec Hugo Martin ? » → le seul rendez-vous de Hugo Martin (ni la demande de Hugo Besnard, ni Café Paul) ; « … avec Martin ? » → « Lequel : Hugo Martin ou Paul Martin ? … »',
        /^Ton rendez-vous « Point Hugo », .+ : en visio\.$/.test(n1) && /^Lequel : Hugo Martin ou Paul Martin \?/.test(n2) && /^Lequel : Hugo Besnard ou Hugo Martin \?/.test(n3), [n1, n2, n3].join(' | '));
      const pasMode = ['Est-ce que Hugo est dispo en visio demain ?', 'Est-ce que je peux faire le rdv avec Hugo en visio ?', 'Est-ce que Paul a Teams ?', 'c’est quoi le lien visio avec Paul ?', 'est-ce que la visio avec Paul est à 9h ?'].filter((t) => M(t, R5, evs) !== 'false');
      verifie('(examen) disponibilité, possibilité, outil, lien, heure : pas une question de mode', !pasMode.length, pasMode.join(' | '));
      ctx.contactsList = [{ id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', phone: '06', referenceCompte: 'GP1' }, { id: 'p', name: 'Paul Martin', phone: '06' }]; }
    const csm62 = extraire('charlySendMessage') || '';
    verifie('charlySendMessage : la question du mode passe après « sans Hugo », avant la réponse tapée au type et avant le classement',
      csm62.indexOf('tcRepondreModeRdv(text)') > csm62.indexOf('await tcRetirerDuGroupe(text)') && csm62.indexOf('tcRepondreModeRdv(text)') < csm62.indexOf('const _qt = tcQuestionTypeEnAttente();')
      && csm62.indexOf('tcRepondreModeRdv(text)') < csm62.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);'));

    // 3. Les restes du rappel seul (examen, mission 61).
    const q0 = classer('Rappelle-moi');
    const apres = (texte, r) => [{ role: 'user', content: texte }, { role: 'assistant', content: r.question, nature: 'question', _classement: r.classe, _proposition: r.proposition || null, _texte: texte }];
    const w1 = classer('demain la facture', apres('Rappelle-moi', q0));
    const cw1 = w1.compose ? ctx.tcDetecterRappelDate(w1.compose, new DateFixe()) : null;
    const w2 = classer('à 18h prendre le train', apres('Rappelle-moi', q0));
    const w3 = w2.proposition ? classer('demain', apres('à 18h prendre le train', w2)) : {};
    const cw3 = w3.compose ? ctx.tcDetecterRappelDate(w3.compose, new DateFixe()) : null;
    const w4 = classer('2 heures avant le match', apres('Rappelle-moi', q0)), w5 = classer('la veille du rdv', apres('Rappelle-moi', q0));
    const w6 = classer('vendredi je vais chez le médecin', apres('Rappelle-moi', q0)), w7 = classer('demain je sais pas', apres('Rappelle-moi', q0));
    verifie('« demain la facture » → « Rappelle-moi de penser à la facture demain » (journée de demain « Rappel : penser à la facture ») ; « à 18h prendre le train » → « Quel jour je te fais penser à « prendre le train » (par exemple « demain ») ? » puis « demain » → demain 18h ; « 2 heures avant le match », « la veille du rdv » → la phrase entière au modèle ; « vendredi je vais chez le médecin », « demain je sais pas » ne changent pas',
      w1.compose === 'Rappelle-moi de penser à la facture demain' && !!(cw1 && cw1.allDay && cw1.allDay.date === iso(1) && cw1.allDay.titre === 'Rappel : penser à la facture')
      && w2.question === 'Quel jour je te fais penser à « prendre le train » (par exemple « demain ») ?' && w3.compose === 'Rappelle-moi de prendre le train demain à 18h' && !!(cw3 && cw3.carte && /\| 18:00-19:00 \| Rappel : prendre le train \| rdv/.test(cw3.carte))
      && w4.compose === 'Rappelle-moi 2 heures avant le match' && w5.compose === 'Rappelle-moi la veille du rdv'
      && w6.question === 'Je te fais penser à quoi, vendredi ?' && w7.question === 'Je te fais penser à quoi, demain ?',
      JSON.stringify([w1.compose, cw1, w2.question, w3.compose, cw3 && cw3.carte, w4.compose || w4.question, w5.compose || w5.question, w6.question, w7.question || w7.classe]));
    // Examen, 1er passage : une date en chiffres en tête (« le 3 novembre la facture ») reste le moment entier.
    { const x1 = classer('le 3 novembre la facture', apres('Rappelle-moi', q0)), x2 = classer('jeudi 5 novembre la facture', apres('Rappelle-moi', q0)), x3 = classer('le 3 la facture', apres('Rappelle-moi', q0));
      const T = (x) => { const r = x.compose ? ctx.tcDetecterRappelDate(x.compose, new DateFixe()) : null; return r ? (r.allDay ? r.allDay.titre + ' ' + r.allDay.date : r.carte) : 'aucun'; };
      verifie('(examen) « le 3 novembre la facture », « jeudi 5 novembre la facture », « le 3 la facture » → « Rappel : penser à la facture » le 3 ou le 5 novembre (jamais « penser à novembre… » ni « … le 3 » dans le titre)',
        T(x1) === 'Rappel : penser à la facture 2026-11-03' && T(x2) === 'Rappel : penser à la facture 2026-11-05' && T(x3) === 'Rappel : penser à la facture 2026-11-03',
        JSON.stringify([x1.compose, T(x1), x2.compose, T(x2), x3.compose, T(x3)])); }
    verifie('pas de tiret long ni d assertion arrière dans le bloc 62', bloc.indexOf('MISSION 62') > -1 && !/\(\?<[=!]/.test(bloc) && bloc.indexOf('—') < 0);
    poser(null); ctx.events = agenda(); ctx.charlyIA.history = [];
    ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', referenceCompte: 'R3' }];
  }

  titre('20. Mission 63 : une réponse vague ne crée rien, « la réunion est passée à 15h », les restes de la 62');
  {
    ['tcDeplacementLocal', 'tcDepartsSemaineProchaine', 'tcRepondreDeplacement', 'tcReponsePrevenir', 'tcNatureReponse', 'tcHeuresEnLettres', 'tcDetecterRappelDate'].forEach((n) => {
      if (typeof ctx[n] === 'function') return;
      const src = extraire(n); if (src) vm.runInContext(src, ctx); else if (n !== 'tcHeuresEnLettres') verifie(n + ' existe', false);
    });
    // 1. « n'importe » après « quand suis-je libre demain ? » (#176, passage 18).
    const rep176 = 'Je bloque donc demain de 9h à 12h pour toi. [AGENDA] 2026-10-16 | 09:00-12:00 | Mon temps libre | temps_libre [/AGENDA] Tu souhaites planifier quelque chose pendant ce créneau ?';
    const P176 = 'Je te propose « Mon temps libre » 2026-10-16, de 9h à 12h. Je l’ajoute à ton agenda ? Réponds « oui » ou « non ».';
    const vagues = ["n'importe", 'peu importe', 'Comme tu veux !', 'à toi de voir', 'bah n’importe quand', 'choisis', 'je te laisse choisir', 'ça m’est égal'];
    const ratesV = vagues.filter((t) => ctx.tcSansCarteApresReponseVague(rep176, t) !== P176);
    verifie('#176 « n’importe », « peu importe », « comme tu veux », « à toi de voir »… → « Je te propose « Mon temps libre » …, de 9h à 12h. Je l’ajoute à ton agenda ? Réponds « oui » ou « non ». » (aucun bloc, nature question)',
      !ratesV.length && ctx.tcNatureReponse(P176) === 'question' && !(ctx.extractAgendaProposals(P176) || []).length, ratesV.map((t) => t + ' → ' + ctx.tcSansCarteApresReponseVague(rep176, t)).join(' | '));
    const nonVagues = ['demain 10h', 'les deux', 'oui', "n'importe quoi", 'mets-le à 10h', 'le premier'].filter((t) => ctx.tcSansCarteApresReponseVague(rep176, t) !== rep176);
    verifie('« demain 10h », « les deux », « oui », « n’importe quoi », « mets-le à 10h », « le premier » : la carte reste', !nonVagues.length, nonVagues.join(' | '));
    const deux = ctx.tcSansCarteApresReponseVague('Voici. [AGENDA]\n2026-10-16 | 09:00-10:00 | Sport | perso\n2026-10-17 | 14:30-15:00 | Lecture | perso\n[/AGENDA]', 'peu importe');
    verifie('deux blocs → la liste des deux et « Je les ajoute à ton agenda ? » ; un texte sans bloc ne change pas',
      deux === 'Je te propose :\n• « Sport » 2026-10-16, de 9h à 10h\n• « Lecture » 2026-10-17, de 14h30 à 15h\nJe les ajoute à ton agenda ? Réponds « oui » ou « non ».' && ctx.tcSansCarteApresReponseVague('Tu es libre de 9h à 12h.', 'peu importe') === 'Tu es libre de 9h à 12h.', deux);
    const csm63 = extraire('charlySendMessage') || '';
    verifie('charlySendMessage : la réponse vague est lue juste avant tcSansCarteApresQuestion, après la fausse action, avant les autres garde-fous',
      csm63.indexOf("reply = tcSansFaussesActions(reply);\n    // « n'importe », « peu importe », « comme tu veux » : Charly propose et demande, rien n'est créé (mission 63).\n    if (typeof tcSansCarteApresReponseVague === 'function') reply = tcSansCarteApresReponseVague(reply, text);\n    reply = tcSansCarteApresQuestion(reply, text);\n") > -1);

    // 2. « La réunion est passée à 15h » (#321, passage 18) : la relecture, puis « oui » déplace, « non » ne change rien.
    const avecReunion = () => agenda().concat([ev('reunion', 'Réunion équipe', 5, 14, 0, 15, 0)]);
    const dernier = () => ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {};
    const attente = () => vm.runInContext('_tcDeplacementEnAttente', ctx);
    const annonce = async (t) => { ctx.events = avecReunion(); ctx.charlyIA.history = []; vm.runInContext('_tcDeplacementEnAttente = null;', ctx); return ctx.tcRepondreChangementAnnonce(t); };
    const place = (id) => { const e = ctx.events.find((x) => x.id === id); return e.date + ' ' + e.startH + ':' + e.startM + '-' + e.endH + ':' + e.endM; };
    let ok1 = await annonce('La réunion est passée à 15h');
    const q321 = dernier();
    verifie('#321 « La réunion est passée à 15h » → « Tu veux que je décale « Réunion équipe » ? Avant : mardi 14h à 15h, Après : 15h à 16h. Réponds « oui » ou « non ». », rien ne bouge avant la réponse',
      ok1 === true && q321.content === 'Tu veux que je décale « Réunion équipe » ?\n• Avant : 2026-10-20, 14h à 15h\n• Après : 2026-10-20, 15h à 16h\nRéponds « oui » ou « non ».' && q321.nature === 'question'
      && place('reunion') === '2026-10-20 14:0-15:0' && attente() && attente().confirmer === true, JSON.stringify(q321.content));
    const okOui = await ctx.tcRepondreDeplacement('oui');
    verifie('« oui » → « Réunion équipe » mardi 15h-16h, « C’est fait » ; plus rien n’attend', okOui === true && place('reunion') === '2026-10-20 15:0-16:0' && /C'est fait, rendez-vous déplacé/.test(dernier().content) && !attente(), place('reunion'));
    await annonce('La réunion est passée à 15h');
    const okNon = await ctx.tcRepondreDeplacement('non');
    verifie('« non » → « D’accord, je ne change rien. », la réunion reste à 14h', okNon === true && dernier().content === 'D’accord, je ne change rien.' && place('reunion') === '2026-10-20 14:0-15:0' && !attente(), dernier().content);
    await annonce('La réunion est passée à 15h');
    const okAutre = await ctx.tcRepondreDeplacement('rdv coiffeur jeudi 10h');
    verifie('une autre demande à la place de oui / non : rien ne bouge, le message suit son chemin (la page dit qu’elle laisse tomber)', okAutre === false && place('reunion') === '2026-10-20 14:0-15:0' && !attente());
    const formes = [['la réunion de mardi a été décalée à 16h30', 'reunion', '2026-10-20 16:30-17:30'], ['Le golf est repoussé à mardi', 'golf', '2026-10-20 14:0-16:0'], ['Bon, la réunion est finalement à 16h', 'reunion', '2026-10-20 16:0-17:0'], ['la réunion passe à 9h', 'reunion', '2026-10-20 9:0-10:0']];
    const ratesF = [];
    for (const [t, id, attendu] of formes) { const r = await annonce(t); const a = attente(); if (!(r === true && a && a.confirmer && a.liste[0].ev.id === id && (a.liste[0].p.date + ' ' + a.liste[0].p.startH + ':' + a.liste[0].p.startM + '-' + a.liste[0].p.endH + ':' + a.liste[0].p.endM) === attendu)) ratesF.push(t + ' → ' + r + ' ' + JSON.stringify(dernier().content)); }
    verifie('« la réunion de mardi a été décalée à 16h30 », « le golf est repoussé à mardi », « la réunion est finalement à 16h », « la réunion passe à 9h » → la même relecture', !ratesF.length, ratesF.join(' | '));
    await annonce('Le golf est repoussé à mardi');
    verifie('la nouvelle place chevauche un autre rendez-vous : la relecture le dit (« À cette heure-là, tu as déjà « Réunion équipe » (14h à 15h). »)', /\n• À cette heure-là, tu as déjà « Réunion équipe » \(14h à 15h\)\.\nRéponds/.test(dernier().content), dernier().content);
    await annonce('le dentiste passe à 17h');
    await ctx.tcRepondreDeplacement('oui');
    await new Promise((r) => setTimeout(r, 50)); 
    verifie('un rendez-vous avec un contact : après « oui », la question habituelle (mission 73 : créneaux proposés à Marc Dupont, un accord)', /^Je déplace ton rendez-vous « Dentiste » avec Marc\.\n[\s\S]*\nvendredi 16 octobre : 17h\.\n[\s\S]*\nJe lui envoie \?$/.test(dernier().content) && attente() && !attente().confirmer, dernier().content);
    const ratesN = [];
    for (const t of ['La réunion est passée à 15h ?', 'Le train est passé à 15h', 'La réunion est passée', 'la réunion est à 15h', 'elle est passée à 15h', 'Hugo est passé à 15h', 'la réunion est passée à la trappe']) { if (await annonce(t)) ratesN.push(t + ' → ' + dernier().content); }
    verifie('une question, un rendez-vous absent (« le train »), « la réunion est passée », « la réunion est à 15h », « elle / Hugo est passé à 15h » : rien ici (le chemin habituel, puis le modèle)', !ratesN.length && ctx.charlyIA.history.length === 0, ratesN.join(' | '));
    // Examen, 1er passage. (1) « oui mais à 16h » ne déplace pas à 15h : la relecture recommence à 16h.
    const relu = () => { const a = attente(); return a && a.confirmer && a.liste.length === 1 ? a.liste[0].p.date + ' ' + a.liste[0].p.startH + ':' + a.liste[0].p.startM + '-' + a.liste[0].p.endH + ':' + a.liste[0].p.endM : 'rien'; };
    const ratesR = [];
    for (const [rep, attendu] of [['oui mais à 16h', '2026-10-20 16:0-17:0'], ['non plutôt 16h', '2026-10-20 16:0-17:0'], ['oui mais plutôt jeudi', '2026-10-22 15:0-16:0'], ['ok mais à 10h30', '2026-10-20 10:30-11:30']]) {
      await annonce('La réunion est passée à 15h');
      const r = await ctx.tcRepondreDeplacement(rep);
      if (!(r === true && relu() === attendu && place('reunion') === '2026-10-20 14:0-15:0' && /^Tu veux que je décale « Réunion équipe » \?/.test(dernier().content))) ratesR.push(rep + ' → ' + r + ' ' + relu() + ' ' + place('reunion'));
    }
    for (const rep of ['oui mais', 'oui mais je préfère annuler', 'oui et préviens Hugo à 16h']) {
      await annonce('La réunion est passée à 15h');
      const r = await ctx.tcRepondreDeplacement(rep);
      if (!(r === false && place('reunion') === '2026-10-20 14:0-15:0' && !attente())) ratesR.push(rep + ' → ' + r + ' ' + place('reunion'));
    }
    for (const rep of ['ok vas-y', 'oui stp', 'ouais', 'oui merci Charly']) {
      await annonce('La réunion est passée à 15h');
      const r = await ctx.tcRepondreDeplacement(rep);
      if (!(r === true && place('reunion') === '2026-10-20 15:0-16:0')) ratesR.push(rep + ' → ' + r + ' ' + place('reunion'));
    }
    verifie('(examen) « oui mais à 16h », « non plutôt 16h », « oui mais plutôt jeudi », « ok mais à 10h30 » → une nouvelle relecture à cette place, rien ne bouge ; « oui mais », « oui mais je préfère annuler », « oui et préviens Hugo à 16h » → rien ne bouge, le message suit son chemin ; « ok vas-y », « oui stp », « ouais », « oui merci Charly » → déplacé à 15h',
      !ratesR.length, ratesR.join(' | '));
    // Examen, 2e passage : « d’accord », « ça marche », « parfait », « c’est bon » seuls sont un oui.
    const ratesA = [];
    for (const rep of ['d’accord', 'daccord', 'ça marche', 'parfait', 'c’est bon', 'ok pour moi', 'entendu !']) {
      await annonce('La réunion est passée à 15h');
      const r = await ctx.tcRepondreDeplacement(rep);
      if (!(r === true && place('reunion') === '2026-10-20 15:0-16:0' && !attente())) ratesA.push(rep + ' → ' + r + ' ' + place('reunion'));
    }
    verifie('(examen) « d’accord », « daccord », « ça marche », « parfait », « c’est bon », « ok pour moi », « entendu ! » après la relecture → déplacé à 15h', !ratesA.length, ratesA.join(' | '));
    // (2) oui / ok en tête est une acceptation : la carte reste (sinon Charly redemanderait sans fin) ; « quand tu veux » aussi.
    const acceptes = ['oui comme tu veux', 'ok peu importe', 'oui je te laisse choisir', 'oui n’importe', 'oui quand tu veux', 'quand tu veux', 'ouais peu importe'].filter((t) => ctx.tcSansCarteApresReponseVague(rep176, t) !== rep176);
    verifie('(examen) « oui comme tu veux », « ok peu importe », « oui je te laisse choisir », « oui n’importe », « quand tu veux » : une acceptation, la carte reste', !acceptes.length, acceptes.join(' | '));
    // (3) « passer » au sens de « venir » : une personne, « vers », une heure déjà passée.
    {
      const sauf = ctx.events;
      const avecVenues = () => avecReunion().concat([ev('plombier', 'Plombier', 1, 14, 0, 15, 0), ev('fille', 'Anniversaire de ma fille', 2, 16, 0, 18, 0), ev('livraison', 'Livraison canapé', 1, 9, 0, 12, 0), ev('point', 'Point budget', 0, 15, 0, 16, 0)]);
      const venue = async (t) => { ctx.events = avecVenues(); ctx.charlyIA.history = []; vm.runInContext('_tcDeplacementEnAttente = null;', ctx); return ctx.tcRepondreChangementAnnonce(t); };
      const ratesP = [];
      for (const t of ['le plombier est passé à 10h', 'le plombier est passé vers 10h', 'ma fille est passée à 15h', 'la livraison est passée à 10h', 'la réunion est passée vers 16h', 'le point est passé à 9h']) { if (await venue(t)) ratesP.push(t + ' → ' + dernier().content); }
      const okP = [];
      for (const [t, id] of [['le point est décalé à 9h', 'point'], ['le plombier est décalé à 10h', 'plombier'], ['la livraison a été repoussée à 15h', 'livraison'], ['le point est passé à 17h', 'point']]) { const r = await venue(t); const a = attente(); if (!(r === true && a && a.liste[0].ev.id === id)) okP.push(t + ' → ' + r); }
      verifie('(examen) « le plombier est passé à 10h / vers 10h », « ma fille est passée à 15h », « la livraison est passée à 10h », « la réunion est passée vers 16h », « le point est passé à 9h » (9h déjà passé aujourd’hui) : rien ; « décalé », « repoussé », « le point est passé à 17h » : la relecture',
        !ratesP.length && !okP.length, ratesP.concat(okP).join(' | '));
      ctx.events = sauf;
    }
    // (4) Un nom précis vise ce seul rendez-vous, jamais « Lequel ? ».
    {
      const deuxReunions = () => avecReunion().concat([ev('client', 'Réunion client', 6, 10, 0, 11, 0)]);
      const nomme = async (t) => { ctx.events = deuxReunions(); ctx.charlyIA.history = []; vm.runInContext('_tcDeplacementEnAttente = null;', ctx); return ctx.tcRepondreChangementAnnonce(t); };
      const r1 = await nomme('la réunion client est passée à 11h'), a1 = relu(), id1 = attente() && attente().liste[0].ev.id;
      const r2 = await nomme('la réunion d’équipe est décalée à demain 10h'), a2 = relu(), id2 = attente() && attente().liste[0].ev.id;
      const r3 = await nomme('la réunion est passée à 16h'), c3 = dernier().content;
      verifie('(examen) « la réunion client est passée à 11h » → « Réunion client » 11h-12h ; « la réunion d’équipe est décalée à demain 10h » → « Réunion équipe » demain 10h ; « la réunion est passée à 16h » (deux réunions) → « Lequel ? »',
        r1 === true && id1 === 'client' && a1 === '2026-10-21 11:0-12:0' && r2 === true && id2 === 'reunion' && a2 === '2026-10-16 10:0-11:0' && r3 === true && /Lequel veux-tu déplacer \?$/.test(c3) && !attente(),
        [r1, id1, a1, r2, id2, a2, r3, c3].join(' | '));
      // Examen, 2e passage : un nom précis introuvable ne vise jamais un autre rendez-vous.
      ctx.events = avecReunion(); ctx.charlyIA.history = []; vm.runInContext('_tcDeplacementEnAttente = null;', ctx);
      const r4 = await ctx.tcRepondreChangementAnnonce('la réunion client est passée à 11h');
      verifie('(examen) seule « Réunion équipe » existe : « la réunion client est passée à 11h » → rien ici (le modèle), jamais « Réunion équipe » à 11h', r4 === false && !attente() && ctx.charlyIA.history.length === 0, r4 + ' ' + (dernier().content || ''));
      ctx.events = avecReunion();
      const dl = (t) => { const d = ctx.tcDeplacementLocal(t, new DateFixe()); return d && d.liste ? d.liste[0].p.date + ' ' + d.liste[0].p.startH : 'null'; };
      verifie('(examen) tapé, « décale la réunion à demain 10h » → demain (jamais la semaine d’après) ; « décale la réunion de mardi à jeudi » → le jeudi qui suit (22)',
        dl('décale la réunion à demain 10h') === '2026-10-16 10' && dl('décale la réunion de mardi à jeudi') === '2026-10-22 14', [dl('décale la réunion à demain 10h'), dl('décale la réunion de mardi à jeudi')].join(' | '));
    }
    verifie('charlySendMessage : « la réunion est passée à 15h » est lu juste après la question du mode, avant les réponses attendues et le classement',
      csm63.indexOf('await tcRepondreChangementAnnonce(text)) return;') > csm63.indexOf('tcRepondreModeRdv(text)) return;') && csm63.indexOf('await tcRepondreChangementAnnonce(text)) return;') < csm63.indexOf('if (_tcDeplacementEnAttente) {')
      && csm63.indexOf('await tcRepondreChangementAnnonce(text)) return;') < csm63.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);'));
    ctx.events = agenda(); ctx.charlyIA.history = []; vm.runInContext('_tcDeplacementEnAttente = null;', ctx);

    // 3. Les restes de la 62.
    const q0 = classer('Rappelle-moi');
    const apres = (texte, r) => [{ role: 'user', content: texte }, { role: 'assistant', content: r.question, nature: 'question', _classement: r.classe, _proposition: r.proposition || null, _texte: texte }];
    const T = (p) => { const x = classer(p, apres('Rappelle-moi', q0)); const r = x.compose ? ctx.tcDetecterRappelDate(x.compose, new DateFixe()) : null; return r ? (r.allDay ? r.allDay.titre + ' ' + r.allDay.date : r.carte) : 'aucun : ' + (x.question || x.classe); };
    verifie('« le 1er novembre la facture », « le 1er la facture » → « Rappel : penser à la facture » le 1er novembre ; « le 3 novembre payer le loyer », « le 1er novembre payer le loyer » → « Rappel : payer le loyer » (jamais « penser à payer… ») ; « demain payer le loyer » ne change pas',
      T('le 1er novembre la facture') === 'Rappel : penser à la facture 2026-11-01' && T('le 1er la facture') === 'Rappel : penser à la facture 2026-11-01'
      && T('le 3 novembre payer le loyer') === 'Rappel : payer le loyer 2026-11-03' && T('le 1er novembre payer le loyer') === 'Rappel : payer le loyer 2026-11-01' && T('demain payer le loyer') === 'Rappel : payer le loyer 2026-10-16',
      ['le 1er novembre la facture', 'le 1er la facture', 'le 3 novembre payer le loyer', 'le 1er novembre payer le loyer', 'demain payer le loyer'].map(T).join(' | '));
    const H63 = (t) => { const h = ctx.tcHeureDansTexte(t.toLowerCase()); return h ? h.h + 'h' + (h.m === null ? '' : h.m) : 'null'; };
    verifie('« réserve la salle 14h 16h » → 14h (jamais 14h16), durée 120 ; « 14h30 », « 14 h 30 », « 14:30 », « 9h 30 minutes » gardent leurs minutes',
      H63('réserve la salle 14h 16h') === '14h' && ctx.tcDureeDemandee('réserve la salle 14h 16h') === 120 && H63('rdv 14h30') === '14h30' && H63('rdv 14 h 30') === '14h30' && H63('rdv à 14:30') === '14h30' && H63('rdv 9h 30 minutes') === '9h30'
      && ctx.tcDureeDemandee('rdv 14h30') === 0 && ctx.tcHeuresCitees('salle 14h 16h').length === 2,
      ['réserve la salle 14h 16h', 'rdv 14h30', 'rdv 14 h 30', 'rdv à 14:30', 'rdv 9h 30 minutes'].map(H63).join(' ') + ' / ' + ctx.tcDureeDemandee('réserve la salle 14h 16h'));
    verifie('pas de tiret long ni d assertion arrière dans le bloc 63', bloc.indexOf('MISSION 63') > -1 && !/\(\?<[=!]/.test(bloc) && bloc.slice(bloc.indexOf('MISSION 63')).indexOf('—') < 0);
  }

  titre('21. Mission 64 : la réunion la plus proche, « n’importe » proposé par la page, « déj gaëlle ven 12h30 », « décale tout lundi », « même heure… » seul, les blocs non fermés');
  {
    ['tcRepondreDeplacementPeriode', 'tcCorrigerAbreviations'].forEach((n) => {
      if (typeof ctx[n] === 'function') return;
      const src = extraire(n); if (src) vm.runInContext(src, ctx); else verifie(n + ' existe', false);
    });
    ['TC_ABREVIATIONS', 'TC_ABREVIATIONS_AVANT_JOUR', 'TC_ABREVIATIONS_JOURS'].forEach((c) => { if (vm.runInContext('typeof ' + c, ctx) === 'undefined') { const src = extraireConst(c, c === 'TC_ABREVIATIONS' ? '\\};\\n' : ';\\n'); if (src) vm.runInContext(src, ctx); } });
    if (vm.runInContext('typeof TC_ABREVIATIONS_PHRASES', ctx) === 'undefined') { const src = extraireConst('TC_ABREVIATIONS_PHRASES', "'mes rdv'\\]\\];\\n"); if (src) vm.runInContext(src, ctx); }
    const dernier = () => ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {};
    const attente = () => vm.runInContext('_tcDeplacementEnAttente', ctx);
    const relu = () => { const a = attente(); return a && a.confirmer ? a.liste.map((x) => x.ev.id + ' ' + x.p.date + ' ' + x.p.startH + ':' + x.p.startM + '-' + x.p.endH + ':' + x.p.endM).join(', ') : 'rien'; };
    const remise = (evs) => { ctx.events = evs; ctx.charlyIA.history = []; vm.runInContext('_tcDeplacementEnAttente = null; _tcCreneauVagueEnAttente = null; var _tcDeplacementPeriode = null; _tcSuppressionEnAttente = null; _tcSuppressionChoix = null;', ctx); };

    // 1. « La réunion est passée à 15h » : la plus proche des réunions du même nom (passage 19, joué un mardi à 4h).
    remise(agenda().concat([ev('r1', 'Réunion équipe', 0, 14, 0, 15, 0), ev('r2', 'Réunion équipe', 7, 14, 0, 15, 0)]));
    const p1 = await ctx.tcRepondreChangementAnnonce('La réunion est passée à 15h');
    const l1 = relu();
    remise(agenda().concat([ev('r1', 'Réunion équipe', 0, 8, 0, 9, 0), ev('r2', 'Réunion équipe', 7, 8, 0, 9, 0)]));
    const p2 = await ctx.tcRepondreChangementAnnonce('La réunion est passée à 15h');
    const l2 = relu();
    remise(agenda().concat([ev('r1', 'Réunion équipe', 0, 14, 0, 15, 0), ev('r2', 'Réunion équipe', 7, 14, 0, 15, 0)]));
    const p3 = await ctx.tcRepondreChangementAnnonce('la réunion de jeudi prochain est passée à 15h');
    const l3 = relu();
    verifie('#321 deux « Réunion équipe » (aujourd’hui 14h et dans 7 jours) : « La réunion est passée à 15h » → celle du jour, 15h-16h ; celle du jour déjà finie → celle d’après ; « la réunion de jeudi prochain » → celle-là',
      p1 === true && l1 === 'r1 2026-10-15 15:0-16:0' && p2 === true && l2 === 'r2 2026-10-22 15:0-16:0' && p3 === true && l3 === 'r2 2026-10-22 15:0-16:0', [p1, l1, p2, l2, p3, l3].join(' | '));
    remise(agenda().concat([ev('r1', 'Réunion équipe', 0, 14, 0, 15, 0), ev('r3', 'Réunion client', 7, 14, 0, 15, 0)]));
    const p4 = await ctx.tcRepondreChangementAnnonce('La réunion est passée à 15h');
    verifie('deux réunions de noms différents : toujours « Lequel veux-tu déplacer ? », rien n’attend', p4 === true && /Lequel veux-tu déplacer \?$/.test(dernier().content) && relu() === 'rien', dernier().content);
    remise(agenda().concat([ev('reunion', 'Réunion équipe', 5, 14, 0, 15, 0)]));
    await ctx.tcRepondreChangementAnnonce('La réunion est passée à 15h');
    verifie('une seule réunion : la même relecture qu’à la mission 63', relu() === 'reunion 2026-10-20 15:0-16:0', relu());

    // 2. « n’importe » après « Voici ce qui est libre » (#176) : la proposition de la page, puis « oui » ajoute, « non » rien.
    // Comme charlySendMessage : la proposition attendue est lue et vidée en tête de chaque message.
    const envoyer = async (t) => { const a = vm.runInContext('_tcCreneauVagueEnAttente', ctx); vm.runInContext('_tcCreneauVagueEnAttente = null;', ctx); return ctx.tcRepondreReponseVague(t, a); };
    const libres = () => { remise(agenda()); ctx.charlyIA.history = [{ role: 'user', content: 'quand suis-je libre demain ?' }, { role: 'assistant', content: 'Voici ce qui est libre demain :\n• 2026-10-16 de 9h à 12h\n• 2026-10-16 de 16h à 18h\n\nDis-moi lequel te va, et avec qui, je le note.', _creneaux: [{ date: '2026-10-16', debut: 540, fin: 720 }, { date: '2026-10-16', debut: 960, fin: 1080 }] }]; };
    const P64 = 'Je te propose « Mon temps libre » 2026-10-16, de 9h à 12h. Je l’ajoute à ton agenda ? Réponds « oui » ou « non ».';
    const ratesV = [];
    for (const t of ["n'importe", 'peu importe', 'comme tu veux', 'choisis', 'bah n’importe quand']) {
      libres();
      const r = await envoyer(t);
      if (!(r === true && dernier().content === P64 && dernier().nature === 'question' && !(ctx.extractAgendaProposals(dernier().content) || []).length)) ratesV.push(t + ' → ' + r + ' ' + dernier().content);
    }
    verifie('#176 « n’importe », « peu importe », « comme tu veux »… juste après les créneaux libres → « ' + P64 + ' » (aucune carte, nature question)', !ratesV.length, ratesV.join(' | '));
    libres(); await envoyer("n'importe");
    let valide = null; ctx.validateAgendaProposal = (id) => { valide = id; };
    const rOui = await envoyer('oui');
    const carte = dernier();
    verifie('puis « oui » → la carte « 2026-10-16 | 09:00-12:00 | Mon temps libre | temps_libre » est ajoutée (validateAgendaProposal), plus rien n’attend',
      rOui === true && valide === carte.tempId && /\[AGENDA\]\n2026-10-16 \| 09:00-12:00 \| Mon temps libre \| temps_libre\n\[\/AGENDA\]/.test(carte.content) && vm.runInContext('_tcCreneauVagueEnAttente', ctx) === null, carte.content);
    libres(); await envoyer("n'importe"); valide = null;
    const rNon = await envoyer('non');
    verifie('« non » → « D’accord, je n’ajoute rien. », rien n’est ajouté', rNon === true && dernier().content === 'D’accord, je n’ajoute rien.' && valide === null);
    libres(); await envoyer("n'importe");
    const rAutre = await envoyer('oui à 10h');
    verifie('« oui à 10h » après la proposition : une autre demande, le chemin habituel (faux), la proposition tombe', rAutre === false && vm.runInContext('_tcCreneauVagueEnAttente', ctx) === null);
    const negV = [];
    libres(); if (await envoyer('demain 10h')) negV.push('demain 10h');
    remise(agenda()); if (await envoyer("n'importe")) negV.push('sans créneaux avant');
    libres(); ctx.charlyIA.history.push({ role: 'user', content: 'ok' }, { role: 'assistant', content: 'D’accord, tu veux autre chose ?' }); if (await envoyer('peu importe')) negV.push('créneaux plus loin');
    verifie('une vraie réponse (« demain 10h »), rien avant, ou des créneaux qui ne sont pas le dernier message : faux, le chemin habituel', !negV.length, negV.join(' | '));
    remise(agenda());
    ctx.tcSansCarteApresReponseVague('Je bloque. [AGENDA] 2026-10-16 | 09:00-12:00 | Mon temps libre | temps_libre [/AGENDA]', 'peu importe');
    const enAtt = vm.runInContext('_tcCreneauVagueEnAttente', ctx);
    verifie('la proposition relue du modèle (mission 63) attend aussi son « oui » (_tcCreneauVagueEnAttente)', Array.isArray(enAtt) && enAtt.length === 1 && enAtt[0].title === 'Mon temps libre', JSON.stringify(enAtt));
    vm.runInContext('_tcCreneauVagueEnAttente = null;', ctx);
    verifie('tcGererDemandeCreneau garde les créneaux affichés avec le message (_creneaux)', (extraire('tcGererDemandeCreneau') || '').indexOf("charlyIA.history.push({ role: 'assistant', content: reponse, _creneaux: r.creneaux.map(") > -1);

    // 3. « déj gaëlle ven 12h30 » (#49).
    const contacts0 = ctx.contactsList;
    ctx.contactsList = contacts0.concat([{ id: 'g', name: 'Gaëlle Perrin', phone: '06' }]);
    remise(agenda());
    const corr = ctx.tcCorrigerAbreviations('déj gaëlle ven 12h30');
    const c49 = ctx.tcCreationLocale(corr, new DateFixe());
    const c49b = ctx.tcCreationLocale('dîner avec Paul jeudi 20h', new DateFixe());
    const c49c = ctx.tcCreationLocale('déjeuner avec Sophie mardi 12h30', new DateFixe());
    const c49d = ctx.tcCreationLocale('déjeuner demain 12h', new DateFixe());
    const c49e = ctx.tcCreationLocale('café Hugo demain 10h', new DateFixe());
    verifie('#49 « déj gaëlle ven 12h30 » → « déjeuner gaëlle vendredi 12h30 » → la carte « Déjeuner avec Gaëlle » vendredi 16, 12h30-13h30 ; « dîner avec Paul jeudi 20h » → « Dîner avec Paul »',
      corr === 'déjeuner gaëlle vendredi 12h30' && /\[AGENDA\]\n2026-10-16 \| 12:30-13:30 \| Déjeuner avec Gaëlle \| rdv\n\[\/AGENDA\]$/.test(c49) && /\| Dîner avec Paul \| rdv/.test(c49b), [corr, c49, c49b].join(' | '));
    verifie('« déjeuner avec Sophie mardi 12h30 » (déjà prévu), « café Hugo demain 10h » (Hugo inconnu ici) : rien de la page, le chemin habituel ; (mission 93) « déjeuner demain 12h » (quoi, jour, heure) : la carte tout de suite', c49c === '' && /\[AGENDA\]\n2026-10-16 \| 12:00-13:00 \| Déjeuner \| rdv\n\[\/AGENDA\]$/.test(c49d) && c49e === '', [c49c, c49d, c49e].join(' | '));
    ctx.contactsList = contacts0;

    // 4. « décale tout lundi » (#96) : la liste et « vers quand ? », puis la relecture, rien ne bouge avant « oui ».
    remise(agenda());
    const d1 = ctx.tcDecalerToutUnJour('décale tout lundi');
    const q96 = dernier();
    const per = vm.runInContext('_tcDeplacementPeriode', ctx);
    verifie('#96 « décale tout lundi » → « Tu as 1 rendez-vous 2026-10-19 : • « Partie de golf » 14h à 16h. Vers quand je le décale ? … » (question), rien ne bouge',
      d1 === true && q96.content === 'Tu as 1 rendez-vous 2026-10-19 :\n• « Partie de golf » 14h à 16h\nVers quand je le décale ? Dis-moi un jour et une heure (ex : jeudi 15h, ou demain même heure).' && q96.nature === 'question' && per && per.relire === true && ctx.events.find((e) => e.id === 'golf').date === '2026-10-19', JSON.stringify(q96.content));
    const rp = await ctx.tcRepondreDeplacementPeriode('mardi');
    verifie('« mardi » → la relecture « Tu veux que je décale « Partie de golf » ? Avant… Après : 2026-10-20… Réponds « oui » ou « non ». », le golf n’a pas bougé',
      rp === true && relu() === 'golf 2026-10-20 14:0-16:0' && /^Tu veux que je décale « Partie de golf » \?\n• Avant : 2026-10-19, 14h à 16h\n• Après : 2026-10-20, 14h à 16h\nRéponds « oui » ou « non »\.$/.test(dernier().content) && ctx.events.find((e) => e.id === 'golf').date === '2026-10-19', dernier().content);
    await ctx.tcRepondreDeplacement('oui');
    verifie('« oui » → le golf passe au mardi 20, 14h-16h', ctx.events.find((e) => e.id === 'golf').date === '2026-10-20');
    remise(agenda().concat([ev('kine', 'Kiné', 4, 9, 0, 10, 0)]));
    ctx.tcDecalerToutUnJour('décale tous mes rdv de lundi');
    const q2 = dernier().content;
    await ctx.tcRepondreDeplacementPeriode('mardi 9h');
    verifie('deux rendez-vous : « Tu as 2 rendez-vous … Vers quand je les décale ? », puis « Tu veux que je décale ces 2 rendez-vous ? » et chacun (avant, après), rien ne bouge',
      /^Tu as 2 rendez-vous 2026-10-19 :\n• « Kiné » 9h à 10h\n• « Partie de golf » 14h à 16h\nVers quand je les décale \?/.test(q2)
      && /^Tu veux que je décale ces 2 rendez-vous \?\n« Kiné » :\n• Avant : 2026-10-19, 9h à 10h\n• Après : 2026-10-20, 9h à 10h\n« Partie de golf » :\n• Avant : 2026-10-19, 14h à 16h\n• Après : 2026-10-20, 10h à 12h\nRéponds « oui » ou « non »\.$/.test(dernier().content)
      && ctx.events.find((e) => e.id === 'kine').date === '2026-10-19', q2 + ' ### ' + dernier().content);
    remise(agenda());
    const vide = ctx.tcDecalerToutUnJour('décale tout dimanche');
    verifie('« décale tout dimanche » sans rendez-vous → « Tu n’as aucun rendez-vous 2026-10-18 : rien à décaler. »', vide === true && dernier().content === 'Tu n’as aucun rendez-vous 2026-10-18 : rien à décaler.', dernier().content);
    // Sonde Chrome (un mardi, « décale tout lundi » puis « mardi ») : le mardi qui suit le lundi, jamais le mardi du jour.
    remise(agenda());
    ctx.tcDecalerToutUnJour('décale tout vendredi');
    await ctx.tcRepondreDeplacementPeriode('jeudi');
    const jeudiApres = relu();
    remise(agenda());
    ctx.tcDecalerToutUnJour('décale tout vendredi');
    await ctx.tcRepondreDeplacementPeriode('aujourd’hui 17h');
    verifie('« décale tout vendredi » (le 16) puis « jeudi » dit un jeudi → le jeudi 22, jamais le jeudi du jour ; « aujourd’hui 17h » reste aujourd’hui',
      jeudiApres === 'dentiste 2026-10-22 15:0-16:0' && relu() === 'dentiste 2026-10-15 17:0-18:0', jeudiApres + ' | ' + relu());
    const negT = ['décale tout lundi à 15h', 'décale tout', 'décale le golf lundi', 'décale tout lundi matin', 'décale tout à mardi', 'décale tout de lundi à mardi'].filter((t) => { remise(agenda()); return ctx.tcDecalerToutUnJour(t); });
    verifie('« décale tout lundi à 15h », « décale tout », « décale le golf lundi », « …lundi matin », « décale tout à mardi », « de lundi à mardi » : faux, le chemin habituel', !negT.length, negT.join(' | '));

    // 5. « Même heure la semaine prochaine » sans rien avant (#140).
    remise(agenda());
    const m1 = ctx.tcMemeHeureSansContexte('Même heure la semaine prochaine');
    const qm1 = dernier();
    remise(agenda());
    const m2 = ctx.tcMemeHeureSansContexte('pareil demain');
    const qm2 = dernier().content;
    verifie('#140 « Même heure la semaine prochaine » seul → « Quel rendez-vous veux-tu noter à la même heure la semaine prochaine ? » (question, aucune carte) ; « pareil demain » → « Qu’est-ce que tu veux refaire demain ? »',
      m1 === true && qm1.content === 'Quel rendez-vous veux-tu noter à la même heure la semaine prochaine ?' && qm1.nature === 'question' && m2 === true && qm2 === 'Qu’est-ce que tu veux refaire demain ?', qm1.content + ' | ' + qm2);
    remise(agenda()); ctx.charlyIA.history = [{ role: 'user', content: 'rdv coiffeur mardi 15h' }, { role: 'assistant', content: 'Coiffeur, mardi 20 octobre à 15h : je te propose ceci.\n[AGENDA]\n2026-10-20 | 15:00-16:00 | Coiffeur | rdv\n[/AGENDA]' }];
    const m3 = ctx.tcMemeHeureSansContexte('Même heure la semaine prochaine');
    remise(agenda());
    const m4 = ctx.tcMemeHeureSansContexte('même heure que d’habitude');
    verifie('avec un rendez-vous juste avant, ou « même heure que d’habitude » : faux, le chemin habituel', m3 === false && m4 === false);

    // 6. Les blocs [AGENDA] non fermés (#425).
    const r425 = 'Parfait ! 🎉 J\'ajoute ça tout de suite dans ton agenda ! [AGENDA] 2026-10-28 | 12:00-13:30 | Pause déjeuner | temps_libre [AGENDA] 2026-10-29 | 12:00-13:30 | Pause déjeuner | temps_libre [AGENDA] 2026-10-30 | 12:00-13:30 | Pause déjeuner | temps_libre [AGENDA] 2026-10-31 | 12:00-13:30 | Pause déjeuner | temps_libre [AGENDA] 2026-11-01 | 12:00-13:30 | Pause déjeuner | temps_libre [AGENDA] 2026-11-0';
    const f425 = ctx.tcFermerBlocsAgenda(r425);
    const props425 = ctx.extractAgendaProposals(f425) || [];
    const f2 = ctx.tcFermerBlocsAgenda('Voici.\n[AGENDA]\n2026-10-20 | 10:00-11:00 | A | rdv\n[/AGENDA]\n[AGENDA]\n2026-10-21 | 10:00-11:00 | B | rdv\n[/AGENDA]\nÇa te va ?');
    const normal = 'Voici.\n[AGENDA]\n2026-10-20 | 10:00-11:00 | A | rdv\n[/AGENDA]';
    const f3 = ctx.tcFermerBlocsAgenda('J’ajoute ! [AGENDA] 2026-10-2');
    const f4 = ctx.tcFermerBlocsAgenda('Ok [AGENDA]\n2026-10-20 | 10:00-11:00 | Pause | pause');
    verifie('#425 cinq blocs non fermés et une ligne coupée → un seul bloc fermé de 5 lignes, la ligne coupée tombe ; deux blocs fermés → un seul ; un bloc normal ne change pas ; aucune ligne complète → le texte seul ; une dernière ligne entière est gardée',
      props425.length === 5 && /^Parfait ! 🎉 J'ajoute ça tout de suite dans ton agenda !\n\[AGENDA\]\n2026-10-28 \| 12:00-13:30 \| Pause déjeuner \| temps_libre\n/.test(f425) && /\n\[\/AGENDA\]$/.test(f425)
      && f2 === 'Voici.\n[AGENDA]\n2026-10-20 | 10:00-11:00 | A | rdv\n2026-10-21 | 10:00-11:00 | B | rdv\n[/AGENDA]\nÇa te va ?' && ctx.tcFermerBlocsAgenda(normal) === normal && f3 === 'J’ajoute !'
      && (ctx.extractAgendaProposals(f4) || []).length === 1, [props425.length, JSON.stringify(f425), JSON.stringify(f2), f3, JSON.stringify(f4)].join(' | '));
    const pm = extraire('charlyProcessMessage') || '';
    verifie('les blocs sont fermés juste après le modèle, avant tout garde-fou (charlySendMessage) et dans charlyProcessMessage',
      csm.indexOf("reply = await callOpenAI(messages);\n    }\n    // Des blocs [AGENDA] non fermés : un seul bloc fermé, jamais « j'ajoute » sans carte (mission 64).\n    if (typeof tcFermerBlocsAgenda === 'function') reply = tcFermerBlocsAgenda(reply);\n    // Auto-génération d'agenda") > -1
      && pm.indexOf("reply = await callOpenAI(messages);\n    }\n    if (typeof tcFermerBlocsAgenda === 'function') reply = tcFermerBlocsAgenda(reply);") > -1);
    const i64 = csm.indexOf('await tcRepondreReponseVague(text, _attenteVague)) return;');
    verifie('charlySendMessage : « n’importe », « décale tout lundi », « même heure… » sont lus juste après « la réunion est passée à 15h », avant les réponses attendues et le classement',
      i64 > csm.indexOf('await tcRepondreChangementAnnonce(text)) return;') && i64 < csm.indexOf('tcDecalerToutUnJour(text)) return;') && csm.indexOf('tcDecalerToutUnJour(text)) return;') < csm.indexOf('tcMemeHeureSansContexte(text)) return;')
      && csm.indexOf('tcMemeHeureSansContexte(text)) return;') < csm.indexOf('if (_tcDeplacementPeriode) {') && csm.indexOf('tcMemeHeureSansContexte(text)) return;') < csm.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);'));
    // Examen, 1er passage. (1) La proposition vague ne vaut que pour le message qui la suit.
    libres(); await envoyer('peu importe'); valide = null;
    await envoyer('la réunion est passée à 15h');
    const rApres = await envoyer('oui');
    verifie('(examen) « peu importe », puis un autre message, puis « oui » : la proposition est tombée, rien n’est ajouté ; charlySendMessage la lit et la vide en tête',
      rApres === false && valide === null && vm.runInContext('_tcCreneauVagueEnAttente', ctx) === null
      && /const _attenteVague = \(typeof _tcCreneauVagueEnAttente !== 'undefined'\) \? _tcCreneauVagueEnAttente : null;\n  if \(_attenteVague\) _tcCreneauVagueEnAttente = null;/.test(csm)
      && csm.indexOf('const _attenteVague') < csm.indexOf('if (_tcTrajetEtapes) {'));
    // (2) La logique de la relecture 63 : un oui seul ajoute, un reste suit son chemin.
    const ratesO = [];
    for (const rep of ['d’accord', 'ça marche', 'ok', 'oui stp', 'parfait']) { libres(); await envoyer("n'importe"); valide = null; const r = await envoyer(rep); if (!(r === true && valide)) ratesO.push(rep + ' → ' + r); }
    for (const rep of ['oui mais l’après-midi', 'oui mais plutôt demain', 'oui et préviens Paul', 'non mais demain']) { libres(); await envoyer("n'importe"); valide = null; const r = await envoyer(rep); if (!(r === false && valide === null)) ratesO.push(rep + ' → ' + r); }
    libres(); await envoyer("n'importe"); valide = null;
    const rNm = await envoyer('non merci');
    verifie('(examen) « d’accord », « ça marche », « ok », « oui stp » → ajouté ; « oui mais l’après-midi », « oui et préviens Paul » → faux, rien ; « non merci » → rien',
      !ratesO.length && rNm === true && valide === null && dernier().content === 'D’accord, je n’ajoute rien.', ratesO.join(' | '));
    remise(agenda()); ctx.charlyIA.history = [{ role: 'assistant', content: 'Voici ce qui est libre demain :\n• 2026-10-16 de 9h à 18h', _creneaux: [{ date: '2026-10-16', debut: 540, fin: 1080 }] }];
    await envoyer('peu importe');
    libres(); await envoyer('peu importe');
    verifie('(sonde Chrome) la liste des créneaux est marquée répondue (_validated) : « oui mais l’après-midi » ne la valide plus par « proposition qui attend »',
      ctx.charlyIA.history[1]._validated === true && ctx.tcPropositionEnAttente() === null);
    remise(agenda()); ctx.charlyIA.history = [{ role: 'assistant', content: 'Voici ce qui est libre demain :\n• 2026-10-16 de 9h à 18h', _creneaux: [{ date: '2026-10-16', debut: 540, fin: 1080 }] }];
    await envoyer('peu importe');
    verifie('(examen) une journée entière libre (9h-18h) → trois heures proposées, 9h à 12h', /, de 9h à 12h\. Je l’ajoute/.test(dernier().content), dernier().content);
    // (3) « pareil » en réponse à une question de Charly, ou avec un moment dit avant (« vendredi midi »).
    const ratesP = [];
    for (const [q, rep] of [['Par téléphone, en personne ou en visio ?', 'pareil'], ['Quelle durée pour ce rendez-vous ?', 'la même'], ['Je te rappelle la veille ou une heure avant ?', 'pareil']]) {
      remise(agenda()); ctx.charlyIA.history = [{ role: 'user', content: 'rdv' }, { role: 'assistant', content: q, nature: 'question' }];
      if (ctx.tcMemeHeureSansContexte(rep)) ratesP.push(q + ' / ' + rep);
    }
    remise(agenda()); ctx.charlyIA.history = [{ role: 'user', content: 'déjeuner avec Paul vendredi midi' }, { role: 'assistant', content: 'C’est noté.' }];
    if (ctx.tcMemeHeureSansContexte('pareil demain')) ratesP.push('vendredi midi / pareil demain');
    remise(agenda()); vm.runInContext('_tcDeplacementEnAttente = { liste: [], confirmer: true };', ctx);
    if (ctx.tcMemeHeureSansContexte('même heure la semaine prochaine')) ratesP.push('déplacement en attente');
    remise(agenda());
    verifie('(examen) « pareil », « la même » après une question de Charly, après « vendredi midi », ou avec une réponse attendue : faux, jamais « Qu’est-ce que tu veux refaire ? »', !ratesP.length, ratesP.join(' | '));
    // (4) Un nom porté par deux contacts.
    ctx.contactsList = contacts0.concat([{ id: 'hm', name: 'Hugo Martin', phone: '06' }]);
    const cMartin = ctx.tcCreationLocale('café Martin demain 10h', new DateFixe());
    const cPaul = ctx.tcCreationLocale('café Paul demain 10h', new DateFixe());
    ctx.contactsList = contacts0;
    verifie('(examen) « café Martin demain 10h » avec Paul Martin et Hugo Martin → rien de la page (le modèle demande lequel) ; « café Paul demain 10h » → « Café avec Paul »',
      cMartin === '' && /\| Café avec Paul \| rdv/.test(cPaul), cMartin + ' | ' + cPaul);
    // Remarques : catégorie accentuée, ligne coupée « temps_li », « Pas de [AGENDA] ici ».
    const fS = ctx.tcFermerBlocsAgenda('Ok\n[AGENDA]\n2026-10-20 | 10:00-11:00 | Dentiste | santé\n[/AGENDA]\n[AGENDA]\n2026-10-21 | 10:00-11:00 | Kiné | santé\n[/AGENDA]');
    const fC = ctx.tcFermerBlocsAgenda('Ok [AGENDA] 2026-10-20 | 10:00-11:00 | Pause | pause [AGENDA] 2026-10-21 | 10:00-11:00 | Pause | temps_li');
    verifie('(examen) « santé » : deux blocs → un bloc de 2 lignes ; « | Pause | temps_li » en fin coupée tombe ; « Pas de [AGENDA] ici » ne change pas',
      (ctx.extractAgendaProposals(fS) || []).length === 2 && (ctx.extractAgendaProposals(fC) || []).length === 1 && fC.indexOf('temps_li') < 0 && ctx.tcFermerBlocsAgenda('Pas de [AGENDA] ici') === 'Pas de [AGENDA] ici',
      JSON.stringify(fS) + ' | ' + JSON.stringify(fC));
    verifie('pas de tiret long ni d assertion arrière dans le bloc 64', bloc.indexOf('MISSION 64') > -1 && !/\(\?<[=!]/.test(bloc) && bloc.slice(bloc.indexOf('MISSION 64')).indexOf('—') < 0);
    delete ctx.validateAgendaProposal;
    remise(agenda());
  }

  titre('22. Mission 65 : une heure citée filtre les rendez-vous proposés, « super, non merci », « demande à Hugo quand il est dispo », « je suis triste »');
  {
    ['tcRemplacerAideFigee', 'tcReponseOuiNon', 'tcReponseValidation'].forEach((n) => {
      if (typeof ctx[n] === 'function') return;
      const src = extraire(n); if (src) vm.runInContext(src, ctx); else verifie(n + ' existe', false);
    });
    const dernier = () => ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {};
    const etat = () => vm.runInContext('JSON.stringify([(_tcSuppressionEnAttente || []).map(function (e) { return e.id; }), (_tcSuppressionChoix || []).map(function (e) { return e.id; })])', ctx);
    const remise = (evs) => { ctx.events = evs; ctx.charlyIA.history = []; vm.runInContext('_tcDeplacementEnAttente = null; _tcCreneauVagueEnAttente = null; var _tcDeplacementPeriode = null; _tcSuppressionEnAttente = null; _tcSuppressionChoix = null;', ctx); };

    // 1. « Le client de 14h m’a posé un lapin » (#434) : rien à 14h aujourd’hui → Charly le dit et demande, rien n’attend.
    remise(agenda());
    const a1 = ctx.tcAbsentALHeureM65('Le client de 14h m’a posé un lapin');
    const c1 = dernier().content, n1 = dernier().nature, e1 = etat();
    verifie('#434 « Le client de 14h m’a posé un lapin », rien à 14h aujourd’hui (le golf de 14h est dans 4 jours) → « Je ne vois pas de rendez-vous à 14h aujourd’hui. De quel rendez-vous parles-tu ? », aucune annulation proposée',
      a1 === true && c1 === 'Je ne vois pas de rendez-vous à 14h aujourd’hui. De quel rendez-vous parles-tu ?' && n1 === 'question' && e1 === '[[],[]]', [a1, c1, n1, e1].join(' | '));
    remise(agenda().concat([ev('cli', 'Client Durand', 0, 14, 0, 15, 0), ev('autre', 'Kiné', 0, 16, 0, 17, 0)]));
    const a2 = ctx.tcAbsentALHeureM65('Le client de 14h m’a posé un lapin');
    const c2 = dernier().content, e2 = etat();
    remise(agenda().concat([ev('cli', 'Client Durand', 0, 14, 0, 15, 0), ev('cli2', 'Client Leroy', 0, 14, 0, 14, 30), ev('autre', 'Kiné', 0, 16, 0, 17, 0)]));
    const a3 = ctx.tcAbsentALHeureM65('la patiente de 14h n’est pas venue');
    const c3 = dernier().content, e3 = etat();
    verifie('un rendez-vous à 14h aujourd’hui → « Je retire « Client Durand » … ? » oui/non ; deux → « Lequel ? » entre ces deux seulement (jamais le Kiné de 16h)',
      a2 === true && /^Je retire « Client Durand » de ton agenda \?/.test(c2) && /Réponds « oui » ou « non »\.$/.test(c2) && e2 === '[["cli"],[]]'
      && a3 === true && /^Lequel \?\n1\. Client Durand/.test(c3) && c3.indexOf('Kiné') < 0 && e3 === '[[],["cli","cli2"]]', [c2, e2, c3, e3].join(' | '));
    remise(agenda());
    const a4 = ctx.tcAbsentALHeureM65('le patient de 15h ne viendra pas demain');
    const c4 = dernier().content, e4 = etat();
    verifie('« le patient de 15h ne viendra pas demain » → le Dentiste de demain 15h, oui/non', a4 === true && /^Je retire « Dentiste »/.test(c4) && e4 === '[["dentiste"],[]]', c4 + ' | ' + e4);
    const nonPris = [];
    for (const p of ['Paul me pose un lapin', 'Marc de 14h m’a posé un lapin', 'le client m’a posé un lapin', 'décale le client de 14h, il ne viendra pas', 'je ne viendrai pas à 14h', 'la réunion est passée à 15h']) {
      remise(agenda());
      if (ctx.tcAbsentALHeureM65(p) !== false || ctx.charlyIA.history.length) nonPris.push(p);
    }
    remise(agenda());
    vm.runInContext('_tcSuppressionEnAttente = [events[0]];', ctx);
    if (ctx.tcAbsentALHeureM65('Le client de 14h m’a posé un lapin') !== false) nonPris.push('(réponse attendue)');
    verifie('pas pris : sans heure, un contact nommé (« Paul », « Marc de 14h »), un déplacement, « je ne viendrai pas », une réponse attendue', nonPris.length === 0, nonPris.join(' / '));

    // 2. L’aide figée du modèle : une heure citée filtre toujours la liste « Lequel ? ».
    const AIDE = 'Pour le supprimer, écris-moi par exemple « annule le dentiste de lundi ».';
    remise(agenda());
    const f1 = ctx.tcRemplacerAideFigee(AIDE, 'enlève le truc de 16h');
    remise(agenda());
    const f2 = ctx.tcRemplacerAideFigee(AIDE, 'enlève le truc de 14h');
    const e5 = etat();
    remise(agenda());
    const f3 = ctx.tcRemplacerAideFigee(AIDE, 'enlève le truc');
    remise(agenda());
    const f4 = ctx.tcRemplacerAideFigee('Bonjour', 'enlève le truc de 14h');
    verifie('aide figée + « de 16h » (rien à 16h) → « Je ne vois pas de rendez-vous à 16h dans ton agenda à venir. De quel rendez-vous parles-tu ? » ; « de 14h » → le golf seul, oui/non ; sans heure → « Lequel ? » comme avant ; une autre réponse ne change pas',
      f1 === 'Je ne vois pas de rendez-vous à 16h dans ton agenda à venir. De quel rendez-vous parles-tu ?' && /^Tu veux annuler ce rendez-vous \?\n• Partie de golf/.test(f2) && e5 === '[["golf"],[]]'
      && /^Lequel \?\n1\. Dentiste/.test(f3) && f4 === 'Bonjour', [f1, f2, e5, f3, f4].join(' | '));
    verifie('charlySendMessage passe la phrase à tcRemplacerAideFigee, et lit « lapin à 14h » et « demande à Hugo quand il est dispo » après les crochets 64, avant le classement et la prévenance',
      (page.match(/reply = tcRemplacerAideFigee\(reply, text\);/g) || []).length === 1 && (page.match(/tcRemplacerAideFigee\(reply\)/g) || []).length === 0
      && csm.indexOf('tcMemeHeureSansContexte(text)) return;') < csm.indexOf('tcAbsentALHeureM65(text)) return;')
      && csm.indexOf('tcAbsentALHeureM65(text)) return;') < csm.indexOf('await tcDemanderDispoContactM65(text)) return;')
      && csm.indexOf('await tcDemanderDispoContactM65(text)) return;') < iClasse && iClasse < iPrev);

    // Examen (1er passage, 3 points) : faux positifs, deux heures, 14h = 14h00, période non lue, durée, nom cité.
    const jourEx = () => agenda().concat([ev('c14', 'Client Durand', 0, 14, 0, 15, 0), ev('c1430', 'Kiné', 0, 14, 30, 15, 30), ev('c16', 'Coiffeur', 0, 16, 0, 17, 0)]);
    const pasPris = [];
    for (const p of ['le client de 14h ne m’a pas posé un lapin', 'est-ce que le client de 14h a annulé ?', 'le cours de 14h a annulé ?', 'le plombier ne viendra pas avant 14h',
      'il vient pas à 14h mais à 15h', 'le client de 14h a annulé, mets le dentiste à la place', 'le client de 14h n’est pas venu, note-le', 'les clients de 14h et 16h ont annulé',
      'le client de 2h m’a posé un lapin', 'le client de 14h a annulé hier', 'si le client de 14h ne vient pas, préviens-moi', 'le coiffeur de 16h a annulé']) {
      remise(jourEx());
      if (ctx.tcAbsentALHeureM65(p) !== false || ctx.charlyIA.history.length) pasPris.push(p);
    }
    verifie('(examen) jamais pris : négation, question, « avant 14h », « mais à 15h », une 2e demande, deux heures, « 2h » la nuit, « hier », un rendez-vous nommé (« le coiffeur de 16h », chemin habituel)', pasPris.length === 0, pasPris.join(' / '));
    remise(jourEx());
    const x1 = ctx.tcAbsentALHeureM65('Le client de 14h m’a posé un lapin');
    const xe1 = etat();
    remise(jourEx());
    const x2 = ctx.tcAbsentALHeureM65('mon rdv de 14h30 a annulé');
    const xe2 = etat();
    verifie('(examen) « de 14h » = 14h00 : le Client Durand seul, jamais le Kiné de 14h30 ; « de 14h30 » → le Kiné', x1 === true && xe1 === '[["c14"],[]]' && x2 === true && xe2 === '[["c1430"],[]]', xe1 + ' | ' + xe2);
    const F = (p) => { remise(jourEx()); const r = ctx.tcRemplacerAideFigee(AIDE, p); return r + ' ' + etat(); };
    const fx1 = F('annule mes rdv de la semaine prochaine à 14h'), fx2 = F('annule le rdv d’1h avec le coiffeur'), fx3 = F('annule le rdv avec Sophie, je suis pris à 14h'), fx4 = F('annule le rdv de 14h'), fx5 = F('annule la réunion de 2h');
    verifie('(examen) aide figée : « la semaine prochaine à 14h » → la liste d’avant (rien d’aujourd’hui filtré) ; « le rdv d’1h avec le coiffeur » → le Coiffeur ; « avec Sophie, je suis pris à 14h » → le déjeuner avec Sophie ; « de 14h » → le Client Durand seul ; « de 2h » → la liste d’avant',
      /^Lequel \?\n1\. Client Durand[^]*\n2\. Kiné/.test(fx1) && /• Coiffeur/.test(fx2) && /\["c16"\]/.test(fx2) && /• Déjeuner avec Sophie/.test(fx3) && /\["dejeuner"\]/.test(fx3)
      && /• Client Durand/.test(fx4) && /\[\["c14"\],\[\]\]$/.test(fx4) && /^Lequel \?\n1\. Client Durand[^]*\n3\. Coiffeur/.test(fx5), [fx1, fx2, fx3, fx4, fx5].join(' || '));
    // 3. « super, non merci » : jamais un oui.
    verifie('tcReponseOuiNon : « ok non merci », « oui non » → non ; « oui », « ok merci » → oui ; tcReponseValidation : « parfait non merci » → non, « parfait » → oui',
      ctx.tcReponseOuiNon('ok non merci') === false && ctx.tcReponseOuiNon('oui non') === false && ctx.tcReponseOuiNon('oui') === true && ctx.tcReponseOuiNon('ok merci') === true
      && ctx.tcReponseValidation('parfait non merci') === 'non' && ctx.tcReponseValidation('parfait') === 'oui',
      [ctx.tcReponseOuiNon('ok non merci'), ctx.tcReponseOuiNon('oui non'), ctx.tcReponseValidation('parfait non merci')].join(' '));
    let ajouts = 0;
    ctx.validateAgendaProposal = () => { ajouts++; };
    const creneau = [{ date: '2026-10-16', startH: 9, startM: 0, endH: 12, endM: 0, title: 'Mon temps libre' }];
    remise(agenda());
    const s1 = await ctx.tcRepondrePropositionVague('super, non merci', creneau);
    const sc1 = dernier().content, aj1 = ajouts;
    remise(agenda());
    const s2 = await ctx.tcRepondrePropositionVague('super merci', creneau);
    const aj2 = ajouts;
    verifie('après « n’importe » : « super, non merci » → « D’accord, je n’ajoute rien. », rien n’est ajouté ; « super merci » ajoute toujours',
      s1 === true && sc1 === 'D’accord, je n’ajoute rien.' && aj1 === 0 && s2 === true && aj2 === 1, [s1, sc1, aj1, s2, aj2].join(' | '));
    delete ctx.validateAgendaProposal;
    let deplaces = 0;
    const exec0 = ctx.tcExecuterDeplacement;
    ctx.tcExecuterDeplacement = () => { deplaces++; };
    remise(agenda());
    const r1 = await ctx.tcRepondreRelectureDeplacement('super, non merci', { liste: [{ ev: ctx.events[0], p: { date: '2026-10-16', startH: 16, startM: 0, endH: 17, endM: 0 } }] });
    const rc1 = dernier().content;
    ctx.tcExecuterDeplacement = exec0;
    verifie('relecture d’un déplacement : « super, non merci » → « D’accord, je ne change rien. », rien ne bouge', r1 === true && rc1 === 'D’accord, je ne change rien.' && deplaces === 0, [r1, rc1, deplaces].join(' | '));

    // 4. « Demande à Paul quand il est dispo » : Paul a TimeCool → vos créneaux communs ; Marc (sans TimeCool) → le message habituel.
    const groupe0 = ctx.tcGererRdvGroupe;
    let groupes = [];
    ctx.tcGererRdvGroupe = async (t, i) => { groupes.push(i.contacts.map((c) => c.name).join('+') + ' ' + i.duree); ctx.tcPousserMessageUtilisateur(t); ctx.charlyIA.history.push({ role: 'assistant', content: 'Par téléphone, en personne ou en visio ?', _questionType: { id: 'q1', etat: 'choix' } }); };
    remise(agenda());
    const d1 = await ctx.tcDemanderDispoContactM65('Demande à Paul quand il est dispo');
    const dc1 = dernier().content, dq1 = (dernier()._questionType || {}).preambule;
    const dispoNon = [];
    for (const p of ['Demande à Marc quand il est dispo', 'Demande à Paul s’il est libre jeudi', 'Demande à Paul quand il est dispo pour le dîner', 'demande à Paul']) {
      remise(agenda());
      if (await ctx.tcDemanderDispoContactM65(p) !== false) dispoNon.push(p);
    }
    ctx.tcGererRdvGroupe = groupe0;
    verifie('#463 « Demande à Paul quand il est dispo » (Paul a TimeCool) → la recherche des créneaux communs, « Paul a TimeCool : je regarde vos créneaux communs, sans lui écrire. » puis « Par téléphone, en personne ou en visio ? » ; Marc sans TimeCool, « s’il est libre jeudi », une autre suite : le chemin habituel',
      d1 === true && groupes.join(',') === 'Paul Martin 1' && dc1 === 'Paul a TimeCool : je regarde vos créneaux communs, sans lui écrire.\nPar téléphone, en personne ou en visio ?' && dq1 === 'Paul a TimeCool : je regarde vos créneaux communs, sans lui écrire.' && dispoNon.length === 0,
      [d1, groupes.join(','), dc1, dispoNon.join(' / ')].join(' | '));

    // 5. « je suis triste » (#223) : un mot gentil, sans « dis-moi quel… » (lu comme une question).
    verifie('#223 « je suis triste », « ça va pas » : « … mais je suis là. Si tu veux alléger ta journée, je peux décaler ou annuler un rendez-vous. », plus de « dis-moi quel rendez-vous »',
      (page.match(/mais je suis là\. Si tu veux alléger ta journée, je peux décaler ou annuler un rendez-vous\.'/g) || []).length === 2 && page.indexOf('dis-moi quel rendez-vous décaler ou annuler') < 0);
    const b65 = bloc.indexOf('MISSION 65') > -1 ? bloc.slice(bloc.indexOf('MISSION 65')) : '';
    verifie('pas de tiret long ni d assertion arrière dans le bloc 65', b65.length > 1000 && !/\(\?<[=!]/.test(b65) && b65.indexOf('—') < 0);
    remise(agenda());
  }

  titre('23. Mission 66 : Charly retrouve un contact (carte, « Ouvrir la fiche », « Ajouter X », bouton)');
  {
    ['tcMotsUtiles', 'tcContactsParMots', 'tcClasserContacts', 'tcDernierRdvParContact', 'tcDesignationSansPetitMot', 'tcBulleCharly', 'tcReponseOuiNon', 'tcReponseValidation', 'tcRessembleAUneDemande', 'tcContactsDuLien', 'tcFormulaireContact', 'charlyQuickAction', 'renderChatMessage'].forEach((n) => {
      if (typeof ctx[n] === 'function' || n === 'tcFormulaireContact' || n === 'charlyQuickAction' || n === 'renderChatMessage') return;
      const src = extraire(n); if (src) vm.runInContext(src, ctx); else verifie(n + ' existe', false);
    });
    const echap0 = ctx.escapeHTMLSafe;
    { const src = extraire('escapeHTMLSafe'); if (src) vm.runInContext(src, ctx); else verifie('escapeHTMLSafe existe', false); }
    const dispo0 = ctx.DISPO_CATEGORIES;
    if (!dispo0) vm.runInContext('var DISPO_CATEGORIES = [{ id: "travail", label: "Mon travail" }, { id: "famille", label: "Ma famille" }, { id: "personnel", label: "Mon temps libre" }];', ctx);
    ['TC_PETITS_MOTS', 'TC_MSG_LIENS', 'TC_PROFESSIONS'].forEach((n) => {
      if (vm.runInContext('typeof ' + n, ctx) !== 'undefined') return;
      const m = page.match(new RegExp('const ' + n + ' = \\[[\\s\\S]*?\\];'));
      if (m) vm.runInContext(m[0], ctx); else verifie(n + ' existe', false);
    });
    const contacts0 = ctx.contactsList, events0 = ctx.events;
    ctx.events = [];
    const carnet = () => [{ id: 'h', name: 'Hugo Besnard', phone: '0655507777', email: 'hugo@exemple.fr', categories: ['travail', 'personnel'] }, { id: 'g', name: 'Gaëlle Perrin', phone: '0655509999' },
      { id: 'p1', name: 'Paul Fictif', email: 'paul@exemple.fr' }, { id: 'p2', name: 'Paul Martin', phone: '0611' }, { id: 'd', name: 'Jean-Luc Dentiste', phone: '0622' }, { id: 'm', name: 'Maman', phone: '0633', categories: ['famille'] }];
    const fiches = (p) => { ctx.contactsList = carnet(); ctx.charlyIA.history = []; const d = ctx.tcDetecterFicheContact(p); const pris = !!d && ctx.tcGererFicheContact(p, d); const der = ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {}; return { pris, ids: pris ? (der._fiches ? der._fiches.ids : null) : null, der }; };

    // 1. Les phrases de la mission.
    const trouves = [];
    for (const [p, id] of [['retrouve Hugo', 'h'], ['retrouve-moi Hugo', 'h'], ['cherche Gaëlle', 'g'], ['cherche-moi gaelle', 'g'], ['trouve Hugo', 'h'], ['trouve-moi hugo besnard', 'h'], ['est-ce que j’ai Hugo dans mes contacts ?', 'h'],
      ['j’ai Hugo dans mes contacts ?', 'h'], ['qui est Hugo ?', 'h'], ['Hugo est dans mes contacts ?', 'h'], ['Gaëlle est-elle dans mes contacts ?', 'g'], ['tu peux me retrouver Hugo stp', 'h'], ['Hugo fait partie de mes contacts ?', 'h'],
      ['retrouve ma mère', 'm'], ['cherche maman', 'm'], ['qui est mon dentiste ?', 'd']]) {
      const r = fiches(p);
      if (!r.pris || !r.ids || r.ids.join() !== id) trouves.push(p + ' → ' + r.ids);
    }
    verifie('les phrases de la mission donnent la carte de la bonne fiche, y compris « ma mère » (lien de famille) et « mon dentiste »', trouves.length === 0, trouves.join(' / '));

    // 2. Les pièges : la main reste au chemin habituel, rien n'est poussé.
    const pieges = [];
    for (const p of ['trouve-moi un restaurant', 'trouve-moi un dentiste', 'cherche mon rendez-vous de lundi', 'retrouve mon rendez-vous de lundi', 'qui est le président ?', 'qui est libre jeudi ?', 'cherche un créneau jeudi', 'trouve un créneau avec Hugo',
      'retrouve Hugo à 15h', 'retrouve Hugo jeudi', 'trouve-moi 2 heures de libre cette semaine', 'qui est-ce ?', 'cherche pharmacie', 'Cherche Pharmacie', 'Cherche Dentiste Durand au centre ville', 'bonjour', 'le numéro de Hugo', 'trouve moi le numéro de Hugo', 'cherche le mail de Gaëlle']) {
      const r = fiches(p);
      if (r.pris || ctx.charlyIA.history.length) pieges.push(p);
    }
    verifie('jamais de carte : un lieu, un rendez-vous, une chose, un moment, un nom inconnu sans majuscule', pieges.length === 0, pieges.join(' / '));

    // Examen : le nom entier, un mot en trop, les phrases qui ne parlent pas d'une personne, les fiches au nom de lieu, la décision du chef.
    const absents = [];
    for (const n of ['Marie', 'Marc', 'Laura', 'Sarah', 'Sandra', 'Mathieu', 'Monique', 'Tania']) {
      const c = fiches('retrouve ' + n).der.content;
      if (c !== 'Je ne trouve pas « ' + n + ' » dans tes contacts.') absents.push(c);
    }
    verifie('(examen) le nom reste entier : Marie, Marc, Laura, Sarah, Sandra, Mathieu, Monique, Tania ; « mon dentiste » et « l’ostéopathe » perdent leur petit mot', absents.length === 0 && ctx.tcDesignationSansPetitMot('mon dentiste') === 'dentiste' && ctx.tcDesignationSansPetitMot('l’ostéopathe') === 'ostéopathe' && ctx.tcDesignationSansPetitMot('Marie') === 'Marie', absents.join(' / '));
    const enTrop = [];
    for (const p of ['est-ce que j’ai bien Hugo dans mes contacts ?', 'j’ai encore Hugo dans mes contacts ?', 'j’ai déjà Hugo dans mes contacts ?', 'j’ai toujours Hugo dans mes contacts ?', 'j’ai pas Hugo dans mes contacts ?', 'retrouve Hugo vite', 'Retrouve-moi Hugo maintenant', 'Retrouve Hugo rapidement', 'j’ai mon ami Hugo dans mes contacts ?', 'retrouve mon ami Hugo', 'retrouve mon collègue Hugo', 'Hugo est bien dans mes contacts ?',
      'je cherche Hugo', 'je veux retrouver Hugo', 'trouve-moi la fiche de Hugo', 'montre-moi la fiche de Hugo', 'où est la fiche de Hugo ?', 'la fiche de Hugo']) {
      const r = fiches(p);
      if (!r.pris || !r.ids || r.ids.join() !== 'h') enTrop.push(p + ' → ' + r.der.content);
    }
    verifie('(examen) un mot en trop ne fait jamais dire qu’une fiche existante n’existe pas ; « je cherche Hugo », « la fiche de Hugo »', enTrop.length === 0, enTrop.join(' / '));
    const pasPersonne = [];
    for (const p of ['j’ai combien de personnes dans mes contacts ?', 'j’ai combien de clients dans mes contacts ?', 'j’ai beaucoup de monde dans mes contacts ?', 'est-ce que j’ai des doublons dans mes contacts ?', 'est-ce que j’ai des médecins dans mes contacts ?', 'il y a des gens dans mes contacts ?', 'j’ai quoi dans mes contacts ?', 'j’ai ajouté Zoé dans mes contacts', 'j’ai mis Hugo dans mes contacts',
      'Cherche Google', 'Trouve Garage', 'Cherche Zoé', 'cherche-moi Zoé', 'trouve-moi Zoé', 'qui est zoé ?', 'qui est Zoé ?', 'qui est Macron ?', 'qui est Dieu ?', 'retrouve le patient suivant', 'retrouve mon client suivant', 'retrouve mon dernier client', 'retrouve ma première patiente', 'trouve ma fiche', 'retrouve le client précédent']) {
      const r = fiches(p);
      if (r.pris || ctx.charlyIA.history.length) pasPersonne.push(p);
    }
    verifie('(examen, chef) jamais « Ajouter X » : une quantité, un pluriel, une phrase au passé, un simple « cherche X » ou « trouve X » sans fiche, un nom sans majuscule', pasPersonne.length === 0, pasPersonne.join(' / '));
    const pPers = ['la fiche de Zoé', 'la fiche de zoé', 'j’ai Zoé dans mes contacts ?', 'retrouve mon ami Zoé', 'retrouve ma collègue Zoé', 'retrouve mon client Zoé', 'retrouve le patient Zoé'].filter((p) => { const r = fiches(p); return r.der.content !== 'Je ne trouve pas « Zoé » dans tes contacts. Tu veux l’ajouter ?' || !r.der._fiches.ajouter; });
    const sansBouton = ['retrouve Paris', 'retrouve-moi Paris', 'retrouve paris'].filter((p) => { const r = fiches(p); return r.der.content !== 'Je ne trouve pas « Paris » dans tes contacts.' || r.der._fiches || r.der._ficheAttente; });
    verifie('(chef) « Ajouter X » seulement avec un mot de contact ; « retrouve Paris » : « Je ne trouve pas « Paris » dans tes contacts. », sans bouton', pPers.length === 0 && sansBouton.length === 0, pPers.concat(sansBouton).join(' / '));
    const monPers = ['cherche mon plombier', 'retrouve mon patron', 'cherche mon médecin', 'retrouve ma collègue', 'cherche mon client', 'retrouve mon notaire'].filter((p) => { const r = fiches(p); return !r.der._fiches || !r.der._fiches.ajouter; });
    const monObj = [['cherche mon chat', 'Chat'], ['trouve mon chargeur', 'Chargeur'], ['retrouve mon passeport', 'Passeport'], ['cherche ma carte bleue', 'Carte Bleue'], ['trouve ma montre', 'Montre'], ['cherche ma voiture', 'Voiture'], ['la fiche de mon chat', 'Chat']].filter(([p, x]) => { const r = fiches(p); return r.der.content !== 'Je ne trouve pas « ' + x + ' » dans tes contacts.' || r.der._fiches || r.der._ficheAttente; });
    const monQui = fiches('qui est mon chat ?');
    verifie('(chef) après « mon / ma », le bouton seulement pour une relation ou un métier ; « cherche mon chat », « ma carte bleue » : « Je ne trouve pas … », sans bouton ; « qui est mon chat ? » : le chemin habituel', monPers.length === 0 && monObj.length === 0 && !monQui.pris, monPers.concat(monObj.map((x) => x[0])).join(' / '));
    const carnet0 = carnet;
    const lieux = [];
    for (const [p, id] of [['retrouve le docteur Martin', 'dm'], ['qui est le docteur Martin ?', 'dm'], ['retrouve pharmacie Durand', 'pd'], ['retrouve Banque Populaire', 'bp']]) {
      ctx.contactsList = carnet0().concat([{ id: 'dm', name: 'Docteur Martin' }, { id: 'pd', name: 'Pharmacie Durand' }, { id: 'bp', name: 'Banque Populaire' }]); ctx.charlyIA.history = [];
      const d = ctx.tcDetecterFicheContact(p);
      const pris = !!d && ctx.tcGererFicheContact(p, d);
      const der = ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {};
      if (!pris || !der._fiches || der._fiches.ids.join() !== id) lieux.push(p);
    }
    verifie('(examen) le carnet est lu d’abord : « le docteur Martin », « pharmacie Durand », « Banque Populaire »', lieux.length === 0, lieux.join(' / '));

    // Examen, 2e passage : un nom de famille n'est jamais lâché pour trouver quelqu'un d'autre.
    const proche = (p) => { ctx.contactsList = [{ id: 'mm', name: 'Marie Martin', phone: '06' }, { id: 'h', name: 'Hugo Besnard' }, { id: 'dm', name: 'Docteur Martin' }]; ctx.charlyIA.history = []; const d = ctx.tcDetecterFicheContact(p); const pris = !!d && ctx.tcGererFicheContact(p, d); return { pris, der: ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {} }; };
    const q1 = proche('retrouve Marie Dupont'), q2 = proche('est-ce que j’ai Marie Dupont dans mes contacts ?'), q3 = proche('retrouve Hugo Martin'), q4 = proche('la fiche de Hugo Martin'), q5 = proche('qui est Marie Curie ?'), q6 = proche('qui est Victor Hugo ?');
    verifie('(chef) prénom et nom doivent correspondre ensemble : « Marie Dupont » → « Je ne trouve pas … J’ai : Marie Martin … C’est cette personne ? » ; plusieurs proches → le simple « Je ne trouve pas » ; « qui est Marie Curie ? » : le chemin habituel',
      q1.der.content === 'Je ne trouve pas « Marie Dupont » dans tes contacts. J’ai :\nMarie Martin : 06\nC’est cette personne ?' && q2.der._ficheAttente.ajouter === true && q1.der._ficheAttente.ajouter === false
      && q3.der.content === 'Je ne trouve pas « Hugo Martin » dans tes contacts.' && q4.der.content === 'Je ne trouve pas « Hugo Martin » dans tes contacts. Tu veux l’ajouter ?' && !q5.pris && !q6.pris, [q1.der.content, q3.der.content, q4.der.content, q5.pris, q6.pris].join(' | '));
    proche('retrouve Marie Dupont');
    const pOui = ctx.tcRepondreFicheContact('oui'), pOuiC = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
    const pElle = ['c’est elle', 'c’est lui', 'c’est bien elle', 'oui c’est elle'].filter((r) => { proche('retrouve Marie Dupont'); return !ctx.tcRepondreFicheContact(r) || ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content !== 'Marie Martin : 06'; });
    verifie('(examen) « c’est elle », « c’est lui », « c’est bien elle » valent oui à « C’est cette personne ? »', pElle.length === 0, pElle.join(' / '));
    proche('retrouve Marie Dupont');
    const pNon = ctx.tcRepondreFicheContact('non'), pNonC = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
    proche('est-ce que j’ai Marie Dupont dans mes contacts ?');
    const pNon2 = ctx.tcRepondreFicheContact('non'), pNon2C = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
    verifie('« C’est cette personne ? » : oui → sa carte ; non → on laisse, ou la proposition d’ajout si la phrase parlait d’un contact', pOui && pOuiC === 'Marie Martin : 06' && pNon && pNonC === 'D’accord, on laisse ça.' && pNon2 && /^Je ne trouve pas « Marie Dupont » dans tes contacts\. Tu veux l’ajouter \?$/.test(pNon2C), [pOuiC, pNonC, pNon2C].join(' | '));
    const paie = ['trouve la fiche de paie', 'cherche la fiche de paie', 'montre-moi la fiche de lecture', 'la fiche de poste', 'donne-moi ma fiche de paie', 'trouve la fiche de poste de Hugo'].filter((p) => { const r = fiches(p); return r.pris || ctx.charlyIA.history.length; });
    verifie('(examen, chef) « la fiche de paie », « de poste », « de lecture » : jamais une recherche de contact', paie.length === 0, paie.join(' / '));

    // 3. La carte : les champs absents n'apparaissent pas, les catégories sont celles de la page (« personnel » n'en est pas une).
    const r1 = fiches('retrouve Hugo');
    const h1 = ctx.tcRendreFiches(r1.der);
    const r2 = fiches('cherche Gaëlle');
    const h2 = ctx.tcRendreFiches(r2.der);
    verifie('la carte montre nom, téléphone, email, catégorie, bouton « Ouvrir la fiche » ; le texte gardé dit la même chose ; sans email ni catégorie, ces lignes n’existent pas',
      /Hugo Besnard/.test(h1) && /0655507777/.test(h1) && /hugo@exemple\.fr/.test(h1) && /Mon travail/.test(h1) && !/temps libre/.test(h1) && /tcOuvrirFicheContact\(&quot;h&quot;\)/.test(h1) && />Ouvrir la fiche</.test(h1)
      && r1.der.content === 'Hugo Besnard : 0655507777, hugo@exemple.fr, Mon travail' && r1.der.nature === 'reponse' && !r1.der._ficheAttente
      && r2.der.content === 'Gaëlle Perrin : 0655509999' && (h2.match(/data-notranslate/g) || []).length === 2, h2);

    // 4. Plusieurs fiches : une carte par fiche, 10 au plus (mission 99), « Lequel ? », la réponse choisit.
    const r3 = fiches('retrouve Paul');
    const h3 = ctx.tcRendreFiches(r3.der);
    ctx.contactsList = carnet().concat([1, 2, 3, 4, 5].map((i) => ({ id: 'x' + i, name: 'Paul Numero' + i })));
    ctx.charlyIA.history = [];
    ctx.tcGererFicheContact('retrouve Paul', ctx.tcDetecterFicheContact('retrouve Paul'));
    const r4 = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    verifie('deux Paul : deux cartes numérotées puis « Lequel ? » ; sept Paul : « Tu as 7 contacts à ce nom : », les 7 cartes (mission 99)',
      (h3.match(/Ouvrir la fiche/g) || []).length === 2 && /1\. Paul Fictif/.test(h3) && /Lequel \?/.test(h3) && r3.der.nature === 'question'
      && r4._fiches.ids.length === 7 && !r4._fiches.voir && /^Tu as 7 contacts à ce nom :/.test(r4.content), r4.content);
    ctx.contactsList = carnet().concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ id: 'x' + i, name: 'Paul Numero' + i })));
    ctx.charlyIA.history = [];
    ctx.tcGererFicheContact('retrouve Paul', ctx.tcDetecterFicheContact('retrouve Paul'));
    const r12 = ctx.charlyIA.history[ctx.charlyIA.history.length - 1];
    const h12 = ctx.tcRendreFiches(r12);
    verifie('douze Paul : « Tu as 12 contacts à ce nom. Voici les 10 premiers : », 10 cartes, puis « Voir les 12 » (mission 99)',
      r12._fiches.ids.length === 10 && r12._fiches.voir && r12._fiches.voir.ids.length === 12 && /^Tu as 12 contacts à ce nom\. Voici les 10 premiers :/.test(r12.content)
      && (h12.match(/Ouvrir la fiche/g) || []).length === 10 && /Voir les 12<\/button>/.test(h12), r12.content);
    ctx.contactsList = carnet().concat([1, 2, 3, 4, 5].map((i) => ({ id: 'x' + i, name: 'Paul Numero' + i })));
    const choix = (rep) => { const a = fiches('retrouve Paul'); const pris = ctx.tcRepondreFicheContact(rep); const der = ctx.charlyIA.history[ctx.charlyIA.history.length - 1]; return { pris, ids: der._fiches ? der._fiches.ids.join() : '', c: der.content }; };
    const c2 = choix('2'), cn = choix('Martin'), cd = choix('le deuxième'), cp = choix('la première'), c9 = choix('annule mon rdv'), cnon = choix('non');
    const finChoix = (fiches('retrouve Paul'), ctx.charlyIA.history.push({ role: 'user', content: 'autre' }), ctx.tcRepondreFicheContact('2'));
    verifie('« Lequel ? » : « 2 », « Martin », « le deuxième », « la première » choisissent ; « non » : « D’accord, on laisse ça. » ; une autre demande suit le chemin habituel ; l’attente ne vaut que pour le message suivant',
      c2.pris && c2.ids === 'p2' && cn.ids === 'p2' && cd.ids === 'p2' && cp.ids === 'p1' && c9.pris === false && cnon.pris && cnon.c === 'D’accord, on laisse ça.' && finChoix === false, [c2.ids, cn.ids, cd.ids, cp.ids, c9.pris, cnon.c, finChoix].join(' | '));

    // 5. Aucune fiche : la question, le bouton, le « oui » tapé.
    const absentes = {};
    for (const p of ['j’ai Zoé dans mes contacts ?', 'est-ce que j’ai Zoé dans mes contacts ?', 'est-ce que j’ai zoé dans mes contacts ?', 'Zoé Durand est dans mes contacts ?']) { absentes[p] = fiches(p).der.content; }
    const r5 = fiches('j’ai Zoé dans mes contacts ?');
    const h5 = ctx.tcRendreFiches(r5.der);
    let ouvert = null;
    const form0 = ctx.tcFormulaireContact;
    ctx.tcFormulaireContact = (id, nom) => { ouvert = [id, nom]; };
    ctx.tcFicheAjouter('Zoé');
    const ouvert1 = ouvert; ouvert = null;
    fiches('j’ai Zoé dans mes contacts ?');
    const o1 = ctx.tcRepondreFicheContact('oui'); const oc = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content, ouvert2 = ouvert;
    ouvert = null; fiches('j’ai Zoé dans mes contacts ?');
    const n1 = ctx.tcRepondreFicheContact('non merci'); const nc = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
    ctx.tcFormulaireContact = form0;
    verifie('« Je ne trouve pas « Zoé » dans tes contacts. Tu veux l’ajouter ? », bouton « Ajouter Zoé » vers le formulaire pré-rempli ; « oui » l’ouvre, « non merci » n’ajoute rien ; « zoé » tapé en minuscules s’écrit « Zoé »',
      r5.der.content === 'Je ne trouve pas « Zoé » dans tes contacts. Tu veux l’ajouter ?' && Object.values(absentes).slice(0, 3).every((c) => c === r5.der.content) && /« Zoé Durand »/.test(absentes['Zoé Durand est dans mes contacts ?'])
      && /tcFicheAjouter\(&quot;Zoé&quot;\)/.test(h5) && /Ajouter <span data-notranslate>Zoé</.test(h5) && JSON.stringify(ouvert1) === '[null,"Zoé"]' && o1 && JSON.stringify(ouvert2) === '[null,"Zoé"]' && /formulaire/.test(oc) && n1 && nc === 'D’accord, je n’ajoute rien.' && ouvert === null, [h5, JSON.stringify(ouvert2), nc].join(' | '));
    const r6 = fiches('retrouve ma sœur');
    const r7 = (ctx.contactsList = [{ id: 'z', name: 'Zed' }], ctx.charlyIA.history = [], ctx.tcGererFicheContact('retrouve ma mère', ctx.tcDetecterFicheContact('retrouve ma mère')), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
    verifie('« ma sœur » sans fiche à ce nom : la famille, dite comme telle ; rien dans la famille : le message de la mission 59', /^Je ne sais pas qui est ta sœur dans tes contacts\. Dans ta famille, j’ai :/.test(r6.der.content) && r6.der._fiches.ids.join() === 'm'
      && r7 === 'Je ne trouve pas ta mère dans tes contacts : dis-moi son nom, ou classe sa fiche dans « Ma famille ».', r6.der.content + ' | ' + r7);

    // 6. Un nom ou un email piégé reste du texte ; une fiche supprimée disparaît de la carte.
    ctx.contactsList = [{ id: 'q"\'1', name: 'Léa <b>"x"</b>', phone: '<i>1', email: 'a"b@c' }];
    ctx.charlyIA.history = [];
    ctx.tcPousserFiches(ctx.contactsList);
    const m6 = ctx.charlyIA.history[0];
    const h6 = ctx.tcRendreFiches(m6);
    const hA = ctx.tcRendreFiches({ content: 'x', _fiches: { ajouter: 'Lo"é<b>' } });
    ctx.contactsList = [];
    const h7 = ctx.tcRendreFiches(m6);
    verifie('rien de ce que contient une fiche n’entre dans la page comme du code ; une fiche supprimée laisse le texte', h6.indexOf('<b>') < 0 && h6.indexOf('<i>') < 0 && !/onclick="[^"]*"[^ >]*"/.test(h6) && hA.indexOf('<b>') < 0 && h7.indexOf('Ouvrir la fiche') < 0 && /Léa/.test(h7), h6);

    // 7. Le bouton de raccourci, la réponse au nom.
    const nomRep = (rep) => { ctx.contactsList = carnet(); ctx.charlyIA.history = []; ctx.tcDemarrerRetrouverContact('Retrouver un contact'); const q = ctx.charlyIA.history[1].content; const pris = ctx.tcRepondreFicheContact(rep); const der = ctx.charlyIA.history[ctx.charlyIA.history.length - 1]; return { q, pris, c: der.content, n: ctx.charlyIA.history.length }; };
    const b1 = nomRep('Gaëlle'), b2 = nomRep('c’est Hugo'), b3 = nomRep('zoé durand'), b4 = nomRep('annule mon rdv de demain'), b5 = nomRep('non'), b6 = nomRep('demain');
    verifie('« De qui veux-tu la fiche ? Dis-moi son nom. » puis le nom → la carte ; un inconnu → « Tu veux l’ajouter ? » ; une autre demande ou « demain » suit le chemin habituel ; « non » : on laisse',
      b1.q === 'De qui veux-tu la fiche ? Dis-moi son nom.' && b1.pris && b1.c === 'Gaëlle Perrin : 0655509999' && b2.c.indexOf('Hugo Besnard') === 0 && /« Zoé Durand »/.test(b3.c) && b4.pris === false && b4.n === 2 && b5.c === 'D’accord, on laisse ça.' && b6.pris === false, [b1.c, b2.c, b3.c, b4.pris, b5.c, b6.pris].join(' | '));

    const ren = ['rien', 'c’est bon', 'oublie', 'tant pis', 'peu importe', 'finalement rien'].filter((p) => nomRep(p).c !== 'D’accord, on laisse ça.');
    const flou = ['pardon', 'quoi ?', 'rien du tout merci beaucoup Charly'].filter((p) => nomRep(p).pris !== false);
    const m1 = nomRep('hugo@exemple.fr'), m2 = nomRep('06 55 50 77 77'), m3 = nomRep('inconnu@exemple.fr');
    verifie('(examen) au bouton : renoncer → « D’accord, on laisse ça. » ; « pardon », « quoi ? » : le chemin habituel ; un email ou un numéro cherche la fiche par ce champ', ren.length === 0 && flou.length === 0 && m1.c.indexOf('Hugo Besnard') === 0 && m2.c.indexOf('Hugo Besnard') === 0 && m3.pris === false, [ren.join(','), flou.join(','), m1.c, m2.c, m3.pris].join(' | '));
    let ouvert2b = 0;
    const form1 = ctx.tcFormulaireContact;
    ctx.tcFormulaireContact = () => { ouvert2b++; };
    const aj = ['ajoute-la', 'ajoute', 'ajoute-le'].filter((p) => { fiches('j’ai Zoé dans mes contacts ?'); return !ctx.tcRepondreFicheContact(p); });
    ctx.tcFormulaireContact = form1;
    verifie('(examen) « ajoute-la », « ajoute » valent oui', aj.length === 0 && ouvert2b === 3, aj.join(','));
    fiches('j’ai Zoé dans mes contacts ?');
    const longue = ctx.tcRepondreFicheContact('ajoute la réunion demain à 10h');
    verifie('(examen) « ajoute la réunion demain à 10h » n’est pas une réponse à « Tu veux l’ajouter ? » : le chemin habituel', longue === false);
    fiches('retrouve Paul');
    ctx.contactsList = ctx.contactsList.filter((c) => c.id !== 'p1');
    const sup1 = ctx.tcRepondreFicheContact('2'), supC = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
    fiches('retrouve Paul');
    ctx.contactsList = ctx.contactsList.filter((c) => c.id !== 'p1');
    const sup2 = ctx.tcRepondreFicheContact('1'), supD = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
    const num = choix('le numéro 2');
    verifie('(examen) « Lequel ? » : le numéro est celui de l’écran, même si une autre fiche a été supprimée ; la fiche supprimée le dit ; « le numéro 2 » est compris', sup1 && supC.indexOf('Paul Martin') === 0 && sup2 && supD === 'Cette fiche n’existe plus.' && num.ids === 'p2', [supC, supD, num.ids].join(' | '));

    // 8. Le branchement.
    const icoord = csm.indexOf('if (_coord) { tcGererCoordonnees(text, _coord); return; }');
    const ifiche = csm.indexOf('if (_fiche && tcGererFicheContact(text, _fiche)) return;');
    const imsg = csm.indexOf('await tcRepondreMessageSansTexte(text, texteTape)) return;'), irep = csm.indexOf('tcRepondreFicheContact(text)) return;');
    verifie('charlySendMessage : la réponse attendue avec les autres, le déclencheur juste après les coordonnées ; les cartes dans renderChatMessage ; le bouton au bout de la 2e ligne ; « Ajouter » passe par le formulaire ; la présentation cite la fiche ; la carte de la page Contacts a son repère',
      imsg > -1 && irep > imsg && icoord > -1 && ifiche > icoord && ifiche - icoord < 400
      && /if \(m && m\._fiches\) return tcRendreFiches\(m\);/.test(page) && /charlyQuickAction\('contact'\)[^>]*>👤 Retrouve-moi un contact\.<\/button>/.test(page) && /\n  contact: 'Pour retrouver un contact, écris-moi ou dis-moi ci-dessous, par exemple : Retrouve Paul\.'\n/.test(page)
      && /function tcFormulaireContact\(contactId, nomPropose\)/.test(page) && /nomPropose \? tcContactDecouperNom\(nomPropose\)/.test(page) && /const TC_CHARLY_CE_QUE_JE_FAIS = /.test(page) && /id="ctFiche_\$\{c\.id\}"/.test(page));
    const b66 = bloc.indexOf('MISSION 66') > -1 ? bloc.slice(bloc.indexOf('MISSION 66')) : '';
    verifie('pas de tiret long, d’assertion arrière ni de « \\b » dans le bloc 66', b66.length > 1000 && !/\(\?<[=!]/.test(b66) && b66.indexOf('—') < 0 && b66.indexOf('\\b') < 0);
    ctx.contactsList = contacts0; ctx.events = events0; ctx.charlyIA.history = []; ctx.escapeHTMLSafe = echap0;
    if (!dispo0) vm.runInContext('DISPO_CATEGORIES = undefined;', ctx);
  }

  titre('13. Mission 56 : pros, clients, rappels et invitations');
  ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', phone: '06', referenceCompte: 'R3' },
    { id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', phone: '06', referenceCompte: 'GP1' }];
  ctx.events = agenda(); ctx.charlyIA.history = []; ctx.userAccount = { firstname: 'Inès' };
  // 1. Le client de la carte proposée juste avant.
  { const carte = () => ({ content: 'Mme Martin coupe couleur, mardi 20 octobre 2026 à 10h : je te propose ceci.\n[AGENDA]\n2026-10-20 | 10:00-11:00 | Mme Martin coupe couleur | rdv\n[/AGENDA]', tempId: 'x' });
    const dernier = () => ctx.charlyIA.history[ctx.charlyIA.history.length - 1] || {};
    let m = carte(); ctx.charlyIA.history = [];
    verifie('« Mme Martin a annulé » sur la carte « Mme Martin coupe couleur » → « Mme Martin a annulé : je laisse tomber la proposition « … » (mardi 20 octobre 10h) ? » (oui / non), la carte attend', ctx.tcAjusterCartePendante('Mme Martin a annulé', m) === true && m._abandonSurOui === true && dernier().content === 'Mme Martin a annulé : je laisse tomber la proposition « Mme Martin coupe couleur » (2026-10-20 10h) ? Réponds « oui » ou « non ».' && dernier().nature === 'question', String(dernier().content));
    m = carte(); ctx.charlyIA.history = [];
    verifie('« elle a annulé » → « Elle a annulé : je laisse tomber la proposition … ? »', ctx.tcAjusterCartePendante('elle a annulé', m) === true && /^Elle a annulé : je laisse tomber la proposition « Mme Martin coupe couleur »/.test(dernier().content), String(dernier().content));
    m = carte(); ctx.charlyIA.history = [];
    verifie('« Mme Martin veut décaler à mercredi même heure » → la carte passe au mercredi 21 à 10h, « Tu la valides ? »', ctx.tcAjusterCartePendante('Mme Martin veut décaler à mercredi même heure', m) === true && m.content.indexOf('2026-10-21 | 10:00-11:00 | Mme Martin coupe couleur') > -1 && m.content.indexOf('mercredi 21 octobre 2026 à 10h') > -1 && dernier().content === 'D’accord : la proposition est maintenant 2026-10-21 à 10h. Tu la valides ?', m.content.replace(/\n/g, ' / ') + ' || ' + dernier().content);
    m = carte(); m.content = m.content.split('2026-10-20').join('2026-10-21').replace('mardi 20 octobre', 'mercredi 21 octobre'); ctx.charlyIA.history = [];
    verifie('#431 : la carte est déjà mercredi à 10h (l’heure du jour était passée) ; « Mme Martin veut décaler à mercredi même heure » → « la proposition est bien … Tu la valides ? », la carte reste', ctx.tcAjusterCartePendante('Mme Martin veut décaler à mercredi même heure', m) === true && m.content.indexOf('2026-10-21 | 10:00-11:00 | Mme Martin coupe couleur') > -1 && dernier().content === 'D’accord : la proposition est bien 2026-10-21 à 10h. Tu la valides ?' && dernier().nature === 'question' && !m._validated, m.content.replace(/\n/g, ' / ') + ' || ' + dernier().content);
    m = carte(); ctx.charlyIA.history = [];
    verifie('« décale Mme Martin d’une heure » → 11h-12h le même jour, la phrase au-dessus dit « à 11h » ; « décale-la à 14h30 » → 14:30-15:30', ctx.tcAjusterCartePendante("décale Mme Martin d'une heure", m) === true && m.content.indexOf('2026-10-20 | 11:00-12:00 |') > -1 && m.content.indexOf('mardi 20 octobre 2026 à 11h') > -1 && (m = carte(), ctx.tcAjusterCartePendante('décale-la à 14h30', m) === true && m.content.indexOf('| 14:30-15:30 |') > -1), m.content.replace(/\n/g, ' / '));
    m = carte(); ctx.charlyIA.history = [];
    verifie('« Même heure la semaine prochaine » seul → la carte, sept jours plus tard (mardi 27) ; « rdv coiffeur mardi 15h », « Paul a annulé » ne touchent pas la carte', ctx.tcAjusterCartePendante('Même heure la semaine prochaine', m) === true && m.content.indexOf('2026-10-27 | 10:00-11:00 |') > -1 && (m = carte(), ctx.tcAjusterCartePendante('rdv coiffeur mardi 15h', m) === false && ctx.tcAjusterCartePendante('Paul a annulé', m) === false), m.content.replace(/\n/g, ' / '));
    verifie('charlySendMessage : sur une carte en attente, « oui » à « je laisse tomber ? » abandonne (_abandonSurOui), « ajoute quand même » ajoute même un doublon exact (tcAjouterQuandMeme), le client nommé recale la carte (tcAjusterCartePendante)', csm.indexOf('proposition._abandonSurOui') > -1 && /tcDetecterAjoutQuandMeme\(text\)\) \{\s+await tcAjouterCartePendante\(text, proposition\);/.test(csm) && csm.indexOf('tcAjusterCartePendante(text, proposition)) return;') > -1 && csm.indexOf('proposition._abandonSurOui') < csm.indexOf('const reponse = tcReponseValidation(text);')); }
  // 2. Rappels datés.
  { const r1 = ctx.tcDetecterRappelDate("Rappelle-moi de payer l'URSSAF le 5 novembre", new DateFixe()), r2 = ctx.tcDetecterRappelDate("Rappelle-moi d'appeler Mme Durand demain à 9h", new DateFixe()), r3 = ctx.tcDetecterRappelDate('Rappelle-moi de commander les produits mardi', new DateFixe());
    verifie('« Rappelle-moi de payer l’URSSAF le 5 novembre » → journée entière « Rappel : payer l’URSSAF » le 5 novembre ; « Rappelle-moi d’appeler Mme Durand demain à 9h » → carte demain 9h ; « commander les produits mardi » → journée mardi 20 ; « chaque lundi à 8h », « Rappelle-moi » seul, « dans une heure » → rien (le modèle)', !!(r1 && r1.allDay && r1.allDay.date === '2026-11-05' && r1.allDay.titre === "Rappel : payer l'URSSAF") && !!(r2 && r2.carte && /2026-10-16 \| 09:00-10:00 \| Rappel : appeler Mme Durand \| rdv/.test(r2.carte)) && !!(r3 && r3.allDay && r3.allDay.date === '2026-10-20' && r3.allDay.titre === 'Rappel : commander les produits') && !ctx.tcDetecterRappelDate('Rappelle-moi chaque lundi à 8h de faire le planning', new DateFixe()) && !ctx.tcDetecterRappelDate('Rappelle-moi', new DateFixe()) && !ctx.tcDetecterRappelDate('Fais-moi penser à rappeler Mme Petit dans une heure', new DateFixe()), JSON.stringify([r1, r2 && r2.carte, r3]).slice(0, 300));
    verifie('charlySendMessage : le rappel daté sans heure est noté avant la journée entière ; avec une heure il entre dans la chaîne de création locale (invitation, rappel, création)', csm.indexOf('if (_rappel && _rappel.allDay) { await tcGererJourneeEntiere(text, _rappel.allDay); return; }') > -1 && /tcCarteInvitation\(text, new Date\(\)\) : ''\) \|\| \(_rappelHeure && _rappelHeure\.carte\) \|\| tcCreationLocale\(text, new Date\(\)\);/.test(csm)); }
  // 3. Invitations.
  { const i1 = ctx.tcCarteInvitation('Invite Hugo à prendre un café mardi 16h', new DateFixe()), i2 = ctx.tcCarteInvitation('Invite Paul à dîner samedi 20h', new DateFixe()), i3 = ctx.tcCarteInvitation('Propose un rendez-vous à Gaëlle jeudi 11h', new DateFixe()), i4 = ctx.tcCarteInvitation('Envoie une invitation à Gaëlle pour mardi 10h', new DateFixe());
    verifie('« Invite Hugo à prendre un café mardi 16h » → carte « Café avec Hugo » mardi 20 16h avec l’invité Hugo Besnard ; « Invite Paul à dîner samedi 20h » → « Dîner avec Paul » samedi 17 (jamais « date passée ») ; « Propose un rendez-vous à Gaëlle jeudi 11h », « Envoie une invitation à Gaëlle pour mardi 10h » → « Rendez-vous avec Gaëlle » ; « Invite Hugo » seul, un inconnu → rien', /^Café avec Hugo, mardi 20 octobre 2026 à 16h : je te propose ceci\.\n\[AGENDA\]\n2026-10-20 \| 16:00-17:00 \| Café avec Hugo \| rdv \| - \| Hugo Besnard\n\[\/AGENDA\]$/.test(i1 || '') && /2026-10-17 \| 20:00-21:00 \| Dîner avec Paul \| rdv \| - \| Paul Martin/.test(i2 || '') && /2026-10-15 \| 11:00-12:00 \| Rendez-vous avec Gaëlle \| rdv \| - \| Gaëlle Perrin/.test(i3 || '') && /2026-10-20 \| 10:00-11:00 \| Rendez-vous avec Gaëlle/.test(i4 || '') && !ctx.tcCarteInvitation('Invite Hugo', new DateFixe()) && !ctx.tcCarteInvitation('invite Jean à dîner samedi 20h', new DateFixe()), [i1, i2, i3, i4].map((x) => String(x || 'rien').replace(/\n/g, ' / ')).join(' || ').slice(0, 400));
    const g1 = ctx.tcDetecterRdvGroupe('Prends rendez-vous avec Gaëlle la semaine prochaine'), g2 = ctx.tcDetecterRdvGroupe('Trouve un créneau commun avec Hugo');
    verifie('tcDetecterRdvGroupe accepte UN contact avec compte sur une recherche de créneau commun : « Prends rendez-vous avec Gaëlle la semaine prochaine », « Trouve un créneau commun avec Hugo » ; pas « rdv avec Hugo jeudi 15h » (une heure) ni « Hugo est libre quand ? »', !!(g1 && g1.contacts.length === 1 && g1.contacts[0].name === 'Gaëlle Perrin') && !!(g2 && g2.contacts.length === 1) && !ctx.tcDetecterRdvGroupe('rdv avec Hugo jeudi 15h') && !ctx.tcDetecterRdvGroupe('Hugo est libre quand ?'), JSON.stringify([g1 && g1.contacts.map((c) => c.name), g2 && g2.contacts.length]));
    const envois = []; ctx.tcConfirm = async () => true; ctx.tcTransmettrePrevenance = async (c, t) => { envois.push(c.name + ' : ' + t); return 'sms'; }; ctx.tcDirePrevenance = () => {}; ctx.tcPrevenirRetard = async () => { envois.push('QUESTIONNAIRE RETARD'); }; ctx.charlyIA.history = [];
    for (const p of ['Demande à Gaëlle si elle peut décaler notre rdv', 'Demande à Hugo quand il est dispo']) { const i = ctx.tcDetecterPrevenance(p); if (i) { await ctx.tcGererPrevenance(p, i); await ctx.tcRepondreEnvoi('oui'); } else envois.push('RIEN : ' + p); }
    verifie('« Demande à Gaëlle si elle peut décaler notre rdv » → message « Bonjour Gaëlle, Inès te demande si tu peux décaler notre rdv. » ; « Demande à Hugo quand il est dispo » → « …te demande quand tu es dispo. »', envois.join(' | ') === 'Gaëlle Perrin : Bonjour Gaëlle, Inès te demande si tu peux décaler notre rdv. | Hugo Besnard : Bonjour Hugo, Inès te demande quand tu es dispo.', envois.join(' | '));
    ctx.charlyIA.history = [{ role: 'user', content: 'propose un rendez-vous à Hugo et Gaëlle jeudi après-midi' }, { role: 'assistant', content: 'Par téléphone, en personne ou en visio ?', _questionType: { id: 'q1', references: ['HQ1', 'GP1'], duree: 1, etat: 'choix' } }];
    verifie('« en personne », « plutôt en visio », « par téléphone » après « Par téléphone, en personne ou en visio ? » répondent à la question (tcQuestionTypeEnAttente + tcTypeDansTexte), avant le questionnaire guidé dans charlySendMessage', !!ctx.tcQuestionTypeEnAttente() && ctx.tcTypeDansTexte('en personne') === 'physique' && ctx.tcTypeDansTexte('plutôt en visio') === 'visio' && ctx.tcTypeDansTexte('par téléphone') === 'telephone' && (ctx.charlyIA.history[1]._questionType.etat = 'fait', !ctx.tcQuestionTypeEnAttente()) && csm.indexOf('const _qt = tcQuestionTypeEnAttente();') > -1 && csm.indexOf('const _qt = tcQuestionTypeEnAttente();') < csm.indexOf('if (_tcQuestionnaire) {'), [ctx.tcTypeDansTexte('en personne'), ctx.tcTypeDansTexte('plutôt en visio')].join(' ')); }
  // 4. Pros : création par un client nommé, durée d'un client, « Annule le client », aucun créneau.
  ctx.events = agenda(); ctx.charlyIA.history = [];
  verifie('« Mme Lambert brushing samedi 10h » → une carte samedi 17 10h (le conflit se vérifie par la page, sur le même jour) ; « M. Dubois vendredi 9h » → carte vendredi 9h', /2026-10-17 \| 10:00-11:00 \| Mme Lambert brushing \| rdv/.test(ctx.tcCreationLocale('Mme Lambert brushing samedi 10h', new DateFixe())) && /2026-10-16 \| 09:00-10:00 \| [^|]*Dubois/.test(ctx.tcCreationLocale('M. Dubois vendredi 9h', new DateFixe())), ctx.tcCreationLocale('Mme Lambert brushing samedi 10h', new DateFixe()).replace(/\n/g, ' / ') + ' || ' + ctx.tcCreationLocale('M. Dubois vendredi 9h', new DateFixe()).replace(/\n/g, ' / '));
  verifie('« Quand est-ce que je peux caser un client de 2h cette semaine ? » → créneaux d’au moins 2 h cette semaine (le classement laisse passer)', !!(ctx.detecterDemandeCreneau('Quand est-ce que je peux caser un client de 2h cette semaine ?') && ctx.detecterDemandeCreneau('Quand est-ce que je peux caser un client de 2h cette semaine ?').duree === 120 && ctx.detecterDemandeCreneau('Quand est-ce que je peux caser un client de 2h cette semaine ?').periode.label === 'cette semaine') && classer('Quand est-ce que je peux caser un client de 2h cette semaine ?').classe === 'claire', JSON.stringify(ctx.detecterDemandeCreneau('Quand est-ce que je peux caser un client de 2h cette semaine ?')));
  verifie('« Annule le client », « annule la cliente de 14h » → sans cible (« Lequel ? ») ; « annule le dentiste » reste une suppression nommée', ctx.tcDetecterSuppressionSansCible('Annule le client') === true && ctx.tcDetecterSuppressionSansCible('annule la cliente de 14h') === true && ctx.tcDetecterSuppressionSansCible('annule le dentiste') === false);
  { const we = { periode: { debut: new DateFixe(2026, 9, 17), fin: new DateFixe(2026, 9, 18), label: 'avant lundi' } }, ven = { periode: { debut: new DateFixe(2026, 9, 16), fin: new DateFixe(2026, 9, 16), label: 'demain' } };
    // Mission 159 (Charles, 06/12) : sans aucune plage, le week-end est ouvert pour soi (heures de l'agenda).
    verifie('mission 159 : sans aucune plage, « avant lundi » un week-end a des créneaux pour soi (tcAucunCreneau faux)', ctx.tcAucunCreneau(we) === false);
    // Le week-end fermé par ses plages (lundi-vendredi) : le chemin « aucun créneau » d'avant, inchangé.
    ctx._dispoData = { travail: [{ jours: [1, 2, 3, 4, 5], debut: '09:00', fin: '18:00' }] };
    ctx.charlyIA.history = [];
    await ctx.tcDireAucunCreneau('je dois voir le dentiste avant lundi', we);
    verifie('« avant lundi » un week-end fermé : aucun créneau (tcAucunCreneau) → la question vient de la page (tcDireAucunCreneau), sans passer par la recherche ; demain (vendredi) il y a des créneaux', ctx.tcAucunCreneau(we) === true && ctx.tcAucunCreneau(ven) === false && /^Tes disponibilités ne sont pas ouvertes avant lundi : je ne propose pas de créneau en dehors de tes plages\. .*Tu veux que je regarde un autre jour \?$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].nature === 'question' && /if \(typeof tcAucunCreneau === 'function' && _creneau\.periode && \/\^\(avant\|d\.ici\|jusqu\)\/i\.test\(String\(_creneau\.periode\.label \|\| ''\)\) && tcAucunCreneau\(_creneau\)\) \{ await tcDireAucunCreneau\(text, _creneau\); return; \}\s+await tcGererDemandeCreneau\(text, _creneau\);/.test(csm), String(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content)); ctx._dispoData = {}; }
  // 5. Le classement : partage, « je veux plus voir », rappel au client, SMS sans fiche, retard d'un client, indisponibilités.
  verifie('« Gaëlle peut voir mon agenda ? », « Partage mon agenda avec Gaëlle » → « Non. Personne ne voit ton agenda ; seul un créneau circule quand tu le proposes. » (réponse)', ['Gaëlle peut voir mon agenda ?', 'Partage mon agenda avec Gaëlle'].every((p) => classer(p).question === 'Non. Personne ne voit ton agenda ; seul un créneau circule quand tu le proposes.' && classer(p).nature === 'reponse'), classer('Gaëlle peut voir mon agenda ?').classe + ' ' + (classer('Gaëlle peut voir mon agenda ?').question || ''));
  verifie('« Je veux plus voir Paul » → « Je retire tes rendez-vous avec Paul Martin, ou je bloque ce contact ? » (question, rien d’armé)', classer('Je veux plus voir Paul').question === 'Je retire tes rendez-vous avec Paul Martin, ou je bloque ce contact ?' && classer('Je veux plus voir Paul').nature === 'question', classer('Je veux plus voir Paul').classe + ' ' + (classer('Je veux plus voir Paul').question || ''));
  // 6. Second passage : les 14 points de l'examinateur et les décisions du chef.
  { const coiffeur = () => ({ content: 'Coiffeur, mardi 20 octobre 2026 à 15h : je te propose ceci.\n[AGENDA]\n2026-10-20 | 15:00-16:00 | Coiffeur | rdv\n[/AGENDA]', tempId: 'y' });
    const martin = () => ({ content: 'Mme Martin coupe couleur, mardi 20 octobre 2026 à 10h : je te propose ceci.\n[AGENDA]\n2026-10-20 | 10:00-11:00 | Mme Martin coupe couleur | rdv\n[/AGENDA]', tempId: 'x' });
    ctx.events = agenda().concat([ev('kine', 'Kiné', 7, 18, 0, 19, 0)]); ctx.charlyIA.history = [];
    let m = coiffeur();
    verifie('1. la carte en attente n’est touchée que si on parle d’elle : « décale le kiné à jeudi », « annule le kiné », « repousse le dentiste à 15h », « décale le rdv de Paul à jeudi » laissent la carte Coiffeur ; « décale-la à 15h », « annule-le », « cette carte à 16h » la visent', ['décale le kiné à jeudi', 'annule le kiné', 'repousse le dentiste à 15h', 'décale le rdv de Paul à jeudi'].every((p) => ctx.tcAjusterCartePendante(p, m) === false) && m.content.indexOf('2026-10-20 | 15:00-16:00 | Coiffeur') > -1 && (m = coiffeur(), ctx.tcAjusterCartePendante('décale-la à 16h', m) === true && m.content.indexOf('| 16:00-17:00 |') > -1) && (m = coiffeur(), ctx.tcAjusterCartePendante('annule-le', m) === true && m._abandonSurOui === true) && (m = coiffeur(), ctx.tcAjusterCartePendante('cette carte à 17h', m) === true), m.content.replace(/\n/g, ' / '));
    m = martin();
    verifie('2. « Martine a annulé » ne touche pas la carte Mme Martin (nom exact) ; « annule le dentiste » non plus', ctx.tcAjusterCartePendante('Martine a annulé', m) === false && ctx.tcAjusterCartePendante('annule le dentiste', m) === false && !m._abandonSurOui);
    verifie('3. les dates au milieu d’une phrase passent par tcDateMinuscule (minuscule) ; tcHeureCourte n’est définie qu’une fois dans la page (celle de la page)', typeof ctx.tcDateMinuscule === 'function' && page.split('function tcHeureCourte(').length === 2 && (extraire('tcAjusterCartePendante') || '').indexOf('tcDateMinuscule(infos.date)') > -1 && (extraire('tcRecalerCartePendante') || '').indexOf('tcDateMinuscule(date)') > -1 && (extraire('tcCorrigerDateCartePendante') || '').indexOf('toLowerCase()') > -1);
    verifie('4. tcDetecterRappelDate : « Rappelle-moi mes rdv de demain », « rappelle-moi ce que j’ai demain », « Rappelle-moi demain » → rien (consultation, le modèle) ; « Rappelle-moi le 5 novembre de payer l’URSSAF » → 5 novembre « Rappel : payer l’URSSAF » ; « rappelle-moi mardi d’appeler le comptable » → mardi 20 « Rappel : appeler le comptable »', !ctx.tcDetecterRappelDate('Rappelle-moi mes rdv de demain', new DateFixe()) && !ctx.tcDetecterRappelDate("rappelle-moi ce que j'ai demain", new DateFixe()) && !ctx.tcDetecterRappelDate('Rappelle-moi demain', new DateFixe()) && JSON.stringify(ctx.tcDetecterRappelDate("Rappelle-moi le 5 novembre de payer l'URSSAF", new DateFixe()) || {}).indexOf('"date":"2026-11-05"') > -1 && (ctx.tcDetecterRappelDate("Rappelle-moi le 5 novembre de payer l'URSSAF", new DateFixe()).allDay || {}).titre === "Rappel : payer l'URSSAF" && (ctx.tcDetecterRappelDate("rappelle-moi mardi d'appeler le comptable", new DateFixe()).allDay || {}).titre === 'Rappel : appeler le comptable' && (ctx.tcDetecterRappelDate("rappelle-moi mardi d'appeler le comptable", new DateFixe()).allDay || {}).date === '2026-10-20', JSON.stringify([ctx.tcDetecterRappelDate('Rappelle-moi mes rdv de demain', new DateFixe()), ctx.tcDetecterRappelDate("Rappelle-moi le 5 novembre de payer l'URSSAF", new DateFixe()), ctx.tcDetecterRappelDate("rappelle-moi mardi d'appeler le comptable", new DateFixe())]));
    verifie('5. un créneau a toujours une durée : « Rappelle-moi d’appeler Paul vendredi à 23h30 » → 23:30-23:59 ; « Invite Paul à boire un verre samedi 23h30 » → 23:30-23:59', /23:30-23:59/.test((ctx.tcDetecterRappelDate("Rappelle-moi d'appeler Paul vendredi à 23h30", new DateFixe()) || {}).carte || '') && /23:30-23:59/.test(ctx.tcCarteInvitation('Invite Paul à boire un verre samedi 23h30', new DateFixe()) || ''), ((ctx.tcDetecterRappelDate("Rappelle-moi d'appeler Paul vendredi à 23h30", new DateFixe()) || {}).carte || 'rien').replace(/\n/g, ' / '));
    verifie('6. « Invite Hugo et Gaëlle à dîner samedi 20h » : pas une carte à un invité (null), c’est un rendez-vous à plusieurs (tcDetecterRdvGroupe : 2 contacts)', !ctx.tcCarteInvitation('Invite Hugo et Gaëlle à dîner samedi 20h', new DateFixe()) && !!(ctx.tcDetecterRdvGroupe('Invite Hugo et Gaëlle à dîner samedi 20h') && ctx.tcDetecterRdvGroupe('Invite Hugo et Gaëlle à dîner samedi 20h').contacts.length === 2), String(ctx.tcCarteInvitation('Invite Hugo et Gaëlle à dîner samedi 20h', new DateFixe())));
    verifie('7. « cherche mon rdv avec Hugo », « trouve mon rendez-vous avec Gaëlle », « cherche le rdv avec Hugo de la semaine dernière », « où est mon rdv avec Hugo » : jamais une prise de rendez-vous commune (consultation)', ['cherche mon rdv avec Hugo', 'trouve mon rendez-vous avec Gaëlle', 'cherche le rdv avec Hugo de la semaine dernière', 'où est mon rdv avec Hugo'].every((p) => !ctx.tcDetecterRdvGroupe(p)) && !!ctx.tcDetecterRdvGroupe('trouve un créneau avec Hugo'));
    const envois = []; ctx.tcConfirm = async (q) => { envois.push('Q:' + q.split('\n')[0]); return true; }; ctx.tcTransmettrePrevenance = async (c, t) => { envois.push(c.name + ' : ' + t); return 'sms'; }; ctx.tcDirePrevenance = () => {}; ctx.charlyIA.history = [];
    for (const p of ["Demande à Paul s'il est libre demain", "demande à Hugo s'il a reçu mon mail", 'demande à Gaëlle si je peux venir']) { const i = ctx.tcDetecterPrevenance(p); if (i) { await ctx.tcGererPrevenance(p, i); envois.push('Q:' + String(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content).split(' « ')[0]); await ctx.tcRepondreEnvoi('oui'); } else envois.push('RIEN : ' + p); }
    verifie('8. « Demande à Paul s’il est libre demain » → « …te demande si tu es libre demain. » ; « s’il a reçu mon mail », « si je peux venir » (un « mon / je » d’Inès) → la phrase brute entre guillemets et « J’envoie ça tel quel ? » (relu en bulle, parti après « oui »)', envois.join(' | ') === "Q:Je propose d’envoyer à Paul Martin : | Paul Martin : Bonjour Paul, Inès te demande si tu es libre demain. | Q:J’envoie ça tel quel à Hugo Besnard ? | Hugo Besnard : Bonjour Hugo, Inès te demande : « s'il a reçu mon mail ». | Q:J’envoie ça tel quel à Gaëlle Perrin ? | Gaëlle Perrin : Bonjour Gaëlle, Inès te demande : « si je peux venir ».", envois.join(' | '));
    verifie('9. « On peut voir mon agenda sur l’iPhone ? » → « Oui : avec le même compte, tu retrouves ton agenda sur tous tes appareils (téléphone, tablette, ordinateur). » ; « Comment on partage mon agenda avec Google ? » → pas la réponse fixe ; « Gaëlle peut voir mon agenda ? » → toujours « Non… »', classer("On peut voir mon agenda sur l'iPhone ?").question === 'Oui : avec le même compte, tu retrouves ton agenda sur tous tes appareils (téléphone, tablette, ordinateur).' && classer('Comment on partage mon agenda avec Google ?').classe !== 'partage' && /^Non\. Personne ne voit ton agenda/.test(classer('Gaëlle peut voir mon agenda ?').question || ''), [classer("On peut voir mon agenda sur l'iPhone ?").classe, classer('Comment on partage mon agenda avec Google ?').classe].join(' '));
    verifie('10. « rappelle à Paul qu’on a rdv demain » → le message part (compose « dis à Paul Martin que… ») ; « rappelle au dentiste que j’ai rdv » → pas « Je n’ai pas les coordonnées de dentiste »', classer("rappelle à Paul qu'on a rdv demain").compose === 'dis à Paul Martin que je te rappelle notre rendez-vous' && !/coordonnées/.test(classer("rappelle au dentiste que j'ai rdv").question || ''), (classer("rappelle à Paul qu'on a rdv demain").compose || classer("rappelle à Paul qu'on a rdv demain").question || classer("rappelle à Paul qu'on a rdv demain").classe) + ' | ' + (classer("rappelle au dentiste que j'ai rdv").question || classer("rappelle au dentiste que j'ai rdv").classe));
    verifie('11. « M. Dubois est en retard, décale son rdv de 30 minutes » → l’action suit (compose « décale Dubois de 30 minutes ») ; « la cliente est en retard, préviens Paul » → « préviens Paul » ; « M. Dubois arrivera 20 minutes en retard » → la réponse fixe', classer('M. Dubois est en retard, décale son rdv de 30 minutes').compose === 'décale Dubois de 30 minutes' && classer('la cliente est en retard, préviens Paul').compose === 'préviens Paul' && classer('M. Dubois arrivera 20 minutes en retard').classe === 'retard_client', (classer('M. Dubois est en retard, décale son rdv de 30 minutes').compose || classer('M. Dubois est en retard, décale son rdv de 30 minutes').question || '') + ' | ' + (classer('la cliente est en retard, préviens Paul').compose || ''));
    verifie('12. « je suis en télétravail demain », « je suis en formation jeudi » ne sont pas des indisponibilités (chef) ; « je suis en congé du 2 au 6 novembre » → la période dite, « oui » note du 2 au 6 novembre ; « Je serai pas là la semaine prochaine » → « oui » note du lundi au vendredi (journée entière lisible)', !/Indisponible/.test(classer('je suis en télétravail demain').question || '') && !/Indisponible/.test(classer('je suis en formation jeudi').question || '') && /« Indisponible » du 2 au 6 novembre dans ton agenda \?$/.test(classer('je suis en congé du 2 au 6 novembre').question || '') && classer('oui', bulle('je suis en congé du 2 au 6 novembre')).compose === 'indisponible du 2 au 6 novembre' && !!(ctx.tcDetecterJourneeEntiere('indisponible du 2 au 6 novembre') && ctx.tcDetecterJourneeEntiere('indisponible du 2 au 6 novembre').dateFin === '2026-11-06') && classer('oui', bulle('Je serai pas là la semaine prochaine')).compose === 'indisponible du lundi au vendredi' && !!(ctx.tcDetecterJourneeEntiere('indisponible du lundi au vendredi') && ctx.tcDetecterJourneeEntiere('indisponible du lundi au vendredi').date === '2026-10-19' && ctx.tcDetecterJourneeEntiere('indisponible du lundi au vendredi').dateFin === '2026-10-23'), [classer('je suis en télétravail demain').classe, classer('je suis en congé du 2 au 6 novembre').question, JSON.stringify(ctx.tcDetecterJourneeEntiere('indisponible du lundi au vendredi'))].join(' | '));
    m = martin(); ctx.charlyIA.history = []; ctx.events = agenda();
    ctx.tcAjusterCartePendante('décale-la à mercredi', m);
    await ctx.tcAjouterCartePendante('ajoute quand même', m);
    verifie('13. « ajoute quand même » après une carte recalée (« décale-la à mercredi ») ajoute la carte affichée : mercredi 21 à 10h, pas l’ancien mardi ; charlySendMessage passe par tcAjouterCartePendante', ctx.events[ctx.events.length - 1].title === 'Mme Martin coupe couleur' && ctx.events[ctx.events.length - 1].date === '2026-10-21' && ctx.events[ctx.events.length - 1].startH === 10 && m._validated === true && csm.indexOf('await tcAjouterCartePendante(text, proposition);') > -1, JSON.stringify(ctx.events[ctx.events.length - 1]));
    ctx.events = agenda();
    verifie('3e passage (chef) : « Paul peut voir mon agenda sur son téléphone ? », « Hugo peut voir mes rdv sur son iPhone ? » → « Non. Personne ne voit ton agenda… » (vie privée d’abord) ; « je peux voir mon agenda sur mon pc ? », « On peut voir mon agenda sur l’iPhone ? » → « Oui : avec le même compte, tu retrouves ton agenda sur tous tes appareils (téléphone, tablette, ordinateur). »', /^Non\. Personne ne voit ton agenda/.test(classer('Paul peut voir mon agenda sur son téléphone ?').question || '') && /^Non\. Personne ne voit ton agenda/.test(classer('Hugo peut voir mes rdv sur son iPhone ?').question || '') && ['je peux voir mon agenda sur mon pc ?', "On peut voir mon agenda sur l'iPhone ?", 'je peux voir mon agenda sur mon Android ?'].every((p) => classer(p).question === 'Oui : avec le même compte, tu retrouves ton agenda sur tous tes appareils (téléphone, tablette, ordinateur).'), [classer('Paul peut voir mon agenda sur son téléphone ?').question, classer('je peux voir mon agenda sur mon pc ?').question].join(' | '));
    verifie('3e passage (chef) : « rappelle à Mme de Villiers son rdv », « rappelle à M. Le Goff son rdv » → le nom entier ; « rappelle-moi de vérifier mes rdv de demain » → « Rappel : vérifier mes rdv de demain » (demain) ; « m’appeler jeudi 14h » → rien en local, jamais « M. » ; « Paul doit m’appeler jeudi 14h » → « Appel de Paul » ; « Me Durand jeudi 14h » → « Me Durand »', classer('rappelle à Mme de Villiers son rdv').question === 'Je n’ai pas les coordonnées de Mme de Villiers : tu me donnes son numéro, et je lui envoie le rappel ?' && classer('rappelle à M. Le Goff son rdv').question === 'Je n’ai pas les coordonnées de M. Le Goff : tu me donnes son numéro, et je lui envoie le rappel ?' && (ctx.tcDetecterRappelDate('rappelle-moi de vérifier mes rdv de demain', new DateFixe()) || { allDay: {} }).allDay.titre === 'Rappel : vérifier mes rdv de demain' && (ctx.tcDetecterRappelDate('rappelle-moi de vérifier mes rdv de demain', new DateFixe()) || { allDay: {} }).allDay.date === '2026-10-16' && ctx.tcCreationLocale("m'appeler jeudi 14h", new DateFixe()) === '' && /2026-10-15 \| 14:00-15:00 \| Appel de Paul \| rdv/.test(ctx.tcCreationLocale("Paul doit m'appeler jeudi 14h", new DateFixe())) && /\| Me Durand \| rdv/.test(ctx.tcCreationLocale('Me Durand jeudi 14h', new DateFixe())), [classer('rappelle à M. Le Goff son rdv').question, JSON.stringify((ctx.tcDetecterRappelDate('rappelle-moi de vérifier mes rdv de demain', new DateFixe()) || {}).allDay), ctx.tcCreationLocale("Paul doit m'appeler jeudi 14h", new DateFixe()).replace(/\n/g, ' / '), ctx.tcCreationLocale("m'appeler jeudi 14h", new DateFixe())].join(' || '));
    verifie('4e passage : le tiers est le sujet : « je peux voir mes rdv avec Hugo ? » n’est pas une question de partage ; « je peux voir mon agenda sur mon téléphone s’il n’y a pas de réseau ? » → « Oui : …tous tes appareils » ; « Paul peut voir mon agenda ? », « qui voit mon agenda ? », « partage mon agenda avec Paul », « montre mon agenda à Hugo » → « Non… »', classer('je peux voir mes rdv avec Hugo ?').classe !== 'partage' && classer('je peux voir mes rdv avec Hugo sur mon téléphone ?').question !== 'Non. Personne ne voit ton agenda ; seul un créneau circule quand tu le proposes.' && /^Oui : avec le même compte/.test(classer("je peux voir mon agenda sur mon téléphone s'il n'y a pas de réseau ?").question || '') && ['Paul peut voir mon agenda ?', 'qui voit mon agenda ?', 'partage mon agenda avec Paul', 'montre mon agenda à Hugo', 'est-ce que Gaëlle peut voir mes rdv ?'].every((p) => /^Non\. Personne ne voit ton agenda/.test(classer(p).question || '')), [classer('je peux voir mes rdv avec Hugo ?').classe, classer("je peux voir mon agenda sur mon téléphone s'il n'y a pas de réseau ?").question, classer('montre mon agenda à Hugo').question].join(' | '));
    verifie('4e passage : « Me rappeler jeudi 14h », « Me faire couper les cheveux samedi 10h » : « Me » n’est pas une civilité devant un verbe (rien en création locale) ; « Me rappeler jeudi 14h » = un rappel pour moi jeudi 14h (carte « Rappel », chef), « Rappelle-moi demain » sans heure → rien ; « Me Durand jeudi 14h » → « Me Durand » ; « Mme de Villiers mardi 10h » → « Mme de Villiers »', ctx.tcCreationLocale('Me rappeler jeudi 14h', new DateFixe()) === '' && ctx.tcCreationLocale('Me faire couper les cheveux samedi 10h', new DateFixe()) === '' && !ctx.tcCiviliteEnTete('Me rappeler jeudi 14h') && /2026-10-15 \| 14:00-15:00 \| Rappel \| rdv/.test((ctx.tcDetecterRappelDate('Me rappeler jeudi 14h', new DateFixe()) || {}).carte || '') && !ctx.tcDetecterRappelDate('Rappelle-moi demain', new DateFixe()) && ctx.tcCiviliteEnTete('Me Durand jeudi 14h') === 'Me' && /\| Me Durand \| rdv/.test(ctx.tcCreationLocale('Me Durand jeudi 14h', new DateFixe())) && /\| Mme de Villiers \| rdv/.test(ctx.tcCreationLocale('Mme de Villiers mardi 10h', new DateFixe())), [ctx.tcCreationLocale('Me rappeler jeudi 14h', new DateFixe()).replace(/\n/g, ' / '), ctx.tcCreationLocale('Mme de Villiers mardi 10h', new DateFixe()).replace(/\n/g, ' / ')].join(' || '));
    verifie('mineurs : « M. Dubois vendredi 9h » → titre « M. Dubois » ; « Mme Lambert a appelé samedi 10h » → rien en local (le modèle)', /\| M\. Dubois \| rdv/.test(ctx.tcCreationLocale('M. Dubois vendredi 9h', new DateFixe())) && ctx.tcCreationLocale('Mme Lambert a appelé samedi 10h', new DateFixe()) === '', ctx.tcCreationLocale('M. Dubois vendredi 9h', new DateFixe()).replace(/\n/g, ' / ') + ' | ' + ctx.tcCreationLocale('Mme Lambert a appelé samedi 10h', new DateFixe())); }
  verifie('« Rappelle à M. Dubois son rendez-vous » (pas de fiche) → « Je n’ai pas les coordonnées de M. Dubois : tu me donnes son numéro, et je lui envoie le rappel ? » ; « Rappelle à Hugo son rendez-vous » (fiche) → le message part (compose « dis à Hugo Besnard que je te rappelle notre rendez-vous »)', classer('Rappelle à M. Dubois son rendez-vous').question === 'Je n’ai pas les coordonnées de M. Dubois : tu me donnes son numéro, et je lui envoie le rappel ?' && classer('Rappelle à Hugo son rendez-vous').compose === 'dis à Hugo Besnard que je te rappelle notre rendez-vous', (classer('Rappelle à M. Dubois son rendez-vous').question || classer('Rappelle à M. Dubois son rendez-vous').classe) + ' | ' + (classer('Rappelle à Hugo son rendez-vous').compose || classer('Rappelle à Hugo son rendez-vous').classe));
  verifie('« Tu peux envoyer un SMS à Mme Martin pour lui rappeler demain ? », « SMS à Mme Martin » → « Je n’ai pas le numéro de Mme Martin : tu me le donnes ? »', ['Tu peux envoyer un SMS à Mme Martin pour lui rappeler demain ?', 'SMS à Mme Martin'].every((p) => classer(p).question === 'Je n’ai pas le numéro de Mme Martin : tu me le donnes ?'), classer('SMS à Mme Martin').classe + ' ' + (classer('SMS à Mme Martin').question || ''));
  verifie('« M. Dubois arrivera 20 minutes en retard » → « D’accord : M. Dubois aura 20 minutes de retard. Je ne préviens personne, ton rendez-vous reste tel quel. » (réponse) ; « Marc est en retard » (un contact) reste « je décale…, ou je préviens quelqu’un ? »', classer('M. Dubois arrivera 20 minutes en retard').question === 'D’accord : M. Dubois aura 20 minutes de retard. Je ne préviens personne, ton rendez-vous reste tel quel.' && classer('M. Dubois arrivera 20 minutes en retard').nature === 'reponse' && classer('Marc est en retard').classe === 'retard_autre', classer('M. Dubois arrivera 20 minutes en retard').classe + ' ' + (classer('M. Dubois arrivera 20 minutes en retard').question || ''));
  verifie('« Je suis en grève jeudi, rien de prévu ce jour-là » → « …« Indisponible » jeudi… ? » ; « Je suis crevé, je reste chez moi demain » → demain ; « Je prends ma journée vendredi » → vendredi ; « Je serai pas là la semaine prochaine » → la semaine prochaine', /« Indisponible » jeudi dans ton agenda \?$/.test(classer('Je suis en grève jeudi, rien de prévu ce jour-là').question || '') && /« Indisponible » demain dans ton agenda \?$/.test(classer('Je suis crevé, je reste chez moi demain').question || '') && /« Indisponible » vendredi dans ton agenda \?$/.test(classer('Je prends ma journée vendredi').question || '') && /« Indisponible » la semaine prochaine dans ton agenda \?$/.test(classer('Je serai pas là la semaine prochaine').question || ''), [classer('Je suis en grève jeudi, rien de prévu ce jour-là'), classer('Je suis crevé, je reste chez moi demain'), classer('Je prends ma journée vendredi'), classer('Je serai pas là la semaine prochaine')].map((r) => r.classe + ':' + (r.question || '')).join(' | '));

  titre('12. Mission 55 : dictée vocale et double sens');
  const corr55 = (t) => ctx.tcCorrigerAbreviations(t);
  ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', phone: '06', referenceCompte: 'R3' },
    { id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', phone: '06', referenceCompte: 'GP1' }];
  ctx.events = agenda(); ctx.charlyIA.history = []; ctx.userAccount = { firstname: 'Inès' };
  // 1. Les hésitations de la dictée.
  verifie('tcSansHesitations : « euh non attends en fait annule » → « annule » ; « euh attends euh rendez-vous euh » → « rendez-vous » ; « bah oui » → « oui » ; « attends » seul reste', ctx.tcSansHesitations('euh non attends en fait annule') === 'annule' && ctx.tcSansHesitations('euh attends euh rendez-vous euh') === 'rendez-vous' && ctx.tcSansHesitations('bah oui') === 'oui' && ctx.tcSansHesitations('attends') === 'attends' && ctx.tcSansHesitations('rdv avec Hugo mardi 15h') === 'rdv avec Hugo mardi 15h' && ctx.tcSansHesitations('On se fait ça mardi ?') === 'On se fait ça mardi ?' && ctx.tcSansHesitations('euh on se fait ça mardi ?') === 'on se fait ça mardi ?', [ctx.tcSansHesitations('euh non attends en fait annule'), ctx.tcSansHesitations('euh attends euh rendez-vous euh')].join(' | '));
  verifie('tcCorrigerAbreviations passe par là : corr(« euh non attends en fait annule ») = « annule », qui est une annulation sans cible (« Lequel ? ») ; « annule » seul pendant une proposition = non', corr55('euh non attends en fait annule') === 'annule' && ctx.tcDetecterSuppressionSansCible('annule') === true && ctx.tcReponseValidation('annule') === 'non' && ctx.tcReponseValidation('stop') === 'non' && ctx.tcReponseValidation('annule le dentiste') !== 'non', corr55('euh non attends en fait annule') + ' | ' + ctx.tcReponseValidation('annule'));
  verifie('« euh attends euh rendez-vous euh » → une question courte : « Un rendez-vous : avec qui, quel jour, à quelle heure ? »', classer(corr55('euh attends euh rendez-vous euh')).question === 'Un rendez-vous : avec qui, quel jour, à quelle heure ?', classer(corr55('euh attends euh rendez-vous euh')).classe + ' ' + (classer(corr55('euh attends euh rendez-vous euh')).question || ''));
  // 2. Les nombres en lettres : jours, heures, minutes, fautes.
  verifie('tcHeuresEnLettres : « le cinq novembre à neuf heures » → « le 5 novembre à 9 heures » ; « mardi à onz heure » → « 11 heures » ; « dans dix minutes » → « 10 minutes » ; « le premier mai » → « 1er mai » ; « le vingt-cinq décembre à midi » → « 25 décembre à 12 heures » ; « deux rendez-vous » intact', ctx.tcHeuresEnLettres('le cinq novembre à neuf heures') === 'le 5 novembre à 9 heures' && ctx.tcHeuresEnLettres('mardi à onz heure') === 'mardi à 11 heures' && ctx.tcHeuresEnLettres('dans dix minutes') === 'dans 10 minutes' && ctx.tcHeuresEnLettres('le premier mai') === 'le 1er mai' && ctx.tcHeuresEnLettres('le vingt-cinq décembre à midi') === 'le 25 décembre à 12 heures' && ctx.tcHeuresEnLettres('deux rendez-vous') === 'deux rendez-vous', [ctx.tcHeuresEnLettres('le cinq novembre à neuf heures'), ctx.tcHeuresEnLettres('mardi à onz heure'), ctx.tcHeuresEnLettres('dans dix minutes'), ctx.tcHeuresEnLettres('le premier mai'), ctx.tcHeuresEnLettres('le vingt-cinq décembre à midi')].join(' | '));
  { const c1 = ctx.tcCreationLocale(corr55("j'ai rendez-vous chez le cardiologue le cinq novembre à neuf heures"), new DateFixe()), c2 = ctx.tcCreationLocale(corr55('rendé-vous chez la banque mardi à onz heure'), new DateFixe()), c3 = ctx.tcCreationLocale(corr55('rdv chez le dentiste à dix-sept heures demain'), new DateFixe());
    verifie('« j’ai rendez-vous chez le cardiologue le cinq novembre à neuf heures » → carte 5 novembre 9h ; « rendé-vous chez la banque mardi à onz heure » → carte mardi 11h ; « rdv chez le dentiste à dix-sept heures demain » (un Dentiste existe un autre jour) → carte demain 17h ; « mets le dentiste à jeudi 10h » reste un déplacement', /2026-11-05 \| 09:00-10:00 \| Cardiologue/.test(c1) && /2026-10-20 \| 11:00-12:00 \| Banque/.test(c2) && /2026-10-16 \| 17:00-18:00 \| Dentiste/.test(c3) && ctx.tcCreationLocale('mets le dentiste à jeudi 10h', new DateFixe()) === '', [c1, c2, c3].map((x) => (x.match(/\d{4}-\d{2}-\d{2} \| [^\n]*/) || [x.slice(0, 60) || 'vide'])[0]).join(' | ')); }
  // 3. Décaler en langage parlé.
  { const d1 = ctx.tcDeplacementLocal(corr55('le dentiste de vendredi tu peux le mettre à onze heures'), new DateFixe()), d2 = ctx.tcDeplacementLocal(corr55('le déjeuner de mardi mets-le à seize heures'), new DateFixe());
    verifie('« le dentiste de vendredi tu peux le mettre à onze heures » → déplacement de Dentiste à 11h ; « le déjeuner de mardi mets-le à seize heures » → Déjeuner avec Sophie à 16h ; charlySendMessage déclenche sur « mettre »', !!(d1 && d1.liste && d1.liste[0].ev.title === 'Dentiste' && d1.liste[0].p.startH === 11 && d1.liste[0].p.date === iso(1)) && !!(d2 && d2.liste && /Sophie/.test(d2.liste[0].ev.title) && d2.liste[0].p.startH === 16) && /mets\?\|remets\?\|mettre\|remettre/.test(csm), JSON.stringify(d1 && d1.liste ? d1.liste[0].p : d1) + ' | ' + JSON.stringify(d2 && d2.liste ? d2.liste[0].p : d2)); }
  // 4. Prévenir : le destinataire nommé, « j'arrive dans dix minutes », « retard 10 min dentiste ».
  { const p1 = ctx.tcDetecterPrevenance(corr55("envoie à Gaëlle que j'arrive dans dix minutes")), p2 = ctx.tcDetecterPrevenance('retard 10 min dentiste'), p3 = ctx.tcDetecterPrevenance('dis à Marc que j’annule');
    verifie('tcDetecterPrevenance : « envoie à Gaëlle que j’arrive dans dix minutes » → retard 10 min pour Gaëlle Perrin ; « retard 10 min dentiste » → retard 10 min (rendez-vous nommé) ; « dis à Marc que j’annule » → annule pour Marc ; « Marc est en retard », « comment prévenir Marc ? » → rien', !!(p1 && p1.type === 'retard' && p1.minutes === 10 && p1.destinataire && p1.destinataire.name === 'Gaëlle Perrin') && !!(p2 && p2.type === 'retard' && p2.minutes === 10) && !!(p3 && p3.type === 'annule' && p3.destinataire && p3.destinataire.name === 'Marc Dupont') && !ctx.tcDetecterPrevenance('Marc est en retard') && !ctx.tcDetecterPrevenance('comment prévenir Marc ?'), JSON.stringify([p1 && { t: p1.type, m: p1.minutes, d: p1.destinataire && p1.destinataire.name }, p2, p3 && p3.type, ctx.tcDetecterPrevenance('Marc est en retard')]));
    verifie('le classement laisse passer « retard 10 min dentiste » et « envoie à Gaëlle que j’arrive dans dix minutes » (détecteur) ; « Marc est en retard » reste « je décale…, ou je préviens quelqu’un ? »', classer('retard 10 min dentiste').classe === 'claire' && classer(corr55("envoie à Gaëlle que j'arrive dans dix minutes")).classe === 'claire' && classer('Marc est en retard').classe === 'retard_autre', classer('retard 10 min dentiste').classe + ' ' + classer('Marc est en retard').classe);
    const envois = []; ctx.tcConfirm = async () => true; ctx.tcTransmettrePrevenance = async (c, t) => { envois.push([c.name, t]); return 'sms'; }; ctx.tcDirePrevenance = () => {}; ctx._retardQ = null; ctx.tcPrevenirRetard = async (text, rdv) => { ctx._retardQ = { text, rdv }; };
    ctx.charlyIA.history = [];
    await ctx.tcGererPrevenance(corr55("envoie à Gaëlle que j'arrive dans dix minutes"), p1); await ctx.tcRepondreEnvoi('oui');
    verifie('tcGererPrevenance : sans rendez-vous avec Gaëlle, le message rédigé par Charly part à Gaëlle Perrin après confirmation : « Bonjour Gaëlle, Inès me demande de te dire : j\'arrive dans 10 minutes. » (le texte dicté, recopié)', envois.length === 1 && envois[0][0] === 'Gaëlle Perrin' && envois[0][1] === "Bonjour Gaëlle, Inès me demande de te dire : j'arrive dans 10 minutes.", JSON.stringify(envois));
    await ctx.tcGererPrevenance('retard 10 min dentiste', p2); await ctx.tcRepondreEnvoi('oui');
    verifie('« retard 10 min dentiste » → le parcours retard directement sur « Dentiste » (le rendez-vous est nommé), pas « je décale ou je préviens ? »', !!(ctx._retardQ && ctx._retardQ.rdv && ctx._retardQ.rdv.title === 'Dentiste'), JSON.stringify(ctx._retardQ && ctx._retardQ.rdv && ctx._retardQ.rdv.title)); }
  // 5. À plusieurs, même si l'un n'a pas TimeCool.
  { const g = ctx.tcDetecterPlusieursCites('trouve un moment pour voir Hugo et Marc la semaine prochaine');
    ctx._plus = false; ctx.tcDemarrerRdvAPlusieurs = async () => { ctx._plus = true; }; ctx.charlyIA.history = [];
    if (g) await ctx.tcGererPlusieursCites('trouve un moment pour voir Hugo et Marc la semaine prochaine', g);
    verifie('« trouve un moment pour voir Hugo et Marc la semaine prochaine » → rendez-vous à plusieurs (questionnaire), et pour Marc (sans TimeCool) « Je m’en occupe. Marc n’a pas encore TimeCool. Je lui prépare une invitation par SMS ou par e-mail. » (groupe 5) ; avec Hugo seul ou « préviens Hugo et Marc » : non', !!(g && g.contacts.length === 2 && g.sansCompte.length === 1 && g.sansCompte[0].name === 'Marc Dupont') && ctx._plus === true && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content === 'Je m’en occupe.\nMarc n’a pas encore TimeCool.\nJe lui prépare une invitation par SMS ou par e-mail.\nPour les autres, on y va.' && (ctx.charlyIA.history[ctx.charlyIA.history.length - 1]._envois || []).length === 1 && !ctx.tcDetecterPlusieursCites('trouve un moment pour voir Hugo la semaine prochaine') && !ctx.tcDetecterPlusieursCites('préviens Hugo et Marc') && classer('trouve un moment pour voir Hugo et Marc la semaine prochaine').classe === 'claire', JSON.stringify(g && g.contacts.map((c) => c.name)) + ' plus=' + ctx._plus);
    verifie('charlySendMessage : tcDetecterPlusieursCites après tcDetecterRdvGroupe, avant la contrainte', csm.indexOf('const _plusieurs = tcDetecterPlusieursCites(text);') > csm.indexOf('const _groupe = tcDetecterRdvGroupe(text);') && csm.indexOf('const _plusieurs = tcDetecterPlusieursCites(text);') < csm.indexOf('if (tcDetecterContrainte(text)) {')); }
  // 6. Annuler : « non pas jeudi, vendredi » pendant le « oui / non ».
  { const dentiste16 = agenda().find((e) => e.title === 'Dentiste');
    ctx.events = agenda().concat([ev('dent2', 'Dentiste', 4, 10, 0, 11, 0)]);
    ctx.__att = [dentiste16]; vm.runInContext('_tcSuppressionEnAttente = __att', ctx); ctx.charlyIA.history = [];
    const r1 = ctx.tcCorrigerCibleSuppression('non pas vendredi, lundi');
    const att1 = vm.runInContext('_tcSuppressionEnAttente', ctx);
    verifie('« non pas vendredi, lundi » pendant « Tu veux annuler Dentiste vendredi ? » → la cible devient le Dentiste de lundi, même question (oui / non)', r1 === true && att1 && att1.length === 1 && att1[0].date === iso(4) && /^D’accord, pas celui de 2026-10-16\. Je retire « Dentiste » 2026-10-19 .*\? Réponds « oui » ou « non »\.$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].nature === 'question', String(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content));
    ctx.__att = [dentiste16]; vm.runInContext('_tcSuppressionEnAttente = __att', ctx); ctx.charlyIA.history = [];
    const r2 = ctx.tcCorrigerCibleSuppression('non pas vendredi, mercredi');
    const att2 = vm.runInContext('_tcSuppressionEnAttente', ctx);
    verifie('« non pas vendredi, mercredi » sans Dentiste mercredi → « Je ne trouve pas de « Dentiste » mercredi. Tu as « Dentiste » vendredi … : c’est celui-là que je retire ? » (la cible reste)', r2 === true && att2 && att2[0] === dentiste16 && /^Je ne trouve pas de « Dentiste » 2026-10-21\. Tu as « Dentiste » 2026-10-16 .*c’est celui-là que je retire \? Réponds « oui » ou « non »\.$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content), String(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content));
    verifie('« non », « oui », « non je parle du golf » ne changent pas la cible (le oui / non habituel)', ctx.tcCorrigerCibleSuppression('non') === false && ctx.tcCorrigerCibleSuppression('oui') === false && ctx.tcCorrigerCibleSuppression('non je parle du golf') === false);
    vm.runInContext('_tcSuppressionEnAttente = null', ctx);
    verifie('charlySendMessage : tcCorrigerCibleSuppression est lue avant le oui / non de l annulation', /if \(_tcSuppressionEnAttente\) \{\s+\/\/[^\n]*\n\s+if \(typeof tcCorrigerCibleSuppression === 'function' && tcCorrigerCibleSuppression\(text\)\) return;\s+const reponse = tcReponseOuiNon\(text\);/.test(csm)); }
  // 7. Double sens.
  { const msg = { content: 'Coach, vendredi 16 octobre 2026 à 15h : je te propose ceci.\n[AGENDA]\n2026-10-16 | 15:00-16:00 | Coach | rdv\n[/AGENDA]' };
    ctx.charlyIA.history = [];
    verifie('tcDetecterChangementJourCarte : « On se fait ça mardi ? » → mardi 20 ; « plutôt lundi » → lundi 19 ; « non », « annule mardi », « mardi 15h » → rien', ctx.tcDetecterChangementJourCarte('On se fait ça mardi ?') === iso(5) && ctx.tcDetecterChangementJourCarte('plutôt lundi') === iso(4) && ctx.tcDetecterChangementJourCarte('non') === null && ctx.tcDetecterChangementJourCarte('annule mardi') === null && ctx.tcDetecterChangementJourCarte('mardi 15h') === null, [ctx.tcDetecterChangementJourCarte('On se fait ça mardi ?'), ctx.tcDetecterChangementJourCarte('plutôt lundi')].join(' '));
    verifie('tcCorrigerDateCartePendante : la carte passe au mardi 20 (la phrase au-dessus aussi), et Charly demande de la valider', ctx.tcCorrigerDateCartePendante(msg, iso(5)) === true && msg.content.indexOf('2026-10-20 | 15:00-16:00 | Coach | rdv') > -1 && msg.content.indexOf('2026-10-16 |') < 0 && msg.content.indexOf('vendredi 16 octobre') < 0 && msg.content.indexOf(ctx.tcDateEnLettres(new Date(2026, 9, 20, 12))) > -1 && /^D’accord : la proposition est maintenant 2026-10-20\. Tu la valides \?$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].nature === 'question', msg.content.replace(/\n/g, ' / '));
    verifie('charlySendMessage : « On se fait ça mardi ? » sur une proposition en attente change la carte (hook à côté de la correction de contact)', csm.indexOf('const _jourCarte = tcDetecterChangementJourCarte(text);') > -1 && csm.indexOf('tcCorrigerDateCartePendante(proposition, _jourCarte)') > -1);
    verifie('sans proposition en cours : « On se fait ça mardi ? » → « Quoi, ça ? Dis-moi ce que je note mardi, et à quelle heure. »', classer('On se fait ça mardi ?').question === 'Quoi, ça ? Dis-moi ce que je note mardi, et à quelle heure.', classer('On se fait ça mardi ?').classe + ' ' + (classer('On se fait ça mardi ?').question || ''));
    ctx.events = agenda().concat([ev('dejp', 'Déjeuner avec Paul', 6, 12, 0, 13, 0, { contact: 'c3' })]); ctx.charlyIA.history = [];
    verifie('« Paul me pose un lapin », « Sophie se désiste » = ce contact annule (détecteur) ; le classement les laisse passer', ctx.tcDetecterSuppressionSansCible('Paul me pose un lapin') === true && ctx.tcDetecterSuppressionSansCible('Sophie se désiste') === true && classer('Paul me pose un lapin').classe === 'claire', classer('Paul me pose un lapin').classe);
    await ctx.tcGererSuppressionSansCible('Paul me pose un lapin');
    verifie('→ « Je retire ton rendez-vous avec Paul Martin ? • Déjeuner avec Paul … » (question, oui / non)', /^Je retire ton rendez-vous avec Paul Martin \?\n• Déjeuner avec Paul/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].nature === 'question', String(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content).slice(0, 120));
    vm.runInContext('_tcSuppressionEnAttente = null', ctx); ctx.events = agenda();
    verifie('« Je suis coincé au bureau », « je suis bloqué dans les bouchons » → « Tu es retenu : je décale ton prochain rendez-vous, ou je préviens quelqu’un ? » (question)', ['Je suis coincé au bureau', 'je suis bloqué dans les bouchons', 'je peux pas me libérer'].every((p) => classer(p).question === 'Tu es retenu : je décale ton prochain rendez-vous, ou je préviens quelqu’un ?' && classer(p).nature === 'question'), classer('Je suis coincé au bureau').classe + ' ' + (classer('Je suis coincé au bureau').question || ''));
    verifie('« Vendredi ça va pas le faire » → « Je décale quoi, vendredi ? Tu as « Dentiste » (15h). Je le décale, ou je l’annule ? » ; « annule » ensuite = « annule « Dentiste » » ; « Mercredi ça va pas le faire » → rien de noté', classer('Vendredi ça va pas le faire').question === 'Je décale quoi, vendredi ? Tu as « Dentiste » (15h). Je le décale, ou je l’annule ?' && classer('annule', bulle('Vendredi ça va pas le faire')).compose === 'annule « Dentiste »' && classer('Mercredi ça va pas le faire').question === 'Je décale quoi, mercredi ? Je ne vois rien de noté ce jour-là.' && classer('Lundi c’est mort').question === 'Je décale quoi, lundi ? Tu as « Partie de golf » (14h). Je le décale, ou je l’annule ?', (classer('Vendredi ça va pas le faire').question || classer('Vendredi ça va pas le faire').classe) + ' | ' + (classer('Lundi c’est mort').question || ''));
    verifie('« Le dentiste a changé d’heure » → « À quelle heure, maintenant, pour « Dentiste » (…) ? » ; « 17h » ensuite = « décale « Dentiste » 17h » ; « le golf a été reporté » → « À quand… » ; « le yoga a changé d’heure » (inconnu) → « Quel rendez-vous a changé, et à quelle heure ? »', /^À quelle heure, maintenant, pour « Dentiste » \(2026-10-16 .*\) \?$/.test(classer("Le dentiste a changé d'heure").question || '') && classer('17h', bulle("Le dentiste a changé d'heure")).compose === 'décale « Dentiste » 17h' && /^À quand, maintenant, pour « Partie de golf »/.test(classer('le golf a été reporté').question || '') && classer("le yoga a changé d'heure").question === 'Quel rendez-vous a changé, et à quelle heure ?', (classer("Le dentiste a changé d'heure").question || classer("Le dentiste a changé d'heure").classe) + ' | ' + (classer('17h', bulle("Le dentiste a changé d'heure")).compose || '')); }
  // 8. Phrases simples.
  verifie('« merci Charly t’es top », « merci beaucoup c’est parfait » → remerciement (réponse) ; « osef » → social (réponse) ; « Ça me tue ces réunions » → social sans question', classer('merci Charly t’es top').classe === 'remerciement' && classer('merci beaucoup c’est parfait').classe === 'remerciement' && classer('merci Charly t’es top').nature === 'reponse' && classer('osef').classe === 'social' && classer('osef').nature === 'reponse' && classer('Ça me tue ces réunions').classe === 'social' && !/\?/.test(classer('Ça me tue ces réunions').question || ''), [classer('merci Charly t’es top').classe, classer('osef').classe, classer('Ça me tue ces réunions').question].join(' | '));
  verifie('« pas libre, occupé » juste après « Sans plages ouvertes… un autre jour ? » (week-end) → la même question « une autre semaine ? »', classer('pas libre, occupé', [{ role: 'user', content: 'quand suis-je libre demain ?' }, { role: 'assistant', content: 'Sans plages ouvertes dans Mes disponibilités, je ne propose pas de créneau le week-end. Rien n’est noté dans ton agenda demain. Tu veux que je regarde un autre jour ?', nature: 'question' }]).question === 'Aucun de ces créneaux ne te va : je regarde une autre semaine ?', classer('pas libre, occupé', [{ role: 'user', content: 'quand suis-je libre demain ?' }, { role: 'assistant', content: 'Sans plages ouvertes dans Mes disponibilités, je ne propose pas de créneau le week-end. Tu veux que je regarde un autre jour ?', nature: 'question' }]).classe);
  verifie('« pas libre, occupé » juste après des créneaux proposés → « Aucun de ces créneaux ne te va : je regarde une autre semaine ? »', classer('pas libre, occupé', [{ role: 'user', content: 'quand suis-je libre demain ?' }, { role: 'assistant', content: 'Voici ce qui est libre demain :\n• Vendredi 16 octobre de 9h à 15h\n\nDis-moi lequel te va, et avec qui, je le note.' }]).question === 'Aucun de ces créneaux ne te va : je regarde une autre semaine ?', classer('pas libre, occupé', [{ role: 'user', content: 'quand suis-je libre demain ?' }, { role: 'assistant', content: 'Voici ce qui est libre demain :\n• Vendredi 16 octobre de 9h à 15h' }]).classe);
  // 9. Les restes de la mission 54.
  verifie('« Mets Paul de côté » → « Tu veux dire : annuler ton rendez-vous avec Paul Martin, ou autre chose ? » sans rien armer ; « oui » = « annule le rendez-vous avec Paul Martin » ; « non » → « D’accord, je ne touche à rien… »', classer('Mets Paul de côté').question === 'Tu veux dire : annuler ton rendez-vous avec Paul Martin, ou autre chose ?' && ctx.tcDetecterSuppressionSansCible('Mets Paul de côté') === false && classer('oui', bulle('Mets Paul de côté')).compose === 'annule le rendez-vous avec Paul Martin' && classer('non', bulle('Mets Paul de côté')).question === 'D’accord, je ne touche à rien : qu’est-ce que tu voulais dire ?', (classer('Mets Paul de côté').question || classer('Mets Paul de côté').classe) + ' | ' + (classer('oui', bulle('Mets Paul de côté')).compose || ''));
  verifie('« une heure de libre la semaine prochaine » (sans verbe) → les créneaux de la semaine prochaine (60 min) ; « j’ai une heure de libre demain » reste une affirmation', !!(ctx.detecterDemandeCreneau('une heure de libre la semaine prochaine') && ctx.detecterDemandeCreneau('une heure de libre la semaine prochaine').duree === 60 && ctx.detecterDemandeCreneau('une heure de libre la semaine prochaine').periode && ctx.detecterDemandeCreneau('une heure de libre la semaine prochaine').periode.label === 'la semaine prochaine') && !ctx.detecterDemandeCreneau("j'ai une heure de libre demain") && classer('une heure de libre la semaine prochaine').classe === 'claire', JSON.stringify(ctx.detecterDemandeCreneau('une heure de libre la semaine prochaine')));
  ctx.events = agenda(); ctx.charlyIA.history = [];
  ctx._dispoData = { travail: [{ jours: [1, 2, 3, 4, 5], debut: '09:00', fin: '18:00' }] };   // mission 159 : un week-end fermé par ses plages
  await ctx.tcGererDemandeCreneau('je dois voir le dentiste avant lundi', { periode: { debut: new DateFixe(2026, 9, 17), fin: new DateFixe(2026, 9, 18), label: 'avant lundi' } });
  verifie('« avant lundi » sans créneau (week-end fermé) : la réponse qui demande « un autre jour ? » porte la nature question', /Tu veux que je regarde un autre jour \?$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].nature === 'question', String(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) + ' nature=' + ctx.charlyIA.history[ctx.charlyIA.history.length - 1].nature);

  // 10. Les neuf défauts de l'examinateur et les décisions du chef (second passage).
  ctx.events = agenda(); ctx.charlyIA.history = []; ctx.contactsList = [{ id: 'c1', name: 'Marc Dupont', phone: '06' }, { id: 'c2', name: 'Sophie Anceau', phone: '06' }, { id: 'c3', name: 'Paul Martin', phone: '06', referenceCompte: 'R3' }, { id: 'h', name: 'Hugo Besnard', phone: '06', referenceCompte: 'HQ1' }, { id: 'g', name: 'Gaëlle Perrin', phone: '06', referenceCompte: 'GP1' }];
  { const d = (p) => ctx.tcDeplacementLocal(corr55(p), new DateFixe()); const h = (x) => (x && x.liste ? x.liste[0].p.startH + ':' + String(x.liste[0].p.startM).padStart(2, '0') : JSON.stringify(x));
    verifie('1. « décale le dentiste de 1 heure » → 16:00 (plus 1 h, jamais 1h du matin) ; « d’une heure » aussi ; « repousse le dentiste de 2 heures » → 17:00 ; « avance le dentiste d’une heure » → 14:00 ; « de 30 minutes » → 15:30 ; « à 11 heures » reste l’heure cible', h(d('décale le dentiste de 1 heure')) === '16:00' && h(d("décale le dentiste d'une heure")) === '16:00' && h(d('repousse le dentiste de 2 heures')) === '17:00' && h(d("avance le dentiste d'une heure")) === '14:00' && h(d('décale le dentiste de 30 minutes')) === '15:30' && h(d('décale le dentiste à 11 heures')) === '11:00', [h(d('décale le dentiste de 1 heure')), h(d("décale le dentiste d'une heure")), h(d('repousse le dentiste de 2 heures')), h(d("avance le dentiste d'une heure")), h(d('décale le dentiste de 30 minutes'))].join(' ')); }
  verifie('2. « je suis pris mardi » → « Je n’ai rien bloqué. Tu veux que je note « Indisponible » mardi dans ton agenda ? » (rien n’est bloqué sans oui, chef) ; « oui » = « indisponible mardi » (journée entière) ; « je suis prise de 14h à 16h » → « oui » = « note indisponible de 14h à 16h » ; « bloqué toute la journée jeudi », « retenu jeudi matin » pareil ; « Je suis coincé au bureau » reste « Tu es retenu… »', classer('je suis pris mardi').question === 'Je n’ai rien bloqué. Tu veux que je note « Indisponible » mardi dans ton agenda ?' && classer('oui', bulle('je suis pris mardi')).compose === 'indisponible mardi' && classer('je suis prise de 14h à 16h').question === 'Je n’ai rien bloqué. Tu veux que je note « Indisponible » de 14h à 16h dans ton agenda ?' && classer('oui', bulle('je suis prise de 14h à 16h')).compose === 'note indisponible de 14h à 16h' && /« Indisponible » toute la journée jeudi dans ton agenda \?$/.test(classer('je suis bloqué toute la journée jeudi').question || '') && /« Indisponible » jeudi matin dans ton agenda \?$/.test(classer('je suis retenu jeudi matin').question || '') && classer('Je suis coincé au bureau').question === 'Tu es retenu : je décale ton prochain rendez-vous, ou je préviens quelqu’un ?', [classer('je suis pris mardi').question, classer('oui', bulle('je suis pris mardi')).compose].join(' | '));
  verifie('3. « Paul a changé de numéro » → « Paul Martin a changé de numéro : tu veux que je mette à jour sa fiche ? » ; « mon adresse a changé », « le prix a changé », « la météo a changé » ne sont plus « Quel rendez-vous a changé ? »', classer('Paul a changé de numéro').question === 'Paul Martin a changé de numéro : tu veux que je mette à jour sa fiche ?' && ['mon adresse a changé', 'le prix a changé', 'la météo a changé'].every((p) => !/Quel rendez-vous a changé|maintenant, pour/.test(classer(p).question || '')), [classer('Paul a changé de numéro').question, classer('le prix a changé').classe, classer('mon adresse a changé').classe].join(' | '));
  verifie('4. « merci, et jeudi 15h ? », « merci je verrai Paul demain », « merci, demain 15h avec Paul alors » ne sont pas des remerciements : le reste de la phrase se classe (compose sans le merci)', ['merci, et jeudi 15h ?', 'merci je verrai Paul demain', 'merci, demain 15h avec Paul alors'].every((p) => classer(p).classe !== 'remerciement') && (classer('merci, demain 15h avec Paul alors').compose || '').indexOf('merci') < 0 && classer('merci beaucoup Charly').classe === 'remerciement', ['merci, et jeudi 15h ?', 'merci je verrai Paul demain', 'merci, demain 15h avec Paul alors'].map((p) => classer(p).classe + ':' + (classer(p).compose || classer(p).question || '')).join(' | '));
  { const H = [{ role: 'user', content: 'quand suis-je libre demain ?' }, { role: 'assistant', content: 'Voici ce qui est libre demain :\n• de 9h à 12h' }];
    verifie('5. après des créneaux : « non, mardi plutôt », « pas ça, plutôt jeudi 15h », « aucun, essaie vendredi » ne reçoivent pas « une autre semaine ? » (le jour dit passe) ; « non merci », « pas libre, occupé » oui', ['non, mardi plutôt', 'pas ça, plutôt jeudi 15h', 'aucun, essaie vendredi'].every((p) => classer(p, H).question !== 'Aucun de ces créneaux ne te va : je regarde une autre semaine ?') && ['non merci', 'pas libre, occupé'].every((p) => classer(p, H).question === 'Aucun de ces créneaux ne te va : je regarde une autre semaine ?'), ['non, mardi plutôt', 'aucun, essaie vendredi'].map((p) => classer(p, H).classe).join(' ')); }
  verifie('6. tcDetecterPlusieursCites ignore les questions, les consultations, les créations datées et les duos qui ont tous TimeCool : « le déjeuner avec Paul et Sophie il est à quelle heure ? », « montre-moi le rdv avec Marc et Sophie », « Marc et Sophie viennent au déjeuner ? », « note café avec Marc et Sophie jeudi 15h », « trouve un moment pour voir Hugo et Gaëlle » → rien ; « trouve un moment pour voir Hugo et Marc » → oui', ['le déjeuner avec Paul et Sophie il est à quelle heure ?', 'montre-moi le rdv avec Marc et Sophie', 'Marc et Sophie viennent au déjeuner ?', 'note café avec Marc et Sophie jeudi 15h', 'trouve un moment pour voir Hugo et Gaëlle', 'rdv avec Hugo et Gaëlle jeudi 15h'].every((p) => !ctx.tcDetecterPlusieursCites(p)) && !!ctx.tcDetecterPlusieursCites('trouve un moment pour voir Hugo et Marc la semaine prochaine'), ['le déjeuner avec Paul et Sophie il est à quelle heure ?', 'note café avec Marc et Sophie jeudi 15h', 'trouve un moment pour voir Hugo et Gaëlle'].map((p) => JSON.stringify(ctx.tcDetecterPlusieursCites(p))).join(' '));
  verifie('   « note café avec Marc et Sophie jeudi 15h » = un rendez-vous complet : une carte jeudi 15h titrée « Café avec Marc et Sophie » (chef) ; « rdv coach lundi 9h » reste « Coach »', /\[AGENDA\]\n2026-10-15 \| 15:00-16:00 \| Café avec Marc et Sophie \| rdv/.test(ctx.tcCreationLocale('note café avec Marc et Sophie jeudi 15h', new DateFixe())) && /^Café avec Marc et Sophie, jeudi 15 octobre 2026 à 15h/.test(ctx.tcCreationLocale('note café avec Marc et Sophie jeudi 15h', new DateFixe())) && /\| Coach \| rdv/.test(ctx.tcCreationLocale('rdv coach lundi 9h', new DateFixe())), ctx.tcCreationLocale('note café avec Marc et Sophie jeudi 15h', new DateFixe()).replace(/\n/g, ' / '));
  { const envois = []; ctx.tcConfirm = async () => true; ctx.tcTransmettrePrevenance = async (c, t) => { envois.push(c.name + ' : ' + t); return 'sms'; }; ctx.tcDirePrevenance = () => {}; ctx.tcPrevenirRetard = async () => { envois.push('QUESTIONNAIRE RETARD'); }; ctx.events = agenda(); ctx.charlyIA.history = []; ctx.userAccount = { firstname: 'Inès' };
    for (const p of ['dis à Hugo que la réunion est à 15h', 'dis à Paul que je pense à lui', "dis à Paul que j'aurai 10 min de retard", "dis à Paul que j'annule le tennis", 'dis à Paul que je ne viendrai pas ce soir', 'dis à Marc que Sophie est en retard']) { const i = ctx.tcDetecterPrevenance(corr55(p)); if (i) { await ctx.tcGererPrevenance(corr55(p), i); await ctx.tcRepondreEnvoi('oui'); } else envois.push('RIEN : ' + p); }
    verifie('7. les messages aux contacts recopient le texte dicté, accents compris, fidèles au sens : « la réunion est à 15h », « je pense à toi », « j’aurai 10 min de retard », « j’annule le tennis », « je ne viendrai pas ce soir », « Sophie est en retard » (jamais MON questionnaire retard)', envois.join(' | ') === "Hugo Besnard : Bonjour Hugo, Inès me demande de te dire : la réunion est à 15h. | Paul Martin : Bonjour Paul, Inès me demande de te dire : je pense à toi. | Paul Martin : Bonjour Paul, Inès me demande de te dire : j'aurai 10 min de retard. | Paul Martin : Bonjour Paul, Inès me demande de te dire : j'annule le tennis. | Paul Martin : Bonjour Paul, Inès me demande de te dire : je ne viendrai pas ce soir. | Marc Dupont : Bonjour Marc, Inès me demande de te dire : Sophie est en retard.", envois.join(' | '));
    const questions = []; ctx.tcConfirm = async (q) => { questions.push(q); return true; }; envois.length = 0;
    for (const p of ["dis à Sophie qu'elle est géniale", 'dis à Hugo qu’il peut venir à 15h', "dis à Sophie qu'elle gère trop bien", "dis à Paul qu'il déchire"]) { const i = ctx.tcDetecterPrevenance(corr55(p)); if (i) { await ctx.tcGererPrevenance(corr55(p), i); questions.push(String(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content)); await ctx.tcRepondreEnvoi('oui'); } else envois.push('RIEN : ' + p); }
    verifie('   (3e passage, chef) « dis à Sophie qu’elle est géniale » → « Bonjour Sophie, Inès me demande de te dire que tu es géniale. » ; « qu’il peut venir à 15h » → « que tu peux venir à 15h » ; verbe inconnu (« qu’il déchire ») → phrase brute entre guillemets et « J’envoie ça tel quel ? »', envois[0] === 'Sophie Anceau : Bonjour Sophie, Inès me demande de te dire que tu es géniale.' && envois[1] === 'Hugo Besnard : Bonjour Hugo, Inès me demande de te dire que tu peux venir à 15h.' && envois[2] === 'Sophie Anceau : Bonjour Sophie, Inès me demande de te dire que tu gères trop bien.' && envois[3] === 'Paul Martin : Bonjour Paul, Inès me demande de te dire : « il déchire ».' && /^J’envoie ça tel quel à Paul Martin \?/.test(questions[3]) && /^Je propose d’envoyer à Sophie Anceau : « Bonjour Sophie/.test(questions[0]), envois.join(' | ') + ' || ' + questions.map((q) => q.split('\n')[0]).join(' | ')); }
  verifie('8. tcSansHesitations garde les vrais mots : « on attend le plombier mardi 10h », « Paul attend ma réponse », « je veux dire à Paul que j’arrive dans 10 minutes », « non annule pas », « bon anniversaire Paul », « voilà le planning » intacts (sauf le « voilà » de tête) ; « bon, annule », « attends, annule », « bref rdv dentiste mardi 15h » nettoyés', ctx.tcSansHesitations('on attend le plombier mardi 10h') === 'on attend le plombier mardi 10h' && ctx.tcSansHesitations('Paul attend ma réponse') === 'Paul attend ma réponse' && ctx.tcSansHesitations("je veux dire à Paul que j'arrive dans 10 minutes") === "je veux dire à Paul que j'arrive dans 10 minutes" && ctx.tcSansHesitations('non annule pas') === 'non annule pas' && ctx.tcSansHesitations('bon anniversaire Paul') === 'bon anniversaire Paul' && ctx.tcSansHesitations('bon, annule') === 'annule' && ctx.tcSansHesitations('attends, annule') === 'annule' && ctx.tcSansHesitations('bref rdv dentiste mardi 15h') === 'rdv dentiste mardi 15h' && ctx.tcSansHesitations('euh non attends en fait annule') === 'annule', [ctx.tcSansHesitations('on attend le plombier mardi 10h'), ctx.tcSansHesitations("je veux dire à Paul que j'arrive dans 10 minutes"), ctx.tcSansHesitations('non annule pas'), ctx.tcSansHesitations('bon, annule'), ctx.tcSansHesitations('euh non attends en fait annule')].join(' | '));
  verifie('   « indisponible mardi » (le « oui » après « je suis pris mardi ») est une journée entière « Indisponible » mardi 20', !!ctx.tcDetecterJourneeEntiere('indisponible mardi') && /Indisponible/.test(JSON.stringify(ctx.tcDetecterJourneeEntiere('indisponible mardi'))) && JSON.stringify(ctx.tcDetecterJourneeEntiere('indisponible mardi')).indexOf(iso(5)) > -1, JSON.stringify(ctx.tcDetecterJourneeEntiere('indisponible mardi')));
  verifie('   (3e passage) « je suis pas dispo mardi » → « …« Indisponible » mardi dans ton agenda ? » (tout le groupe tombe) ; « Paul a changé d’adresse » → « d’adresse » ; « Paul a changé d’email » → « d’email »', classer('je suis pas dispo mardi').question === 'Je n’ai rien bloqué. Tu veux que je note « Indisponible » mardi dans ton agenda ?' && classer('Paul a changé d’adresse').question === 'Paul Martin a changé d’adresse : tu veux que je mette à jour sa fiche ?' && classer('Paul a changé d’email').question === 'Paul Martin a changé d’email : tu veux que je mette à jour sa fiche ?', [classer('je suis pas dispo mardi').question, classer('Paul a changé d’adresse').question].join(' | '));
  { const g0 = ctx.tcDetecterPlusieursCites('propose un créneau à Marc et Sophie la semaine prochaine'); ctx._plus = false; ctx.tcDemarrerRdvAPlusieurs = async () => { ctx._plus = true; }; ctx.charlyIA.history = [];
    if (g0) await ctx.tcGererPlusieursCites('propose un créneau à Marc et Sophie la semaine prochaine', g0);
    verifie('   (3e passage, groupe 5 le 18/11) aucun invité avec TimeCool : « Je m’en occupe. Marc et Sophie n’ont pas encore TimeCool. Je leur prépare une invitation par SMS ou par e-mail. », deux boutons, pas de questionnaire', !!g0 && ctx._plus === false && ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content === 'Je m’en occupe.\nMarc et Sophie n’ont pas encore TimeCool.\nJe leur prépare une invitation par SMS ou par e-mail.' && (ctx.charlyIA.history[ctx.charlyIA.history.length - 1]._envois || []).length === 2, String(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content) + ' plus=' + ctx._plus); }
  verifie('9. tcDetecterChangementJourCarte : « non pas mardi » → rien ; « non, pas lundi, mardi » → mardi 20 ; « plutôt mardi » → mardi 20', ctx.tcDetecterChangementJourCarte('non pas mardi') === null && ctx.tcDetecterChangementJourCarte('non, pas lundi, mardi') === iso(5) && ctx.tcDetecterChangementJourCarte('plutôt mardi') === iso(5), [ctx.tcDetecterChangementJourCarte('non pas mardi'), ctx.tcDetecterChangementJourCarte('non, pas lundi, mardi')].join(' '));
  verifie('   « mets le rdv dentiste à jeudi 10h » (l’article : un rendez-vous existant) ne crée rien en local ; « retard de Marc au dentiste » n’est pas MON retard ; « comme tu veux » après une question précise de Charly est une réponse qui passe', ctx.tcCreationLocale('mets le rdv dentiste à jeudi 10h', new DateFixe()) === '' && !ctx.tcDetecterPrevenance('retard de Marc au dentiste') && classer('comme tu veux', [{ role: 'user', content: 'rdv kiné' }, { role: 'assistant', content: 'Je le mets mardi ou jeudi ?', nature: 'question' }]).classe === 'claire' && classer('comme tu veux').classe === 'social', ctx.tcCreationLocale('mets le rdv dentiste à jeudi 10h', new DateFixe()) + ' | ' + JSON.stringify(ctx.tcDetecterPrevenance('retard de Marc au dentiste')));

  titre('11. Mission 54 : le modèle ne décide plus seul de ce qui est libre ou occupé (agenda garni)');
  // L agenda garni : jeudi 15 (Dentiste 15h), vendredi 16 (Banque 10h), lundi 19 (Partie de golf 14h), mardi 20 (Réunion équipe 14h, Déjeuner avec Sophie 12h30), jeudi 22 (Kiné 18h).
  const garni = () => agenda().concat([ev('banque', 'Banque', 1, 10, 0, 11, 0), ev('reunion', 'Réunion équipe', 5, 14, 0, 15, 0), ev('kine', 'Kiné', 7, 18, 0, 19, 0)]);
  ctx.events = garni(); ctx.charlyIA.history = []; ctx._contrainte = null;
  { const oui = ['Libère mon mardi', 'vide ma journée de demain', 'libère mon mardi stp', 'dégage mon après-midi de mardi', 'libère-moi ma matinée de vendredi', 'vide tout mon agenda de demain'];
    const non = ['libre mardi ?', 'vide le lave-vaisselle demain', 'vide ma boîte mail demain', 'je me libère mardi', 'libère-toi mardi pour moi', 'libère-moi vendredi après-midi', 'je peux me libérer mardi'];
    verifie('« Libère mon mardi », « vide ma journée de demain », « dégage mon après-midi de mardi » (MON temps) sont des contraintes ; « vide le lave-vaisselle », « vide ma boîte mail », « je me libère mardi », « libère-toi », « libre mardi ? » non', oui.every((p) => ctx.tcDetecterContrainte(p)) && non.every((p) => !ctx.tcDetecterContrainte(p)), oui.map((p) => ctx.tcDetecterContrainte(p)).join(' ') + ' | ' + non.map((p) => ctx.tcDetecterContrainte(p)).join(' ')); }
  verifie('« vide le lave-vaisselle demain », « vide ma boîte mail demain », « libère-toi mardi pour moi » → hors agenda (réponse courte)', ['vide le lave-vaisselle demain', 'vide ma boîte mail demain', 'libère-toi mardi pour moi'].every((p) => classer(p).classe === 'hors_agenda' && /^Je m’occupe de ton agenda/.test(classer(p).question || '')), ['vide le lave-vaisselle demain', 'vide ma boîte mail demain', 'libère-toi mardi pour moi'].map((p) => classer(p).classe).join(' '));
  verifie('« je me libère mardi », « je peux me libérer mardi » → affirmation « Noté. Tu veux que je propose ce créneau à quelqu’un ? »', ['je me libère mardi', 'je peux me libérer mardi'].every((p) => classer(p).question === 'Noté. Tu veux que je propose ce créneau à quelqu’un ?'), classer('je me libère mardi').classe + ' ' + (classer('je me libère mardi').question || ''));
  verifie('le classement laisse passer « Libère mon mardi », « Mets piscine mercredi de 18h à 19h » et « Trouve-moi 2 heures de libre cette semaine » (claires)', ['Libère mon mardi', 'Mets piscine mercredi de 18h à 19h', 'Trouve-moi 2 heures de libre cette semaine'].every((p) => classer(p).classe === 'claire'), ['Libère mon mardi', 'Mets piscine mercredi de 18h à 19h', 'Trouve-moi 2 heures de libre cette semaine'].map((p) => classer(p).classe).join(' '));
  await ctx.tcGererContrainte('Libère mon mardi');
  verifie('« Libère mon mardi » → la liste des rendez-vous du mardi (Déjeuner avec Sophie, Réunion équipe) et les trois choix (rien / annuler / déplacer), jamais « aucun rendez-vous »', ctx._contrainte && ctx._contrainte.titres.join(',') === 'Déjeuner avec Sophie,Réunion équipe' && /mardi/.test(ctx._contrainte.label), JSON.stringify(ctx._contrainte));
  ctx._contrainte = null; ctx.charlyIA.history = [];
  await ctx.tcGererContrainte('libère mon mercredi');
  verifie('un jour sans rendez-vous : « Tu n’as aucun rendez-vous ce mercredi : rien à annuler. »', !ctx._contrainte && /aucun rendez-vous ce mercredi/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  verifie('charlySendMessage : la contrainte est lue avant la consultation et le modèle', csm.indexOf('if (tcDetecterContrainte(text)) {') > -1 && csm.indexOf('if (tcDetecterContrainte(text)) {') < csm.indexOf('const _consultation = detecterConsultationAgenda(text);'));
  // 2. Une plage « de 18h à 19h » : la création locale, le conflit vérifié par la page.
  ctx.events = garni();
  { const c = ctx.tcCreationLocale('Mets piscine mercredi de 18h à 19h', new DateFixe());
    verifie('« Mets piscine mercredi de 18h à 19h » → la carte Piscine mercredi 21 octobre 18:00-19:00 (le kiné de jeudi n est pas un conflit)', /\[AGENDA\]\n2026-10-21 \| 18:00-19:00 \| Piscine/.test(c) && /mercredi 21 octobre 2026 à 18h/.test(c), c);
    verifie('« rdv coach lundi 9h-10h30 », « rdv notaire mardi de 9h30 à 11h » : la plage lue ; « rdv de 19h à 18h » (à l envers) et « pendant 2 heures » partent au modèle', /2026-10-19 \| 09:00-10:30 \| Coach/.test(ctx.tcCreationLocale('rdv coach lundi 9h-10h30', new DateFixe())) && /2026-10-20 \| 09:30-11:00 \| Notaire/.test(ctx.tcCreationLocale('rdv notaire mardi de 9h30 à 11h', new DateFixe())) && ctx.tcCreationLocale('rdv piano mercredi de 19h à 18h', new DateFixe()) === '' && ctx.tcCreationLocale('rdv piano mercredi 15h pendant 2 heures', new DateFixe()) === '', ctx.tcCreationLocale('rdv coach lundi 9h-10h30', new DateFixe()) + ' | ' + ctx.tcCreationLocale('rdv notaire mardi de 9h30 à 11h', new DateFixe()) + ' | ' + ctx.tcCreationLocale('rdv piano mercredi de 19h à 18h', new DateFixe()) + ' | ' + ctx.tcCreationLocale('rdv piano mercredi 15h pendant 2 heures', new DateFixe()));
    { const cas = [['rdv notaire mardi de 9 à 11h', '09:00-11:00'], ['rdv notaire mardi de 9 à 11', '09:00-11:00'], ['rdv notaire mardi 9-11h', '09:00-11:00'], ['rdv notaire mardi de 9 à 11 h 30', '09:00-11:30'], ['rdv notaire mardi de 9h à 11 h 30', '09:00-11:30']];
      verifie('« de 9 à 11h », « de 9 à 11 », « 9-11h », « de 9 à 11 h 30 » : dans « de A à B », A est une heure si B en est une (jamais 11h-12h)', cas.every(([p, c]) => new RegExp('2026-10-20 \\| ' + c + ' \\| Notaire').test(ctx.tcCreationLocale(p, new DateFixe()))) && !/11:00-12:00/.test(cas.map(([p]) => ctx.tcCreationLocale(p, new DateFixe())).join(' ')), cas.map(([p]) => (ctx.tcCreationLocale(p, new DateFixe()).match(/\d{2}:\d{2}-\d{2}:\d{2}/) || ['vide'])[0]).join(' ')); }
    verifie('« rdv notaire mardi de 22h à 1h », « de 14h à 14h », « entre 14h et 16h » partent au modèle', ['rdv notaire mardi de 22h à 1h', 'rdv notaire mardi de 14h à 14h', 'rdv notaire mardi entre 14h et 16h'].every((p) => ctx.tcCreationLocale(p, new DateFixe()) === ''), ['rdv notaire mardi de 22h à 1h', 'rdv notaire mardi de 14h à 14h', 'rdv notaire mardi entre 14h et 16h'].map((p) => ctx.tcCreationLocale(p, new DateFixe()).slice(0, 40)).join(' | '));
    verifie('et un vrai conflit le même jour reste vu par la page : « rdv dentiste jeudi de 18h à 19h » chevauche le Kiné (tcReponseConflitLocale existe et charlySendMessage l applique)', /reply = tcReponseConflitLocale\(reply, text, new Date\(\), events, mode\) \|\| reply;/.test(csm)); }
  // 3. « 2 heures de libre » : une demande de créneaux filtrée par la durée.
  verifie('detecterDemandeCreneau : « Trouve-moi 2 heures de libre cette semaine » → une demande de créneaux (durée 120 min, cette semaine) ; « trouve-moi un moment cette semaine » → sans durée', ctx.detecterDemandeCreneau('Trouve-moi 2 heures de libre cette semaine') && ctx.detecterDemandeCreneau('Trouve-moi 2 heures de libre cette semaine').duree === 120 && ctx.detecterDemandeCreneau('Trouve-moi 2 heures de libre cette semaine').periode.label === 'cette semaine' && ctx.detecterDemandeCreneau('trouve-moi un moment cette semaine') && !ctx.detecterDemandeCreneau('trouve-moi un moment cette semaine').duree, JSON.stringify(ctx.detecterDemandeCreneau('Trouve-moi 2 heures de libre cette semaine')));
  verifie('« trouve-moi deux heures de libre demain » (en lettres) aussi, « 1h30 de libre » = 90 min ; « rdv coach demain 2h » reste une création', ctx.detecterDemandeCreneau(corr('trouve-moi deux heures de libre demain')) && ctx.detecterDemandeCreneau(corr('trouve-moi deux heures de libre demain')).duree === 120 && ctx.detecterDemandeCreneau('trouve-moi 1h30 de libre demain') && ctx.detecterDemandeCreneau('trouve-moi 1h30 de libre demain').duree === 90 && !ctx.detecterDemandeCreneau('rdv coach demain 2h'), JSON.stringify(ctx.detecterDemandeCreneau('trouve-moi 1h30 de libre demain')));
  ctx.events = garni(); ctx.charlyIA.history = [];
  await ctx.tcGererDemandeCreneau('Trouve-moi 2 heures de libre cette semaine', ctx.detecterDemandeCreneau('Trouve-moi 2 heures de libre cette semaine'));
  { const d = ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content;
    verifie('la réponse vient de la page : « Voici ce qui est libre cette semaine pour 2 h : … », seulement des créneaux d au moins 2 h, jamais « libre toute la semaine »', /^Voici ce qui est libre cette semaine pour 2 h :\n/.test(d) && d.split('\n').filter((l) => /^• /.test(l)).every((l) => { const m = l.match(/de (\d{1,2})h(\d{2})? à (\d{1,2})h(\d{2})?/); return m && (Number(m[3]) * 60 + Number(m[4] || 0)) - (Number(m[1]) * 60 + Number(m[2] || 0)) >= 120; }) && !/toute la semaine/.test(d), d); }
  ctx.events = garni(); ctx.charlyIA.history = [];
  await ctx.tcGererDemandeCreneau('trouve-moi 2 heures de libre demain matin', { periode: Object.assign({}, ctx.tcPeriodeAgenda('demain'), { debut: new DateFixe(2026, 9, 16), fin: new DateFixe(2026, 9, 16) }), duree: 600 });
  verifie('sans créneau assez long : « Je ne vois aucun créneau libre de 10 h demain dans tes disponibilités. Tu veux que je regarde plus loin, ou une durée plus courte ? »', /^Je ne vois aucun créneau libre de 10 h demain dans tes disponibilités\. Tu veux que je regarde plus loin, ou une durée plus courte \?$/.test(ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content), ctx.charlyIA.history[ctx.charlyIA.history.length - 1].content);
  verifie('« Je suis libre quand tu veux » : une affirmation (plus les créneaux) → « Noté. Tu veux que je propose ce créneau à quelqu’un ? »', !ctx.detecterDemandeCreneau('Je suis libre quand tu veux') && classer('Je suis libre quand tu veux').question === 'Noté. Tu veux que je propose ce créneau à quelqu’un ?', classer('Je suis libre quand tu veux').classe + ' ' + (classer('Je suis libre quand tu veux').question || ''));
  verifie('l instantané d agenda envoyé au modèle garde ses 14 lignes jour par jour en dates locales (tcISO), avec « rien, journée libre » seulement sans rendez-vous', /for \(let i = 0; i <= 14; i\+\+\) \{\s+const d = plus\(i\), k = tcISO\(d\);/.test(extraire('tcAgendaSnapshotPourIA') || '') && /rien, journée libre/.test(extraire('tcAgendaSnapshotPourIA') || ''));

  titre('7. La langue, le seuil, « où », la nature des réponses');
  ctx.currentLanguage = 'en';
  verifie('dans une autre langue, le classement s efface (le modèle garde la main)', classer('Cv ?').classe === 'claire' && classer('Cv ?').raison === 'langue');
  ctx.currentLanguage = 'fr';
  verifie('le seuil est 2 : « Mercredi 15h » (un seul moment) reste à 1, « il fait beau dehors » à 0', vm.runInContext('TC_CLASSE_SEUIL', ctx) === 2 && classer('Mercredi 15h').indices.score === 1 && classer('il fait beau dehors').indices.score === 0, [classer('Mercredi 15h').indices.score, classer('il fait beau dehors').indices.score].join(' '));
  verifie('« où » compte comme mot de question (ù n est pas une lettre pour \\b)', classer('où est mon rdv ?').indices === null || classer('où est mon rdv ?').classe === 'claire');
  verifie('tcNatureReponse : bloc [AGENDA] → action ; « Sauf erreur de ma part » → question ; sinon réponse', ctx.tcNatureReponse('ok\n[AGENDA]\n2026-10-16 | 10:00-11:00 | X | rdv\n[/AGENDA]') === 'action' && ctx.tcNatureReponse('Sauf erreur de ma part, je n’ai pas bien compris ta demande. Tu veux dire … ?') === 'question' && ctx.tcNatureReponse('Tu as un rendez-vous demain à 15h.') === 'reponse');
  verifie('aucune question du bloc ne fait plus d une phrase (un seul point final, hors « Bonjour ! »)', (bloc.match(/question: '[^']*'/g) || []).every((q) => q.indexOf('. ') < 0 || /Bonjour|Bonsoir|bientôt/.test(q)), (bloc.match(/question: '[^']*'/g) || []).filter((q) => q.indexOf('. ') > -1).join(' | '));
  verifie('« noté » avec accent ne traîne plus dans les acquiescements (norm est sans accents)', bloc.indexOf("'noté'") < 0);

  console.log('');
  console.log(ko + ' anomalie(s).');
  process.exit(ko ? 1 : 0);
})();
