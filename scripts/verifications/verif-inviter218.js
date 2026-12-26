// Mission 218 (Charles, 26/12) : « 🎁 Inviter un ami », dans le panneau du compte, sous « Mon profil ». Un geste : le partage
// du téléphone (pont Android, sinon navigator.share) ; sans partage, un écran simple (WhatsApp, e-mail, « Copier le lien »),
// sans numéro dans les adresses. Le lien porte le code d'invitation ; à l'arrivée, il est gardé et part avec l'inscription.
// L'ami arrivé : Charly l'annonce à chacun, une fois, et propose de chercher un premier moment, sans rien réserver ; la
// notification de l'invitant suit les heures calmes (mission 217). Le bouton des fiches de contacts ne change pas.
// Le vrai parcours dans Chrome, serveur simulé, sans réseau. Noms inventés seulement. Usage : node verif-inviter218.js <index.html>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ⏎ ').slice(0, 900) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }
const fonctionDans = (src, nom) => { const d = src.indexOf('function ' + nom + '('); if (d < 0) return null; let k = 0; for (let j = src.indexOf('{', d); j < src.length; j++) { if (src[j] === '{') k++; else if (src[j] === '}') { k--; if (k === 0) return src.slice(d, j + 1); } } return null; };
const j = JSON.stringify;

titre('Dans le code');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
const inv = fonctionDans(page, 'inviteContact') || '', txt = fonctionDans(page, 'tcTexteInvitationTimeCool') || '';
verifie('« 💌 Inviter sur TimeCool » des fiches ne change pas (son texte, son lien timecool.fr)', /Rejoins-moi sur TimeCool, on va optimiser notre temps : https:\/\/timecool\.fr'/.test(txt) && !/218/.test(inv + txt)
  && page.indexOf("onclick=\"inviteContact('${c.id}')\">\\u{1F48C} Inviter sur TimeCool</div>") > -1);
