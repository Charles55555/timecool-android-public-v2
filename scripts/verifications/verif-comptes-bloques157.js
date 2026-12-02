// Mission 157 (Charles, 02/12, son « 1 ») : page administrateur, onglet « Utilisateurs » (et « Tests », la même liste).
// - la carte d'un compte bloqué : fond bleu ciel (plus de bordure rosée) ; l'étiquette « BLOQUÉ » et « Débloquer » ne changent pas ;
// - « Comptes bloqués (N) » sur la ligne « Trier : », juste après « Provenance » ; N = comptes bloqués de l'onglet ;
// - un toucher : seuls les comptes bloqués ; on le retouche, ou un autre tri, pour revoir tout le monde ; aucun : « (0) », et la
//   liste dit « Aucun compte bloqué » ;
// - téléphone 360 : la ligne passe à la ligne, rien ne déborde, le bouton se voit en entier ; « Bloquer », « Supprimer »,
//   « Ranger dans Tests » et l'ordre des cartes ne bougent pas.
// Comptes fictifs seulement (@example.com pour « Utilisateurs », @exemple-timecool.fr pour « Tests »), aucun réseau.
// Usage : node verif-comptes-bloques157.js <index.html>   (TC_CHROME ; CAPTURES=<dossier>)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 600) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const COMPTES = [
  ['Alice', 'Bernard', '2026-11-30 10:00:00', null], ['Bruno', 'Inconnu', '2026-11-29 10:00:00', '2026-12-02 18:00:00'],
  ['Chloé', 'Martin', '2026-11-28 10:00:00', null], ['Damien', 'Lefort', '2026-11-27 10:00:00', null]
].map(([p, n, c, b], i) => ({ reference: 'REF157' + i, prenom: p, nom: n, email: p.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + '.' + n.toLowerCase() + '@example.com',
  telephone: '06 39 98 00 5' + i, code_postal: '75001', ville: 'Paris', provenance: 'bouche', cree_le: c, bloque_le: b, admin: 0 }));

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-157-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  const R = {};
  let ws = null;
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((ok2) => { const i = ++id; att.set(i, ok2); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: '(async function () { ' + e + ' })()', awaitPromise: true, returnByValue: true }); if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 300) }; return d.result && d.result.result ? d.result.result.value : { erreur: 'sans réponse' }; };
    const capture = async (nom) => { if (!process.env.CAPTURES) return; await js("document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; }); window.scrollTo(0, 0); const m = document.querySelector('#page-aiconfig .main'); if (m) m.scrollTop = 0; return 1;"); await pause(200); fs.mkdirSync(process.env.CAPTURES, { recursive: true }); const d = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(process.env.CAPTURES, '157-' + nom + '.png'), Buffer.from(d.result.data, 'base64')); };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    const taille = (w, h, mobile) => cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await taille(1280, 900, false);
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(3000);
    const OUVRIR = (liste) => " localStorage.setItem('tc_permissions_shown', '1'); document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; }); try { hideAuthFlow(); } catch (e) {}"
      + " window._adminAccess = true; TC_BACKEND.listerUtilisateurs = async function () { return { utilisateurs: " + JSON.stringify(liste) + ", moi: 'REFMOI' }; };"
      + " navigate('aiconfig'); await new Promise(function (r) { setTimeout(r, 300); }); adminShowTab('users'); await new Promise(function (r) { setTimeout(r, 600); }); return 1;";
    const ETAT = "const c = document.getElementById('aiconfigContent'); const b = document.getElementById('tcBoutonBloques157');"
      + " const cartes = Array.prototype.slice.call(c.querySelectorAll('button[onclick^=\"toggleBlockUser\"]')).map(function (x) { return x.closest('div[style*=\"border-radius:12px\"]'); });"
      + " const tri = b ? b.parentElement : null; const boutons = tri ? Array.prototype.slice.call(tri.querySelectorAll('button')).map(function (x) { return x.textContent.trim(); }) : [];"
      + " const bb = b ? b.getBoundingClientRect() : null;"
      + " return { bouton: b ? b.textContent.trim() : null, presse: b ? b.getAttribute('aria-pressed') : null, boutons: boutons,"
      + "  visible: bb ? (bb.width > 0 && bb.left >= 0 && bb.right <= innerWidth) : false, deborde: document.documentElement.scrollWidth - document.documentElement.clientWidth,"
      + "  cartes: cartes.map(function (k) { const s = getComputedStyle(k); return { nom: (k.querySelector('div[style*=\"font-size:15px\"]') || {}).textContent, fond: s.backgroundColor, bord: s.borderTopColor,"
      + "   bloque: /BLOQU/.test(k.textContent), action: (k.querySelector('button[onclick^=\"toggleBlockUser\"]') || {}).textContent.trim(), supprimer: !!k.querySelector('button[onclick^=\"supprimerUtilisateur\"]'), ranger: !!k.querySelector('button[onclick^=\"tcRangerDansTests\"]') }; }),"
      + "  vide: /Aucun compte bloqué/.test(c.textContent) };";
    // A. PC 1280, un compte bloqué sur quatre.
    await js(OUVRIR(COMPTES));
    R.pc = await js(ETAT);
    await capture('1-pc-liste');
    R.pcFiltre = await js("document.getElementById('tcBoutonBloques157').click(); await new Promise(function (r) { setTimeout(r, 200); }); " + ETAT);
    await capture('2-pc-filtre');
    R.pcRetouche = await js("document.getElementById('tcBoutonBloques157').click(); await new Promise(function (r) { setTimeout(r, 200); }); " + ETAT);
    R.pcAutreTri = await js("document.getElementById('tcBoutonBloques157').click(); await new Promise(function (r) { setTimeout(r, 200); }); tcChangerTriUsers('alpha'); await new Promise(function (r) { setTimeout(r, 200); }); " + ETAT);
    // B. Téléphone 360.
    await taille(360, 780, true);
    await js("tcChangerTriUsers('date_desc'); return 1;");
    await pause(300);
    R.tel = await js(ETAT);
    await capture('3-telephone-360-liste');
    R.telFiltre = await js("document.getElementById('tcBoutonBloques157').click(); await new Promise(function (r) { setTimeout(r, 200); }); window.scrollTo(0, 0); " + ETAT);
    await capture('4-telephone-360-filtre');
    // C. Aucun compte bloqué : « (0) », puis « Aucun compte bloqué ».
    await taille(1280, 900, false);
    await js("_tcFiltreBloques157 = false; " + OUVRIR(COMPTES.map((u) => Object.assign({}, u, { bloque_le: null }))));
    R.zero = await js(ETAT);
    R.zeroFiltre = await js("document.getElementById('tcBoutonBloques157').click(); await new Promise(function (r) { setTimeout(r, 200); }); " + ETAT);
    // D. L'onglet « Tests » : la même liste, le même bouton.
    await js("_tcFiltreBloques157 = false; " + OUVRIR(COMPTES.map((u) => Object.assign({}, u, { email: u.email.replace('@example.com', '@exemple-timecool.fr') }))));
    R.tests = await js("adminShowTab('tests'); await new Promise(function (r) { setTimeout(r, 600); }); " + ETAT);
    R.testsFiltre = await js("document.getElementById('tcBoutonBloques157').click(); await new Promise(function (r) { setTimeout(r, 200); }); " + ETAT);
  } catch (e) { R.erreur = String(e && e.stack || e).slice(0, 400); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill('SIGKILL'); serveur.close(); await pause(300);
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  const J = (x) => JSON.stringify(x);
  if (R.erreur) verifie('le parcours sans erreur', false, R.erreur);
  const P = R.pc || {}, cartes = P.cartes || [];
  const bleu = 'rgb(227, 241, 253)', blanc = 'rgb(255, 255, 255)';
  verifie('la carte du compte bloqué (Bruno) : fond bleu ciel ; les autres restent blanches', cartes.length === 4 && cartes.filter((k) => k.bloque).length === 1 && cartes.every((k) => k.fond === (k.bloque ? bleu : blanc)), J(cartes));
  verifie('plus de bordure rosée sur la carte bloquée', cartes.filter((k) => k.bloque).every((k) => k.bord !== 'rgb(245, 184, 179)'), J(cartes.map((k) => k.bord)));
  verifie('« BLOQUÉ » et « Débloquer » restent ; « Bloquer », « Supprimer », « Ranger dans Tests » aussi', cartes.every((k) => /^(✅ Débloquer|🚫 Bloquer)$/.test(k.action) && k.supprimer && k.ranger) && cartes.filter((k) => k.bloque).every((k) => k.action === '✅ Débloquer'), J(cartes));
  verifie('« Comptes bloqués (1) » sur la ligne « Trier : », juste après « Provenance »', P.bouton === 'Comptes bloqués (1)' && J(P.boutons) === J(['Plus récents', 'Plus anciens', 'A → Z', 'Provenance', 'Comptes bloqués (1)']), J([P.bouton, P.boutons]));
  verifie('l’ordre des cartes ne change pas (plus récents d’abord)', J(cartes.map((k) => k.nom)) === J(['Alice Bernard', 'Bruno Inconnu', 'Chloé Martin', 'Damien Lefort']), J(cartes.map((k) => k.nom)));
  const F = R.pcFiltre || {};
  verifie('un toucher : seul le compte bloqué, bouton enfoncé', F.presse === 'true' && (F.cartes || []).length === 1 && F.cartes[0].nom === 'Bruno Inconnu', J(F));
  verifie('on le retouche : tout le monde revient', R.pcRetouche && R.pcRetouche.presse === 'false' && (R.pcRetouche.cartes || []).length === 4, J(R.pcRetouche));
  verifie('un autre tri (A → Z) : tout le monde revient', R.pcAutreTri && R.pcAutreTri.presse === 'false' && (R.pcAutreTri.cartes || []).length === 4, J(R.pcAutreTri));
  const T = R.tel || {}, TF = R.telFiltre || {};
  verifie('téléphone 360 : le bouton se voit en entier (la ligne passe à la ligne), rien ne déborde', T.visible && T.deborde <= 0 && TF.visible && TF.deborde <= 0 && (TF.cartes || []).length === 1, J([T.visible, T.deborde, TF.visible, TF.deborde]));
  const Z = R.zero || {}, ZF = R.zeroFiltre || {};
  verifie('aucun compte bloqué : « Comptes bloqués (0) » reste visible ; touché, la liste dit « Aucun compte bloqué »', Z.bouton === 'Comptes bloqués (0)' && ZF.vide && (ZF.cartes || []).length === 0, J([Z.bouton, ZF.vide]));
  verifie('l’onglet « Tests » : la même liste, le même bouton (« Comptes bloqués (1) »), le même filtre', R.tests && R.tests.bouton === 'Comptes bloqués (1)' && (R.tests.cartes || []).length === 4 && R.testsFiltre && (R.testsFiltre.cartes || []).length === 1, J([R.tests && R.tests.bouton, R.testsFiltre && (R.testsFiltre.cartes || []).length]));
  if (!ok && !ko) { console.log('NON JOUÉ : 0 vérification'); process.exit(1); }
  console.log((ko ? ko + ' anomalie(s)' : 'OK') + ' : ' + ok + ' vérifications');
  process.exit(ko ? 1 : 0);
})();
