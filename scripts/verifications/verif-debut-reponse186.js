// Mission 186 (chef, 09/12 ; défaut signalé deux fois par Charles) : après chaque bouton touché ou chaque phrase envoyée, l'écran
// montre le DÉBUT de ce qui vient d'arriver, jamais le milieu ni la fin.
//  1. « Voir la démonstration » : « J'ai créé : … » en haut, puis le début de la liste (avant : le milieu de la liste).
//  2. Mission 183, les conditions particulières : la bulle « Pour confirmer le rendez-vous… » en haut, puis le début de la feuille
//     (avant : le bas, sur « Ok, je valide »).
//  3. Toute réponse plus haute que l'écran : son début en haut. Une réponse qui tient à l'écran : en bas, comme avant.
// Téléphone (390x844) et grand écran (1920x1080). Mercredi 9 décembre 2026, 10h ; sans réseau.
// Usage : node verif-debut-reponse186.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 900) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
verifie('le dessin de la conversation ne descend plus en bas à chaque fois', page.indexOf('setTimeout(() => { body.scrollTop = body.scrollHeight; }, 50);') < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.debut186@exemple-timecool.fr', reference: 'REFESSAI186' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 9, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " window.__erreurs186 = []; window.addEventListener('error', function (e) { window.__erreurs186.push(String(e.message || e)); });"
  + " try { if (!sessionStorage.getItem('__p186')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p186', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
// Les mesures : tout est compté depuis le haut de la zone de conversation ; « vue » : sa hauteur visible (au-dessus de la barre d'écriture).
const OUTILS = " const corps = document.getElementById('charlyChatBody');"
  + " const vis = function (x) { return !!(x && x.getClientRects().length); };"
  + " const attendre = async function (f, ms) { for (let i = 0; i < ms / 200; i++) { if (f()) return true; await new Promise(function (r) { setTimeout(r, 200); }); } return false; };"
  + " const haut = function (e) { return e ? Math.round(e.getBoundingClientRect().top - corps.getBoundingClientRect().top) : null; };"
  + " const basDe = function (e) { return e ? Math.round(e.getBoundingClientRect().bottom - corps.getBoundingClientRect().top) : null; };"
  + " const ligne = function (re) { return Array.prototype.filter.call(corps.children, function (e) { return vis(e) && re.test(e.innerText); }).pop() || null; };"
  + " const mesure = function () { const barre = document.getElementById('charlyInputBar'); const cs = getComputedStyle(corps);"
  + "   return { y: Math.round(corps.scrollTop), max: Math.round(corps.scrollHeight - corps.clientHeight), h: corps.clientHeight, vue: Math.round(corps.clientHeight - (parseFloat(cs.paddingBottom) || 0)) }; };"
  + " const enBas = function () { const m = mesure(); return m.max - m.y <= 2; };";
const OUVRIR = " charlyIA.history.length = 0; renderCharlyChat(); document.getElementById('tcDemoEntete173').click();" + ATT(700)
  + " const lancer = document.getElementById('tcFenetreDemo185Lancer'); if (lancer) lancer.click();"   // mission 185 : la petite fenêtre, si elle est là
  + " await attendre(function () { return !!(_tcDemo && _tcDemo.valerie) && corps.querySelectorAll('.tc-demo-phrase').length > 0; }, 20000);" + ATT(900);
// Le professionnel d'essai et ses conditions particulières (les mêmes que verif-pro-charly183).
const COND = { ponctualite: '4,8', acces: ['Rez-de-chaussée', 'Accès handicapé'], telephone: '01 23 45 67 89', paiements: ['Chèques', 'Espèces', 'Carte bancaire'],
  tarif: 'Conventionné', tarifDetail: 'Tiers payant pour la Sécurité sociale et la mutuelle.',
  aApporter: ['Votre carte Vitale à jour.', 'Si besoin, votre carte de mutuelle ou votre attestation de droits à jour.'],
  engagement: 'Si elle a plus de 5 minutes de retard, elle vous préviendra au travers de la messagerie sécurisée TimeCool, avec l’espoir de vous faire attendre le moins longtemps possible dans la salle d’attente.',
  annulation: 'Si vous annulez moins de 24 heures avant le rendez-vous, le Dr Claire Essai ne vous proposera plus de nouveau rendez-vous.' };
const PRO = { civilite: 'Dr', nom: 'Claire Essai', metier: 'Chirurgien-dentiste', cabinet: 'Cabinet dentaire Essai', adresse: '10 rue de l’Essai, 75015 Paris',
  types: ['Consultation dentaire', 'Consultation d’esthétique dentaire', 'Détartrage'], conditions: COND };
const PHRASE = 'Tu peux me prendre un rendez-vous chez mon dentiste, le Dr Claire Essai ?';
const LONGUE = Array.from({ length: 70 }, (x, i) => 'Ligne ' + (i + 1) + ' de la réponse.').join('\n');

async function jouer(largeur, hauteur, mobile) {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-186-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore', env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  let ws = null;
  const R = {};
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((ok2) => { const i = ++id; att.set(i, ok2); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: '(async function () { ' + e + ' })()', awaitPromise: true, returnByValue: true });
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 500) }; return d.result && d.result.result ? d.result.result.value : null; };
    const capture = async (nom) => { if (!process.env.TC_CAPTURES) return; const d = await cdp('Page.captureScreenshot', { format: 'png' }); if (d.result && d.result.data) fs.writeFileSync(path.join(process.env.TC_CAPTURES, largeur + '-' + nom + '.png'), Buffer.from(d.result.data, 'base64')); };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: largeur, height: hauteur, deviceScaleFactor: 1, mobile: mobile });
    await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Paris' });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);

    // 1. Une réponse courte : en bas, comme avant. Puis une réponse plus haute que l'écran : son début en haut.
    R.courte = await js(MONDE + " navigate('assistant');" + ATT(500) + OUTILS
      + " charlyIA.history = []; for (let i = 0; i < 12; i++) { charlyIA.history.push({ role: 'user', content: 'Question ' + i }); charlyIA.history.push({ role: 'assistant', content: 'Réponse courte ' + i + '.' }); }"
      + " renderCharlyChat();" + ATT(300)
      + " charlyIA.history.push({ role: 'user', content: 'Encore une question' }); renderCharlyChat();" + ATT(300) + " const apresBulle = enBas();"
      + " charlyIA.history.push({ role: 'assistant', content: 'Une réponse courte.' }); renderCharlyChat();" + ATT(300)
      + " const m = mesure(); return { m: m, apresBulle: apresBulle, enBas: enBas(), defile: m.max > 50, reponse: basDe(ligne(/Une réponse courte\\./)) };");
    R.longue = await js(OUTILS
      + " charlyIA.history.push({ role: 'user', content: 'Une longue question' }); renderCharlyChat();" + ATT(300)
      + " charlyIA.history.push({ role: 'assistant', content: " + j(LONGUE) + " }); renderCharlyChat();" + ATT(300)
      + " const l = ligne(/Ligne 1 de la réponse/); const m = mesure(); const r = { m: m, haut: haut(l), hauteur: l ? Math.round(l.getBoundingClientRect().height) : 0, enBas: enBas() };"
      // Un dessin sans rien de nouveau : l'écran ne bouge pas.
      + " renderCharlyChat();" + ATT(300) + " r.redessin = mesure().y;"
      // La bulle d'attente (Charly cherche encore) ne ramène pas en bas.
      + " charlyIA.isLoading = true; tcMajAttenteCharly(); tcMajAttenteCharly();" + ATT(150) + " r.attente = mesure().y; charlyIA.isLoading = false; tcMajAttenteCharly();"
      // L'utilisateur fait défiler : un nouveau dessin le laisse où il est.
      + " corps.scrollTop = m.y + 300;" + ATT(150) + " renderCharlyChat();" + ATT(300) + " r.lecteur = mesure().y - m.y;"
      // Parti sur l'agenda, puis revenu : il retrouve sa place.
      + " navigate('calendar');" + ATT(500) + " navigate('assistant');" + ATT(600) + " r.retour = mesure().y - m.y;"
      // Un message court arrive ensuite, tout seul : il est visible.
      + " charlyIA.history.push({ role: 'assistant', content: 'Un mot de plus.' }); renderCharlyChat();" + ATT(300)
      + " const s = ligne(/Un mot de plus\\./); const m2 = mesure(); r.suite = { haut: haut(s), bas: basDe(s), vue: m2.vue };"
      // Une nouvelle bulle de l'utilisateur : en bas, comme avant.
      + " charlyIA.history.push({ role: 'user', content: 'Merci' }); renderCharlyChat();" + ATT(300) + " r.bulle = enBas();"
      + " charlyIA.isLoading = true; tcMajAttenteCharly();" + ATT(150) + " r.attenteBas = enBas() && !!document.getElementById('charlyAttente'); charlyIA.isLoading = false; tcMajAttenteCharly();"
      + " return r;");
    await capture('1-longue');

    // 2. « Voir la démonstration » : « J'ai créé : … » en haut, puis le début de la liste.
    R.demo = await js(OUTILS + OUVRIR
      + " const cree = ligne(/J’ai créé/); const ex = corps.querySelectorAll('.tc-demo-phrase'); const m = mesure();"
      + " const r = { m: m, cree: haut(cree), premier: haut(ex[0]), dernierBas: basDe(ex[ex.length - 1]), n: ex.length, textes: charlyIA.history.map(function (x) { return String(x.content || '').slice(0, 12); }) };"
      + " renderCharlyChat();" + ATT(300) + " r.redessin = mesure().y; return r;");
    await capture('2-demonstration');
    // Un exemple à la réponse courte : sa réponse est visible, en bas, comme avant.
    R.exemple = await js(OUTILS + " const k = charlyIA.history.length; tcDemoJouer('gratuit');"
      + " await attendre(function () { const h = charlyIA.history; return _tcDemo.occupe === 0 && h.length > k + 1 && h[h.length - 1].role !== 'user' && !!document.querySelector('.tc-voir-autres175'); }, 20000);" + ATT(900)
      + " const bulle = ligne(/C’est gratuit/); const m = mesure(); const r = { m: m, bulle: haut(bulle), enBas: enBas(), n: charlyIA.history.length - k };"
      + " tcQuitterDemo({ sansRetour: true });" + ATT(600) + " return r;");

    // 3. Mission 183 : le créneau choisi, puis la bulle de Charly et la feuille des conditions particulières.
    R.cond = await js(OUTILS
      + " if (_tcRdv183) tcArreter183(); events.length = 0; try { saveEventsToStorage(); } catch (e) {}"
      + " localStorage.setItem('tc_mes_pros182', " + j(JSON.stringify([PRO])) + "); _dispoData = {};"
      + " TC_DUREES183.envoi = 60; TC_DUREES183.pause = 60; TC_DUREES183.retour = 60; TC_DUREES183.synchro = 60;"
      + " callOpenAI = async function () { throw new Error('modele'); }; try { tcRelais = async function () { throw new Error('modele'); }; } catch (e) {}"
      + " charlyIA.history = []; renderCharlyChat();"
      + " document.getElementById('charlyInput').value = " + j(PHRASE) + "; try { await charlySendMessage(); } catch (e) {}"
      + " await attendre(function () { return corps.querySelectorAll('.tc-type183').length > 0; }, 15000);"
      + " const type = Array.prototype.filter.call(corps.querySelectorAll('.tc-type183'), function (b) { return /Détartrage/.test(b.textContent); })[0]; if (type) type.click();"
      + " await attendre(function () { return corps.querySelectorAll('.tc-creneau183').length > 0; }, 15000);" + ATT(400)
      + " const avant = { enBas: enBas(), creneaux: corps.querySelectorAll('.tc-creneau183').length };"
      + " corps.querySelector('.tc-creneau183').click();"
      + " await attendre(function () { return corps.querySelectorAll('.tc-cond183').length > 0 && corps.querySelectorAll('.tc-valider183').length > 0; }, 15000);" + ATT(900)
      + " const bulle = ligne(/Pour confirmer le rendez-vous/); const feuille = corps.querySelector('.tc-cond183'); const valider = corps.querySelector('.tc-valider183'); const m = mesure();"
      + " const r = { avant: avant, m: m, bulle: haut(bulle), feuille: haut(feuille), feuilleHauteur: feuille ? Math.round(feuille.getBoundingClientRect().height) : 0, validerBas: basDe(valider), enBas: enBas() };"
      + " renderCharlyChat();" + ATT(300) + " r.redessin = mesure().y; return r;");
    await capture('3-conditions');
    // L'utilisateur fait défiler lui-même jusqu'à « Ok, je valide », le touche : la confirmation, courte, est visible.
    R.valide = await js(OUTILS + " corps.scrollTop = corps.scrollHeight;" + ATT(200) + " const v = corps.querySelector('.tc-valider183'); const vu = basDe(v) <= mesure().h; if (v) v.click();"
      + " await attendre(function () { return charlyIA.history.some(function (x) { return /^Parfait\\. Rendez-vous créé/.test(String(x.content || '')); }); }, 15000);" + ATT(900)
      + " const p = ligne(/Parfait\\. Rendez-vous créé/); const m = mesure(); return { vu: vu, m: m, haut: haut(p), bas: basDe(p), enBas: enBas(), rdv: events.length };");
    await capture('4-confirme');
    R.erreurs = await js("return window.__erreurs186 || [];");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}
  return R;
}