const ecran218 = fonctionDans(page, 'tcEcranInvitation218') || '';
verifie('l’écran simple : wa.me sans numéro, mailto sans adresse', /'https:\/\/wa\.me\/\?text=' \+/.test(ecran218) && /'mailto:\?subject=' \+/.test(ecran218) && !/wa\.me\/\+?\d/.test(ecran218), ecran218.slice(0, 200));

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
    // L'arrivée par le lien (?invitation=abcdefgh23) : le code est gardé, l'adresse nettoyée.
    R.arrivee = { garde: localStorage.getItem('tcInvitation218'), adresse: location.search, lu: typeof tcInvitationGardee218 === 'function' ? tcInvitationGardee218() : null };
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    tcCharlyPret = function () { return true; };
    let modele = 0;
    tcRelais = async function () { modele++; throw new Error('modele'); };
    tcSyncTour = function () {};
    // L'inscription emporte le code, puis l'oublie.
    let corps = null;
    const vraiAppel = tcAppel;
    tcAppel = async function (m, c, b) { if (c === '/inscription') { corps = b; return { session: { jeton: 'jeton-essai' }, compte: { reference: 'REFLUCIE' } }; } if (c === '/invitation/code') return { code: 'abcdefgh23' }; return vraiAppel.apply(this, arguments); };
    await TC_BACKEND.inscrire({ email: 'lucie.ami218@exemple-timecool.fr', telephone: '+33639970000', motDePasse: 'x', prenom: 'Lucie', nom: 'Essai' });
    R.inscription = { invitation: corps && corps.invitation, apres: localStorage.getItem('tcInvitation218') };
    // La suite se joue sans serveur : un compte connecté simulé, mon code rendu par le serveur simulé, chaque message noté.
    tcAppel = async function (m, c) { if (c === '/invitation/code') return { code: 'abcdefgh23' }; throw new Error('hors ligne'); };
    try { localStorage.removeItem('timecool_jeton'); } catch (e) {}
    tcJeton = function () { return 'jeton-essai'; };
    TC_BACKEND.invitationCode = async function () { return 'abcdefgh23'; };
    const toasts = []; const vraiToast = showToast; showToast = function (t) { toasts.push(String(t)); return vraiToast.apply(this, arguments); };
    // Un code mal formé n'est pas gardé.
    history.replaceState(null, '', location.pathname + '?invitation=%3Cscript%3E');
    tcLireInvitation218();
    R.malForme = { garde: localStorage.getItem('tcInvitation218'), adresse: location.search };
    // Le panneau du compte.
    userAccount = { firstname: 'Lucie', lastname: 'Essai', email: 'lucie.ami218@exemple-timecool.fr', reference: 'REFLUCIE' };
    toggleAccountMenu(); await attendre(300);
    const menu = document.getElementById('accountMenu');
    const ligne = document.getElementById('tcMenuInviter218');
    R.menu = { ligne: ligne ? ligne.textContent.replace(/\s+/g, ' ').trim() : null, avant: ligne && ligne.previousElementSibling ? ligne.previousElementSibling.textContent.replace(/\s+/g, ' ').trim() : null,
      apres: ligne && ligne.nextElementSibling ? ligne.nextElementSibling.textContent.replace(/\s+/g, ' ').trim() : null,
      nb: menu ? menu.querySelectorAll('[onclick*="tcInviterAmi218"]').length : 0, ouvert: menu ? menu.style.display : null };
    await attendre(200);
    // 1. Sans pont ni partage du navigateur : l'écran simple.
    try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch (e) {}
    ligne.click(); await attendre(600);
    const ecran = document.getElementById('tcInviter218');
    R.ecran = ecran ? { texte: (document.getElementById('tcInviterTexte218') || {}).textContent, titre: (ecran.querySelector('.msg-sheet-h') || {}).textContent,
      liens: Array.from(ecran.querySelectorAll('a,button')).map((x) => ({ t: x.textContent.trim(), href: x.getAttribute('href') || '', lien: x.getAttribute('data-lien') || '' })),
      menuFerme: document.getElementById('accountMenu').style.display } : null;
    if (ecran) { document.getElementById('tcCopierLien218').click(); await attendre(1600); R.copie = toasts.filter((t) => /Lien copié|Copie impossible/.test(t)).join(' | '); ecran.remove(); }
    // 2. Le partage du navigateur.
    const partages = [];
    Object.defineProperty(navigator, 'share', { value: async function (d) { partages.push(d); }, configurable: true });
    await tcInviterAmi218(); await attendre(200);
    R.partage = { appels: partages.slice(), ecran: !!document.getElementById('tcInviter218') };
    // 3. Le pont Android (prioritaire).
    const natifs = [];
    window.TimeCoolNatif = Object.assign({}, window.TimeCoolNatif || {}, { partagerTexte: function (t) { natifs.push(t); } });
    await tcInviterAmi218(); await attendre(200);
    R.natif = { appels: natifs.slice(), partagesEnPlus: partages.length - 1, ecran: !!document.getElementById('tcInviter218') };
    delete window.TimeCoolNatif.partagerTexte;
    // 4. Sans compte ni code : le lien d'installation seul.
    localStorage.removeItem('tcCodeInvitation218');
    tcJeton = function () { return null; };
    partages.length = 0;
    await tcInviterAmi218(); await attendre(200);
    R.sansCode = partages.map((p) => p.text);
    // L'ami arrivé : Charly l'annonce (10h : la notification part).
    const envoyees = [];
    window.Notification = function (t, o) { envoyees.push(o && o.body); };
    window.Notification.permission = 'granted';
    navigate('calendar'); await attendre(200);
    charlyIA.history.length = 0;
    contactsList = [{ id: 'c_paul', name: 'Paul Martin', phone: '', email: '', referenceCompte: 'REFPAUL', isTimeCool: true, ami218: { role: 'invitant', le: '2026-12-11T10:00:00' } }];
    const nbEvents = events.length;
    tcAnnoncerAmis218(); await attendre(300);
    tcAnnoncerAmis218(); await attendre(200);
    R.invitant = { bulles: charlyIA.history.map((m) => m.content), notifs: envoyees.slice(), annonces: localStorage.getItem('tc_amis_annonces218'), toast: toasts.join(' | ') };
    navigate('assistant'); await attendre(400);
    const corpsChat = document.getElementById('charlyChatBody');
    R.bulle = corpsChat ? corpsChat.textContent.replace(/\s+/g, ' ') : '';
    const bouton = corpsChat ? Array.from(corpsChat.querySelectorAll('button')).filter((b) => /Chercher un créneau avec/.test(b.textContent)) : [];
    R.boutons = bouton.map((b) => b.textContent.trim());
    if (bouton[0]) { bouton[0].click(); await attendre(2500); }
    R.apresBouton = { bulles: charlyIA.history.map((m) => ({ role: m.role, t: String(m.content || '').replace(/<[^>]+>/g, ' ').slice(0, 200) })),
      boutons: Array.from(document.querySelectorAll('#charlyChatBody button')).filter((b) => /Chercher un créneau avec/.test(b.textContent)).length, events: events.length - nbEvents };
    // L'invité : qui l'a invité, sans notification.
    charlyIA.history.length = 0; envoyees.length = 0;
    contactsList.push({ id: 'c_cam', name: 'Camille Durand', phone: '', email: '', referenceCompte: 'REFCAM', isTimeCool: true, ami218: { role: 'invite', le: '2026-12-11T10:00:00' } });
    tcAnnoncerAmis218(); await attendre(300);
    R.invite = { bulles: charlyIA.history.map((m) => m.content), notifs: envoyees.slice() };
    // 23h, heures calmes : la notification de l'invitant est gardée.
    window.__decalage = 13 * 3600000;
    navigate('calendar'); await attendre(200);
    charlyIA.history.length = 0;
    contactsList.push({ id: 'c_noe', name: 'Noé Petit', phone: '', email: '', referenceCompte: 'REFNOE', isTimeCool: true, ami218: { role: 'invitant', le: '2026-12-11T23:00:00' } });
    tcAnnoncerAmis218(); await attendre(300);
    R.calme = { notifs: envoyees.slice(), garde: localStorage.getItem('tcCalmesEnAttente217'), bulles: charlyIA.history.length };
    // Une fiche bloquée n'est jamais annoncée.
    charlyIA.history.length = 0;
    contactsList.push({ id: 'c_bloq', name: 'Bob Bloque', referenceCompte: 'REFBOB', blocked: true, ami218: { role: 'invitant' } });
    tcAnnoncerAmis218(); await attendre(200);
    R.bloque = charlyIA.history.length;
    R.modele = modele;
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function lancer(largeur) {
  const compte = JSON.stringify({ firstname: 'Lucie', lastname: 'Essai', email: 'lucie.ami218@exemple-timecool.fr', reference: 'REFLUCIE' });
  const tete = '<script>(function () { window.__erreurs = []; window.__decalage = 0;'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 11, 10, 0, 0).getTime(), t0 = Vrai.now(); var mt = function () { return T + (Vrai.now() - t0) + window.__decalage; };'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(mt()).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(mt()); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return mt(); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-inviter218-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=900000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/') + '?installer=0&invitation=abcdefgh23'];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const LIEN = 'https://timecool.fr/app/?installer=1&invitation=abcdefgh23';
