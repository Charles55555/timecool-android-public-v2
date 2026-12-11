// Mission 198 (Charles, 11/12/2026 vers 23h, capture d'un compte d'essai, « Photo → rendez-vous ») : il envoie à Charly la capture de
// son agenda TimeCool, la fenêtre du détartrage du vendredi 11/12 à 14h30 ouverte. Charly l'a proposé sous le titre « Rendez-vous »,
// avec une adresse mélangée (deux villes fondues en une), sans dire que 14h30 était passé, puis a parlé de « conflit » avec… le même
// rendez-vous, et « Ajouter quand même » l'a dupliqué.
// - le titre lu sur l'image devient le titre ; un mot vague (« Rendez-vous ») ne compte pas : Charly demande le titre ;
// - l'adresse lue est recopiée telle quelle ; si elle correspond à un rendez-vous ou un contact, c'est celle-là ; un doute est dit dans
//   la phrase de la date ; deux numéros de rue différents ne sont pas la même adresse ;
// - une date ou une heure passée : « Vendredi 11 décembre à 14h30, c'est déjà passé. », « Le garder quand même, comme souvenir » /
//   « Changer la date » ; sans réponse, rien n'est créé ; d'abord « déjà passé », ensuite le doublon ou le conflit ;
// - le même rendez-vous déjà là : « Tu as déjà ce rendez-vous dans ton agenda : « … », vendredi 11 décembre à 14h30. Je n'ajoute
//   rien. » + « Voir dans mon agenda » ; un lieu différent : Charly le dit et propose de mettre à jour ; un vrai conflit garde son
//   bandeau, « ✓ Ajouté » n'apparaît qu'après l'ajout, deux touchers sur « Ajouter quand même » = un seul rendez-vous ;
// - partout où une proposition se valide (une carte de phrase aussi) ; « hier » et « aujourd'hui à une heure passée » dits en phrase.
// Le vrai parcours dans Chrome (handleCharlyFileSelected avec un vrai fichier), le relais remplacé par des réponses enregistrées
// (aucun réseau), le vendredi 11/12/2026 à 23h, compte d'essai fictif, noms fictifs.
// Usage : node verif-photo198.js <index.html>   (TC_CHROME)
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
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste (TC_CHROME=~/outils-tc/chrome sur le serveur)'); process.exit(1); }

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
    let reponse = null; let modele = null;
    tcRelais = async function (fonction) {
      if (fonction !== 'anthropic') throw new Error('modele');
      const texte = '```json\n' + JSON.stringify(reponse) + '\n```';
      return { ok: true, status: 200, json: async function () { return { content: [{ type: 'text', text: texte }] }; }, clone: function () { return this; } };
    };
    callAI = async function () { return modele || 'Je ne sais pas.'; };
    const photo = async (nom) => {
      const c = document.createElement('canvas'); c.width = 1200; c.height = 800;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#123'; g.font = 'bold 60px sans-serif'; g.fillText('Agenda', 100, 300);
      const blob = await new Promise((ok2) => c.toBlob(ok2, 'image/jpeg', 0.9));
      return new File([blob], nom, { type: 'image/jpeg' });
    };
    const importer = async (fichier) => { await handleCharlyFileSelected({ target: { files: [fichier], value: '' } }, 'photo'); await attendre(600); };
    const dernier = () => { const h = charlyIA.history.filter((m) => m && m.role !== 'user'); return h[h.length - 1] || {}; };
    const boutons = () => Array.from(document.querySelectorAll('#charlyChatBody button')).map((b) => b.textContent.replace(/\s+/g, ' ').trim());
    const toucher = async (re) => { const b = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((x) => re.test(x.textContent)).pop(); if (b) { b.click(); await attendre(700); } return !!b; };
    const ecrire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(900); };
    const corps = () => document.getElementById('charlyChatBody').innerText;
    const DETARTRAGE = { date: '2026-12-11', startH: 14, startM: 30, endH: 15, endM: 30, title: '🦷 Détartrage — Dr Inès Morel', cat: 'sante', mode: 'user', id: 'appt_essai198',
      lieu: 'Centre dentaire et médical Les Pavillons-sous-Bois, 60 avenue Victor Hugo, 93320 Les Pavillons-sous-Bois' };
    const KINE = { date: '2026-12-15', startH: 10, startM: 0, endH: 11, endM: 0, title: 'Kiné Dr Paul Lefort', cat: 'sante', mode: 'user', id: 'appt_kine198', lieu: '4 rue Victor Hugo, 75015 Paris' };
    const REUNION = { date: '2026-12-14', startH: 14, startM: 0, endH: 15, endM: 0, title: 'Réunion équipe', cat: 'pro', mode: 'user', id: 'appt_reu198' };
    const depart = () => { events.length = 0; [DETARTRAGE, KINE, REUNION].forEach((e) => events.push(Object.assign({}, e))); charlyIA.history.length = 0; renderCharlyChat(); };

    // 1. Le cas de Charles : titre lu, « mercredi » écrit, adresse mélangée ; il est 23h.
    depart();
    reponse = { type: 'rendez-vous', titre: 'Détartrage — Dr Inès Morel', rdv: { date: '2026-12-11', jour_ecrit: 'mercredi', annee_ecrite: true, heure: '14:30',
      lieu: 'Centre dentaire et médical Les Pavés-Neuilly-sur-Bois, 50 avenue Victor Hugo, 92200 Neuilly-sur-Bois', lieu_doute: false } };
    await importer(await photo('capture-agenda.png'));
    R.c1 = { q: dernier().content, b: boutons().slice(-2) };
    await toucher(/Oui, c’est ça/);
    R.c1.passe = { t: dernier().content, b: boutons().slice(-2), n: events.length, carte: charlyIA.history.some((m) => /\[AGENDA\]/.test(String(m.content || ''))) };
    await toucher(/Le garder quand même/);
    R.c1.doublon = { t: dernier().content, voir: boutons().filter((b) => /Voir dans mon agenda/.test(b)).length, n: events.length, conflit: /conflit/i.test(corps()),
      bulle: charlyIA.history.some((m) => m.role === 'user' && /Le garder quand même, comme souvenir/.test(m.content)) };
    // 2. Un titre vague : Charly demande ; « Dentiste » → la carte.
    depart();
    reponse = { type: 'rendez-vous', titre: 'Rendez-vous', rdv: { date: '2026-12-18', jour_ecrit: 'vendredi', annee_ecrite: true, heure: '10:00', lieu: '' } };
    await importer(await photo('convoc-vague.jpg'));
    R.c2 = { q: dernier().content };
    await ecrire('Dentiste');
    R.c2.carte = dernier().content;
    // 3. Une adresse difficile à lire, inconnue : dite dans la phrase de la date ; « non » → le jour, l'heure et l'adresse.
    depart();
    reponse = { type: 'rendez-vous', titre: 'Ostéopathe', rdv: { date: '2026-12-16', jour_ecrit: 'mercredi', annee_ecrite: true, heure: '09:00', lieu: '3 rue des Lilas, 75020 Paris', lieu_doute: true } };
    await importer(await photo('convoc-lieu.jpg'));
    R.c3 = { q: dernier().content, b: boutons().slice(-2) };
    await toucher(/^Non$/);
    R.c3.non = dernier().content;
    // 4. Une adresse sûre et inconnue : recopiée telle quelle ; une adresse voisine (autre numéro) n'est pas prise à sa place.
    depart();
    events.push({ date: '2026-12-01', startH: 9, startM: 0, endH: 10, endM: 0, title: 'Banque', mode: 'user', id: 'appt_bq198', lieu: '5 rue Oberkampf, 75011 Paris' });
    reponse = { type: 'rendez-vous', titre: 'Notaire Me Durand', rdv: { date: '2026-12-17', jour_ecrit: 'jeudi', annee_ecrite: true, heure: '11:00', lieu: '8 rue Oberkampf, 75011 Paris', lieu_doute: false } };
    await importer(await photo('convoc-notaire.jpg'));
    R.c4 = dernier().content;
    // 5. Le même rendez-vous, à venir, lieu différent : « Je n'ajoute rien », puis « Oui, mets à jour ».
    depart();
    reponse = { type: 'rendez-vous', titre: 'Kiné Dr Paul Lefort', rdv: { date: '2026-12-15', jour_ecrit: 'mardi', annee_ecrite: true, heure: '10:00', lieu: '12 place Carnot, 69002 Lyon', lieu_doute: false } };
    await importer(await photo('convoc-kine.jpg'));
    R.c5 = { t: dernier().content, b: boutons().slice(-2), n: events.length };
    await toucher(/Oui, mets à jour/);
    R.c5.maj = { t: dernier().content, lieu: (events.find((e) => e.id === 'appt_kine198') || {}).lieu, n: events.length, voir: boutons().filter((b) => /Voir dans mon agenda/.test(b)).length };
    // 6. Un vrai conflit : le bandeau ; « ✓ Ajouté » seulement après ; deux touchers = un seul rendez-vous.
    depart();
    reponse = { type: 'rendez-vous', titre: 'Ophtalmo Dr Roux', rdv: { date: '2026-12-14', jour_ecrit: 'lundi', annee_ecrite: true, heure: '14:30', lieu: '' } };
    await importer(await photo('convoc-ophtalmo.jpg'));
    R.c6 = { carte: dernier().content };
    await toucher(/Valider mon agenda/);
    R.c6.bandeau = { conflit: /1 conflit détecté/.test(corps()), ajoute: document.querySelectorAll('#charlyChatBody .tc-ajoute176').length, n: events.length };
    const forcer = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((b) => /Ajouter quand même/.test(b.textContent)).pop();
    if (forcer) { forcer.click(); forcer.click(); await attendre(700); }
    R.c6.apres = { n: events.filter((e) => e.title === 'Ophtalmo Dr Roux').length, ajoute: document.querySelectorAll('#charlyChatBody .tc-ajoute176').length, t: dernier().content };
    // 7. Une année passée lue sur une image : « … 2025 …, c'est déjà passé. » ; « Le garder » : à sa vraie date.
    depart();
    reponse = { type: 'rendez-vous', titre: 'Vaccin', rdv: { date: '2025-03-10', jour_ecrit: 'lundi', annee_ecrite: true, heure: '09:00', lieu: '' } };
    await importer(await photo('carnet-vaccin.jpg'));
    R.c7 = { t: dernier().content, n: events.length };
    await toucher(/Le garder quand même/);
    R.c7.garde = { ev: events.filter((e) => e.title === 'Vaccin').map((e) => e.date + ' ' + e.startH), t: dernier().content };
    // 8. « Changer la date » : la question, puis « demain à 10h » → la carte du samedi 12, rien d'ajouté.
    depart();
    reponse = { type: 'rendez-vous', titre: 'Radio', rdv: { date: '2026-12-11', jour_ecrit: 'vendredi', annee_ecrite: true, heure: '16:00', lieu: '' } };
    await importer(await photo('convoc-radio.jpg'));
    R.c8 = { t: dernier().content };
    await toucher(/Changer la date/);
    R.c8.q = dernier().content;
    const n8 = events.length;
    await ecrire('demain à 10h');
    R.c8.carte = dernier().content; R.c8.n = events.length - n8;
    // 9. Une carte de phrase à une heure passée (deux lignes : le filtre de la phrase ne la reprend pas) : « déjà passé » d'abord, pas le conflit.
    depart();
    const carte9 = { role: 'assistant', content: 'Je te propose ceci.\n[AGENDA]\n2026-12-11 | 14:00-15:00 | Coiffeur | perso\n2026-12-14 | 09:00-10:00 | Coiffeur | perso\n[/AGENDA]', tempId: 'essai198_9' };
    charlyIA.history.push(carte9); renderCharlyChat();
    await toucher(/Valider mon agenda/);
    R.c9 = { t: dernier().content, b: boutons().slice(-2), n: events.length, conflit: /conflit/i.test(corps()) };
    // 10. Une carte de phrase : le même rendez-vous déjà là (même objet, mêmes heures) : « ✓ Déjà dans ton agenda », pas de conflit.
    depart();
    charlyIA.history.push({ role: 'assistant', content: 'Je te propose ceci.\n[AGENDA]\n2026-12-15 | 10:00-11:00 | Kiné | sante\n[/AGENDA]', tempId: 'essai198_10' }); renderCharlyChat();
    await toucher(/Valider mon agenda/);
    R.c10 = { t: dernier().content, deja: document.querySelectorAll('#charlyChatBody .tc-deja198').length, n: events.length, conflit: /conflit/i.test(corps()) };
    // 11. En phrase : « aujourd'hui à 14h30 » et « hier à 10h » : Charly dit que c'est passé (règle existante de la phrase).
    depart(); modele = 'Je te propose ceci.\n[AGENDA]\n2026-12-11 | 14:30-15:30 | Dentiste | sante\n[/AGENDA]';
    await ecrire('Rdv dentiste aujourd’hui à 14h30');
    R.c11 = dernier().content;
    depart(); modele = 'Je te propose ceci.\n[AGENDA]\n2026-12-10 | 10:00-11:00 | Dentiste | sante\n[/AGENDA]';
    await ecrire('Rdv dentiste hier à 10h');
    R.c12 = dernier().content;
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer() {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.photo198@exemple-timecool.fr', reference: 'REFESSAIPHOTO198' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 11, 23, 0, 0).getTime(), t0 = Vrai.now();'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(T + (Vrai.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(T + (Vrai.now() - t0)); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return T + (Vrai.now() - t0); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-photo198-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=500,900', '--virtual-time-budget=120000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ')' };
}

const j = JSON.stringify;
const sp = (s) => String(s || '').replace(/\u00A0/g, ' ');
titre('Dans le code');
verifie('la consigne de lecture : le titre = l’objet et le professionnel, jamais « Rendez-vous » ; l’adresse recopiée sans rien corriger ; lieu_doute',
  /son objet et le nom du professionnel/.test(page) && /jamais un mot vague comme Rendez-vous/.test(page) && /sans rien corriger ni compléter/.test(page) && /"lieu_doute":false/.test(page));
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

titre('Dans Chrome (relais remplacé, vendredi 11/12/2026 à 23h)');
const T = jouer();
if (T.erreur || T.exception || !T.c1) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700));
else {
  verifie('cas de Charles : la date redemandée, sans l’adresse (elle correspond au rendez-vous déjà là)', sp(T.c1.q) === 'Je lis vendredi 11 décembre 2026 à 14h30 (il est écrit « mercredi », mais ce jour-là est un vendredi) : c’est bien ça ?' && j(T.c1.b) === j(['Oui, c’est ça', 'Non']), j(T.c1));
  verifie('« Oui, c’est ça » à 23h : « Vendredi 11 décembre à 14h30, c’est déjà passé. », deux boutons, ni carte ni rendez-vous créé',
    sp(T.c1.passe.t) === 'Vendredi 11 décembre à 14h30, c’est déjà passé.' && j(T.c1.passe.b) === j(['Le garder quand même, comme souvenir', 'Changer la date']) && T.c1.passe.n === 3 && !T.c1.passe.carte, j(T.c1.passe));
  verifie('« Le garder quand même » : « Tu as déjà ce rendez-vous dans ton agenda : « 🦷 Détartrage — Dr Inès Morel », vendredi 11 décembre à 14h30. Je n’ajoute rien. », un « Voir dans mon agenda », rien d’ajouté, pas de « conflit », la bulle du choix',
    sp(T.c1.doublon.t) === 'Tu as déjà ce rendez-vous dans ton agenda : « 🦷 Détartrage — Dr Inès Morel », vendredi 11 décembre à 14h30. Je n’ajoute rien.' && T.c1.doublon.voir === 1 && T.c1.doublon.n === 3 && !T.c1.doublon.conflit && T.c1.doublon.bulle, j(T.c1.doublon));
  verifie('un titre vague (« Rendez-vous ») : Charly demande le titre, sans rien inventer', sp(T.c2.q) === 'Je lis un rendez-vous vendredi 18 décembre à 10h, mais pas son titre. Quel titre je mets ? (ex. : Dentiste)', j(T.c2));
  verifie('« Dentiste » (l’exemple montré) : la carte « Dentiste, vendredi 18 décembre à 10h »', /^Dentiste, vendredi 18 décembre à 10h : je te propose ceci\.\n\[AGENDA\]\n2026-12-18 \| 10:00-11:00 \| Dentiste \| rdv\n\[\/AGENDA\]$/.test(sp(T.c2.carte)), j(T.c2.carte));
  verifie('une adresse difficile à lire : dite dans la phrase de la date (« …, à l’adresse « 3 rue des Lilas, 75020 Paris » : c’est bien ça ? »)', sp(T.c3.q) === 'Je lis mercredi 16 décembre 2026 à 9h, à l’adresse « 3 rue des Lilas, 75020 Paris » : c’est bien ça ?' && j(T.c3.b) === j(['Oui, c’est ça', 'Non']), j(T.c3));
  verifie('« Non » : « D’accord : dis-moi le bon jour, l’heure et l’adresse, je le crée tout de suite. »', sp(T.c3.non) === 'D’accord : dis-moi le bon jour, l’heure et l’adresse, je le crée tout de suite.', T.c3.non);
  verifie('une adresse sûre et inconnue : recopiée telle quelle (le 5 de la même rue n’est pas pris à la place du 8)', /^Notaire Me Durand, jeudi 17 décembre à 11h : je te propose ceci\.\n📍 8 rue Oberkampf, 75011 Paris\n\[AGENDA\]\n2026-12-17 \| 11:00-12:00 \| Notaire Me Durand \| rdv \| 8 rue Oberkampf, 75011 Paris\n/.test(sp(T.c4)), j(T.c4));
  verifie('le même rendez-vous, lieu différent : « … Je n’ajoute rien. Le lieu n’est pas le même : j’ai lu « 12 place Carnot, 69002 Lyon ». Je mets à jour ton rendez-vous ? », « Oui, mets à jour » / « Non »',
    sp(T.c5.t) === 'Tu as déjà ce rendez-vous dans ton agenda : « Kiné Dr Paul Lefort », mardi 15 décembre à 10h. Je n’ajoute rien. Le lieu n’est pas le même : j’ai lu « 12 place Carnot, 69002 Lyon ». Je mets à jour ton rendez-vous ?' && j(T.c5.b) === j(['Oui, mets à jour', 'Non']) && T.c5.n === 3, j(T.c5));
  verifie('« Oui, mets à jour » : le lieu change, rien n’est ajouté, Charly dit comment revenir en arrière, « Voir dans mon agenda »',
    T.c5.maj.lieu === '12 place Carnot, 69002 Lyon' && T.c5.maj.n === 3 && sp(T.c5.maj.t) === 'C’est fait : le lieu de « Kiné Dr Paul Lefort » est maintenant « 12 place Carnot, 69002 Lyon ». Pour revenir en arrière : ouvre le rendez-vous dans ton agenda et remets « 4 rue Victor Hugo, 75015 Paris ».' && T.c5.maj.voir === 1, j(T.c5.maj));
  verifie('un vrai conflit (deux rendez-vous différents) : le bandeau d’avant, et pas de « ✓ Ajouté » avant la réponse', T.c6.bandeau.conflit && T.c6.bandeau.ajoute === 0 && T.c6.bandeau.n === 3, j(T.c6));
  verifie('deux touchers sur « Ajouter quand même » : un seul rendez-vous, puis « ✓ Ajouté à ton agenda »', T.c6.apres.n === 1 && T.c6.apres.ajoute === 1 && /C['’]est noté/.test(T.c6.apres.t), j(T.c6.apres));
  verifie('une année passée lue sur une image : « Lundi 10 mars 2025 à 9h, c’est déjà passé. », rien de créé', sp(T.c7.t) === 'Lundi 10 mars 2025 à 9h, c’est déjà passé.' && T.c7.n === 3, j(T.c7));
  verifie('« Le garder quand même, comme souvenir » : gardé à sa vraie date (10 mars 2025), une seule fois', j(T.c7.garde.ev) === j(['2025-03-10 9']) && /C['’]est noté/.test(T.c7.garde.t), j(T.c7.garde));
  verifie('« Changer la date » : « Quel jour, et à quelle heure ? (ex. : demain à 10h) »', sp(T.c8.t) === 'Vendredi 11 décembre à 16h, c’est déjà passé.' && sp(T.c8.q) === 'Quel jour, et à quelle heure ? (ex. : demain à 10h)', j(T.c8));
  verifie('« demain à 10h » (l’exemple montré) : la carte « Radio, samedi 12 décembre à 10h », rien d’ajouté avant « Valider »', /^Radio, samedi 12 décembre à 10h : je te propose ceci\.\n\[AGENDA\]\n2026-12-12 \| 10:00-11:00 \| Radio \| rdv\n\[\/AGENDA\]$/.test(sp(T.c8.carte)) && T.c8.n === 0, j(T.c8));
  verifie('une carte de phrase à une heure passée : « Vendredi 11 décembre à 14h, c’est déjà passé. » d’abord, pas le conflit, rien de créé',
    sp(T.c9.t) === 'Vendredi 11 décembre à 14h, c’est déjà passé.' && j(T.c9.b) === j(['Le garder quand même, comme souvenir', 'Changer la date']) && T.c9.n === 3 && !T.c9.conflit, j(T.c9));
  verifie('une carte de phrase, le même rendez-vous déjà là : « ✓ Déjà dans ton agenda » sur la carte, « Tu as déjà ce rendez-vous… », pas de conflit',
    sp(T.c10.t) === 'Tu as déjà ce rendez-vous dans ton agenda : « Kiné Dr Paul Lefort », mardi 15 décembre à 10h. Je n’ajoute rien.' && T.c10.deja === 1 && T.c10.n === 3 && !T.c10.conflit, j(T.c10));
  verifie('en phrase, « aujourd’hui à 14h30 » à 23h : Charly dit que c’est passé avant de proposer', /c’est déjà passé/.test(sp(T.c11)), j(T.c11));
  verifie('en phrase, « hier à 10h » : Charly dit que c’est passé avant de proposer', /c’est déjà passé/.test(sp(T.c12)), j(T.c12));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}
console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
