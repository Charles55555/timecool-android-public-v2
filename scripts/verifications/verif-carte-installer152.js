// Mission 152 (Charles, 02/12, au PC : la fenêtre d'installation de Chrome « me gêne, elle fait peur »). Dans Chrome, la page
// servie sous /app/, connecté, le navigateur propose l'installation (faux beforeinstallprompt) :
// - la ligne « Installer TimeCool sur cet appareil » du menu ouvre d'abord NOTRE carte, au centre, par-dessus tout ; la fenêtre
//   du navigateur ne s'ouvre pas encore ;
// - la carte : l'icône, le titre, les deux phrases validées, la phrase sur les boutons du navigateur (vraie pour chacun : Chrome
//   sur PC « Suivant » puis « Installer » ; Edge « Installer » ; Chrome sur Android « touche Installer » ; ailleurs « suis ses
//   étapes ») ; le gros bouton « Continuer » ; « Plus tard », discret (même coque que la carte de la mission 144) ;
// - « Plus tard » : la carte s'en va, rien d'autre (pas de fenêtre, la ligne reste) ; « Continuer » : la carte s'en va et la
//   fenêtre du navigateur s'ouvre, une fois ; la ligne s'en va ; installé (appinstalled) : la carte s'en va ;
// - sans proposition du navigateur, la ligne n'ouvre rien ; ?installer=1 garde la carte de la mission 144 (bouton « Installer ») ;
// - téléphone 360 px et PC 1280 px : au centre, sans débordement ; aucune ligne qui commence par « : » ou « » » ; thème sombre :
//   tout se lit (contraste d'au moins 4,5).
// Usage : node verif-carte-installer152.js <index.html>   (TC_CHROME ; TC_DEPOT : le dépôt, pour web/app ; CAPTURES=<dossier>)
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
const WEB = path.join(process.env.TC_DEPOT || path.join(__dirname, '../..'), 'web/app');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 900) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const types = { '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const UA = {
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36'
};
const T1 = 'TimeCool va s’ouvrir dans sa propre fenêtre, avec une icône sur ton écran.';
const T2 = 'C’est gratuit, sans danger, et ça se retire en deux clics.';
const DEBUT = 'Ton navigateur va te demander de confirmer : ';
// Un faux « beforeinstallprompt » ; window.__prompts compte les fenêtres du navigateur ouvertes.
const FAUX = "window.__prompts = 0; window.__evenement = function () { const ev = new Event('beforeinstallprompt', { cancelable: true }); ev.prompt = function () { window.__prompts++; return Promise.resolve(); }; ev.userChoice = new Promise(function (r) { setTimeout(function () { r({ outcome: 'dismissed' }); }, 50); }); window.dispatchEvent(ev); return ev; };";
// Connecté (compte fictif, rien n'est envoyé), menu ouvert.
const MENU = " document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; }); localStorage.setItem('tc_permissions_shown', '1');"
  + " userAccount = { firstname: 'Camille', lastname: 'Essai', reference: 'REFTEST' }; hideAuthFlow(); await new Promise(function (r) { setTimeout(r, 800); }); toggleMenu(); await new Promise(function (r) { setTimeout(r, 500); });";
const LIGNE = " { const li = document.querySelector('#tcInstaller140 [role=button]'); if (li) li.click(); } await new Promise(function (r) { setTimeout(r, 300); });";
const plat = "function (x) { return x ? x.innerText.split(String.fromCharCode(160)).join(' ').replace(/\\s+/g, ' ').trim() : null; }";

