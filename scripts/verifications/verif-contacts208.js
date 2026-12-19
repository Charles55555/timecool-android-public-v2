// Mission 208 (Google Play) : avant l'import du carnet de contacts, une fenêtre centrée dit ce qui part sur le serveur.
// « Importer » lance la lecture (demande d'autorisation Android puis envoi), « Annuler » ou un appui à côté : rien n'est lu.
// À chaque import, pas seulement la première fois. iPhone (pas de lecture du carnet) et version web : comme avant.
// Usage : node verif-contacts208.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net'), http = require('http');
const { spawn } = require('child_process');
const racine = path.join(__dirname, '../..');
const page = fs.readFileSync(process.argv[2] || path.join(racine, 'app/src/main/assets/index.html'), 'utf8');
const lire = (f) => { try { return fs.readFileSync(path.join(racine, f), 'utf8'); } catch (e) { return ''; } };
const j = (x) => JSON.stringify(x);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 400) : '')); };
const TEXTE = 'TimeCool va copier les noms, les numéros, les e-mails et les dates d’anniversaire de ton carnet sur son serveur. '
  + 'Ils servent à prendre rendez-vous avec tes contacts et à voir qui a déjà TimeCool. '
  + 'Ils ne sont pas vendus ni donnés à d’autres. Tu peux les supprimer quand tu veux.';

function extraire(nom) {
  const asy = page.indexOf('async function ' + nom + '(');
  const debut = asy > -1 ? asy : page.indexOf('function ' + nom + '(');
  if (debut < 0) return '';
  let n = 0;
  for (let k = page.indexOf('{', debut); k < page.length; k++) {
    if (page[k] === '{') n++;
    else if (page[k] === '}') { n--; if (n === 0) return page.slice(debut, k + 1); }
  }
  return '';
}

