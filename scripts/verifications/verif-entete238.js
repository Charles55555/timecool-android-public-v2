// Mission 238 (Charles, 02/01) : le combiné de Charly IA passe dans l'en-tête, entre « Charly IA / Votre Assistant Intelligent » et
// « Voir la démonstration » ; rouge au repos (combiné blanc), vert pendant l'appel (combiné tourné, comme avant), rouge à nouveau
// après. Plus rien ne flotte sur la conversation. Sur téléphone, l'en-tête tient sur une ligne sans couper le titre : c'est
// « Voir la démonstration » qui se réduit (deux lignes, puis son icône sous 410 px, plus petite sous 360 px), jamais le combiné.
// Usage : node verif-entete238.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const j = (x) => JSON.stringify(x === undefined ? null : x);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

console.log('-- A. La page, lue --');
verifie('un seul combiné ; plus de ligne à lui au-dessus de la conversation', (page.match(/id="tcVoixBtn221"/g) || []).length === 1 && page.indexOf('tcCombineZone227') < 0);
verifie('rouge au repos, vert pendant l appel ; le combiné tourné comme avant ; plus de libellé', /btn\.style\.background = enAppel \? 'var\(--g-green\)' : 'var\(--g-red\)';/.test(page)
  && /dessin227\.style\.transform = enAppel \? 'rotate\(135deg\)' : '';/.test(page) && page.indexOf('tcCombineMot227') < 0 && !/@keyframes tcHalo/.test(page));
verifie('Charly dit « touche le bouton vert en haut » pour raccrocher', page.indexOf('📞 Je t’appelle… Pour raccrocher, touche le bouton vert en haut.') > 0 && page.indexOf('touche le bouton rouge en haut') < 0);
verifie('l aide de Charly dit où est le combiné', /Ou touche le combiné rouge 📞, en haut, à côté de «\u00a0Charly IA\u00a0», pour m’appeler\./.test(page));

