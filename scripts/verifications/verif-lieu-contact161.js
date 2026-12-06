// Mission 161 (Charles, 06/12) : l'adresse du contact devient le lieu du rendez-vous.
// Le cas de Charles : « Dr Antoine Mercier » (61 rue Saint-Antoine, 75004 Paris dans sa fiche), un rendez-vous jeudi 10/12 à 15h
// créé avec lui affichait « Lieu : Ajouter un lieu ». Règle : un rendez-vous lié à UN contact qui a une adresse, sans lieu donné,
// prend cette adresse comme lieu, dans toutes les rubriques. Un lieu donné n'est jamais remplacé ; il reste modifiable au crayon.
// Un rendez-vous à plusieurs ne reçoit rien d'office. Les rendez-vous déjà enregistrés ne bougent pas (ni au chargement, ni
// quand on les déplace). Le vrai parcours dans Chrome (Charly, fiche du rendez-vous), sans réseau ni modèle, compte d'essai.
// Usage : node verif-lieu-contact161.js <index.html>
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

const ADR = '61 rue Saint-Antoine, 75004 Paris';

/** Dans la page. */
async function dansLaPage(ADR) {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    navigate('assistant'); await attendre(300);
    let modele = 0;
    tcCharlyPret = function () { return true; };
    tcRelais = async function () { modele++; throw new Error('modele'); };
    // Un rendez-vous déjà enregistré AVANT (contact relié, sans lieu) : il ne doit pas bouger.
    R.ancienAuChargement = (function () { const e = events.find((x) => x.id === 'ancien161'); return e ? (e.lieu || null) : 'absent'; })();
    contactsList.push({ id: 'c_mercier', name: 'Dr Antoine Mercier', firstname: 'Antoine', lastname: 'Mercier', address: ADR, categories: ['sante'] });
    contactsList.push({ id: 'c_paul', name: 'Paul Martin', firstname: 'Paul', lastname: 'Martin', address: '8 avenue Foch, 69006 Lyon', categories: ['travail'] });
    contactsList.push({ id: 'c_sansadr', name: 'Zoé Garnier', firstname: 'Zoé', lastname: 'Garnier', categories: ['amis'] });
    saveContacts();
    const dire = async (ph) => {
      charlyIA.history.length = 0;
      document.getElementById('charlyInput').value = ph;
      await charlySendMessage(); await attendre(400);
      const b = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((x) => /Valider mon agenda/.test(x.textContent)).pop();
      if (b) { b.click(); await attendre(400); }
      const ev = events.filter((e) => e && String(e.id).indexOf('charly_ai_') === 0).pop();
      return ev ? { titre: ev.title, date: ev.date, h: ev.startH, contact: ev.contact || null, lieu: ev.lieu || null, cat: ev.cat } : { aucun: charlyIA.history.map((m) => String(m.content).slice(0, 160)), boutons: Array.from(document.querySelectorAll('#charlyChatBody button')).map((x) => x.textContent.trim()).slice(-5), clic: !!b, nEv: events.length };
    };
    const vider = () => { events = events.filter((e) => String(e.id).indexOf('charly_ai_') !== 0); };
    R.mercier = await dire('rendez-vous chez le Dr Mercier jeudi à 15h'); vider();
    R.paul = await dire('réunion avec Paul Martin mardi à 10h'); vider();
    R.lieuDit = await dire('rendez-vous chez le Dr Mercier vendredi à 11h au 3 place des Vosges, 75004 Paris'); vider();
    R.sansAdresse = await dire('déjeuner avec Zoé Garnier mercredi à 12h30'); vider();
    // Examen : en visio ou par téléphone, jamais d'adresse postale.
    R.visio = await dire('réunion en visio avec Paul Martin mardi à 10h'); vider();
    const tel = { id: 't161', title: 'Appel', date: '2026-12-12', startH: 9, startM: 0, endH: 10, endM: 0, contact: 'c_paul', type: 'telephone' };
    R.telephone = { rempli: (typeof tcLieuDuContact161 === 'function' ? tcLieuDuContact161(tel) : false), lieu: tel.lieu || null };
    // Examen : sur la fiche, un rendez-vous en visio sans contact, puis on relie Paul : pas d'adresse.
    const fv = { id: 'fv161', title: 'Point', date: '2026-12-15', startH: 10, startM: 0, endH: 11, endM: 0, cat: 'travail', mode: 'user', type: 'visio' };
    events.push(fv);
    openEventModal(fv); await attendre(200); openEditEventModal('contact'); await attendre(200);
    document.getElementById('editContact').value = 'c_paul';
    saveEventEdit(); await attendre(300);
    R.ficheVisio = (events.find((e) => e.id === 'fv161') || {}).lieu || null;
    // Examen : l'adresse remplie d'office suit le changement de contact (non retouchée) ; vers un contact sans adresse, elle s'efface ;
    // un lieu tapé à la main ne bouge pas.
    const fc = { id: 'fc161', title: 'Rendez-vous', date: '2026-12-16', startH: 10, startM: 0, endH: 11, endM: 0, cat: 'sante', mode: 'user', contact: 'c_mercier', lieu: ADR };
    events.push(fc);
    const changer = async (id, contact) => { const e = events.find((x) => x.id === id); openEventModal(e); await attendre(200); openEditEventModal('contact'); await attendre(200);
      document.getElementById('editContact').value = contact; saveEventEdit(); await attendre(300); return (events.find((x) => x.id === id) || {}).lieu || null; };
    R.changePaul = await changer('fc161', 'c_paul');
    R.changeSansAdresse = await changer('fc161', 'c_sansadr');
    const fm = { id: 'fm161', title: 'Rendez-vous', date: '2026-12-17', startH: 10, startM: 0, endH: 11, endM: 0, cat: 'sante', mode: 'user', contact: 'c_mercier', lieu: 'Hôpital Saint-Louis' };
    events.push(fm);
    R.changeLieuTape = await changer('fm161', 'c_paul');
    R.modele = modele;
    // Un rendez-vous à plusieurs (invités) ne reçoit rien ; un seul invité qui est le contact, si.
    const groupe = { id: 'g161', title: 'Dîner', date: '2026-12-12', startH: 20, startM: 0, endH: 22, endM: 0, contact: 'c_mercier', invites: [{ reference: 'A' }, { reference: 'B' }] };
    R.groupe = { rempli: (typeof tcLieuDuContact161 === 'function' ? tcLieuDuContact161(groupe) : false), lieu: groupe.lieu || null };
    const dejaLieu = { id: 'l161', title: 'X', date: '2026-12-12', startH: 9, startM: 0, endH: 10, endM: 0, contact: 'c_mercier', lieu: 'Visio' };
    R.dejaLieu = { rempli: (typeof tcLieuDuContact161 === 'function' ? tcLieuDuContact161(dejaLieu) : false), lieu: dejaLieu.lieu };
    // La fiche : on relie le contact à un rendez-vous sans lieu (crayon « Avec ») → le lieu vient du contact.
    const fiche = { id: 'fiche161', title: 'Contrôle', date: '2026-12-14', startH: 9, startM: 0, endH: 10, endM: 0, cat: 'sante', mode: 'user' };
    events.push(fiche);
    openEventModal(fiche); await attendre(200);
    openEditEventModal('contact'); await attendre(200);
    document.getElementById('editContact').value = 'c_mercier';
    document.getElementById('editLieu').value = '';
    saveEventEdit(); await attendre(300);
    R.ficheRelie = (events.find((e) => e.id === 'fiche161') || {}).lieu || null;
    // Ensuite on efface le lieu au crayon, sans toucher au contact : il reste vide (choix de l'utilisateur).
    const f2 = events.find((e) => e.id === 'fiche161');
    openEventModal(f2); await attendre(200); openEditEventModal('lieu'); await attendre(200);
    document.getElementById('editLieu').value = '';
    saveEventEdit(); await attendre(300);
    R.ficheEfface = (events.find((e) => e.id === 'fiche161') || {}).lieu || null;
    // Le crayon change le lieu : le nouveau lieu reste.
    const f3 = events.find((e) => e.id === 'fiche161');
    openEventModal(f3); await attendre(200); openEditEventModal('lieu'); await attendre(200);
    document.getElementById('editLieu').value = 'Clinique du Parc, Lyon';
    saveEventEdit(); await attendre(300);
    R.ficheCrayon = (events.find((e) => e.id === 'fiche161') || {}).lieu || null;
    // La fiche affiche le lieu, plus « Ajouter un lieu ».
    const ev = events.find((e) => e.id === 'fiche161');
    openEventModal(ev); await attendre(200);
    const corps = document.getElementById('eventModal');
    R.ficheTexte = corps ? corps.innerText.replace(/\s+/g, ' ') : '';
    closeEventModal();
    // L'ancien rendez-vous, toujours sans lieu après tout cela.
    R.ancienApres = (function () { const e = events.find((x) => x.id === 'ancien161'); return e ? (e.lieu || null) : 'absent'; })();
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer() {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.lieu@exemple-timecool.fr', reference: 'REFESSAILIEU161' });
  const ancien = JSON.stringify([{ id: 'ancien161', title: 'Dr Mercier', date: '2026-12-09', startH: 14, startM: 0, endH: 15, endM: 0, cat: 'sante', mode: 'user', contact: 'c_mercier' }]);
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 7, 10, 0, 0).getTime(), t0 = Vrai.now();'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(T + (Vrai.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(T + (Vrai.now() - t0)); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return T + (Vrai.now() - t0); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1");'
    + ' localStorage.setItem("tc_user_events_clair161", ' + JSON.stringify(ancien) + ');'
    + ' } catch (e) {}'
    + ' })();</script>';
  // L'ancien rendez-vous est posé en mémoire au chargement, comme s'il venait du stockage (le stockage des rendez-vous est chiffré).
  const avantJs = '<script>window.addEventListener("load", function () { try { var l = JSON.parse(localStorage.getItem("tc_user_events_clair161") || "[]"); l.forEach(function (e) { if (!events.some(function (x) { return x.id === e.id; })) events.push(e); }); } catch (e) {} });</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(' + JSON.stringify(ADR) + '); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-lieu-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => avantJs + corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=500,900', '--virtual-time-budget=60000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
titre('Dans le code');
verifie('une seule règle (tcLieuDuContact161), appelée par chaque chemin de création avec un contact : proposition de Charly, carte ajoutée quand même, réponse envoyée, questionnaire « Créer un nouveau rdv », fiche du rendez-vous',
  (page.match(/tcLieuDuContact161\(/g) || []).length === 6 && /function tcLieuDuContact161\(ev\)/.test(page));
verifie('aucun appel au chargement ni à l’enregistrement des rendez-vous (les anciens ne bougent pas)', !/function saveEventsToStorage[\s\S]{0,3000}?tcLieuDuContact161/.test(page.slice(page.indexOf('function saveEventsToStorage'), page.indexOf('function saveEventsToStorage') + 3000)));

titre('Dans Chrome : le cas de Charles et les autres chemins');
const T = jouer();
if (T.erreur || T.exception || !T.mercier) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700));
else {
  verifie('« rendez-vous chez le Dr Mercier jeudi à 15h » (Ma santé) → jeudi 10/12 15h, avec Dr Antoine Mercier, Lieu : 61 rue Saint-Antoine, 75004 Paris', T.mercier.date === '2026-12-10' && T.mercier.h === 15 && T.mercier.contact === 'c_mercier' && T.mercier.lieu === ADR, j(T.mercier));
  verifie('toutes les rubriques : « réunion avec Paul Martin mardi à 10h » → son adresse de Lyon', T.paul.contact === 'c_paul' && T.paul.lieu === '8 avenue Foch, 69006 Lyon', j(T.paul));
  verifie('un lieu dit dans la phrase n’est jamais remplacé par l’adresse du contact', T.lieuDit.contact === 'c_mercier' && !!T.lieuDit.lieu && T.lieuDit.lieu !== ADR && /Vosges/.test(T.lieuDit.lieu), j(T.lieuDit));
  verifie('un contact sans adresse : pas de lieu inventé', T.sansAdresse.contact === 'c_sansadr' && T.sansAdresse.lieu === null, j(T.sansAdresse));
  verifie('le modèle n’est jamais appelé', T.modele === 0, T.modele);
  verifie('un rendez-vous à plusieurs (invités) : rien d’office', T.groupe.rempli === false && T.groupe.lieu === null, j(T.groupe));
  verifie('un lieu déjà là reste (même « Visio »)', T.dejaLieu.rempli === false && T.dejaLieu.lieu === 'Visio', j(T.dejaLieu));
  verifie('fiche : relier le contact à un rendez-vous sans lieu → son adresse devient le lieu', T.ficheRelie === ADR, T.ficheRelie);
  verifie('fiche : effacer ensuite le lieu au crayon (même contact) → il reste vide', T.ficheEfface === null, T.ficheEfface);
  verifie('fiche : un lieu changé au crayon reste', T.ficheCrayon === 'Clinique du Parc, Lyon', T.ficheCrayon);
  verifie('la fiche montre le lieu, plus « Ajouter un lieu »', /Clinique du Parc, Lyon/.test(T.ficheTexte) && !/Ajouter un lieu/.test(T.ficheTexte), T.ficheTexte.slice(0, 300));
  verifie('un rendez-vous déjà enregistré (contact relié, sans lieu) ne bouge pas : ni au chargement, ni ensuite', T.ancienAuChargement === null && T.ancienApres === null, j([T.ancienAuChargement, T.ancienApres]));
  verifie('examen : « réunion en visio avec Paul Martin mardi à 10h » → pas d’adresse postale', T.visio && T.visio.contact === 'c_paul' && T.visio.lieu !== '8 avenue Foch, 69006 Lyon', j(T.visio));
  verifie('examen : un rendez-vous par téléphone ne reçoit pas l’adresse du contact', T.telephone.rempli === false && T.telephone.lieu === null, j(T.telephone));
  verifie('examen : fiche d’un rendez-vous en visio, on relie Paul → pas d’adresse', T.ficheVisio === null, T.ficheVisio);
  verifie('examen : fiche, l’adresse remplie d’office suit le nouveau contact (Paul → Lyon), puis s’efface vers un contact sans adresse', T.changePaul === '8 avenue Foch, 69006 Lyon' && T.changeSansAdresse === null, j([T.changePaul, T.changeSansAdresse]));
  verifie('examen : fiche, un lieu tapé à la main ne bouge pas quand on change de contact', T.changeLieuTape === 'Hôpital Saint-Louis', T.changeLieuTape);
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
