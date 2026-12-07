// Mission 163 bis (Charles, règles d'or du 07/12) : le parcours de la carte de visite, relevé par TESTEURS.
// Règle 5 : « C'est fait : X est dans tes contacts. Pour l'enlever : … » ; règle 2 : « J'ai laissé tomber… » sous la phrase de
// l'utilisateur ; règle 3 : une proposition laissée de côté perd ses boutons ; règle 7 : une nouvelle carte fait tomber la
// proposition qui attendait. Chrome, relais remplacé (aucun réseau), lundi 7/12/2026 à 10h, compte d'essai fictif.
// Usage : node verif-regles163.js <index.html>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 700) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) {
  console.log('NON JOUÉ : pas de Chrome sur ce poste (sur le serveur : bash scripts/verifications/installer-chrome-serveur.sh, puis TC_CHROME=~/outils-tc/chrome)');
  process.exit(1);
}

/** Dans la page. */
async function dansLaPage() {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}
    navigate('assistant'); await attendre(300);
    tcCharlyPret = function () { return true; };
    tcJeton = function () { return 'jeton-essai'; };
    let reponse = null; let modeleCharly = 0;
    tcRelais = async function (fonction) {
      if (fonction !== 'anthropic') { modeleCharly++; throw new Error('modele'); }
      const texte = '```json\n' + JSON.stringify(reponse) + '\n```';
      return { ok: true, status: 200, json: async function () { return { content: [{ type: 'text', text: texte }], usage: { input_tokens: 1000, output_tokens: 150 } }; }, clone: function () { return this; } };
    };
    const photo = async (nom) => {
      const c = document.createElement('canvas'); c.width = 1200; c.height = 700;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#123'; g.font = 'bold 90px sans-serif'; g.fillText('Carte', 200, 400);
      const blob = await new Promise((ok2) => c.toBlob(ok2, 'image/jpeg', 0.9));
      return new File([blob], nom, { type: 'image/jpeg' });
    };
    const importer = async (fichier) => { await handleCharlyFileSelected({ target: { files: [fichier], value: '' } }, 'photo'); await attendre(600); };
    const ecrire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(700); };
    const corps = () => document.getElementById('charlyChatBody');
    const valider = () => Array.from(corps().querySelectorAll('button')).filter((b) => /Valider mon agenda/.test(b.textContent)).length;
    const modifier = () => Array.from(corps().querySelectorAll('button')).filter((b) => /Modifier/.test(b.textContent)).length;
    const laissees = () => corps().querySelectorAll('.tc-laissee163').length;
    const suite = (k) => charlyIA.history.slice(k).map((m) => ({ role: m.role, texte: String(m.content || '').slice(0, 90) }));
    const CARTE = { type: 'carte', prenom: 'Julien', nom: 'Morel', fonction: 'Conseiller clientèle', societe: 'Banque Riveclaire', telephone: '06 39 98 10 30',
      email: 'julien.morel@exemple-timecool.fr', adresse: '12 rue de la Roquette, 75011 Paris', designation: 'banquier', titre: '', resume: 'Carte de visite', rdv: { date: '', jour_ecrit: '', annee_ecrite: false, heure: '', lieu: '' } };

    // 1. Règle 5 : « Oui, ajoute-le » : Charly dit ce qu'il a fait et comment l'enlever, puis la question du rendez-vous.
    charlyIA.history.length = 0; renderCharlyChat();
    reponse = CARTE;
    await importer(await photo('carte-julien.jpg'));
    const oui = Array.from(corps().querySelectorAll('button')).find((b) => /Oui, ajoute-le/.test(b.textContent));
    if (oui) { oui.click(); await attendre(400); }
    R.apresOui = charlyIA.history[charlyIA.history.length - 1].content;
    const julien = contactsList.find((c) => c.name === 'Julien Morel');
    // La phrase dit vrai (règle 6) : dans Contacts, le menu de sa fiche a « Supprimer le contact ».
    navigate('contacts'); await attendre(500);
    const menu = julien ? document.getElementById('ctMenu_' + julien.id) : null;
    R.menu = menu ? menu.innerText : null;
    navigate('assistant'); await attendre(300);
    // 2. « jeudi à 15h » : une proposition qui attend.
    await ecrire('jeudi à 15h');
    R.p1 = { valider: valider(), modifier: modifier() };
    const p1 = charlyIA.history.slice().reverse().find((m) => /\[AGENDA\]/.test(String(m.content || '')));
    // 3. Règles 2 et 3 : une nouvelle demande : la bulle, puis « J'ai laissé tomber… », puis la réponse ; l'ancienne carte perd ses boutons.
    const k3 = charlyIA.history.length;
    await ecrire('cale-moi un rendez-vous avec ce monsieur mardi à 11h');
    R.r2 = { suite: suite(k3), abandonne: !!(p1 && p1._abandonne), valider: valider(), modifier: modifier(), laissees: laissees(), texte: corps().innerText.indexOf('Proposition laissée de côté.') > -1 };
    const p2 = charlyIA.history.slice().reverse().find((m) => /\[AGENDA\]/.test(String(m.content || '')));
    // 4. Règle 7 : une deuxième carte pendant que la proposition de mardi attend : elle tombe ; une seule suite (la carte).
    reponse = Object.assign({}, CARTE, { prenom: 'Claire', nom: 'Dumas', telephone: '06 39 98 22 41', email: 'claire.dumas@exemple-timecool.fr', designation: 'notaire', societe: 'Étude Dumas', fonction: 'Notaire', adresse: '' });
    const k4 = charlyIA.history.length;
    await importer(await photo('carte-claire.jpg'));
    R.r7 = { suite: suite(k4), abandonne: !!(p2 && p2._abandonne), valider: valider(), enAttente: typeof tcPropositionEnAttente === 'function' ? !!tcPropositionEnAttente() : null,
      derniere: charlyIA.history[charlyIA.history.length - 1].content, boutonsOui: Array.from(corps().querySelectorAll('button')).filter((b) => /Oui, ajoute-le/.test(b.textContent)).length };
    await ecrire('oui');
    R.r7.apres = charlyIA.history[charlyIA.history.length - 1].content;
    R.r7.validerApres = valider();
    // 5. Règle 3 : « non » à une proposition : elle perd aussi ses boutons.
    charlyIA.history.length = 0; renderCharlyChat();
    await ecrire('rendez-vous avec Claire Dumas vendredi à 9h');
    const p5 = charlyIA.history.slice().reverse().find((m) => /\[AGENDA\]/.test(String(m.content || '')));
    R.r3non = { avant: valider() };
    await ecrire('non');
    R.r3non.apres = valider(); R.r3non.abandonne = !!(p5 && p5._abandonne); R.r3non.laissees = laissees();
    // 6. Une proposition encore là, sans nouvelle demande : les boutons restent (rien d'autre ne change).
    charlyIA.history.length = 0; renderCharlyChat();
    await ecrire('rendez-vous avec Claire Dumas samedi à 10h');
    R.normal = { valider: valider(), modifier: modifier(), laissees: laissees() };
    // 7. TESTEURS #194 : une question sur la proposition (« c'est quoi ce truc ») ne la fait pas tomber : elle garde ses boutons.
    const p7 = charlyIA.history.slice().reverse().find((m) => /\[AGENDA\]/.test(String(m.content || '')));
    const k7 = charlyIA.history.length;
    await ecrire('c\'est quoi ce truc');
    R.q194 = { carte: !!p7, abandonne: !!(p7 && p7._abandonne), laisse: charlyIA.history.slice(k7).some((m) => /laissé tomber/.test(String(m.content || ''))),
      valider: valider(), enAttente: !!(typeof tcPropositionEnAttente === 'function' && tcPropositionEnAttente()) };
    await ecrire('pourquoi samedi ?');
    R.q194.pourquoi = { abandonne: !!(p7 && p7._abandonne), valider: valider() };
    // 7 bis. Examen : de vraies nouvelles demandes en forme de question font tomber la carte (sinon un « oui » plus tard validerait
    // l'ancienne) ; seules les questions sur ce qui attend la gardent.
    const NOUVELLES = ['tu peux mettre jeudi plutôt ?', 'tu peux le décaler à 11h ?', 'on peut inviter Marie ?', 'quoi de prévu demain ?',
      'c est quoi mon prochain rendez-vous ?', 'pourquoi pas jeudi à 14h avec Léa', 'tu peux aussi prévenir Julien ?'];
    const GARDE = ['c\'est quoi ce truc', 'pourquoi samedi ?', 'je comprends pas', 'c\'est quoi ça ?', 'pourquoi ?'];
    const qc = (x) => typeof tcQuestionSurLaCarte163 === 'function' && tcQuestionSurLaCarte163(x, p7 ? p7.content : '');
    R.q194.fonction = { nouvelles: NOUVELLES.filter(qc), garde: GARDE.filter((x) => !qc(x)) };
    await ecrire('tu peux le décaler à 11h ?');
    R.q194.decaler = { abandonne: !!(p7 && p7._abandonne), valider: valider() };
    // 8. Une vraie nouvelle demande : « J'ai laissé tomber… » s'affiche sous la phrase, mais le modèle ne la lit pas (il la continuait).
    await ecrire('rendez-vous avec Claire Dumas vendredi à 11h');
    const ia = typeof tcHistoriquePourIA === 'function' ? tcHistoriquePourIA() : [];
    R.ia = { abandonne: !!(p7 && p7._abandonne), affiche: charlyIA.history.some((m) => /laissé tomber/.test(String(m.content || ''))), lu: ia.some((m) => /laissé tomber/.test(String(m.content || ''))) };
    R.modeleCharly = modeleCharly;
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.regles163@exemple-timecool.fr', reference: 'REFESSAIREGLES163' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 7, 10, 0, 0).getTime(), t0 = Vrai.now();'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(T + (Vrai.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(T + (Vrai.now() - t0)); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return T + (Vrai.now() - t0); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-regles163-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=120000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
const NB = '\u00A0';
titre('Dans le code');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
verifie('règle 5 : la fiche complétée dit comment la changer', page.indexOf("complete: 'C’est fait" + NB + ": sa fiche est complétée. Pour la changer" + NB + ": dans Contacts, ouvre le menu de sa fiche, puis «" + NB + "Modifier le contact" + NB + "».'") > -1);

titre('Dans Chrome (relais remplacé, lundi 7/12/2026 à 10h)');
const T = jouer(500);
if (T.erreur || T.exception || !T.r2) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700));
else {
  verifie('règle 5 : « Oui, ajoute-le » → « C’est fait : Julien Morel est dans tes contacts. Pour l’enlever : dans Contacts, ouvre le menu de sa fiche, puis « Supprimer le contact ». » puis la question du rendez-vous',
    T.apresOui === 'C’est fait' + NB + ': Julien Morel est dans tes contacts. Pour l’enlever' + NB + ': dans Contacts, ouvre le menu de sa fiche, puis «' + NB + 'Supprimer le contact' + NB + '». Veux-tu que je te cale un rendez-vous avec Julien Morel' + NB + '? Quel jour, et à quelle heure' + NB + '?', T.apresOui);
  verifie('règle 6 : c’est vrai, le menu de sa fiche dans Contacts a « Supprimer le contact »', /Supprimer le contact/.test(T.menu || ''), T.menu);
  verifie('« jeudi à 15h » : une proposition, un seul jeu de boutons', T.p1.valider === 1 && T.p1.modifier === 1, j(T.p1));
  const s = T.r2.suite;
  verifie('règle 2 : la phrase de l’utilisateur, puis « J’ai laissé tomber la proposition précédente… », puis la nouvelle proposition (en dernier)',
    s.length >= 3 && s[0].role === 'user' && /ce monsieur mardi/.test(s[0].texte) && s[1].role === 'assistant' && /^J’ai laissé tomber la proposition précédente/.test(s[1].texte)
    && /Julien Morel/.test(s[s.length - 1].texte) && s.filter((m) => /laissé tomber/.test(m.texte)).length === 1, j(s));
  verifie('règle 3 : la proposition de jeudi perd ses boutons et dit « Proposition laissée de côté. » ; un seul « Valider mon agenda » et un seul « Modifier » à l’écran',
    T.r2.abandonne && T.r2.valider === 1 && T.r2.modifier === 1 && T.r2.laissees === 1 && T.r2.texte, j(T.r2));
  verifie('règle 7 : une deuxième carte pendant que mardi attend : mardi tombe (plus aucun « Valider mon agenda »), une seule suite : « Je l’ajoute à tes contacts ? »',
    T.r7.abandonne && T.r7.valider === 0 && T.r7.enAttente === false && /Je l’ajoute à tes contacts/.test(T.r7.derniere) && T.r7.boutonsOui === 1
    && T.r7.suite.filter((m) => /laissé tomber/.test(m.texte)).length === 1, j(T.r7));
  verifie('puis « oui » : la fiche de Claire Dumas et la question du rendez-vous, sans proposition en attente',
    /^C’est fait\u00a0: Claire Dumas est dans tes contacts\./.test(T.r7.apres || '') && /Quel jour, et à quelle heure/.test(T.r7.apres || '') && T.r7.validerApres === 0, j(T.r7));
  verifie('règle 3 : « non » à une proposition : ses boutons s’en vont aussi', T.r3non.avant === 1 && T.r3non.apres === 0 && T.r3non.abandonne && T.r3non.laissees === 1, j(T.r3non));
  verifie('rien d’autre ne change : une proposition qui attend garde ses boutons', T.normal.valider === 1 && T.normal.modifier === 1 && T.normal.laissees === 0, j(T.normal));
  verifie('#194 (TESTEURS) : « c’est quoi ce truc » ne fait pas tomber la proposition : pas de « J’ai laissé tomber… », elle garde son « Valider mon agenda »',
    T.q194 && T.q194.carte && !T.q194.abandonne && !T.q194.laisse && T.q194.valider === 1 && T.q194.enAttente, j(T.q194));
  verifie('#194 : « pourquoi samedi ? » non plus', T.q194 && T.q194.pourquoi && !T.q194.pourquoi.abandonne && T.q194.pourquoi.valider === 1, j(T.q194));
  verifie('examen : de vraies demandes en forme de question (« tu peux mettre jeudi plutôt ? », « tu peux le décaler à 11h ? », « on peut inviter Marie ? », « quoi de prévu demain ? », « c est quoi mon prochain rendez-vous ? », « pourquoi pas jeudi à 14h avec Léa », « tu peux aussi prévenir Julien ? ») ne sont pas des questions sur la carte ; « c’est quoi ce truc / ça », « pourquoi samedi ? », « pourquoi ? », « je comprends pas » le sont',
    T.q194 && T.q194.fonction && T.q194.fonction.nouvelles.length === 0 && T.q194.fonction.garde.length === 0, j(T.q194 && T.q194.fonction));
  verifie('examen : « tu peux le décaler à 11h ? » fait tomber la carte (plus de « Valider mon agenda »)', T.q194 && T.q194.decaler && T.q194.decaler.abandonne && T.q194.decaler.valider === 0, j(T.q194 && T.q194.decaler));
  verifie('#194 : une vraie nouvelle demande la fait tomber ; « J’ai laissé tomber… » s’affiche mais ne part pas au modèle (il la continuait)',
    T.ia && T.ia.abandonne && T.ia.affiche && !T.ia.lu, j(T.ia));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