console.log('-- B. Dans Chrome --');
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
const portLibre = () => new Promise((o) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => o(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.e238@exemple-timecool.fr', reference: 'REFESSAI238' });
const PREPARER = "try { if (!sessionStorage.getItem('__p238')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p238', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " navigate('assistant');";
const MESURE = String(function (appel, etat) {
  _tcVoix221 = appel ? (_tcVoix221 || { faux238: true }) : null;
  tcVoixDessinerBouton221();
  const b = document.getElementById('tcDemoEntete173');
  if (etat) { b.style.display = ''; b.dataset.etat = etat; b.textContent = etat === 'demo' ? 'Stopper la démo' : (etat === 'exemples' ? '🗑️ Supprimer les exemples' : 'Voir la démonstration'); }
  const t = document.querySelector('#page-assistant .conv-header');
  const r = (e) => { const x = e.getBoundingClientRect(); return { g: x.left, h: x.top, d: x.right, b: x.bottom, l: x.width }; };
  const enf = Array.prototype.filter.call(t.children, (e) => e.offsetParent);
  const info = t.querySelector('.conv-info'), nom = t.querySelector('.conv-name'), sub = t.querySelector('.conv-sub'), btn = document.getElementById('tcVoixBtn221');
  const rb = r(btn), ri = r(info), rd = r(b), rt = r(t);
  const centres = enf.map((e) => { const x = r(e); return (x.h + x.b) / 2; });
  return { ids: enf.map((e) => e.id || e.className.split(' ')[0]), uneLigne: Math.max.apply(null, centres) - Math.min.apply(null, centres) < 12,
    nomCoupe: nom.scrollWidth > nom.clientWidth + 1 || r(nom).d > ri.d + 1, subCoupe: sub.scrollWidth > sub.clientWidth + 1 || sub.scrollHeight > sub.clientHeight + 1,
    dedans: enf.every((e) => r(e).g >= rt.g - 0.5 && r(e).d <= rt.d + 0.5), deborde: document.documentElement.scrollWidth > innerWidth + 1,
    entre: rb.g >= ri.d - 0.5 && rb.d <= rd.g + 0.5, combine: Math.round(rb.l), fond: getComputedStyle(btn).backgroundColor, couleurIcone: getComputedStyle(btn).color,
    tourne: document.getElementById('tcCombineDessin227').style.transform, titre: btn.title, demoLarg: Math.round(rd.l), demoHaut: Math.round(rd.b - rd.h),
    demoCoupe: b.scrollWidth > b.clientWidth + 1, demoPolice: getComputedStyle(b).fontSize, corpsSousTete: r(document.getElementById('charlyChatBody')).h - rt.b };
});

(async () => {
  if (!exe) { verifie('Chrome (NON JOUÉ : pas de Chrome sur ce poste)', false); return fin(); }
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((o) => serveur.listen(pw, '127.0.0.1', o));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-238-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((o) => { const i = ++id; att.set(i, o); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 400) }; return d.result && d.result.result ? d.result.result.value : null; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);
    await js('(async function () { ' + MONDE + ' await new Promise(function (r) { setTimeout(r, 400); }); return 1; })()');
    const ORDRE = j(['back-btn', 'msg-avatar', 'conv-info', 'tcVoixBtn221', 'tcDemoEntete173', 'charlyResetBtn', 'tcRubriquesBtn237']);
    for (const w of [320, 360, 390, 412, 600, 1280]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 600 });
      await pause(500);
      for (const etat of ['voir', 'demo', 'exemples']) {
        for (const appel of [false, true]) {
          const M = await js('(' + MESURE + ')(' + appel + ',' + JSON.stringify(etat) + ')');
          const nom = w + ' px, ' + (appel ? 'en appel' : 'au repos') + ', démonstration « ' + etat + ' »';
          if (!M || M.erreur) { verifie(nom + ' : mesuré', false, j(M)); continue; }
          const icone = w < 410;
          verifie(nom + ' : une seule ligne, dans l ordre titre, combiné, démonstration ; titre entier ; rien ne déborde',
            j(M.ids) === ORDRE && M.uneLigne && !M.nomCoupe && !M.subCoupe && M.dedans && !M.deborde && M.entre, j(M));
          verifie(nom + ' : combiné rond (38 px), ' + (appel ? 'vert, tourné, « Raccrocher »' : 'rouge, combiné blanc, « Appeler Charly »'),
            M.combine >= 36 && M.combine <= 40 && M.couleurIcone === 'rgb(255, 255, 255)' && (appel ? M.fond === 'rgb(52, 168, 83)' && M.tourne === 'rotate(135deg)' && M.titre === 'Raccrocher'
              : M.fond === 'rgb(234, 67, 53)' && M.tourne === '' && M.titre === 'Appeler Charly'), j([M.combine, M.fond, M.couleurIcone, M.tourne, M.titre]));
          if (w < 600) verifie(nom + ' : « Voir la démonstration » se réduit' + (icone ? ' à son icône' : ', son texte entier sur deux lignes au plus'),
            icone ? M.demoLarg === (w < 360 ? 30 : 36) && M.demoPolice === '0px' : !M.demoCoupe && M.demoLarg <= 104 && M.demoHaut <= 40, j([M.demoLarg, M.demoHaut, M.demoCoupe, M.demoPolice]));
          else verifie(nom + ' : « Voir la démonstration » garde sa taille (une ligne, texte entier)', !M.demoCoupe && M.demoHaut <= 34, j([M.demoLarg, M.demoHaut, M.demoCoupe]));
          verifie(nom + ' : plus rien entre l en-tête et la conversation', Math.abs(M.corpsSousTete) <= 2, M.corpsSousTete);
        }
      }
    }
    await js('(function () { _tcVoix221 = null; tcVoixDessinerBouton221(); tcMajDemoEntete173(); return 1; })()');
  } catch (e) { verifie('Chrome : le passage se joue jusqu au bout', false, e && e.stack); }
  finally { try { ws && ws.close(); } catch (e) {} chrome.kill(); serveur.close(); try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {} }
  fin();
})();
function fin() {
  console.log((ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) : 'OK : ' + ok + ' vérifications') + '.');
  process.exit(ko ? 1 : 0);
}
