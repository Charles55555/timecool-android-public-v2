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
// Mission 227 (Charles, 28/12) : le combiné est toujours là. Mission 238 (Charles, 02/01) : dans l'en-tête, entre le titre et
// « Voir la démonstration » ; rouge au repos, vert pendant l'appel (combiné tourné) ; plus rien ne flotte sur la conversation.
verifie('mission 227 : le combiné est visible au départ', /<button id="tcVoixBtn221"[^>]*style="display:flex;/.test(page));
verifie('mission 238 : plus de ligne du combiné au-dessus de la conversation', page.indexOf('tcCombineZone227') < 0 && page.indexOf('tcCombineMot227') < 0);
verifie('mission 238 : le combiné est dans l en-tête, entre le titre et « Voir la démonstration »', /<div class="conv-info"><div class="conv-name">Charly IA<\/div>[^\n]*\n    <!-- Mission 238[\s\S]{0,700}?-->\n    <button id="tcVoixBtn221"[^>]*background:var\(--g-red\); color:white;[^>]*>[\s\S]{0,900}?<\/button>\n    <!-- Mission 173/.test(page));
verifie('mission 238 : un seul combiné sur l écran', (page.match(/id="tcVoixBtn221"/g) || []).length === 1);
verifie('mission 227 : un dessin à nous, aucune image', /<svg id="tcCombineDessin227" viewBox="0 0 24 24"[^>]*><path fill="currentColor" d="M7\.5 3\.5L5 4\.5C/.test(page) && !/<img[^>]*tcCombine/.test(page));
verifie('mission 227 : pas de « bientôt » dans la phrase', /const TC_VOIX_PAS_OUVERT_227 = '[^'\n]*'/.test(bloc) && !/bient[oô]t/i.test((bloc.match(/const TC_VOIX_PAS_OUVERT_227 = '[^'\n]*'/) || [''])[0]));
verifie('renderCharlyChat demande l état de la voix', /tcMajColonneConversation\(\);   \/\/ mission 114\n  if \(typeof tcVoixMajIcone221 === 'function'\) tcVoixMajIcone221\(\);[^\n]*\n  const body = document\.getElementById\('charlyChatBody'\);/.test((page.match(/\nfunction renderCharlyChat\(\) \{[\s\S]*?\n\}\n/) || [''])[0]));
verifie('l outil passe par charlySendMessage, comme une phrase tapée', /async function tcVoixDemander221[\s\S]{0,400}inp\.value = phrase;[\s\S]{0,80}await charlySendMessage\(\)/.test(bloc));
verifie('aucune règle en double : pas de création de rendez-vous dans le bloc', !/events\.push|saveEvents\(|tcCreerRdv|addEvent\(/.test(bloc));
verifie('rien n est enregistré par l appel (ni localStorage, ni envoi au serveur du son)', !/localStorage|sessionStorage|indexedDB/.test(bloc) && (bloc.match(/tcAppel\(/g) || []).length === 3);
verifie('la clé de Google n apparaît jamais dans la page', !/AIza[0-9A-Za-z_\-]{20,}/.test(page));
verifie('pas de lookbehind', bloc.indexOf('(?<') < 0);
verifie('mission 229 : le micro est branché et vérifié avant le jeton (rien n est compté si ça casse)', /await tcVoixBrancherMicro229\(appel\)[\s\S]{0,300}tcAppel\('POST', '\/voix\/jeton'/.test(bloc));
verifie('missions 229, 230 et 235 : onze codes de panne', /const TC_VOIX_CODES_229 = \{ micro: 'M1', micro_ouvert: 'M2', son_bloque: 'M3', micro_muet: 'M4', micro_silence: 'M5', service_lent: 'V1', muet: 'V2', son: 'V3', service_coupe: 'V4', quota: 'V5', voix_coupee: 'V6' \};/.test(bloc));
verifie('missions 228 et 229 : un seul contexte de son, au débit natif, ouvert après le micro', (bloc.match(/new AC\(/g) || []).length === 1 && bloc.indexOf('sampleRate: 16000') < 0 && /async function tcVoixToucher221[\s\S]{0,2600}getUserMedia[\s\S]{0,900}await tcVoixContexteVivant229\(appel, AC\)/.test(bloc) && /async function tcVoixContexteVivant229[\s\S]{0,200}ctx = new AC\(\);/.test(bloc));
verifie('mission 228 : les gardes sont posées dès que l appel démarre', /tcVoixSurveiller228\(appel\);/.test(bloc) && /TC_VOIX_PRET_MS_228\)\);\n  ws\.onopen/.test(bloc));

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
    FauxWS.prototype.send = function (d) {
      var o = JSON.parse(d); this.envoyes.push(o); var moi = this;
      if (window.__voixAuto && o.clientContent && /dis bonjour/.test(JSON.stringify(o))) setTimeout(function () { moi.recevoir({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: btoa(String.fromCharCode.apply(null, new Uint8Array(4800))) } }] }, turnComplete: true } }); }, 30);
    };
    FauxWS.prototype.close = function () { if (this.readyState === 3) return; this.readyState = 3; if (this.onclose) this.onclose({}); };
    FauxWS.prototype.recevoir = function (o) { if (this.onmessage) this.onmessage({ data: JSON.stringify(o) }); };
    window.WebSocket = FauxWS;
    // Mission 230 : ici, pas de synthèse du téléphone : la voix de Gemini lit les textes de Charly (le secours). verif-voix230 joue la synthèse.
    Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
    var VraiAC = window.AudioContext;
    window.AudioContext = function () { var c = new VraiAC(); var t0 = performance.now(); Object.defineProperty(c, 'currentTime', { get: function () { return window.__ctxFige ? 0 : (performance.now() - t0) / 1000; } }); return c; };
    window.__lectures = 0;
    var vraiPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (/^blob:/.test(this.src || '')) window.__lectures++; var moi = this; setTimeout(function () { if (moi.onended) moi.onended(); }, 50); return Promise.resolve(); };
    void vraiPlay;
    // Mission 228 : le micro du test (en temps accéléré, Chrome ne fait pas tourner le sien) : un son, ou le silence.
    setInterval(function () {
      var ap = _tcVoix221;
      if (!ap || !ap.micro228 || !ap.micro228.traitement || typeof ap.micro228.traitement.onaudioprocess !== 'function' || window.__sansProcesseur) return;
      var ech = new Float32Array(1024);
      if (!window.__micMuet) for (var i = 0; i < ech.length; i++) ech[i] = 0.2 * Math.sin(i / 8);
      ap.micro228.traitement.onaudioprocess({ inputBuffer: { getChannelData: function () { return ech; } } });
    }, 100);
    window.__micRefuse = false;
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true });
    navigator.mediaDevices.getUserMedia = async function () {
      if (window.__micRefuse) throw new DOMException('refus', 'NotAllowedError');
      var cx = new AudioContext(), dst = cx.createMediaStreamDestination();
      if (!window.__micMuet) { var osc = cx.createOscillator(); osc.connect(dst); osc.start(); }
      return dst.stream;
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
    R.vuHorsLigne = vu();
    // Mission 237 : plus de ligne « ⋯ Plus » ; le combiné est juste sous l'en-tête, à droite, sous le bouton ⋯.
    // Mission 238 : dans l'en-tête, entre le titre et « Voir la démonstration ».
    var info = document.querySelector('#page-assistant .conv-info').getBoundingClientRect(), demo = document.getElementById('tcDemoEntete173').getBoundingClientRect(), tete = document.querySelector('#page-assistant .conv-header').getBoundingClientRect(), r0 = btn.getBoundingClientRect();
    R.sousPlus = r0.top >= tete.top && r0.bottom <= tete.bottom && r0.left >= info.right - 1 && r0.right <= demo.left + 1;
    var cb = document.getElementById('charlyChatBody').getBoundingClientRect();
    R.necachePas = r0.bottom <= cb.top + 1;
    R.rondBleu = r0.width >= 36 && r0.width <= 44 && /g-red/.test(btn.style.background) && btn.title === 'Appeler Charly' && !btn.textContent.trim();   // mission 238 : rouge au repos
    var nh = charlyIA.history.length;
    btn.click(); await attendre(1500);
    R.phraseHorsLigne = bulles().slice(nh);
    window.__horsLigne = false;
    await tcVoixMajIcone221(true);
    R.vuPasActivee = vu();
    nh = charlyIA.history.length;
    btn.click(); await attendre(1500);
    R.phrasePasActivee = bulles().slice(nh);
    R.pasDAppel = !_tcVoix221 && appels.indexOf('POST /voix/jeton') < 0 && window.__ws.length === 0;
    R.etatLu = appels.filter(function (a) { return a === 'GET /voix/etat'; }).length;
    renderCharlyChat(); renderCharlyChat();
    R.pasRelu = appels.filter(function (a) { return a === 'GET /voix/etat'; }).length === R.etatLu;
    // 2. Voix activée : l'icône apparaît, bleue, « Appeler Charly ».
    window.__etat = { ok: true, active: true, appel_possible: true, secondes_restantes_mois: 1800, minutes_restantes_mois: 30, secondes_max_appel: 300 };
    await tcVoixMajIcone221(true);
    R.visible = vu() && btn.title === 'Appeler Charly' && btn.getAttribute('aria-pressed') === 'false';
    var r = btn.getBoundingClientRect(); R.enHautADroite = r.top < 260 && r.left > window.innerWidth / 2;

    // 3. Un toucher : l'appel commence.
    var n0 = charlyIA.history.length;
    btn.click(); await attendre(1500);
    R.bulleAppel = bulles().slice(n0);
    R.rouge = btn.title === 'Raccrocher' && btn.getAttribute('aria-pressed') === 'true' && /g-green/.test(btn.style.background);   // mission 238 : vert pendant l'appel
    R.enAppelDit = document.getElementById('tcCombineDessin227').style.transform === 'rotate(135deg)' && btn.getBoundingClientRect().right <= window.innerWidth && btn.getBoundingClientRect().width <= 44;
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
    btn.click(); await attendre(1500);
    R.ferme = w1.readyState === 3;
    R.fin = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); });
    R.bulleFin = derniere();
    R.bleuApres = vu() && btn.title === 'Appeler Charly' && /g-red/.test(btn.style.background) && document.getElementById('tcCombineDessin227').style.transform === '';   // mission 238 : redevient rouge
    R.micCoupe = !_tcVoix221;

    window.__voixAuto = true;   // mission 228 : désormais, le faux Gemini dit bonjour à voix haute
    // 7. Appli en arrière-plan : on raccroche, et on le dit.
    btn.click(); await attendre(1500); ws().recevoir({ setupComplete: {} }); await attendre(50);
    Object.defineProperty(document, 'hidden', { get: function () { return true; }, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await attendre(300);
    Object.defineProperty(document, 'hidden', { get: function () { return false; }, configurable: true });
    R.arrierePlan = derniere();
    // 8. Réseau coupé pendant l'appel.
    btn.click(); await attendre(1500); ws().recevoir({ setupComplete: {} }); await attendre(50);
    ws().readyState = 3; ws().onclose({});
    await attendre(300);
    R.reseau = derniere();
    // 9. Micro refusé : aucun jeton demandé, une phrase dit quoi faire.
    window.__micRefuse = true;
    var nj = appels.filter(function (a) { return a === 'POST /voix/jeton'; }).length;
    btn.click(); await attendre(1500);
    R.micro = derniere();
    R.microSansJeton = appels.filter(function (a) { return a === 'POST /voix/jeton'; }).length === nj && !_tcVoix221;
    window.__micRefuse = false;
    // 10. Fin du mois arrivée : la phrase du serveur ; l'écrit reste.
    window.__jeton = { code: 429, corps: { ok: false, erreur: 'limite_mois', message: 'Tu as utilisé tes 30 minutes d’appel de ce mois-ci. L’écrit reste illimité. Les minutes reviennent le 1er janvier.' } };
    window.__etat = { ok: true, active: true, appel_possible: false, raison: 'limite_mois', message: 'Tu as utilisé tes 30 minutes d’appel de ce mois-ci. L’écrit reste illimité. Les minutes reviennent le 1er janvier.', secondes_restantes_mois: 0, minutes_restantes_mois: 0, secondes_max_appel: 0 };
    btn.click(); await attendre(1500);
    R.mois = derniere();
    R.moisVu = vu() && !document.getElementById('charlyInput').disabled;
    var njm = appels.filter(function (a) { return a === 'POST /voix/jeton'; }).length;
    btn.click(); await attendre(1500);
    R.moisRetouche = derniere();
    R.moisSansJeton = appels.filter(function (a) { return a === 'POST /voix/jeton'; }).length === njm && !_tcVoix221;
    // 11. Moins de 5 minutes restantes : Charly prévient, puis raccroche au bout du temps accordé.
    window.__etat = { ok: true, active: true, appel_possible: true, secondes_restantes_mois: 40, minutes_restantes_mois: 0, secondes_max_appel: 40 };
    await tcVoixMajIcone221(true);
    window.__jeton = { code: 200, corps: { ok: true, active: true, jeton: 'auth_tokens/essai2', modele: 'models/gemini-live-1', secondes_max_appel: 40, secondes_restantes_mois: 0, minutes_restantes_mois: 0 } };
    btn.click(); await attendre(1500); ws().recevoir({ setupComplete: {} });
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
    btn.click(); await attendre(1500); ws().recevoir({ setupComplete: {} });
    var w3 = ws();
    await attendre(290000);
    R.prevenu5 = w3.envoyes.filter(function (e) { return e.clientContent; }).map(function (e) { return e.clientContent.turns[0].parts[0].text; });
    await attendre(12000);
    R.fin5 = derniere();
    R.fin5Seul = !_tcVoix221 && w3.readyState === 3;
    // Mission 228. 14. La voix de Charly n'arrive pas : raccroché au bout de 8 s, et dit ; les secondes sont rendues au serveur.
    window.__voixAuto = false;
    var nf = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).length;
    btn.click(); await attendre(1500); ws().recevoir({ setupComplete: {} });
    await attendre(6000); R.muetAvant = !!_tcVoix221;
    await attendre(3000);
    R.muet = derniere(); R.muetFini = !_tcVoix221 && appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).length === nf + 1;
    window.__voixAuto = true;
    // 15. Le micro n'envoie que du silence : raccroché au bout de 10 s, et dit.
    window.__micMuet = true;
    btn.click(); await attendre(1500); ws().recevoir({ setupComplete: {} });
    await attendre(8000); R.micMuetAvant = !!_tcVoix221;
    await attendre(3000);
    R.micMuet = derniere(); R.micMuetFini = !_tcVoix221;
    window.__micMuet = false;
    // 16. La connexion ne s'ouvre jamais : raccroché au bout de 10 s, et dit.
    btn.click(); await attendre(13000);
    R.jamaisPret = derniere(); R.jamaisPretFini = !_tcVoix221;
    // 17. Un appel normal n'est pas coupé par les gardes.
    btn.click(); await attendre(1500); ws().recevoir({ setupComplete: {} });
    await attendre(15000); R.normalDure = !!_tcVoix221;
    btn.click(); await attendre(1500);
    // Mission 229. 18. Le téléphone bloque le son : le bonjour passe par le lecteur de secours, puis raccroché (M3), rien compté.
    window.__ctxFige = true;
    btn.click(); await attendre(2500);
    var nl = window.__lectures;   // après le déblocage du lecteur (10 ms de silence au toucher)
    R.figeAppel = !!_tcVoix221 && _tcVoix221.sortie === 'lecteur';
    ws().recevoir({ setupComplete: {} });
    await attendre(3000);
    R.figeLu = window.__lectures - nl;
    R.fige = derniere(); R.figeFini = !_tcVoix221;
    R.figeFin = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).pop();
    window.__ctxFige = false;
    // 19. Le processeur du micro ne tourne pas (ni le worklet) : bonjour, puis raccroché (M4), rien compté.
    window.__sansProcesseur = true;
    btn.click(); await attendre(5000);
    R.sansProcAppel = !!_tcVoix221 && !!_tcVoix221.micCode;
    ws().recevoir({ setupComplete: {} });
    await attendre(3000);
    R.sansProc = derniere(); R.sansProcFini = !_tcVoix221;
    R.sansProcFin = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).pop();
    window.__sansProcesseur = false;
    // 20. Un micro qui ne s'ouvre pas (autre erreur que le refus) : M2, sans jeton.
    var vraiGum = navigator.mediaDevices.getUserMedia;
    navigator.mediaDevices.getUserMedia = async function () { throw new DOMException('occupé', 'NotReadableError'); };
    var nj2 = appels.filter(function (a) { return a === 'POST /voix/jeton'; }).length;
    btn.click(); await attendre(1500);
    R.ouvert = derniere(); R.ouvertSansJeton = appels.filter(function (a) { return a === 'POST /voix/jeton'; }).length === nj2;
    navigator.mediaDevices.getUserMedia = vraiGum;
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
  const PAS_OUVERT = 'C: 📞 L’appel à la voix avec moi arrive, mais il n’est pas encore ouvert. Aujourd’hui, touche le micro bleu en bas : tu me dictes ta demande, puis tu l’envoies.';
  verifie('mission 227 : sans réseau, le combiné est là', S.vuHorsLigne === true);
  verifie('mission 238 : dans l en-tête, entre le titre et « Voir la démonstration »', S.sousPlus === true);
  verifie('mission 238 : rond et rouge au repos, combiné blanc, sans mots', S.rondBleu === true);
  verifie('mission 238 : plus rien ne flotte sur la conversation (il ne cache aucune bulle)', S.necachePas === true);
  verifie('mission 227 : sans réseau, un toucher : une phrase simple, aucun faux « c est fait »', S.phraseHorsLigne.length === 1 && S.phraseHorsLigne[0] === PAS_OUVERT, j(S.phraseHorsLigne));
  verifie('mission 227 : voix pas activée (aujourd hui) : le combiné est là', S.vuPasActivee === true && S.etatLu >= 1, j([S.vuPasActivee, S.etatLu]));
  verifie('mission 227 : un toucher : la phrase dit ce qui marche aujourd hui (le micro bleu), sans date', S.phrasePasActivee.length === 1 && S.phrasePasActivee[0] === PAS_OUVERT, j(S.phrasePasActivee));
  verifie('mission 227 : … et aucun appel ne part (ni jeton, ni micro, ni Gemini)', S.pasDAppel === true);
  verifie('l état n est pas relu à chaque affichage (fluidité)', S.pasRelu === true);
  verifie('voix activée : l icône « Appeler Charly » apparaît', S.visible === true);
  verifie('… en haut à droite', S.enHautADroite === true);
  verifie('un toucher : la bulle « 📞 Je t’appelle… » redit le geste et dit comment raccrocher (règles 1 et 7)', S.bulleAppel.length === 1 && /^C: 📞 Je t’appelle… Pour raccrocher, touche le bouton vert en haut\.$/.test(S.bulleAppel[0]), j(S.bulleAppel));
  verifie('le même bouton devient vert : « Raccrocher » (règle 3 ; mission 238)', S.rouge === true);
  verifie('mission 238 : pendant l appel, le combiné tourné (comme avant), sans libellé, dans l écran', S.enAppelDit === true);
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
  verifie('POST /voix/fin à la fin de l appel, avec la durée', S.fin.length === 1 && /^POST \/voix\/fin \{"secondes":\d+,"sortie":"contexte"\}$/.test(S.fin[0]), j(S.fin));
  verifie('la bulle de fin dit la durée et ce qu il reste (règles 4 et 5)', /^C: 📞 Appel terminé \(\d+( min( \d+ s)?| s)\)\. Il te reste 27 minutes d’appel ce mois-ci\.$/.test(S.bulleFin), S.bulleFin);
  verifie('après l appel, l icône redevient bleue', S.bleuApres === true);
  verifie('appli en arrière-plan : raccroché, et la phrase dit quoi faire', /^C: 📞 Appel terminé \(.*\)\. J’ai raccroché parce que l’application est passée en arrière-plan\. Pour me rappeler, touche 📞 en haut\./.test(S.arrierePlan), S.arrierePlan);
  verifie('réseau coupé : raccroché, et la phrase dit quoi faire', /^C: 📞 Appel terminé \(.*\)\. La connexion est coupée, j’ai raccroché\. Vérifie ton réseau, puis touche 📞 en haut pour me rappeler, ou écris-moi\./.test(S.reseau), S.reseau);
  verifie('micro refusé : une phrase dit quoi faire', /^C: Je n’ai pas accès au micro, donc je ne peux pas t’appeler\. Autorise le micro pour TimeCool dans les réglages de ton téléphone, puis touche 📞 en haut\. Tu peux aussi m’écrire ici, en bas\. \(code M1\)$/.test(S.micro), S.micro);
  verifie('micro refusé : aucun jeton demandé, aucune minute comptée', S.microSansJeton === true);
  verifie('30 minutes finies : la phrase claire du serveur', /^C: Tu as utilisé tes 30 minutes d’appel de ce mois-ci\. L’écrit reste illimité\./.test(S.mois), S.mois);
  verifie('mission 227 : … le combiné reste, l écrit aussi', S.moisVu === true);
  verifie('mission 227 : … un nouveau toucher redit la phrase du serveur, sans appel', /^C: 📞 Tu as utilisé tes 30 minutes d’appel de ce mois-ci\. L’écrit reste illimité\.[^\n]* Tu peux m’écrire ici, en bas\.$/.test(S.moisRetouche) && S.moisSansJeton === true, S.moisRetouche);
  verifie('fin du mois proche : Charly prévient avant de raccrocher', S.prevenuMois.length === 2 && /minutes d’appel du mois sont presque finies/.test(S.prevenuMois[1]) && S.encoreAvant === true, j([S.prevenuMois, S.encoreAvant]));
  verifie('… puis raccroche seul, et le dit', S.raccrocheSeul === true && /Tes minutes d’appel du mois sont finies, j’ai raccroché\. Tu peux continuer à m’écrire ici, en bas\./.test(S.finMois), S.finMois);
  verifie('à 5 minutes : Charly annonce qu il raccroche', S.prevenu5.length === 2 && /On arrive à 5 minutes, je raccroche dans 15 secondes\. Tu peux me rappeler\./.test(S.prevenu5[1]), j(S.prevenu5));
  verifie('… puis raccroche, et la bulle le dit', S.fin5Seul === true && /^C: 📞 Appel terminé \(4 min 59 s\)\. On est arrivés à 5 minutes, j’ai raccroché\. Pour continuer, touche 📞 en haut, ou écris-moi\./.test(S.fin5), S.fin5);
  verifie('mission 228 : voix de Charly absente : l appel tient 8 s, puis raccroche', S.muetAvant === true && S.muetFini === true, j([S.muetAvant, S.muetFini]));
  verifie('mission 228 : … et la bulle dit pourquoi et quoi faire', /^C: 📞 Appel terminé \(\d+ s\)\. Ma voix n’arrive pas jusqu’à toi, j’ai raccroché\. Réessaie dans une minute avec 📞 en haut, ou écris-moi ici, en bas\. \(code V2\)/.test(S.muet), S.muet);
  verifie('mission 228 : micro silencieux : raccroché au bout de 10 s, et dit (code M5)', S.micMuetAvant === true && S.micMuetFini === true && /^C: 📞 Appel terminé \(\d+ s\)\. Ton micro ne m’envoie que du silence, j’ai raccroché\. Ferme les autres applis qui utilisent le micro, puis touche 📞 en haut\. Tu peux aussi m’écrire ici, en bas\. \(code M5\) Il te reste 2\d minutes/.test(S.micMuet), S.micMuet);
  verifie('mission 228 : connexion jamais prête : raccroché au bout de 10 s, et dit', S.jamaisPretFini === true && /^C: 📞 Appel terminé \(0 s\)\. L’appel ne marche pas pour le moment\. Réessaie dans une minute, ou écris-moi ici, en bas\. \(code V1\)/.test(S.jamaisPret), S.jamaisPret);
  verifie('mission 228 : un appel normal n est pas coupé par les gardes', S.normalDure === true);
  verifie('mission 229 : son bloqué : l appel continue avec le lecteur de secours', S.figeAppel === true);
  verifie('mission 229 : … le bonjour de Charly est joué avant la coupure', S.figeLu >= 1, S.figeLu);
  verifie('mission 229 : … puis raccroché, la bulle dit quoi faire avec le code M3', S.figeFini === true && /^C: 📞 Appel terminé \(\d+ s\)\. Ton téléphone bloque le son de l’appel, j’ai raccroché\. Touche 📞 en haut pour réessayer, ou écris-moi ici, en bas\. \(code M3\)/.test(S.fige), S.fige);
  verifie('mission 229 : … et le serveur est prévenu que c est une panne (rien compté)', /"echec":"M3"/.test(S.figeFin || ''), S.figeFin);
  verifie('mission 229 : micro sans paquets : le défaut est vu avant le jeton', S.sansProcAppel === true);
  verifie('mission 229 : … bonjour, puis raccroché avec le code M4', S.sansProcFini === true && /^C: 📞 Appel terminé \(\d+ s\)\. Ton micro ne m’envoie aucun son, j’ai raccroché\. Touche 📞 en haut pour réessayer, ou écris-moi ici, en bas\. \(code M4\)/.test(S.sansProc), S.sansProc);
  verifie('mission 229 : … rien compté', /"echec":"M4"/.test(S.sansProcFin || ''), S.sansProcFin);
  verifie('mission 229 : micro qui ne s ouvre pas : code M2, aucun jeton demandé', /^C: Ton micro ne s’ouvre pas, j’ai raccroché\. Ferme les autres applis qui utilisent le micro, puis touche 📞 en haut\. Tu peux aussi m’écrire ici, en bas\. \(code M2\)$/.test(S.ouvert) && S.ouvertSansJeton === true, S.ouvert);
  verifie('le micro part en PCM 16 bits, petit-boutiste', S.pcm === 'AAD/fwCAAEA=', S.pcm);
  verifie('… ramené à 16 kHz', S.pcm48 === 3200, S.pcm48);
  verifie('rien n est gardé sur le téléphone (ni son, ni transcription)', Array.isArray(S.stockage) && S.stockage.length === 0, j(S.stockage));
}
console.log(ko ? ko + ' anomalie(s) : ' + ok + ' vérifications' : 'OK : ' + ok + ' vérifications');
process.exit(ko ? 1 : 0);