(async function () {
  console.log('-- A. Tous les chemins d import passent par la fenêtre --');
  const imp = extraire('importPhoneContacts');
  verifie('un seul appel au carnet du téléphone dans la page (TimeCoolNatif.demanderContacts)', (page.match(/TimeCoolNatif\.demanderContacts\(/g) || []).length === 1 && imp.includes('window.TimeCoolNatif.demanderContacts();'));
  const iConf = imp.indexOf('await tcConfirm(TC_CONTACTS_TEXTE208'), iLecture = imp.indexOf('window.TimeCoolNatif.demanderContacts();');
  verifie('dans importPhoneContacts, la fenêtre vient avant la lecture, et un refus s arrête là', iConf > -1 && iConf < iLecture && /if \(!accepte\) return;/.test(imp.slice(iConf, iLecture)));
  verifie('les deux boutons « Importer mes contacts » (page Contacts, bulle de Charly) appellent importPhoneContacts', (page.match(/onclick="importPhoneContacts\(\)"/g) || []).length === 2);
  const java = lire('app/src/main/java/com/timecool/app/MainActivity.java');
  verifie('Android : READ_CONTACTS n est demandée que par demanderContacts', (java.match(/permission\.READ_CONTACTS/g) || []).length === 2 && /public void demanderContacts\(\) \{\s+if \(checkSelfPermission\(android\.Manifest\.permission\.READ_CONTACTS\)/.test(java));
  verifie('Android : le carnet n est lu que par demanderContacts ou après l accord de l autorisation', (java.match(/envoyerContactsALaPage\(\)/g) || []).length === 3);
  verifie('iPhone : le pont ne lit pas le carnet (il le dit), inchangé', /demanderContacts: function \(\) \{ envoyer\('contactsPasEncore'\); \}/.test(lire('ios/TimeCool/pont.js')));
  verifie('le texte de la fenêtre, mot pour mot', page.includes("const TC_CONTACTS_TITRE208 = 'Importer tes contacts';")
    && page.includes("const TC_CONTACTS_TEXTE208 = 'TimeCool va copier les noms, les numéros, les e-mails et les dates d’anniversaire de ton carnet sur son serveur. '\n  + 'Ils servent à prendre rendez-vous avec tes contacts et à voir qui a déjà TimeCool. '\n  + 'Ils ne sont pas vendus ni donnés à d’autres. Tu peux les supprimer quand tu veux.';"));
  verifie('ce qui est copié est bien ce que lit Android : nom, numéro, e-mail, anniversaire', ['"nom"', '"telephone"', '"email"', '"anniversaire"'].every((k) => java.includes('o.put(' + k)));
  verifie('un contact se supprime (et sa suppression part au serveur : contenu vide)', /async function deleteContact\(id\) \{/.test(page) && lire('backend/api/index.php').includes("$supprime = array_key_exists('contenu', $e) && $e['contenu'] === null;"));
  verifie('la version web garde sa fenêtre d avant (8 contacts d exemple)', imp.includes("'📱 Importer mes contacts du téléphone\\n\\n⚠️ Cette fonctionnalité nécessite l\\'application Android officielle.\\n\\nVeux-tu importer 8 contacts d\\'exemple pour tester l\\'interface ?'"));

  console.log('-- B. Dans Chrome : la fenêtre, ses deux boutons, à chaque import --');
  const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
  const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
  if (!exe) { verifie('Chrome (NON JOUÉ : pas de Chrome sur ce poste)', false); return fin(); }
  const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-208-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((ok2) => { const i = ++id; att.set(i, ok2); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: '(async function () { ' + e + ' })()', awaitPromise: true, returnByValue: true });
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 400) }; return d.result && d.result.result ? d.result.result.value : null; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    // Le pont d'Android (avec canal) ou de l'iPhone (sans), simulé : il compte les lectures du carnet ; le reste ne fait rien.
    const PONT = "window.__lu = 0; window.__pont = function (android) { const base = { estNatif: function () { return true; }, demanderContacts: function () { window.__lu++; } };"
      + " if (android) base.canal = function () { return 'play'; };"
      + " window.TimeCoolNatif = new Proxy(base, { get: function (t, k) { if (k in t) return t[k]; if (k === 'canal') return undefined; return function () { return ''; }; } }); };";
    const ETAT = "const ov = Array.from(document.querySelectorAll('.tc-mod-ov')); const b = ov.length ? ov[ov.length - 1].querySelector('.tc-mod') : null;"
      + " const r = b ? b.getBoundingClientRect() : null;"
      + " return { fenetres: ov.length, lu: window.__lu, titre: b ? (b.querySelector('.tc-mod-tt') || {}).textContent : null, icone: b ? (b.querySelector('.tc-mod-ic') || {}).textContent : null,"
      + "   texte: b ? (b.querySelector('.tc-mod-tx') || {}).textContent : null, boutons: b ? Array.from(b.querySelectorAll('button')).map(function (x) { return x.textContent; }) : [],"
      + "   boite: r ? { g: Math.round(r.left), d: Math.round(r.right), h: Math.round(r.top), b: Math.round(r.bottom) } : null, ecran: { l: window.innerWidth, h: window.innerHeight },"
      + "   lecture: document.body.innerText.indexOf('Lecture du carnet') > -1 };";
    const ouvrir = async (w, h, mobile) => {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
      await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/?w=' + w }); await pause(2500);
      return js("try { localStorage.setItem('tc_permissions_shown', '1'); } catch (e) {}"
        + " document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
        + " if (typeof hideAuthFlow === 'function') hideAuthFlow(); navigate('contacts'); await new Promise(function (r) { setTimeout(r, 400); }); " + PONT + " return true;");
    };
    const lancer = "window.__pont(true); importPhoneContacts(); await new Promise(function (r) { setTimeout(r, 400); }); ";
    const appuyer = (libelle) => "const bs = Array.from(document.querySelectorAll('.tc-mod-ov .tc-mod button')); const x = bs.find(function (y) { return y.textContent === '" + libelle + "'; }); if (x) x.click(); await new Promise(function (r) { setTimeout(r, 500); }); ";

    for (const [w, h, mobile] of [[360, 740, true], [1280, 800, false]]) {
      const o = await ouvrir(w, h, mobile);
      if (o !== true) { verifie(w + ' px : la page s ouvre', false, j(o)); continue; }
      const e1 = await js(lancer + ETAT);
      verifie(w + ' px : « Importer mes contacts » ouvre la fenêtre, avant toute lecture du carnet', e1.fenetres === 1 && e1.lu === 0 && !e1.lecture, j(e1));
      verifie(w + ' px : titre « Importer tes contacts », icône 📱, le texte mot pour mot', e1.titre === 'Importer tes contacts' && e1.icone === '📱' && e1.texte === TEXTE, j([e1.titre, e1.icone, e1.texte]));
      verifie(w + ' px : deux boutons, « Annuler » et « Importer »', j(e1.boutons) === j(['Annuler', 'Importer']), j(e1.boutons));
      const bx = e1.boite || {};
      verifie(w + ' px : fenêtre centrée et entière à l écran', e1.boite && Math.abs(bx.g - (e1.ecran.l - bx.d)) <= 2 && Math.abs(bx.h - (e1.ecran.h - bx.b)) <= 2 && bx.g >= 0 && bx.h >= 0 && bx.d <= e1.ecran.l && bx.b <= e1.ecran.h, j([bx, e1.ecran]));
      const e2 = await js(appuyer('Annuler') + ETAT);
      verifie(w + ' px : « Annuler » ferme la fenêtre, rien n est lu ni annoncé', e2.fenetres === 0 && e2.lu === 0 && !e2.lecture, j(e2));
      const e3 = await js(lancer + ETAT);
      verifie(w + ' px : un nouvel import rouvre la fenêtre (à chaque fois)', e3.fenetres === 1 && e3.lu === 0, j(e3));
      const e4 = await js(appuyer('Importer') + ETAT);
      verifie(w + ' px : « Importer » ferme la fenêtre et lance la lecture du carnet, une fois', e4.fenetres === 0 && e4.lu === 1 && e4.lecture, j(e4));
      const e5 = await js(lancer + "importPhoneContacts(); await new Promise(function (r) { setTimeout(r, 300); }); " + ETAT);
      verifie(w + ' px : après un import, la fenêtre revient encore ; deux appuis rapides, une seule fenêtre', e5.fenetres === 1 && e5.lu === 1, j(e5));
      const e6 = await js("const fond = document.querySelector('.tc-mod-ov'); if (fond) fond.click(); await new Promise(function (r) { setTimeout(r, 500); }); " + ETAT);
      verifie(w + ' px : un appui à côté de la fenêtre vaut « Annuler »', e6.fenetres === 0 && e6.lu === 1, j(e6));
    }
    const i1 = await js("window.__lu = 0; window.__pont(false); importPhoneContacts(); await new Promise(function (r) { setTimeout(r, 400); }); " + ETAT);
    verifie('iPhone (le carnet n y est pas lu) : pas de fenêtre, le pont répond lui-même comme avant', i1.fenetres === 0 && i1.lu === 1, j(i1));
    const w1 = await js("window.__lu = 0; delete window.TimeCoolNatif; importPhoneContacts(); await new Promise(function (r) { setTimeout(r, 400); });"
      + " return { fenetre208: Array.from(document.querySelectorAll('.tc-mod-tt')).some(function (x) { return x.textContent === 'Importer tes contacts'; }), lu: window.__lu,"
      + " web: document.body.innerText.indexOf('application Android officielle') > -1 };");
    verifie('version web : pas cette fenêtre, sa fenêtre d avant (application Android, contacts d exemple)', w1 && !w1.fenetre208 && w1.lu === 0 && w1.web, j(w1));
  } catch (e) { verifie('Chrome : le passage se joue jusqu au bout', false, e && e.stack); }
  finally { try { ws && ws.close(); } catch (e) {} chrome.kill(); serveur.close(); try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {} }
  fin();
})();
function fin() {
  console.log((ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) : 'OK : ' + ok + ' vérifications') + '.');
  process.exit(ko ? 1 : 0);
}
