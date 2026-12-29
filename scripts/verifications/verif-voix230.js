// Mission 230 (Charles, 28/12) : l'appel vocal, un seul Charly ; ce que l'utilisateur a dit s'écrit tel quel dans sa bulle.
// Mission 233 (29/12) : son net (0,3 s d'avance, morceaux collés), micro muet pendant que la voix joue.
// Mission 235 (29/12) : le combiné comme chez Muse. La voix de Google parle avec ses mots ; pour l'agenda et les actions, elle
// passe par le vrai Charly (outil), dont la carte s'affiche ; elle en dit l'essentiel ; ce qu'elle dit s'écrit dans une bulle.
// Une seule voix : plus de synthèse du téléphone. Voix coupée après une réponse : raccroché, code V6, la réponse reste écrite.
// « Le rendez-vous que tu viens de créer » : le dernier noté, avec « Voir dans mon agenda ».
// Dans Chrome, hors ligne : l'API et Gemini Live (WebSocket) sont joués par la suite.
// Usage : node verif-voix230.js <index.html>   (TC_CHROME)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };

console.log('-- Le code --');
const bloc = (page.match(/MISSION 221 \(Charles, 27\/12\)[\s\S]*?\nfunction renderCharlyChat\(\) \{\n/) || [''])[0];
verifie('le bloc de la mission 235 est là', /MISSION 235 \(Charles, 29\/12\) : le combiné fonctionne comme chez Muse/.test(bloc) && /function tcVoixFinTour235\(/.test(bloc));
verifie('mission 235 : une seule voix : plus aucune synthèse du téléphone dans l appel', !/speechSynthesis|SpeechSynthesisUtterance|tcVoixParler230|tcVoixSecours233|syntheseDispo/.test(bloc));
verifie('mission 235 : toute la voix de Google est jouée (c est la voix de Charly)', /parts\.forEach\(function \(p\) \{ if \(p && p\.inlineData && typeof p\.inlineData\.data === 'string'\) \{ appel\.recus\+\+;/.test(bloc) && !/const jouer = /.test(bloc));
verifie('mission 235 : ce que la voix dit (transcription de sortie) est gardé pour la bulle', /if \(sc\.outputTranscription && typeof sc\.outputTranscription\.text === 'string'\) appel\.ditGemini \+= sc\.outputTranscription\.text;/.test(bloc));
verifie('la phrase envoyée à Charly est celle entendue (transcription), celle de Gemini seulement à défaut', /const phrase = appel\.entendu\.trim\(\) \|\| \(attente && attente\.entendu\) \|\| \(recent \? '' : dite\);/.test(bloc));
verifie('ce que Charly renvoie vient des bulles telles qu elles s affichent', /\.map\(tcVoixTexteBulle230\)/.test(bloc) && /renderChatMessage\(tcVue134\(m\)\)/.test(bloc));
verifie('mission 235 : la consigne de la voix : l essentiel, rien d inventé, la question d accord à voix haute', /const TC_VOIX_RESUME_235 = '[^'\n]*l’essentiel[^'\n]*n’ajoute rien qui n’y est pas : aucune date, heure, nom ni « c’est fait » de toi[^'\n]*pose cette question à voix haute\.';/.test(bloc) && /Une proposition n’est pas encore faite : dis ce que Charly propose et demande si c’est bon ; dis « c’est noté » seulement si sa réponse le dit\./.test(bloc));
verifie('mission 235 : code V6, la voix coupée', /voix_coupee: 'V6' \};/.test(bloc) && /const TC_VOIX_COUPEE_MS_235 = 10000;/.test(bloc));
verifie('le chemin du son est envoyé au serveur', /corps\.sortie = appel\.sortie;/.test(bloc));
verifie('pas de lookbehind', bloc.indexOf('(?<') < 0 && page.indexOf('function tcEntreeDernierRdv235') > -1 && (page.match(/function tcEntreeDernierRdv235[\s\S]*?\n\}\n/) || ['(?<'])[0].indexOf('(?<') < 0);
verifie('mission 233 : 0,3 s d avance au début d une réponse', /const TC_VOIX_AVANCE_S_233 = 0\.3;/.test(bloc) && /ctx\.currentTime \+ TC_VOIX_AVANCE_S_233/.test(bloc));
verifie('mission 232 : l annonce de fin dit la vraie durée (5 minutes, ou 15 pour l administrateur)', /const minutes = tcVoixMinutes221\(Math\.round\(duree \/ 60\)\);/.test(bloc) && /'On arrive à ' \+ minutes \+ ', je raccroche dans 15 secondes\. Tu peux me rappeler\.'/.test(bloc) && /limite: 'On est arrivés à ' \+ tcVoixMinutes221\(Math\.round\(\(appel\.duree \|\| 300\) \/ 60\)\)/.test(bloc));
verifie('mission 232 : pas de « Il te reste … minutes » pour l administrateur', /if \(etat && etat\.active && !etat\.illimite\)/.test(bloc) && /const mois = duree < 300 && !appel\.illimite;/.test(bloc));
verifie('mission 235 : « le rendez-vous que tu viens de créer » passe avant le reste', /tcEntreeEcrans234\(texteTape\)\) return;[^\n]*\n  if \(typeof tcEntreeDernierRdv235 === 'function' && tcEntreeDernierRdv235\(texteTape\)\) return;/.test(page));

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
    var appels = [];
    var etat = { ok: true, active: true, appel_possible: true, secondes_restantes_mois: 1800, minutes_restantes_mois: 30, secondes_max_appel: 300 };
    window.fetch = function (url, opt) {
      var u = String(url), m = (opt && opt.method) || 'GET';
      var rep = function (code, corps) { return Promise.resolve(new Response(JSON.stringify(corps), { status: code, headers: { 'Content-Type': 'application/json' } })); };
      if (/\\/voix\\/etat$/.test(u)) { appels.push('GET /voix/etat'); return rep(200, etat); }
      if (/\\/voix\\/jeton$/.test(u)) { appels.push('POST /voix/jeton'); return rep(200, { ok: true, active: true, jeton: 'auth_tokens/essai', modele: 'models/gemini-live-1', secondes_max_appel: 300, secondes_restantes_mois: 1500, minutes_restantes_mois: 25 }); }
      if (/\\/voix\\/fin$/.test(u)) { appels.push('POST /voix/fin ' + (opt && opt.body)); return rep(200, etat); }
      return Promise.reject(new Error('hors ligne'));
    };
    var son = function (n) { return { inlineData: { mimeType: 'audio/pcm;rate=24000', data: btoa(String.fromCharCode.apply(null, new Uint8Array(n))) } }; };
    window.__ws = [];
    function FauxWS(url) { this.url = url; this.readyState = 0; this.envoyes = []; var moi = this; window.__ws.push(this); setTimeout(function () { moi.readyState = 1; if (moi.onopen) moi.onopen(); }, 10); }
    FauxWS.prototype.send = function (d) {
      var o = JSON.parse(d); this.envoyes.push(o); var moi = this;
      if (window.__geminiMuet) return;
      // Le faux Gemini : il dit ce qu'on lui demande de dire (le bonjour) ; après une réponse de Charly, il en dit l'essentiel.
      if (o.clientContent) {
        var t = o.clientContent.turns[0].parts[0].text, dit = (t.match(/« ([^»]*) »/) || ['', t])[1];
        setTimeout(function () { moi.recevoir({ serverContent: { outputTranscription: { text: dit } } }); moi.recevoir({ serverContent: { modelTurn: { parts: [son(4800)] }, turnComplete: true } }); }, 30);
      }
      if (o.toolResponse && o.toolResponse.functionResponses[0].scheduling !== 'SILENT') {
        setTimeout(function () { moi.recevoir({ serverContent: { outputTranscription: { text: window.__resume || 'C’est noté.' } } }); moi.recevoir({ serverContent: { modelTurn: { parts: [son(4800)] }, turnComplete: true } }); }, 30);
      }
    };
    FauxWS.prototype.close = function () { if (this.readyState === 3) return; this.readyState = 3; if (this.onclose) this.onclose({}); };
    FauxWS.prototype.recevoir = function (o) { if (this.onmessage) this.onmessage({ data: JSON.stringify(o) }); };
    window.WebSocket = FauxWS;
    var VraiAC = window.AudioContext;
    window.AudioContext = function () { var c = new VraiAC(); var t0 = performance.now(); Object.defineProperty(c, 'currentTime', { get: function () { return (performance.now() - t0) / 1000; } }); return c; };
    HTMLMediaElement.prototype.play = function () { var moi = this; setTimeout(function () { if (moi.onended) moi.onended(); }, 50); return Promise.resolve(); };
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true });
    navigator.mediaDevices.getUserMedia = async function () { var cx = new VraiAC(); var d = cx.createMediaStreamDestination(); var o = cx.createOscillator(); o.connect(d); o.start(); return d.stream; };
    // Le micro du test (en temps accéléré, Chrome ne fait pas tourner le sien).
    setInterval(function () {
      var ap = _tcVoix221;
      if (!ap || !ap.micro228 || !ap.micro228.traitement || typeof ap.micro228.traitement.onaudioprocess !== 'function') return;
      var ech = new Float32Array(1024); for (var i = 0; i < ech.length; i++) ech[i] = 0.2 * Math.sin(i / 8);
      ap.micro228.traitement.onaudioprocess({ inputBuffer: { getChannelData: function () { return ech; } } });
    }, 100);
    // La synthèse du téléphone : elle note tout ce qu'on lui ferait dire (elle ne doit plus jamais servir).
    window.__dits = [];
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: function () { return [{ name: 'Google français', lang: 'fr-FR' }]; }, cancel: function () {}, speak: function (u) { window.__dits.push(u.text); } }, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    userAccount = { firstname: 'Charles', lastname: 'Essai', reference: 'REFTEST' };
    tcCharlyPret = function () { return true; };
    hideAuthFlow(); navigate('assistant'); await attendre(800);
    await tcVoixMajIcone221(true);
    var btn = document.getElementById('tcVoixBtn221');
    var bulles = function () { return charlyIA.history.map(function (m) { return (m.role === 'user' ? 'U: ' : 'C: ') + (typeof m.content === 'string' ? m.content : ''); }); };
    var ws = function () { return window.__ws[window.__ws.length - 1]; };
    var lu = function (n0) { return tcVoixPourLaVoix230(charlyIA.history.slice(n0).filter(function (m) { return m.role === 'assistant' && !m._app; }).map(tcVoixTexteBulle230).filter(Boolean).join('\\n')).replace(/\\s+/g, ' ').trim(); };
    var envois = function (cle) { return ws().envoyes.filter(function (e) { return e[cle]; }); };
    var txt = function (e) { return e.clientContent.turns[0].parts[0].text; };
    var gem = function () { return _tcVoix221 ? (_tcVoix221.recusGemini || 0) : -1; };
    var reponseOutil = function (id) { return envois('toolResponse').map(function (e) { return e.toolResponse.functionResponses[0]; }).filter(function (x) { return x.id === id; })[0] || null; };
    // 1. Un toucher : le bonjour s'écrit une fois, et la voix de Google le dit mot pour mot (sa transcription ne refait pas de bulle).
    btn.click(); await attendre(1500);
    var n0 = charlyIA.history.length;
    ws().recevoir({ setupComplete: {} }); await attendre(1200);
    R.accueilBulle = bulles().slice(n0);
    R.accueilDemande = envois('clientContent').map(txt);
    R.accueilJoue = gem() > 0;
    // 1 bis. Une réponse commence avec 0,3 s d'avance, puis les morceaux se suivent sans trou.
    await attendre(1500);
    var c0 = _tcVoix221.ctxSortie.currentTime;
    ws().recevoir({ serverContent: { modelTurn: { parts: [son(4800)] } } }); await attendre(50);
    R.avance = _tcVoix221.suite - c0 - 0.1;
    var s1 = _tcVoix221.suite; ws().recevoir({ serverContent: { modelTurn: { parts: [son(4800)] } } }); await attendre(50);
    R.suiteCollee = Math.abs(_tcVoix221.suite - s1 - 0.1) < 0.001;
    ws().recevoir({ serverContent: { turnComplete: true } });
    // 2. Une politesse : la voix répond seule, avec ses mots ; la bulle bleue dit la phrase entendue, la bulle de Charly ce que la voix a dit.
    await attendre(1500);
    var n2 = charlyIA.history.length, g2 = gem(), t2 = envois('toolResponse').length;
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Et là, tu m’entends' } } });
    ws().recevoir({ serverContent: { inputTranscription: { text: ' ou pas ?' } } });
    ws().recevoir({ serverContent: { outputTranscription: { text: 'Oui, je t’entends ! ' } } });
    ws().recevoir({ serverContent: { modelTurn: { parts: [son(4800)] }, outputTranscription: { text: 'Que puis-je faire pour toi ?' } } });
    ws().recevoir({ serverContent: { turnComplete: true } });
    await attendre(1500);
    R.bulles2 = bulles().slice(n2); R.joue2 = gem() > g2; R.pasOutil2 = envois('toolResponse').length === t2;
    // 3. Pendant que la voix joue, le micro n'envoie rien ; il reprend après.
    await attendre(1500);
    ws().recevoir({ serverContent: { modelTurn: { parts: [son(72000)] } } });   // 1,5 s de voix
    await attendre(150);
    var nm = envois('realtimeInput').length;
    await attendre(500);
    R.micTaitPendant = envois('realtimeInput').length === nm;
    await attendre(3000);
    R.micReprend = envois('realtimeInput').length > nm;
    ws().recevoir({ serverContent: { turnComplete: true } });
    await attendre(800);
    // 4. Une action : la voix dit « je regarde », appelle l'outil avec SA version ; la phrase entendue part au vrai Charly ;
    //    sa réponse s'affiche ; la voix en dit l'essentiel ; ce qu'elle a dit s'écrit sous la réponse.
    var n4 = charlyIA.history.length, g4 = gem();
    window.__resume = 'C’est noté pour vendredi.';
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Ajoute une tâche : ' } } });
    ws().recevoir({ serverContent: { inputTranscription: { text: 'payer le loyer vendredi' } } });
    ws().recevoir({ serverContent: { outputTranscription: { text: 'Je regarde.' } } });
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f1', name: 'demander_a_charly', args: { phrase: 'ajouter tache loyer' } }] } });
    ws().recevoir({ serverContent: { turnComplete: true } });
    for (var k4 = 0; k4 < 60 && !reponseOutil('f1'); k4++) await attendre(250);
    // 4 bis. Google redemande l'outil pour la même phrase, juste après la réponse (vu avec le vrai Google) : la même réponse, rien de refait, et la voix parle.
    await attendre(1500);
    R.bulles4 = bulles().slice(n4); R.outil4 = reponseOutil('f1'); R.lu4 = lu(n4); R.joue4 = gem() > g4;
    var n4b = charlyIA.history.length, g4b = gem();
    window.__resume = 'C’est noté pour vendredi.';
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f1b', name: 'demander_a_charly', args: { phrase: 'ajouter tache loyer' } }] } });
    await attendre(3000);
    R.outil4b = reponseOutil('f1b'); R.bulles4b = bulles().slice(n4b); R.joue4b = gem() > g4b;
    // 5. La fin du tour arrive avant l'appel d'outil : une seule bulle bleue, la phrase entendue.
    var n5 = charlyIA.history.length;
    window.__resume = 'Demain, tu as deux rendez-vous.';
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Qu’est-ce que j’ai demain ?' } } });
    ws().recevoir({ serverContent: { turnComplete: true } });
    await attendre(100);
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f2', name: 'demander_a_charly', args: { phrase: 'demain' } }] } });
    await attendre(7000);
    R.bulles5 = bulles().slice(n5); R.outil5 = reponseOutil('f2');
    // 6. Un secret dit à voix haute : jamais écrit en clair ; ce que la voix dirait d'un secret est masqué aussi.
    var n6 = charlyIA.history.length;
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Mon mot de passe Netflix c’est Soleil2026!' } } });
    ws().recevoir({ serverContent: { outputTranscription: { text: 'Ton mot de passe est Soleil2026!' } } });
    ws().recevoir({ serverContent: { modelTurn: { parts: [son(4800)] }, turnComplete: true } });
    await attendre(5000);
    R.secretEnClair = JSON.stringify(charlyIA.history.slice(n6)).indexOf('Soleil2026') > -1;
    R.bulles6 = bulles().slice(n6);
    // 7. Un rendez-vous dit, puis « oui » dit à voix haute : le oui passe par le même chemin que le bouton de la carte.
    var nEv = (events || []).length;
    window.__resume = 'Je le note demain à 8h ?';
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Note sport demain à 8h' } } });
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f3', name: 'demander_a_charly', args: { phrase: 'note sport demain à 8h' } }] } });
    await attendre(7000);
    var evAvantOui = (events || []).length;
    window.__resume = 'C’est noté, demain à 8h.';
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Oui' } } });
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f4', name: 'demander_a_charly', args: { phrase: 'oui' } }] } });
    await attendre(7000);
    R.pasAvantOui = evAvantOui === nEv;
    R.creeApresOui = (events || []).filter(function (e) { return e && /sport/i.test(e.title || ''); }).length === 1;
    R.outil7 = reponseOutil('f4');
    // 8. « Le rendez-vous que tu viens de créer ? », dit : le dernier noté, avec « Voir dans mon agenda ».
    var n8 = charlyIA.history.length;
    window.__resume = 'Le voici, demain à 8h.';
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Tu peux me faire voir en fait où se trouve le rendez-vous que tu viens de créer ?' } } });
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f5', name: 'demander_a_charly', args: { phrase: 'montre le rendez-vous créé' } }] } });
    await attendre(7000);
    R.bulles8 = bulles().slice(n8);
    var corps = document.getElementById('charlyChatBody');
    R.boutonVoir = !!(corps && Array.prototype.some.call(corps.querySelectorAll('.tc-voir-agenda'), function (b) { var m = charlyIA.history.filter(function (x) { return x._rdv235; }).pop(); return m && Array.isArray(m._voir) && b.getAttribute('data-voir') === JSON.stringify(m._voir); }));
    // 9. La voix de Google ne revient pas après une réponse de Charly : au bout de 10 s, raccroché, code V6 ; la réponse reste écrite.
    window.__geminiMuet = true;
    var n9 = charlyIA.history.length;
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Qu’est-ce que j’ai vendredi ?' } } });
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f6', name: 'demander_a_charly', args: { phrase: 'vendredi' } }] } });
    await attendre(9000);
    R.encoreEnAppel9 = !!_tcVoix221;
    await attendre(6000);
    R.raccroche9 = !_tcVoix221;
    R.bulles9 = bulles().slice(n9);
    R.fin9 = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).pop();
    window.__geminiMuet = false;
    R.aucuneSynthese = window.__dits.length === 0;
    // 10. Un appel normal : le serveur apprend que la voix de Google a servi (contexte de son).
    btn.click(); await attendre(1500);
    ws().recevoir({ setupComplete: {} }); await attendre(1200);
    btn.click(); await attendre(500);
    R.fin10 = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).pop();
    // 11. Google refuse : quota épuisé. Code V5, rien compté.
    btn.click(); await attendre(1500);
    ws().readyState = 3; ws().onclose({ code: 1011, reason: 'You exceeded your current quota, please check your plan and billing details.' });
    await attendre(500);
    R.quota = bulles().pop();
    R.quotaFin = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).pop();
    // 12. La règle de lecture : sans emojis ni symboles, chaque ligne devient une phrase.
    R.regle = tcVoixPourLaVoix230('📅 Demain :\\n• 10h : Dentiste ✅\\n→ Voir **le détail**');
    // 13. Écrit, sans rendez-vous noté dans la conversation : Charly le dit, et dit comment voir les prochains.
    charlyIA.history.forEach(function (m) { delete m._voir; });
    var n13 = charlyIA.history.length;
    tcEntreeDernierRdv235('Tu peux me faire voir en fait où se trouve le rendez-vous que tu viens de créer ?');
    R.bulles13 = bulles().slice(n13);
  } catch (e) { R.erreur = String(e && e.stack || e); }
  var pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(R); document.body.appendChild(pre);
}, 1200); });</script>`;
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-235-'));
fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('</body>', () => js + '</body>'));
const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'pr'), '--window-size=390,844', '--virtual-time-budget=180000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')], { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28 });
try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
let S = null;
try { S = m ? JSON.parse(m[1].replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { S = null; }
if (!S) { verifie('la page a rejoué les parcours', false, (r.stdout || '').slice(-300) + (r.stderr || '').slice(-300)); }
else if (S.erreur) { verifie('aucune erreur', false, S.erreur); }
else {
  const j = JSON.stringify;
  const ACC = 'Bonjour, c’est Charly. Je t’écoute.';
  const RESUME = /^Voici la réponse de Charly, déjà affichée à l’écran\. Dis-en seulement l’essentiel/;
  verifie('le bonjour s écrit une seule fois dans la conversation', j(S.accueilBulle) === j(['C: ' + ACC]), j(S.accueilBulle));
  verifie('la voix de Google dit le bonjour, mot pour mot (consigne exacte), et il est joué', S.accueilDemande.length === 1 && S.accueilDemande[0].indexOf('« ' + ACC + ' »') > -1 && S.accueilJoue === true, j(S.accueilDemande));
  verifie('mission 233 : son net : une réponse commence avec 0,3 s d avance', Math.abs(S.avance - 0.3) < 0.06, S.avance);
  verifie('mission 233 : … puis les morceaux se suivent sans trou', S.suiteCollee === true);
  verifie('mission 235 : une politesse : la voix répond seule, avec ses mots, et elle est jouée', S.joue2 === true && S.pasOutil2 === true);
  verifie('mission 235 : … la bulle bleue dit la phrase entendue, mot pour mot, puis la bulle de Charly ce que la voix a dit', j(S.bulles2) === j(['U: Et là, tu m’entends ou pas ?', 'C: Oui, je t’entends ! Que puis-je faire pour toi ?']), j(S.bulles2));
  verifie('pendant que la voix joue, le micro n envoie rien (Charly ne s entend pas lui-même)', S.micTaitPendant === true);
  verifie('… et il reprend dès qu elle a fini', S.micReprend === true);
  verifie('une action : la bulle bleue dit la phrase entendue, mot pour mot (pas la version de Gemini), une seule fois', S.bulles4[0] === 'U: Ajoute une tâche : payer le loyer vendredi' && S.bulles4.filter((b) => /^U: /.test(b)).length === 1, j(S.bulles4));
  verifie('… la réponse vient du vrai Charly (sa bulle sur le loyer)', S.bulles4.some((b) => /^C: /.test(b) && /loyer/i.test(b)), j(S.bulles4));
  verifie('mission 235 : … la voix reçoit la réponse de Charly et la consigne d en dire l essentiel', S.outil4 && S.outil4.scheduling === 'INTERRUPT' && S.outil4.response.reponse.replace(/\s+/g, ' ').trim() === S.lu4 && RESUME.test(S.outil4.response.consigne), j([S.outil4, S.lu4]));
  verifie('mission 235 : … sa voix le dit, et ce qu elle a dit s écrit en dernier, sous la réponse de Charly', S.joue4 === true && S.bulles4[S.bulles4.length - 1] === 'C: Je regarde. C’est noté pour vendredi.', j(S.bulles4));
  verifie('mission 235 : Google redemande l outil : la même réponse de Charly, sans repasser par lui, et la voix la dit', S.outil4b && S.outil4 && S.outil4b.response.reponse === S.outil4.response.reponse && S.outil4b.scheduling === 'INTERRUPT' && !S.bulles4b.some((b) => /^U: |loyer/i.test(b)) && S.joue4b === true, j([S.outil4b, S.bulles4b]));
  verifie('mission 235 l appel d outil : une seule bulle bleue, la phrase entendue', S.bulles5.filter((b) => /^U: /.test(b)).length === 1 && S.bulles5[0] === 'U: Qu’est-ce que j’ai demain ?' && S.outil5 && S.outil5.response.reponse.length > 0, j(S.bulles5));
  verifie('mission 235 : … et la bulle de la voix vient en dernier', S.bulles5[S.bulles5.length - 1] === 'C: Demain, tu as deux rendez-vous.', j(S.bulles5));
  verifie('mission 235 : un mot de passe dit à voix haute n est jamais écrit en clair (ni le sien, ni ce que la voix dit)', S.secretEnClair === false && S.bulles6.length >= 2, j(S.bulles6));
  verifie('mission 235 : un rendez-vous dit : rien n est créé avant le oui', S.pasAvantOui === true);
  verifie('mission 235 : … le oui dit à voix haute passe par le chemin de Charly : le rendez-vous est créé, une fois', S.creeApresOui === true && S.outil7 && S.outil7.response.reponse.length > 0, j(S.outil7));
  verifie('« le rendez-vous que tu viens de créer » (dit) : le dernier noté, son jour, son heure, son titre', S.bulles8.some((b) => /^C: Voici le dernier rendez-vous que j’ai noté : « Sport », .* à 8h\. Pour l’ouvrir dans ton agenda, touche « Voir dans mon agenda »\.$/.test(b)) && !S.bulles8.some((b) => /libre/.test(b)), j(S.bulles8));
  verifie('… avec le bouton « Voir dans mon agenda » de ce rendez-vous', S.boutonVoir === true);
  verifie('mission 235 : la voix ne revient pas : l appel attend 10 s', S.encoreEnAppel9 === true);
  verifie('mission 235 : … puis raccroche ; la réponse de Charly reste écrite, la bulle dit quoi faire (code V6)', S.raccroche9 === true && S.bulles9.some((b) => /^C: (?!📞)/.test(b)) && /^C: 📞 Appel terminé \(.*\)\. Ma voix s’est coupée, j’ai raccroché\. Ma réponse est écrite juste au-dessus\. Pour me rappeler, touche 📞 en haut, ou écris-moi ici, en bas\. \(code V6\)/.test(S.bulles9[S.bulles9.length - 1]), j(S.bulles9));
  verifie('… le serveur apprend que c est une panne (V6)', /"echec":"V6"/.test(S.fin9 || ''), S.fin9);
  verifie('mission 235 : la synthèse du téléphone n a jamais parlé pendant tous ces appels', S.aucuneSynthese === true);
  verifie('fin d appel : le serveur apprend que la voix de Google a servi (contexte)', /"sortie":"contexte"/.test(S.fin10 || ''), S.fin10);
  verifie('quota de Google épuisé : la bulle le dit, avec le code V5', /^C: 📞 Appel terminé \(0 s\)\. Le service de voix de Google est complet pour le moment, j’ai raccroché\. Tu peux m’écrire ici, en bas\. \(code V5\)/.test(S.quota || ''), S.quota);
  verifie('… et rien n est compté', /"echec":"V5"/.test(S.quotaFin || ''), S.quotaFin);
  verifie('règle de lecture : sans emojis ni symboles, une ligne = une phrase', S.regle === 'Demain : 10h : Dentiste. Voir le détail.', S.regle);
  verifie('écrit, aucun rendez-vous noté : Charly le dit, et dit comment voir les prochains', j(S.bulles13) === j(['U: Tu peux me faire voir en fait où se trouve le rendez-vous que tu viens de créer ?', 'C: Je n’ai noté aucun rendez-vous dans cette conversation. Pour voir tes prochains rendez-vous, dis-moi « fais-moi voir mon agenda ».']), j(S.bulles13));
}
console.log(ko ? ko + ' anomalie(s) : ' + ok + ' vérifications' : 'OK : ' + ok + ' vérifications');
process.exit(ko ? 1 : 0);