(async () => {
  // « En haut » : le début est dans les 40 premiers points de la zone de conversation.
  const enHaut = (y) => typeof y === 'number' && y >= 0 && y <= 40;
  for (const [largeur, hauteur, mobile, nom] of [[390, 844, true, 'téléphone 390x844'], [1920, 1080, false, 'grand écran 1920x1080']]) {
    const R = await jouer(largeur, hauteur, mobile);
    console.log('-- ' + (mobile ? 'B' : 'C') + '. Dans Chrome, ' + nom + ' (mercredi 9 décembre 2026, sans réseau) --');
    if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
    const c = R.courte || {}, l = R.longue || {}, d = R.demo || {}, x = R.exemple || {}, k = R.cond || {}, v = R.valide || {};
    const lm = l.m || {}, dm = d.m || {}, km = k.m || {};
    verifie('inchangé : la bulle de l’utilisateur, puis une réponse courte : la conversation est en bas, la réponse visible', c.defile === true && c.apresBulle === true && c.enBas === true && c.reponse <= (c.m || {}).h, j(c));
    verifie('une réponse plus haute que l’écran : son début est en haut (plus la fin)', l.hauteur > lm.vue && enHaut(l.haut) && l.enBas === false, j(l));
    verifie('… un nouveau dessin sans rien de nouveau : l’écran ne bouge pas', l.redessin === lm.y, j([l.redessin, lm.y]));
    verifie('… la bulle d’attente ne ramène pas en bas', l.attente === lm.y, j([l.attente, lm.y]));
    verifie('… l’utilisateur fait défiler (300 points) : un nouveau dessin le laisse où il est', Math.abs(l.lecteur - 300) <= 2, j(l.lecteur));
    verifie('… parti sur l’agenda puis revenu : il retrouve sa place', Math.abs(l.retour - 300) <= 2, j(l.retour));
    verifie('… un message court qui arrive ensuite, seul, est visible en entier', l.suite && l.suite.haut >= 0 && l.suite.bas <= l.suite.vue + 2, j(l.suite));
    verifie('inchangé : une nouvelle bulle de l’utilisateur, puis la bulle d’attente : en bas', l.bulle === true && l.attenteBas === true, j([l.bulle, l.attenteBas]));
    // La démonstration : sur un grand écran, tout peut tenir ; alors « J'ai créé » est visible aussi.
    verifie('« Voir la démonstration » : « J’ai créé : … » en haut de l’écran', d.n > 0 && enHaut(d.cree), j(d));
    verifie('… puis le début de la liste des exemples (le premier est visible)', d.premier > d.cree && d.premier < dm.vue, j([d.cree, d.premier, dm.vue]));
    verifie('… un nouveau dessin : l’écran ne bouge pas', d.redessin === dm.y, j([d.redessin, dm.y]));
    verifie('inchangé : un exemple à la réponse courte : sa bulle et la réponse tiennent, la conversation est en bas', x.enBas === true && x.bulle >= 0, j(x));
    verifie('183 : avant, les trois créneaux (réponse courte) : en bas, comme avant', k.avant && k.avant.creneaux === 3 && k.avant.enBas === true, j(k.avant));
    verifie('183, les conditions particulières : la bulle « Pour confirmer le rendez-vous… » en haut de l’écran', enHaut(k.bulle), j(k));
    verifie('… puis le début de la feuille, juste dessous', k.feuille > k.bulle && k.feuille < km.vue / 2, j([k.bulle, k.feuille, km.vue]));
    verifie('… la bulle et la feuille ne tiennent pas à l’écran : « Ok, je valide » est plus bas, l’utilisateur fait défiler lui-même', k.feuilleHauteur > km.vue / 2 && k.validerBas > km.vue && k.enBas === false, j([k.feuilleHauteur, km, k.validerBas]));
    verifie('… un nouveau dessin : l’écran ne bouge pas', k.redessin === km.y, j([k.redessin, km.y]));
    verifie('« Ok, je valide », atteint en défilant, puis touché : « Parfait. Rendez-vous créé… » est visible en entier ; le rendez-vous est créé',
      v.vu === true && v.haut >= 0 && v.bas <= (v.m || {}).vue + 2 && v.rdv === 1, j(v));
    verifie('aucune erreur de script', Array.isArray(R.erreurs) && R.erreurs.length === 0, j(R.erreurs));
  }
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
