// Mission 221 (Charles, 27/12) : l'appel vocal avec Charly, étape 2 — l'icône combiné et l'appel.
// Dans Chrome, hors ligne : l'API (/voix/etat, /voix/jeton, /voix/fin) et Gemini Live (WebSocket) sont joués par la suite.
// Aucun appel ne part chez Google, aucun son n'est enregistré.
// Usage : node verif-voix221.js <index.html>   (TC_CHROME)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };

console.log('-- Le code --');
const bloc = (page.match(/MISSION 221 \(Charles, 27\/12\)[\s\S]*?\nfunction renderCharlyChat\(\) \{\n/) || [''])[0];
verifie('le bloc de l appel vocal est là', bloc.length > 5000);
verifie('un seul bouton d appel dans la page', (page.match(/id="tcVoixBtn221"/g) || []).length === 1);
verifie('le bouton est caché au départ', /<button id="tcVoixBtn221"[^>]*style="display:none;/.test(page));
verifie('le bouton est en haut à droite, juste avant « Nouvelle conversation »', /id="tcVoixBtn221"[\s\S]{0,1200}<\/button>\n    <button onclick="resetCharlyChat\(\)" id="charlyResetBtn"/.test(page));
verifie('renderCharlyChat demande l état de la voix', /tcMajColonneConversation\(\);   \/\/ mission 114\n  if \(typeof tcVoixMajIcone221 === 'function'\) tcVoixMajIcone221\(\);[^\n]*\n  const body = document\.getElementById\('charlyChatBody'\);/.test((page.match(/\nfunction renderCharlyChat\(\) \{[\s\S]*?\n\}\n/) || [''])[0]));
verifie('l outil passe par charlySendMessage, comme une phrase tapée', /async function tcVoixDemander221[\s\S]{0,400}inp\.value = phrase;[\s\S]{0,80}await charlySendMessage\(\)/.test(bloc));
verifie('aucune règle en double : pas de création de rendez-vous dans le bloc', !/events\.push|saveEvents\(|tcCreerRdv|addEvent\(/.test(bloc));
verifie('rien n est enregistré par l appel (ni localStorage, ni envoi au serveur du son)', !/localStorage|sessionStorage|indexedDB/.test(bloc) && (bloc.match(/tcAppel\(/g) || []).length === 3);
verifie('la clé de Google n apparaît jamais dans la page', !/AIza[0-9A-Za-z_\-]{20,}/.test(page));
verifie('pas de lookbehind', bloc.indexOf('(?<') < 0);

console.log('-- Dans la page (Chrome) --');
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const js = `<script>window.addEventListener('load', function () { setTimeout(async function () {
  var attendre = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });
    localStorage.setItem('tc_permissions_shown', '1');
    localStorage.setItem('tc_session_jeton', 'a'.repeat(64));
    var appels = []; window.__appels = appels;
    window.__etat = { ok: true, active: false, raison: 'pas_activee', message: 'pas encore activé' };
    window.__jeton = { code: 200, corps: { ok: true, active: true, jeton: 'auth_tokens/essai', modele: 'models/gemini-live-1', secondes_max_appel: 300, secondes_restantes_mois: 1500, minutes_restantes_mois: 25 } };
    window.__fin = { ok: true, active: true, appel_possible: true, secondes_restantes_mois: 1620, minutes_restantes_mois: 27, secondes_max_appel: 300 };
    window.__horsLigne = true;
    window.fetch = function (url, opt) {
      var u = String(url), m = (opt && opt.method) || 'GET';
      var rep = function (code, corps) { return Promise.resolve(new Response(JSON.stringify(corps), { status: code, headers: { 'Content-Type': 'application/json' } })); };
      if (/\\/voix\\/etat$/.test(u)) { appels.push(m + ' /voix/etat'); return window.__horsLigne ? Promise.reject(new Error('hors ligne')) : rep(200, window.__etat); }
      if (/\\/voix\\/jeton$/.test(u)) { appels.push(m + ' /voix/jeton'); return rep(window.__jeton.code, window.__jeton.corps); }
      if (/\\/voix\\/fin$/.test(u)) { appels.push(m + ' /voix/fin ' + (opt && opt.body)); return rep(200, window.__fin); }
      return Promise.reject(new Error('hors ligne'));
    };
    window.__ws = [];
    function FauxWS(url) { this.url = url; this.readyState = 0; this.envoyes = []; var moi = this; window.__ws.push(this); setTimeout(function () { moi.readyState = 1; if (moi.onopen) moi.onopen(); }, 10); }
    FauxWS.prototype.send = function (d) { this.envoyes.push(JSON.parse(d)); };
    FauxWS.prototype.close = function () { if (this.readyState === 3) return; this.readyState = 3; if (this.onclose) this.onclose({}); };
    FauxWS.prototype.recevoir = function (o) { if (this.onmessage) this.onmessage({ data: JSON.stringify(o) }); };
    window.WebSocket = FauxWS;
    window.__micRefuse = false;
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true });
    navigator.mediaDevices.getUserMedia = async function () {
      if (window.__micRefuse) throw new DOMException('refus', 'NotAllowedError');
      return new AudioContext().createMediaStreamDestination().stream;
    };
    userAccount = { firstname: 'Charles', lastname: 'Essai', reference: 'REFTEST' };
    tcCharlyPret = function () { return true; };
    hideAuthFlow(); navigate('assistant'); await attendre(800);
    var btn = document.getElementById('tcVoixBtn221');
    var vu = function () { return btn.style.display !== 'none' && btn.offsetParent !== null; };
    var bulles = function () { return charlyIA.history.map(function (m) { return (m.role === 'user' ? 'U: ' : 'C: ') + (typeof m.content === 'string' ? m.content : ''); }); };
    var derniere = function () { var b = bulles(); return b[b.length - 1] || ''; };
    var ws = function () { return window.__ws[window.__ws.length - 1]; };

    // 1. Sans réseau, puis voix pas activée : rien ne change à l'écran.
    R.cacheHorsLigne = !vu();
    window.__horsLigne = false;
    await tcVoixMajIcone221(true);
    R.cachePasActivee = !vu();
    R.etatLu = appels.filter(function (a) { return a === 'GET /voix/etat'; }).length;
    renderCharlyChat(); renderCharlyChat();
    R.pasRelu = appels.filter(function (a) { return a === 'GET /voix/etat'; }).length === R.etatLu;
    // 2. Voix activée : l'icône apparaît, bleue, « Appeler Charly ».
    window.__etat = { ok: true, active: true, appel_possible: true, secondes_restantes_mois: 1800, minutes_restantes_mois: 30, secondes_max_appel: 300 };
    await tcVoixMajIcone221(true);
    R.visible = vu() && btn.title === 'Appeler Charly' && btn.getAttribute('aria-pressed') === 'false';
    var r = btn.getBoundingClientRect(); R.enHautADroite = r.top < 80 && r.left > window.innerWidth / 2;

    // 3. Un toucher : l'appel commence.
    var n0 = charlyIA.history.length;
    btn.click(); await attendre(300);
    R.bulleAppel = bulles().slice(n0);
    R.rouge = btn.title === 'Raccrocher' && btn.getAttribute('aria-pressed') === 'true' && /g-red/.test(btn.style.background);
    R.jetonDemande = appels.indexOf('POST /voix/jeton') > -1;
    R.url = ws() ? ws().url : null;
    R.setup = ws() ? ws().envoyes[0] : null;
    ws().recevoir({ setupComplete: {} }); await attendre(100);
    R.bonjour = ws().envoyes.filter(function (e) { return e.clientContent; }).map(function (e) { return e.clientContent.turns[0].parts[0].text; });
    // 4. La voix de Charly, puis on lui coupe la parole.
    var pcm = btoa(String.fromCharCode.apply(null, new Uint8Array(new Int16Array(2400).fill(1000).buffer)));
    ws().recevoir({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: pcm } }] } } });
    ws().recevoir({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: pcm } }] } } });
    R.joue = _tcVoix221 ? _tcVoix221.sources.length : -1;
    ws().recevoir({ serverContent: { interrupted: true } });
    R.coupe = _tcVoix221 ? _tcVoix221.sources.length : -1;
    // 5. Une phrase dite : elle passe par Charly comme une phrase tapée, sa réponse revient pour être lue.
    var n1 = charlyIA.history.length;
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f1', name: 'demander_a_charly', args: { phrase: 'Ajoute une tâche : payer le loyer vendredi' } }] } });
    await attendre(6000);
    R.apresPhrase = bulles().slice(n1);
    var tr = ws().envoyes.filter(function (e) { return e.toolResponse; });
    R.reponseOutil = tr.length ? tr[tr.length - 1].toolResponse.functionResponses[0] : null;
    R.toujoursEnAppel = !!_tcVoix221;
    // 6. Le même bouton raccroche ; le serveur rend les minutes non utilisées.
    var w1 = ws();
    btn.click(); await attendre(300);
    R.ferme = w1.readyState === 3;
    R.fin = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); });
    R.bulleFin = derniere();
    R.bleuApres = vu() && btn.title === 'Appeler Charly';
    R.micCoupe = !_tcVoix221;

    // 7. Appli en arrière-plan : on raccroche, et on le dit.
    btn.click(); await attendre(300); ws().recevoir({ setupComplete: {} }); await attendre(50);
    Object.defineProperty(document, 'hidden', { get: function () { return true; }, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await attendre(300);
    Object.defineProperty(document, 'hidden', { get: function () { return false; }, configurable: true });
    R.arrierePlan = derniere();
    // 8. Réseau coupé pendant l'appel.
    btn.click(); await attendre(300); ws().recevoir({ setupComplete: {} }); await attendre(50);
    ws().readyState = 3; ws().onclose({});
    await attendre(300);
    R.reseau = derniere();
    // 9. Micro refusé : aucun jeton demandé, une phrase dit quoi faire.
    window.__micRefuse = true;
    var nj = appels.filter(function (a) { return a === 'POST /voix/jeton'; }).length;
    btn.click(); await attendre(300);
    R.micro = derniere();
    R.microSansJeton = appels.filter(function (a) { return a === 'POST /voix/jeton'; }).length === nj && !_tcVoix221;
    window.__micRefuse = false;
    // 10. Fin du mois arrivée : la phrase du serveur ; l'écrit reste.
    window.__jeton = { code: 429, corps: { ok: false, erreur: 'limite_mois', message: 'Tu as utilisé tes 30 minutes d’appel de ce mois-ci. L’écrit reste illimité. Les minutes reviennent le 1er janvier.' } };
    window.__etat = { ok: true, active: true, appel_possible: false, raison: 'limite_mois', secondes_restantes_mois: 0, minutes_restantes_mois: 0, secondes_max_appel: 0 };
    btn.click(); await attendre(500);
    R.mois = derniere();
    R.moisCache = !vu() && !document.getElementById('charlyInput').disabled;
    // 11. Moins de 5 minutes restantes : Charly prévient, puis raccroche au bout du temps accordé.
    window.__etat = { ok: true, active: true, appel_possible: true, secondes_restantes_mois: 40, minutes_restantes_mois: 0, secondes_max_appel: 40 };
    await tcVoixMajIcone221(true);
    window.__jeton = { code: 200, corps: { ok: true, active: true, jeton: 'auth_tokens/essai2', modele: 'models/gemini-live-1', secondes_max_appel: 40, secondes_restantes_mois: 0, minutes_restantes_mois: 0 } };
    btn.click(); await attendre(300); ws().recevoir({ setupComplete: {} });
    var w2 = ws();
    await attendre(27000);
    R.prevenuMois = w2.envoyes.filter(function (e) { return e.clientContent; }).map(function (e) { return e.clientContent.turns[0].parts[0].text; });
    R.encoreAvant = !!_tcVoix221;
    await attendre(13000);
    R.finMois = derniere();
    R.raccrocheSeul = !_tcVoix221 && w2.readyState === 3;
    // 12. Un appel de 5 minutes : « On arrive à 5 minutes », puis raccroché.
    window.__etat = { ok: true, active: true, appel_possible: true, secondes_restantes_mois: 1800, minutes_restantes_mois: 30, secondes_max_appel: 300 };
    await tcVoixMajIcone221(true);
    window.__jeton = { code: 200, corps: { ok: true, active: true, jeton: 'auth_tokens/essai3', modele: 'models/gemini-live-1', secondes_max_appel: 300, secondes_restantes_mois: 1500, minutes_restantes_mois: 25 } };
    btn.click(); await attendre(300); ws().recevoir({ setupComplete: {} });
    var w3 = ws();
    await attendre(290000);
    R.prevenu5 = w3.envoyes.filter(function (e) { return e.clientContent; }).map(function (e) { return e.clientContent.turns[0].parts[0].text; });
    await attendre(12000);
    R.fin5 = derniere();
    R.fin5Seul = !_tcVoix221 && w3.readyState === 3;
    // 13. Le son du micro, au format demandé par Gemini Live.
    R.pcm = tcVoixPcm16221(new Float32Array([0, 1, -1, 0.5]), 16000);
    R.pcm48 = atob(tcVoixPcm16221(new Float32Array(4800), 48000)).length;
    R.stockage = Object.keys(localStorage).filter(function (k) { return /voix|audio|transcri/i.test(k); });
  } catch (e) { R.erreur = String(e && e.stack || e); }
  var pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(R); document.body.appendChild(pre);
}, 1200); });</script>`;
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-221-'));
fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('</body>', () => js + '</body>'));
const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'pr'), '--window-size=390,844', '--virtual-time-budget=600000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')], { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28 });
try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
let S = null;
try { S = m ? JSON.parse(m[1].replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { S = null; }
if (!S) { verifie('la page a rejoué les parcours', false, (r.stdout || '').slice(-300) + (r.stderr || '').slice(-300)); }
else if (S.erreur) { verifie('aucune erreur', false, S.erreur); }
else {
  const j = JSON.stringify;
  verifie('sans réseau : pas d icône', S.cacheHorsLigne === true);
  verifie('voix pas activée (aujourd hui) : pas d icône, rien ne change à l écran', S.cachePasActivee === true && S.etatLu >= 1, j([S.cachePasActivee, S.etatLu]));
  verifie('l état n est pas relu à chaque affichage (fluidité)', S.pasRelu === true);
  verifie('voix activée : l icône « Appeler Charly » apparaît', S.visible === true);
  verifie('… en haut à droite', S.enHautADroite === true);
  verifie('un toucher : la bulle « 📞 Je t’appelle… » redit le geste et dit comment raccrocher (règles 1 et 7)', S.bulleAppel.length === 1 && /^C: 📞 Je t’appelle… Pour raccrocher, touche le bouton rouge en haut\.$/.test(S.bulleAppel[0]), j(S.bulleAppel));
  verifie('le même bouton devient rouge : « Raccrocher » (règle 3)', S.rouge === true);
  verifie('le jeton est demandé au serveur, pas à Google', S.jetonDemande === true);
  verifie('Gemini Live avec le jeton éphémère seul', S.url === 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=auth_tokens%2Fessai', S.url);
  verifie('premier message : le modèle seul (les consignes sont figées dans le jeton)', j(S.setup) === '{"setup":{"model":"models/gemini-live-1"}}', j(S.setup));
  verifie('Charly dit bonjour à voix haute dès que l appel est prêt', S.bonjour.length === 1 && /dis bonjour/.test(S.bonjour[0]), j(S.bonjour));
  verifie('la voix de Charly est jouée', S.joue === 2, S.joue);
  verifie('on peut lui couper la parole : sa voix s arrête', S.coupe === 0, S.coupe);
  verifie('la phrase dite apparaît dans la conversation, comme tapée', S.apresPhrase.some((b) => b === 'U: Ajoute une tâche : payer le loyer vendredi'), j(S.apresPhrase));
  verifie('… et la réponse écrite de Charly aussi', S.apresPhrase.some((b) => /^C: /.test(b) && /loyer/.test(b)), j(S.apresPhrase));
  verifie('la réponse revient à Gemini pour être lue, avec le même identifiant', S.reponseOutil && S.reponseOutil.id === 'f1' && S.reponseOutil.name === 'demander_a_charly' && /loyer/.test(S.reponseOutil.response.reponse), j(S.reponseOutil));
  verifie('… sans balises ni mise en forme', S.reponseOutil && !/<|\*\*/.test(S.reponseOutil.response.reponse), S.reponseOutil && S.reponseOutil.response.reponse);
  verifie('l appel continue après la réponse', S.toujoursEnAppel === true);
  verifie('raccrocher : la connexion est fermée, le micro coupé', S.ferme === true && S.micCoupe === true);
  verifie('POST /voix/fin à la fin de l appel, avec la durée', S.fin.length === 1 && /^POST \/voix\/fin \{"secondes":\d+\}$/.test(S.fin[0]), j(S.fin));
  verifie('la bulle de fin dit la durée et ce qu il reste (règles 4 et 5)', /^C: 📞 Appel terminé \(\d+( min( \d+ s)?| s)\)\. Il te reste 27 minutes d’appel ce mois-ci\.$/.test(S.bulleFin), S.bulleFin);
  verifie('après l appel, l icône redevient bleue', S.bleuApres === true);
  verifie('appli en arrière-plan : raccroché, et la phrase dit quoi faire', /^C: 📞 Appel terminé \(.*\)\. J’ai raccroché parce que l’application est passée en arrière-plan\. Pour me rappeler, touche 📞 en haut\./.test(S.arrierePlan), S.arrierePlan);
  verifie('réseau coupé : raccroché, et la phrase dit quoi faire', /^C: 📞 Appel terminé \(.*\)\. La connexion est coupée, j’ai raccroché\. Vérifie ton réseau, puis touche 📞 en haut pour me rappeler, ou écris-moi\./.test(S.reseau), S.reseau);
  verifie('micro refusé : une phrase dit quoi faire', /^C: Je n’ai pas accès au micro, donc je ne peux pas t’appeler\. Autorise le micro pour TimeCool dans les réglages de ton téléphone, puis touche 📞 en haut\. Tu peux aussi m’écrire ici, en bas\.$/.test(S.micro), S.micro);
  verifie('micro refusé : aucun jeton demandé, aucune minute comptée', S.microSansJeton === true);
  verifie('30 minutes finies : la phrase claire du serveur', /^C: Tu as utilisé tes 30 minutes d’appel de ce mois-ci\. L’écrit reste illimité\./.test(S.mois), S.mois);
  verifie('… l icône disparaît, l écrit reste', S.moisCache === true);
  verifie('fin du mois proche : Charly prévient avant de raccrocher', S.prevenuMois.length === 2 && /minutes d’appel du mois sont presque finies/.test(S.prevenuMois[1]) && S.encoreAvant === true, j([S.prevenuMois, S.encoreAvant]));
  verifie('… puis raccroche seul, et le dit', S.raccrocheSeul === true && /Tes minutes d’appel du mois sont finies, j’ai raccroché\. Tu peux continuer à m’écrire ici, en bas\./.test(S.finMois), S.finMois);
  verifie('à 5 minutes : Charly annonce qu il raccroche', S.prevenu5.length === 2 && /On arrive à 5 minutes, je raccroche dans 15 secondes\. Tu peux me rappeler\./.test(S.prevenu5[1]), j(S.prevenu5));
  verifie('… puis raccroche, et la bulle le dit', S.fin5Seul === true && /^C: 📞 Appel terminé \(4 min 59 s\)\. On est arrivés à 5 minutes, j’ai raccroché\. Pour continuer, touche 📞 en haut, ou écris-moi\./.test(S.fin5), S.fin5);
  verifie('le micro part en PCM 16 bits, petit-boutiste', S.pcm === 'AAD/fwCAAEA=', S.pcm);
  verifie('… ramené à 16 kHz', S.pcm48 === 3200, S.pcm48);
  verifie('rien n est gardé sur le téléphone (ni son, ni transcription)', Array.isArray(S.stockage) && S.stockage.length === 0, j(S.stockage));
}
console.log(ko ? ko + ' anomalie(s) : ' + ok + ' vérifications' : 'OK : ' + ok + ' vérifications');
process.exit(ko ? 1 : 0);
