// Mission 230 (Charles, 28/12) : l'appel vocal, un seul Charly. Mission 233 (29/12) : la voix de Google d'abord, la synthèse du
// téléphone en secours si elle n'arrive pas. Ce que Charly dit à voix haute est le texte de ses bulles,
// mot pour mot ; ce que l'utilisateur a dit s'écrit tel quel dans sa bulle ; la voix de Gemini ne répond jamais elle-même.
// Dans Chrome, hors ligne : l'API, Gemini Live (WebSocket) et la synthèse du téléphone sont joués par la suite.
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
verifie('le bloc de la mission 230 est là', /Mission 230 \(Charles, 28\/12/.test(bloc) && /function tcVoixParler230\(/.test(bloc));
verifie('la phrase envoyée à Charly est celle entendue (transcription), celle de Gemini seulement à défaut', /const phrase = appel\.entendu\.trim\(\) \|\| \(recent \? '' : dite\);/.test(bloc));
verifie('la voix de Gemini ne joue que ce qu on lui a demandé de lire', /const jouer = appel\.voixMode === 'gemini' && appel\.lectureAttendue;/.test(bloc));
verifie('ce qui est dit vient des bulles telles qu elles s affichent', /\.map\(tcVoixTexteBulle230\)/.test(bloc) && /renderChatMessage\(tcVue134\(m\)\)/.test(bloc));
verifie('le chemin du son qui a servi est envoyé au serveur', /corps\.sortie = appel\.recusGemini \? appel\.sortie : \(appel\.syntheseOk \? 'synthese' : appel\.sortie\);/.test(bloc));
verifie('pas de lookbehind', bloc.indexOf('(?<') < 0);
verifie('mission 233 : l appel commence avec la voix de Google ; la synthèse est le secours', /appel\.voixMode = 'gemini';   \/\/ mission 233/.test(bloc) && /function tcVoixSecours233\(/.test(bloc) && /const TC_VOIX_SECOURS_MS_233 = 4000;/.test(bloc));
verifie('mission 233 : 0,3 s d avance au début d une réponse', /const TC_VOIX_AVANCE_S_233 = 0\.3;/.test(bloc) && /ctx\.currentTime \+ TC_VOIX_AVANCE_S_233/.test(bloc));
verifie('mission 232 : l annonce de fin dit la vraie durée (5 minutes, ou 15 pour l administrateur)', /const minutes = tcVoixMinutes221\(Math\.round\(duree \/ 60\)\);/.test(bloc) && /'On arrive à ' \+ minutes \+ ', je raccroche dans 15 secondes\. Tu peux me rappeler\.'/.test(bloc) && /limite: 'On est arrivés à ' \+ tcVoixMinutes221\(Math\.round\(\(appel\.duree \|\| 300\) \/ 60\)\)/.test(bloc));
verifie('mission 232 : pas de « Il te reste … minutes » pour l administrateur', /if \(etat && etat\.active && !etat\.illimite\)/.test(bloc) && /const mois = duree < 300 && !appel\.illimite;/.test(bloc));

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
    window.__ws = [];
    function FauxWS(url) { this.url = url; this.readyState = 0; this.envoyes = []; var moi = this; window.__ws.push(this); setTimeout(function () { moi.readyState = 1; if (moi.onopen) moi.onopen(); }, 10); }
    FauxWS.prototype.send = function (d) {
      var o = JSON.parse(d); this.envoyes.push(o); var moi = this;
      // Le faux Gemini lit à voix haute ce qu'on lui demande de lire (le secours).
      var aLire = o.clientContent || (o.toolResponse && o.toolResponse.functionResponses[0].response.reponse);
      if (aLire && !window.__geminiMuet) setTimeout(function () { moi.recevoir({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: btoa(String.fromCharCode.apply(null, new Uint8Array(window.__octetsAudio || 4800))) } }] }, turnComplete: true } }); }, 30);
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
    // La synthèse du téléphone : elle note ce qu'elle dit ; « muette » : elle ne démarre jamais.
    window.__dits = []; window.__syntheseMuette = false; window.__dureeParole = 200;
    var FS = {
      getVoices: function () { return [{ name: 'Google français', lang: 'fr-FR' }, { name: 'Google US English', lang: 'en-US' }]; },
      cancel: function () {},
      speak: function (u) {
        window.__dits.push({ texte: u.text, voix: u.voice && u.voice.name, langue: u.lang });
        if (window.__syntheseMuette) return;
        setTimeout(function () { if (u.onstart) u.onstart({}); setTimeout(function () { if (u.onend) u.onend({}); }, window.__dureeParole); }, 20);
      }
    };
    Object.defineProperty(window, 'speechSynthesis', { value: FS, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    userAccount = { firstname: 'Charles', lastname: 'Essai', reference: 'REFTEST' };
    tcCharlyPret = function () { return true; };
    hideAuthFlow(); navigate('assistant'); await attendre(800);
    await tcVoixMajIcone221(true);
    var btn = document.getElementById('tcVoixBtn221');
    var bulles = function () { return charlyIA.history.map(function (m) { return (m.role === 'user' ? 'U: ' : 'C: ') + (typeof m.content === 'string' ? m.content : ''); }); };
    var ws = function () { return window.__ws[window.__ws.length - 1]; };
    var dits = function (n) { return window.__dits.slice(n).map(function (d) { return d.texte; }).join(' ').replace(/\\s+/g, ' ').trim(); };
    var lu = function (n0) { return tcVoixPourLaVoix230(charlyIA.history.slice(n0).filter(function (m) { return m.role === 'assistant'; }).map(tcVoixTexteBulle230).filter(Boolean).join('\\n')).replace(/\\s+/g, ' ').trim(); };
    var envois = function (cle) { return ws().envoyes.filter(function (e) { return e[cle]; }); };

    var txt = function (e) { return e.clientContent.turns[0].parts[0].text; };
    var gem = function () { return _tcVoix221 ? (_tcVoix221.recusGemini || 0) : -1; };
    var audio = function (n) { return { serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: btoa(String.fromCharCode.apply(null, new Uint8Array(n))) } }] } } }; };
    // 1. Un toucher : le bonjour s'écrit, et la voix de Google le dit mot pour mot ; la synthèse ne sert pas.
    btn.click(); await attendre(1500);
    var n0 = charlyIA.history.length, d0 = window.__dits.length;
    ws().recevoir({ setupComplete: {} }); await attendre(800);
    R.accueilBulle = bulles().slice(n0);
    R.accueilDemande = envois('clientContent').map(txt);
    R.accueilJoue = gem() > 0;
    R.accueilPasSynthese = window.__dits.length === d0;
    // 1 bis. Une réponse commence avec 0,3 s d'avance (pas de trou si le morceau suivant arrive un peu tard).
    await attendre(1500);
    _tcVoix221.lectureAttendue = true;
    var c0 = _tcVoix221.ctxSortie.currentTime;
    ws().recevoir(audio(4800)); await attendre(50);
    R.avance = _tcVoix221.suite - c0 - 0.1;
    var s1 = _tcVoix221.suite; ws().recevoir(audio(4800)); await attendre(50);
    R.suiteCollee = Math.abs(_tcVoix221.suite - s1 - 0.1) < 0.001;
    _tcVoix221.lectureAttendue = false;
    // 2. Gemini parle de lui-même : rien n'est joué.
    var g2 = gem(); ws().recevoir(audio(4800)); await attendre(100);
    R.rienJoue = gem() === g2;
    // 3. Pendant que la voix de Google joue, le micro n'envoie rien ; il reprend après.
    await attendre(1500);
    window.__octetsAudio = 72000;   // 1,5 s de voix
    tcVoixLire230(_tcVoix221, 'Un essai. Deux phrases.');
    await attendre(150);   // la voix a commencé
    var nm = envois('realtimeInput').length;
    await attendre(500);
    R.micTaitPendant = envois('realtimeInput').length === nm;
    await attendre(3000);
    R.micReprend = envois('realtimeInput').length > nm;
    window.__octetsAudio = 4800;
    // 4. Il parle ; Gemini appelle l'outil avec SA version de la phrase : la phrase entendue part et s'écrit ; Google lit la réponse de Charly.
    var n1 = charlyIA.history.length, d1 = window.__dits.length, g1 = gem();
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Ajoute une tâche : ' } } });
    ws().recevoir({ serverContent: { inputTranscription: { text: 'payer le loyer vendredi' } } });
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f1', name: 'demander_a_charly', args: { phrase: 'ajouter tache loyer' } }] } });
    ws().recevoir({ serverContent: { turnComplete: true } });
    await attendre(7000);
    R.bulles1 = bulles().slice(n1);
    var tr1 = envois('toolResponse').map(function (e) { return e.toolResponse.functionResponses[0]; }).filter(function (x) { return x.id === 'f1'; })[0];
    R.outil1 = tr1 || null; R.lu1 = lu(n1);
    R.joue1 = gem() > g1; R.pasSynthese1 = window.__dits.length === d1;
    // 5. Gemini répond lui-même, sans outil : la phrase entendue part quand même à Charly ; Google lit SA réponse à lui.
    var n2 = charlyIA.history.length, e2 = envois('clientContent').length;
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Qu’est-ce que j’ai demain ?' } } });
    ws().recevoir({ serverContent: { modelTurn: { parts: [] }, turnComplete: true } });
    await attendre(7000);
    R.bulles2 = bulles().slice(n2);
    R.demande2 = envois('clientContent').slice(e2).map(txt); R.lu2 = lu(n2);
    // 6. Voix de Gemini : il parle pendant une lecture ; la fin de la lecture ne coupe pas sa phrase.
    var n3 = charlyIA.history.length;
    tcVoixLire230(_tcVoix221, 'Un texte à lire.');
    ws().recevoir({ serverContent: { inputTranscription: { text: 'Qu’est-ce' } } });
    await attendre(300);
    ws().recevoir({ serverContent: { inputTranscription: { text: ' que j’ai demain ?' } } });
    ws().recevoir({ toolCall: { functionCalls: [{ id: 'f2', name: 'demander_a_charly', args: { phrase: 'demain' } }] } });
    ws().recevoir({ serverContent: { turnComplete: true } });
    await attendre(7000);
    R.bulles3 = bulles().slice(n3);
    var tr3 = envois('toolResponse').map(function (e) { return e.toolResponse.functionResponses[0]; }).filter(function (x) { return x.id === 'f2'; })[0];
    R.lu3 = lu(n3); R.outil3 = tr3 ? tr3.response.reponse : null;
    R.toujoursGoogle = _tcVoix221.voixMode === 'gemini' && window.__dits.length === d0;
    // 6 bis. Raccrocher : le serveur apprend que la voix de Google a servi (contexte de son).
    btn.click(); await attendre(500);
    R.fin1 = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).pop();
    // 7. La voix de Google n'arrive pas : au bout de 4 s, la synthèse du téléphone lit le même bonjour, mot pour mot.
    window.__geminiMuet = true;
    btn.click(); await attendre(1500);
    var d7 = window.__dits.length;
    ws().recevoir({ setupComplete: {} }); await attendre(3000);
    R.pasEncore = window.__dits.length === d7;
    await attendre(2000);
    R.secours = _tcVoix221 && _tcVoix221.voixMode === 'synthese';
    R.secoursDit = window.__dits.slice(d7).map(function (d) { return d.texte; });
    R.voixFr = window.__dits.every(function (d) { return d.langue === 'fr-FR' && d.voix === 'Google français'; });
    btn.click(); await attendre(500);
    R.fin2 = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).pop();
    window.__geminiMuet = false;
    // 7 ter. Google refuse : quota épuisé. Code V5, rien compté.
    btn.click(); await attendre(1500);
    ws().readyState = 3; ws().onclose({ code: 1011, reason: 'You exceeded your current quota, please check your plan and billing details.' });
    await attendre(500);
    R.quota = bulles().pop();
    R.quotaFin = appels.filter(function (a) { return /^POST \\/voix\\/fin/.test(a); }).pop();
    // 8. La règle de lecture : sans emojis ni symboles, chaque ligne devient une phrase.
    R.regle = tcVoixPourLaVoix230('📅 Demain :\\n• 10h : Dentiste ✅\\n→ Voir **le détail**');
    R.morceaux = tcVoixMorceaux230('Une phrase. ' + 'mot '.repeat(60) + 'fin. Dernière phrase !');
  } catch (e) { R.erreur = String(e && e.stack || e); }
  var pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(R); document.body.appendChild(pre);
}, 1200); });</script>`;
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-230-'));
fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('</body>', () => js + '</body>'));
const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'pr'), '--window-size=390,844', '--virtual-time-budget=120000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')], { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28 });
try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
let S = null;
try { S = m ? JSON.parse(m[1].replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { S = null; }
if (!S) { verifie('la page a rejoué les parcours', false, (r.stdout || '').slice(-300) + (r.stderr || '').slice(-300)); }
else if (S.erreur) { verifie('aucune erreur', false, S.erreur); }
else {
  const j = JSON.stringify;
  const ACC = 'Bonjour, c’est Charly. Je t’écoute.';
  verifie('le bonjour s écrit dans la conversation', j(S.accueilBulle) === j(['C: ' + ACC]), j(S.accueilBulle));
  verifie('mission 233 : la voix de Google dit le bonjour, mot pour mot (consigne exacte)', S.accueilDemande.length === 1 && S.accueilDemande[0].indexOf('« ' + ACC + ' »') > -1 && S.accueilJoue === true, j(S.accueilDemande));
  verifie('mission 233 : la synthèse du téléphone ne sert pas quand la voix de Google joue', S.accueilPasSynthese === true && S.toujoursGoogle === true);
  verifie('mission 233 : son net : une réponse commence avec 0,3 s d avance', Math.abs(S.avance - 0.3) < 0.06, S.avance);
  verifie('mission 233 : … puis les morceaux se suivent sans trou', S.suiteCollee === true);
  verifie('Gemini qui parle de lui-même n est jamais joué', S.rienJoue === true);
  verifie('mission 233 : pendant que la voix de Google joue, le micro n envoie rien (Charly ne s entend pas lui-même)', S.micTaitPendant === true);
  verifie('… et il reprend dès qu elle a fini', S.micReprend === true);
  verifie('la bulle bleue : la phrase entendue, mot pour mot (pas la version de Gemini)', S.bulles1[0] === 'U: Ajoute une tâche : payer le loyer vendredi', j(S.bulles1));
  verifie('la réponse vient du vrai Charly (une bulle de Charly sur le loyer)', S.bulles1.some((b) => /^C: /.test(b) && /loyer/i.test(b)), j(S.bulles1));
  verifie('Google reçoit à lire le texte des bulles de Charly, mot pour mot', S.outil1 && S.outil1.scheduling === 'INTERRUPT' && S.outil1.response.reponse.replace(/\s+/g, ' ').trim() === S.lu1, j([S.outil1, S.lu1]));
  verifie('mission 233 : … et c est sa voix qui le dit (pas la synthèse)', S.joue1 === true && S.pasSynthese1 === true);
  verifie('Gemini répond lui-même : la phrase part quand même à Charly, et s écrit telle quelle', S.bulles2[0] === 'U: Qu’est-ce que j’ai demain ?' && S.bulles2.length >= 2, j(S.bulles2));
  verifie('… et Google reçoit à lire la réponse de Charly, mot pour mot', S.demande2.length === 1 && S.demande2[0] === 'Lis exactement ce texte, mot pour mot, sans rien ajouter ni changer : « ' + S.lu2 + ' »', j([S.demande2, S.lu2]));
  verifie('une phrase dite pendant une lecture reste entière (une seule bulle bleue)', S.bulles3.filter((b) => /^U: /.test(b)).length === 1 && S.bulles3[0] === 'U: Qu’est-ce que j’ai demain ?' && !S.bulles3.some((b) => /pas bien compris/.test(b)), j(S.bulles3));
  verifie('… et Google reçoit à lire le texte des bulles de Charly, mot pour mot', S.outil3 && S.outil3.replace(/\s+/g, ' ').trim() === S.lu3, j([S.outil3, S.lu3]));
  verifie('fin d appel : le serveur apprend que la voix de Google a servi (contexte)', /"sortie":"contexte"/.test(S.fin1 || ''), S.fin1);
  verifie('mission 233 : voix de Google absente : on l attend 4 s (pas de secours avant)', S.pasEncore === true);
  verifie('mission 233 : … puis la synthèse du téléphone lit le même bonjour, mot pour mot', S.secours === true && S.secoursDit.length === 1 && S.secoursDit[0] === ACC, j([S.secours, S.secoursDit]));
  verifie('une voix française (Google de préférence) pour la synthèse', S.voixFr === true);
  verifie('… le serveur apprend le chemin du son (synthèse)', /"sortie":"synthese"/.test(S.fin2 || ''), S.fin2);
  verifie('quota de Google épuisé : la bulle le dit, avec le code V5', /^C: 📞 Appel terminé \(0 s\)\. Le service de voix de Google est complet pour le moment, j’ai raccroché\. Tu peux m’écrire ici, en bas\. \(code V5\)/.test(S.quota || ''), S.quota);
  verifie('… et rien n est compté', /"echec":"V5"/.test(S.quotaFin || ''), S.quotaFin);
  verifie('règle de lecture : sans emojis ni symboles, une ligne = une phrase', S.regle === 'Demain : 10h : Dentiste. Voir le détail.', S.regle);
  verifie('un long texte est coupé entre deux phrases, en morceaux de 180 caractères au plus (sauf une phrase plus longue)', Array.isArray(S.morceaux) && S.morceaux.length === 3 && S.morceaux[0] === 'Une phrase.' && S.morceaux[2] === 'Dernière phrase !', j(S.morceaux));
}
console.log(ko ? ko + ' anomalie(s) : ' + ok + ' vérifications' : 'OK : ' + ok + ' vérifications');
process.exit(ko ? 1 : 0);
