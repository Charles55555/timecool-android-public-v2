// Mission 153 (Charles, 02/12, compte 65 : l'appli installée à gauche, l'onglet timecool.fr/app/ à droite, même Chrome). Un rendez-vous
// créé par Charly dans l'onglet n'arrivait pas dans l'appli installée restée ouverte ; l'inverse marchait. Cause : la seconde fenêtre ne
// relisait que la DERNIÈRE donnée d'une rafale d'enregistrements (rendez-vous, puis contacts…). Deux vraies fenêtres du même Chrome
// (même stockage), le même compte, sans serveur (le seul chemin entre elles est le stockage du navigateur) :
// - le cas de Charles : B (onglet) sur Charly IA crée un rendez-vous et le valide ; A (appli), sur Charly IA, sans aucun geste :
//   le rendez-vous est là, la conversation de B s'affiche, et l'agenda de A le montre ; A ne s'est pas rechargée ;
// - une rafale (rendez-vous puis contacts) : A a les deux ;
// - dans l'autre sens : une tâche et un anniversaire créés dans A arrivent dans B ;
// - une saisie en cours dans A (champ de Charly) n'est pas touchée ; pendant que Charly répond dans A, sa conversation n'est pas remplacée.
// Usage : node verif-deux-fenetres153.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-153-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--window-size=1280,800', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  const R = {};
  const fen = [];
  try {
    const connecter = async (url) => {
      const ws = new WebSocket(url); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
      let id = 0; const att = new Map();
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
      const cdp = (method, params = {}) => new Promise((ok2) => { const i = ++id; att.set(i, ok2); ws.send(JSON.stringify({ id: i, method, params })); });
      const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: '(async function () { ' + e + ' })()', awaitPromise: true, returnByValue: true }); if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 300) }; return d.result && d.result.result ? d.result.result.value : { erreur: JSON.stringify(d).slice(0, 200) }; };
      await cdp('Page.enable'); await cdp('Runtime.enable');
      fen.push(ws);
      return { cdp, js };
    };
    let l = null;
    for (let i = 0; i < 60 && !l; i++) { try { l = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!l) await pause(250); }
    if (!l) throw new Error('Chrome ne répond pas');
    // Le même compte, dans le stockage commun (rien n'est envoyé : aucun réseau).
    const COMPTE = "localStorage.setItem('timecool_user_account', JSON.stringify({ firstname: 'Camille', lastname: 'Essai', reference: 'REF153', email: 'camille.essai@exemple-timecool.fr' })); localStorage.setItem('tc_permissions_shown', '1');";
    const A = await connecter(l.webSocketDebuggerUrl);
    await A.cdp('Page.addScriptToEvaluateOnNewDocument', { source: COMPTE });
    await A.cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(3000);
    // Une deuxième FENÊTRE (pas un onglet caché : les deux restent visibles, comme chez Charles).
    const nv = await A.cdp('Target.createTarget', { url: 'http://127.0.0.1:' + pw + '/app/', newWindow: true }); await pause(500);
    const t = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.id === nv.result.targetId);
    const B = await connecter(t.webSocketDebuggerUrl);
    await pause(3000);
    const PRET = " window.fetch = function () { return Promise.reject(new Error('hors ligne')); }; tcCharlyPret = function () { return true; };"
      + " document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; }); try { hideAuthFlow(); } catch (e) {}"
      + " window.__marque = 'pas rechargee'; navigate('assistant'); await new Promise(function (r) { setTimeout(r, 400); }); return { compte: tcSyncCompte(), page: currentPage };";
    R.pretA = await A.js(PRET);
    R.pretB = await B.js(PRET);
    const etatA = (motif) => A.js("const corps = document.getElementById('charlyChatBody'); return { marque: window.__marque, page: currentPage, rdv: events.filter(function (e) { return " + motif + "; }).map(function (e) { return e.date + ' ' + e.startH + 'h ' + e.title; }), chat: corps ? corps.innerText : '' };");
    // 1. Le cas de Charles : Charly, dans B, crée un rendez-vous ; on le valide dans B. A ne fait rien.
    const demain = await B.js("const d = new Date(); d.setDate(d.getDate() + 1); return tcISO(d);");
    R.creeB = await B.js("const i = document.getElementById('charlyInput'); i.value = 'Dentiste demain à 15h'; await charlySendMessage(); await new Promise(function (r) { setTimeout(r, 1200); });"
      + " const m = charlyIA.history.slice().reverse().find(function (x) { return x && x.role === 'assistant' && /\\[AGENDA\\]/.test(String(x.content || '')); }); if (!m) return { carte: false, dernier: String((charlyIA.history.slice(-1)[0] || {}).content || '') };"
      + " validateAgendaProposalFromMsg(m); await new Promise(function (r) { setTimeout(r, 600); }); return { carte: true, ici: events.filter(function (e) { return /Dentiste/.test(e.title || ''); }).map(function (e) { return e.date + ' ' + e.startH + 'h'; }) };");
    await pause(1500);
    R.voitA = await etatA("/Dentiste/.test(e.title || '')");
    R.agendaA = await A.js("navigate('calendar'); viewDate = new Date('" + demain + "T12:00:00'); render(); await new Promise(function (r) { setTimeout(r, 800); }); const s = document.getElementById('page-calendar'); const v = s ? s.innerText.indexOf('Dentiste') > -1 : false; navigate('assistant'); await new Promise(function (r) { setTimeout(r, 300); }); return v;");
    // 2. Une rafale dans B : un rendez-vous, puis les contacts, aussitôt.
    R.rafaleB = await B.js("events.push({ id: 'charly_ai_153r', title: 'Garage 153', date: '" + demain + "', startH: 10, startM: 0, endH: 11, endM: 0, mode: 'user', cat: 'perso' }); await saveEventsToStorage();"
      + " contactsList.push({ id: 'c153', name: 'Zoé Essai', phone: '06 39 98 00 53', email: '' }); saveContacts(); return 1;");
    await pause(1200);
    R.rafaleA = await A.js("return { rdv: events.some(function (e) { return e.id === 'charly_ai_153r'; }), contact: contactsList.some(function (c) { return c.id === 'c153'; }), marque: window.__marque };");
    // 3. Dans l'autre sens : une tâche, puis un anniversaire, créés dans A.
    R.autreSensA = await A.js("tasksList.push({ id: 'tache153', title: 'Tâche 153', done: false }); saveTasks(); birthdays.push({ id: 'anniv153', name: 'Anniv 153', date: '1990-12-20' }); saveBirthdays(); return 1;");
    await pause(1200);
    R.autreSensB = await B.js("return { tache: tasksList.some(function (t) { return t.id === 'tache153'; }), anniv: birthdays.some(function (b) { return b.id === 'anniv153'; }) };");
    // 4. Une saisie en cours dans A, champ de Charly : B parle à Charly ; le texte tapé dans A reste.
    await A.js("const i = document.getElementById('charlyInput'); i.focus(); i.value = 'je tape encore'; return 1;");
    await B.js("const i = document.getElementById('charlyInput'); i.value = 'Coiffeur demain à 17h'; await charlySendMessage(); return 1;");
    await pause(1500);
    R.saisieA = await A.js("const i = document.getElementById('charlyInput'); const corps = document.getElementById('charlyChatBody'); return { valeur: i.value, focus: document.activeElement === i, chat: corps ? corps.innerText.indexOf('Coiffeur') > -1 : false };");
    // 5. Charly répond dans A (en cours) : la conversation de A n'est pas remplacée par celle de B.
    R.occupeA = await A.js("charlyIA.isLoading = true; window.__avant = charlyIA.history.length; return 1;");
    await B.js("const i = document.getElementById('charlyInput'); i.value = 'Kiné demain à 18h'; await charlySendMessage(); return 1;");
    await pause(1500);
    R.occupeA = await A.js("const v = { avant: window.__avant, apres: charlyIA.history.length, kine: charlyIA.history.some(function (m) { return /Kin/.test(String(m.content || '')); }) }; charlyIA.isLoading = false; return v;");
  } catch (e) { R.erreur = String(e && e.stack || e).slice(0, 400); }
  fen.forEach((ws) => { try { ws.close(); } catch (e) {} });
  chrome.kill('SIGKILL'); serveur.close();
  await pause(300);
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  const J = (x) => JSON.stringify(x);
  if (R.erreur) verifie('le parcours sans erreur', false, R.erreur);
  verifie('deux fenêtres, le même compte, sur Charly IA', R.pretA && R.pretB && R.pretA.compte === 'REF153' && R.pretB.compte === 'REF153' && R.pretA.page === 'assistant' && R.pretB.page === 'assistant', J([R.pretA, R.pretB]));
  verifie('B : Charly propose « Dentiste » demain à 15h, validé dans B', R.creeB && R.creeB.carte && (R.creeB.ici || []).length === 1, J(R.creeB));
  const VA = R.voitA || {};
  verifie('le cas de Charles : A, sans aucun geste, a le rendez-vous créé par Charly dans B', (VA.rdv || []).length === 1 && /15h Dentiste/.test(VA.rdv[0]), J(VA.rdv));
  verifie('A, restée sur Charly IA, montre la conversation de B', /Dentiste demain/.test(VA.chat || ''), (VA.chat || '').slice(-300));
  verifie('l’agenda de A montre le rendez-vous', R.agendaA === true, J(R.agendaA));
  verifie('une rafale dans B (rendez-vous puis contacts) : A a les deux', R.rafaleA && R.rafaleA.rdv && R.rafaleA.contact, J(R.rafaleA));
  verifie('dans l’autre sens : la tâche et l’anniversaire créés dans A arrivent dans B', R.autreSensB && R.autreSensB.tache && R.autreSensB.anniv, J(R.autreSensB));
  verifie('une saisie en cours dans A n’est pas touchée (texte et curseur), et la conversation de B s’affiche quand même', R.saisieA && R.saisieA.valeur === 'je tape encore' && R.saisieA.focus && R.saisieA.chat, J(R.saisieA));
  verifie('pendant que Charly répond dans A, sa conversation n’est pas remplacée', R.occupeA && R.occupeA.apres === R.occupeA.avant && !R.occupeA.kine, J(R.occupeA));
  verifie('A ne s’est jamais rechargée (ni saut, ni rechargement complet)', VA.marque === 'pas rechargee' && R.rafaleA && R.rafaleA.marque === 'pas rechargee', J([VA.marque, R.rafaleA && R.rafaleA.marque]));
  if (!ok && !ko) { console.log('NON JOUÉ : 0 vérification'); process.exit(1); }
  console.log((ko ? ko + ' anomalie(s)' : 'OK') + ' : ' + ok + ' vérifications');
  process.exit(ko ? 1 : 0);
})();