const MESSAGE = 'Salut ! J’utilise TimeCool, un agenda qui parle aux autres agendas. Inscris-toi avec ce lien et nous serons tout de suite en contact : ' + LIEN + '\nLucie';
titre('Dans Chrome : vendredi 11/12/2026, 10h, arrivée par https://timecool.fr/app/?invitation=abcdefgh23');
const T = lancer(390);
if (T.erreur || T.exception || !T.menu) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  verifie('arrivée par le lien : le code est gardé, l’adresse ne le montre plus', T.arrivee.lu === 'abcdefgh23' && !/invitation/.test(T.arrivee.adresse) && /installer=0/.test(T.arrivee.adresse), j(T.arrivee));
  verifie('l’inscription emporte le code, puis l’oublie', T.inscription.invitation === 'abcdefgh23' && T.inscription.apres === null, j(T.inscription));
  verifie('un code mal formé n’est pas gardé (et l’adresse est nettoyée)', T.malForme.garde === null && !/invitation/.test(T.malForme.adresse), j(T.malForme));
  verifie('panneau du compte : « 🎁 Inviter un ami », juste sous « Mon profil », avant « Paramètres », une seule fois',
    T.menu.ligne === '🎁 Inviter un ami ›' && /^👤 Mon profil/.test(T.menu.avant || '') && /^⚙️ Paramètres/.test(T.menu.apres || '') && T.menu.nb === 1, j(T.menu));
  verifie('sans partage : l’écran « 🎁 Inviter un ami » (le panneau se ferme), le message court signé « Lucie » avec le lien et son code',
    T.ecran && T.ecran.titre === '🎁 Inviter un ami' && T.ecran.texte === MESSAGE && T.ecran.menuFerme === 'none', j(T.ecran));
  const liens = (T.ecran && T.ecran.liens) || [];
  verifie('trois gestes : WhatsApp (wa.me sans numéro), E-mail (mailto sans adresse), « Copier le lien »',
    j(liens.map((l) => l.t)) === j(['WhatsApp', 'E-mail', 'Copier le lien'])
    && liens[0].href === 'https://wa.me/?text=' + encodeURIComponent(MESSAGE) && /^mailto:\?subject=/.test(liens[1].href) && liens[1].href.indexOf(encodeURIComponent(LIEN)) > -1 && liens[2].lien === LIEN, j(liens));
  verifie('« Copier le lien » le dit : « 🔗 Lien copié : colle-le dans un message »', /Lien copié : colle-le dans un message|Copie impossible/.test(T.copie || ''), T.copie);
  verifie('avec le partage du navigateur : il s’ouvre avec le message, pas d’écran', T.partage.appels.length === 1 && T.partage.appels[0].text === MESSAGE && !T.partage.ecran, j(T.partage));
  verifie('dans l’appli Android : le partage du téléphone (pont partagerTexte), en priorité', j(T.natif.appels) === j([MESSAGE]) && T.natif.partagesEnPlus === 0 && !T.natif.ecran, j(T.natif));
  verifie('sans compte : le lien d’installation seul, sans code', j(T.sansCode) === j(['Salut ! J’utilise TimeCool, un agenda qui parle aux autres agendas. Inscris-toi avec ce lien et nous serons tout de suite en contact : https://timecool.fr/app/?installer=1\nLucie']), j(T.sansCode));
  verifie('l’ami arrivé : « 🎁 Ton ami Paul a rejoint TimeCool, vos agendas peuvent se parler. Je l’ai ajouté à tes contacts. », une seule fois',
    j(T.invitant.bulles) === j(['🎁 Ton ami Paul a rejoint TimeCool, vos agendas peuvent se parler. Je l’ai ajouté à tes contacts.']) && j(JSON.parse(T.invitant.annonces || '[]')) === j(['REFPAUL']), j(T.invitant));
  verifie('sa notification : sans nom (écran verrouillé), une seule ; le message dans l’appli le nomme',
    j(T.invitant.notifs) === j(['Un ami a rejoint TimeCool grâce à toi : Charly t’en dit plus']) && /Paul a rejoint TimeCool : Charly t’en dit plus/.test(T.invitant.toast), j(T.invitant));
  verifie('la bulle : comment l’enlever, la proposition sans réservation, un seul bouton « 📅 Chercher un créneau avec Paul »',
    /Pour l’enlever, ouvre sa fiche dans « Mes contacts »\. ?Tu veux que je cherche un premier moment pour vous voir \? Rien n’entre dans ton agenda avant ton oui\./.test(T.bulle) && j(T.boutons) === j(['📅 Chercher un créneau avec Paul']), T.bulle.slice(-400));
  const ab = T.apresBouton;
  const iU = ab.bulles.findIndex((b) => b.role === 'user');
  verifie('le bouton : la phrase « Trouve un créneau avec Paul Martin » se voit, Charly répond en dessous, rien n’est réservé, le bouton s’en va',
    iU > 0 && ab.bulles[iU].t.indexOf('Trouve un créneau avec Paul Martin') > -1 && ab.bulles.length > iU + 1 && ab.events === 0 && ab.boutons === 0, j(ab));
  verifie('l’invité : « 🎁 Bienvenue ! C’est Camille qui t’a invité sur TimeCool. Camille est déjà dans tes contacts : vos agendas peuvent se parler. », sans notification',
    j(T.invite.bulles) === j(['🎁 Bienvenue ! C’est Camille qui t’a invité sur TimeCool. Camille est déjà dans tes contacts : vos agendas peuvent se parler.']) && T.invite.notifs.length === 0, j(T.invite));
  verifie('à 23h (heures calmes) : Charly l’annonce, la notification est gardée pour 6h30', T.calme.bulles === 1 && T.calme.notifs.length === 0 && /Un ami a rejoint TimeCool grâce à toi/.test(T.calme.garde || ''), j(T.calme));
  verifie('une fiche bloquée n’est jamais annoncée', T.bloque === 0, T.bloque);
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