(async () => {
  const serveur = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/app/' || u === '/app/index.html') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); }
    const nom = u.replace(/^\/app\//, '');
    if (u.startsWith('/app/') && /^[\w.-]+$/.test(nom) && fs.existsSync(path.join(WEB, nom))) { r.writeHead(200, { 'Content-Type': types[path.extname(nom)] || 'application/octet-stream' }); return r.end(fs.readFileSync(path.join(WEB, nom))); }
    r.writeHead(404); r.end();
  });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-152-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--window-size=390,844',
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  const R = {};
  let ws = null;
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { const l = await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json(); cible = l.find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    if (!cible) throw new Error('Chrome ne répond pas');
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((ok2, ko2) => { ws.onopen = ok2; ws.onerror = ko2; });
    let id = 0; const attente = new Map(); let evts = [];
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && attente.has(d.id)) { attente.get(d.id)(d); attente.delete(d.id); } else evts.push(d.method); };
    const cdp = (method, params = {}) => new Promise((ok2) => { const i = ++id; attente.set(i, ok2); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (expr) => { const d = await cdp('Runtime.evaluate', { expression: '(async function () { ' + expr + ' })()', awaitPromise: true, returnByValue: true }); if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 400) }; return d.result && d.result.result ? d.result.result.value : { erreur: JSON.stringify(d).slice(0, 300) }; };
    const capture = async (nom) => { if (!process.env.CAPTURES) return; fs.mkdirSync(process.env.CAPTURES, { recursive: true }); const d = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(process.env.CAPTURES, '152-' + nom + '.png'), Buffer.from(d.result.data, 'base64')); };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    const version = await cdp('Browser.getVersion');
    const UA_CHROME = ((version.result && version.result.userAgent) || '').replace('HeadlessChrome/', 'Chrome/').replace(/X11; Linux x86_64/, 'Windows NT 10.0; Win64; x64');
    let avant = null;
    // Une ouverture : la taille (360 ou 1280), le navigateur, ce qui tourne avant la page, l'adresse ; le navigateur propose
    // l'installation 300 ms après l'ouverture (sauf « sansEvenement »).
    const ouvrir = async (o) => {
      await cdp('Emulation.setDeviceMetricsOverride', o.pc ? { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false } : { width: 360, height: 780, deviceScaleFactor: 1, mobile: true });
      await cdp('Emulation.setUserAgentOverride', { userAgent: o.ua || UA_CHROME });
      if (avant) { await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: avant }); avant = null; }
      const a = await cdp('Page.addScriptToEvaluateOnNewDocument', { source: FAUX + (o.sansEvenement ? '' : " document.addEventListener('DOMContentLoaded', function () { setTimeout(window.__evenement, 300); });") + (o.avant || '') });
      avant = a.result && a.result.identifier;
      evts = [];
      await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' + (o.installer ? '?installer=1' : '') });
      for (let i = 0; i < 80 && !evts.includes('Page.loadEventFired'); i++) await pause(250);
      await pause(o.attente || 1500);
    };
    // Ce que montre la carte 152.
    const carte = () => js("const plat = " + plat + "; const c = document.getElementById('tcCarteInstaller152'); const W = innerWidth, H = innerHeight;"
      + " if (!c) return { la: false, prompts: window.__prompts, carte144: !!document.getElementById('tcCarteInstaller144') };"
      + " const boite = c.firstElementChild.getBoundingClientRect(), b = document.getElementById('tcContinuer152'), t = document.getElementById('tcPlusTard152'), tx = document.getElementById('tcCarte152Texte');"
      + " const dessus = document.elementFromPoint(Math.round((boite.left + boite.right) / 2), Math.round((boite.top + boite.bottom) / 2));"
      + " const bb = b ? b.getBoundingClientRect() : null, ps = tx ? Array.prototype.map.call(tx.querySelectorAll('p'), plat) : [];"
      + " return { la: true, cartes: document.querySelectorAll('#tcCarteInstaller152').length, carte144: !!document.getElementById('tcCarteInstaller144'), prompts: window.__prompts,"
      + " role: c.getAttribute('role'), modale: c.getAttribute('aria-modal'), icone: !!c.querySelector('img[src=\"icone-192.png\"]'),"
      + " titre: plat(document.getElementById('tcCarte152Titre')), phrases: ps, navigateur: plat(document.getElementById('tcCarte152Navigateur')),"
      + " dessus: c.contains(dessus), z: Number(getComputedStyle(c).zIndex), centre: Math.abs(boite.left - (W - boite.right)) <= 2 && boite.top >= 0 && boite.bottom <= H, largeur: Math.round(boite.width),"
      + " bouton: b ? { texte: plat(b), haut: Math.round(bb.height), large: Math.round(bb.width), police: parseFloat(getComputedStyle(b).fontSize), fond: getComputedStyle(b).backgroundColor } : null,"
      + " plusTard: t ? { texte: plat(t), police: parseFloat(getComputedStyle(t).fontSize), fond: getComputedStyle(t).backgroundColor } : null,"
      + " deborde: document.documentElement.scrollWidth - document.documentElement.clientWidth };");
    const COUPURES = "const z = document.getElementById('tcCarte152Texte'); if (!z) return -1; const fautes = []; const r = document.createRange();"
      + " for (let w = 200; w <= 360; w += 2) { z.style.width = w + 'px'; const car = []; const tw = document.createTreeWalker(z, NodeFilter.SHOW_TEXT); let n;"
      + " while ((n = tw.nextNode())) for (let i = 0; i < n.data.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getClientRects()[0]; if (q && q.width > 0) car.push({ c: n.data[i], t: Math.round(q.top), p: n.parentNode }); }"
      + " const lignes = []; car.forEach(function (x) { const l = lignes.find(function (y) { return y.p === x.p && Math.abs(y.t - x.t) < 6; }); if (l) l.s += x.c; else lignes.push({ t: x.t, p: x.p, s: x.c }); });"
      + " lignes.forEach(function (l) { const s = l.s.replace(/^[\\s\\u00a0]+|[\\s\\u00a0]+$/g, ''); if (/^[:;!?»]/.test(s) || /«$/.test(s)) fautes.push(w + ' px : « ' + s + ' »'); }); }"
      + " z.style.width = ''; return fautes.length ? fautes.slice(0, 3) : 0;";

    // A. PC 1280, Chrome : la ligne du menu ouvre notre carte, pas encore la fenêtre du navigateur.
    await ouvrir({ pc: true });
    R.ligne = await js(MENU + " const z = document.getElementById('tcInstaller140'); return { visible: z.style.display !== 'none' && z.getBoundingClientRect().height > 0, texte: z.innerText.trim() };");
    R.pc = await js(LIGNE + " return 1;") && await carte();
    R.pcCoupures = await js(COUPURES);
    await capture('1-pc-chrome');
    // B. « Plus tard » : la carte s'en va, rien d'autre ; la ligne reste.
    R.plusTard = await js("document.getElementById('tcPlusTard152').click(); await new Promise(function (r) { setTimeout(r, 300); }); const z = document.getElementById('tcInstaller140');"
      + " return { carte: !!document.getElementById('tcCarteInstaller152'), prompts: window.__prompts, ligne: z.style.display !== 'none' };");
    // C. De nouveau la ligne, puis « Continuer » : la carte s'en va, la fenêtre du navigateur s'ouvre une fois, la ligne s'en va.
    R.continuer = await js(LIGNE + " const avant = { carte: !!document.getElementById('tcCarteInstaller152'), prompts: window.__prompts };"
      + " document.getElementById('tcContinuer152').click(); await new Promise(function (r) { setTimeout(r, 400); });"
      + " return { avant: avant, carte: !!document.getElementById('tcCarteInstaller152'), prompts: window.__prompts, ligne: document.getElementById('tcInstaller140').style.display };");
    // D. Téléphone 360, Chrome sur Android : la ligne fermée, puis la carte.
    await ouvrir({ ua: UA.android });
    await js(MENU + " document.getElementById('tcInstaller140').scrollIntoView({ block: 'end' }); return 1;");
    await capture('2-telephone-360-menu');
    await js(LIGNE + " return 1;");
    R.tel = await carte();
    R.telCoupures = await js(COUPURES);
    await capture('3-telephone-360-carte');
    // E. Installé pendant que la carte est ouverte (appinstalled) : la carte s'en va.
    R.installe = await js("window.dispatchEvent(new Event('appinstalled')); await new Promise(function (r) { setTimeout(r, 200); }); return { carte: !!document.getElementById('tcCarteInstaller152'), ligne: document.getElementById('tcInstaller140').style.display };");
    // F. Edge sur PC ; Samsung Internet sur Android : la phrase reste vraie.
    await ouvrir({ pc: true, ua: UA.edge });
    await js(MENU + LIGNE + " return 1;");
    R.edge = await carte();
    await ouvrir({ ua: UA.samsung });
    await js(MENU + LIGNE + " return 1;");
    R.samsung = await carte();
    // G. Sans proposition du navigateur : la ligne n'est pas là, et l'appeler n'ouvre rien.
    await ouvrir({ pc: true, sansEvenement: true });
    R.sansEvenement = await js(MENU + " _tcInstall140 = null; tcMajInstaller140(); tcInstaller140(); await new Promise(function (r) { setTimeout(r, 200); }); return { ligne: document.getElementById('tcInstaller140').style.display, carte: !!document.getElementById('tcCarteInstaller152') };");
    // H. ?installer=1 : toujours la carte de la mission 144, avec son bouton « Installer ».
    await ouvrir({ pc: true, installer: true, attente: 2600 });
    R.installer144 = await js("const b = document.getElementById('tcInstaller144'); return { c144: !!document.getElementById('tcCarteInstaller144'), c152: !!document.getElementById('tcCarteInstaller152'), bouton: b ? b.innerText.trim() : null };");
    // I. Thème sombre : la carte reste claire et se lit.
    const CONTRASTE = "const lum = function (c) { const m = c.match(/[\\d.]+/g).map(Number); const f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };"
      + " const fond = function (el) { while (el) { const m = getComputedStyle(el).backgroundColor.match(/[\\d.]+/g); if (m && (m.length < 4 || Number(m[3]) > 0.5)) return getComputedStyle(el).backgroundColor; el = el.parentElement; } return 'rgb(255, 255, 255)'; };"
      + " const contraste = function (el) { const a = lum(getComputedStyle(el).color), b = lum(fond(el)); return Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100; };";
    await ouvrir({ pc: true, avant: " try { localStorage.setItem('tc_theme', 'dark'); } catch (e) {}" });
    R.sombre = await js(CONTRASTE + MENU + LIGNE + " const l = ['tcCarte152Titre', 'tcCarte152Navigateur', 'tcContinuer152', 'tcPlusTard152'].map(function (i) { return document.getElementById(i); }).filter(Boolean);"
      + " document.querySelectorAll('#tcCarte152Texte p').forEach(function (x) { l.push(x); });"
      + " return { sombre: getComputedStyle(document.documentElement).getPropertyValue('--text').trim(), n: l.length, contrastes: l.map(function (x) { return (x.id || 'phrase') + ' ' + contraste(x); }), mini: Math.min.apply(null, l.map(contraste)) };");
    await capture('4-pc-sombre');
    await js("try { localStorage.removeItem('tc_theme'); } catch (e) {} return 1;");
  } catch (e) { R.erreur = String(e && e.stack || e).slice(0, 400); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill('SIGKILL'); serveur.close();
  await pause(300);
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  const J = (x) => JSON.stringify(x);
  if (R.erreur) verifie('le parcours sans erreur', false, R.erreur);
  const L = R.ligne || {};
  verifie('le navigateur le permet : la ligne « Installer TimeCool sur cet appareil » est dans le menu', L.visible && /Installer TimeCool sur cet appareil$/.test(L.texte || ''), J(L));
  const A = R.pc || {};
  verifie('PC 1280 : la ligne ouvre NOTRE carte, au centre, par-dessus tout (une seule, boîte de dialogue)', A.la && A.cartes === 1 && A.dessus && A.centre && A.z >= 100000 && A.role === 'dialog' && A.modale === 'true' && !A.carte144, J(A));
  verifie('la fenêtre du navigateur ne s’ouvre pas encore', A.la && A.prompts === 0, J(A.prompts));
  verifie('l’icône et le titre « Installer TimeCool sur cet appareil »', A.icone && A.titre === 'Installer TimeCool sur cet appareil', J([A.icone, A.titre]));
  verifie('les deux phrases validées, mot pour mot', J(A.phrases) === J([T1, T2]), J(A.phrases));
  verifie('Chrome sur PC : « … confirmer : clique sur « Suivant », puis sur « Installer ». »', A.navigateur === DEBUT + 'clique sur « Suivant », puis sur « Installer ».', A.navigateur);
  verifie('le gros bouton « Continuer » (56 px de haut, toute la largeur, bleu)', A.bouton && A.bouton.texte === 'Continuer' && A.bouton.haut >= 52 && A.bouton.police >= 17 && A.bouton.large >= A.largeur - 44 && A.bouton.fond !== 'rgba(0, 0, 0, 0)', J(A.bouton));
  verifie('« Plus tard », discret (14 px au plus, sans fond)', A.plusTard && A.plusTard.texte === 'Plus tard' && A.plusTard.police <= 14 && /rgba\(0, 0, 0, 0\)|transparent/.test(A.plusTard.fond), J(A.plusTard));
  const P = R.plusTard || {};
  verifie('« Plus tard » : la carte s’en va, sans fenêtre du navigateur ; la ligne reste', P.carte === false && P.prompts === 0 && P.ligne === true, J(P));
  const C = R.continuer || {};
  verifie('« Continuer » : la carte s’en va, la fenêtre du navigateur s’ouvre une fois ; la ligne s’en va', C.avant && C.avant.carte === true && C.avant.prompts === 0 && C.carte === false && C.prompts === 1 && C.ligne === 'none', J(C));
  const T = R.tel || {};
  verifie('téléphone 360 : la carte au centre, sans débordement, mêmes phrases', T.la && T.centre && T.dessus && T.deborde <= 0 && J(T.phrases) === J([T1, T2]) && T.titre === 'Installer TimeCool sur cet appareil' && T.bouton && T.bouton.texte === 'Continuer', J(T));
  verifie('Chrome sur Android : « … confirmer : touche « Installer ». »', T.navigateur === DEBUT + 'touche « Installer ».', T.navigateur);
  verifie('aucune ligne qui commence par « : » ou « » », ni ne finit par « « » (200 à 360 px, PC et téléphone)', R.pcCoupures === 0 && R.telCoupures === 0, J([R.pcCoupures, R.telCoupures]));
  verifie('PC : rien ne déborde', A.deborde <= 0, A.deborde);
  verifie('installé pendant que la carte est ouverte : la carte et la ligne s’en vont', R.installe && R.installe.carte === false && R.installe.ligne === 'none', J(R.installe));
  verifie('Edge sur PC : « … confirmer : clique sur « Installer ». »', R.edge && R.edge.navigateur === DEBUT + 'clique sur « Installer ».', J(R.edge && R.edge.navigateur));
  verifie('un autre navigateur (Samsung Internet) : « … confirmer : suis simplement ses étapes. »', R.samsung && R.samsung.navigateur === DEBUT + 'suis simplement ses étapes.', J(R.samsung && R.samsung.navigateur));
  verifie('sans proposition du navigateur : pas de ligne, et rien ne s’ouvre', R.sansEvenement && R.sansEvenement.ligne === 'none' && R.sansEvenement.carte === false, J(R.sansEvenement));
  verifie('?installer=1 : toujours la carte de la mission 144 et son bouton « Installer », pas la nouvelle', R.installer144 && R.installer144.c144 && !R.installer144.c152 && R.installer144.bouton === 'Installer', J(R.installer144));
  const S = R.sombre || {};
  verifie('thème sombre : la carte reste claire et tout se lit (contraste d’au moins 4,5)', S.sombre === '#e8eaed' && S.n >= 6 && S.mini >= 4.5, J(S));
  if (!ok && !ko) { console.log('NON JOUÉ : 0 vérification'); process.exit(1); }
  console.log((ko ? ko + ' anomalie(s)' : 'OK') + ' : ' + ok + ' vérifications');
  process.exit(ko ? 1 : 0);
})();
