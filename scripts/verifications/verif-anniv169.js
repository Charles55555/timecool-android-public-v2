// Mission 169 (Charles, 06/12) : l'anniversaire sur la fiche du contact. Une ligne « 🎂 » sur la fiche (la date, ou « Ajouter
// son anniversaire »), ✏️ ouvre le formulaire d'anniversaire au nom du contact ; le même anniversaire est dans la page
// Anniversaires (relié par contactId ; un anniversaire saisi à la main est retrouvé par le nom, sans doublon). Un message de
// 8 s avec « Annuler ». À l'import du téléphone, la date de naissance du carnet crée l'anniversaire, sans doublon, et un
// anniversaire déjà saisi est gardé. Android lit les dates « anniversaire » du carnet.
// Mardi 8 décembre 2026, 10h ; sans réseau.
// Usage : node verif-anniv169.js <index.html> [MainActivity.java]   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
const java = fs.readFileSync(process.argv[3] || path.join(__dirname, '../../app/src/main/java/com/timecool/app/MainActivity.java'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
verifie('Android lit les dates « anniversaire » du carnet (Event.TYPE_BIRTHDAY)', /ContactsContract\.CommonDataKinds\.Event\.TYPE_BIRTHDAY/.test(java) && /Event\.START_DATE/.test(java));
verifie('Android les envoie avec chaque fiche (« anniversaire »), aussi pour une fiche sans numéro', (java.match(/o\.put\("anniversaire", annivParContact\.get\(/g) || []).length === 2);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.anniv169@exemple-timecool.fr', reference: 'REFESSAI169' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p169')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p169', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " contactsList.length = 0;"
  + " contactsList.push({ id: 'cLea', name: 'Léa Martin', phone: '', email: '', categories: [] }, { id: 'cPaul', name: 'Paul Durand', phone: '0600000001', email: '', categories: [] });"
  + " saveContacts();"
  + " birthdays = [{ id: 'bLea', name: 'Lea  MARTIN', prenom: 'Lea', nomFamille: 'MARTIN', date: '2000-05-14', year: null, agenda: false }]; saveBirthdays();"
  + " navigate('contacts');";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
// Lit l'écran : la ligne « 🎂 » de chaque fiche, le formulaire ouvert, le bandeau.
const ETAT = " const vis = function (x) { return !!(x && x.getClientRects().length); };"
  + " const ligne = function (id) { const f = document.getElementById('ctFiche_' + id); const l = f ? f.querySelector('.tc-anniv169') : null; return l ? l.textContent.replace(/\\s+/g, ' ').trim() : null; };"
  + " const form = function () { const ov = document.querySelector('.tc-mod-ov'); if (!ov) return null; const t = ov.querySelectorAll('input[type=text], input:not([type])'); const s = ov.querySelectorAll('select');"
  + "  return { ov: ov, titre: ov.querySelector('.tc-mod-tt').textContent, prenom: t[0] ? t[0].value : null, nom: t[1] ? t[1].value : null, jour: s[0] ? s[0].value : null, mois: s[1] ? s[1].value : null,"
  + "   annee: ov.querySelector('input[type=number]') }; };"
  + " const enregistrer = function () { const b = Array.prototype.filter.call(document.querySelectorAll('.tc-mod-ov button'), function (x) { return x.textContent === 'Enregistrer'; })[0]; if (b) b.click(); return !!b; };"
  + " const crayon = function (id) { const f = document.getElementById('ctFiche_' + id); const b = f ? f.querySelector('.tc-anniv169 button') : null; if (b) b.click(); return !!b; };"
  + " const barre = function () { const b = document.getElementById('tcAnnivBarre169'); return b && vis(b) ? b.textContent : null; };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-169-'));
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
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 400) }; return d.result && d.result.result ? d.result.result.value : null; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Paris' });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);
    // 1. Les dates du carnet.
    R.dates = await js(" if (typeof tcLireDateAnniversaire169 !== 'function') return null; const l = function (s) { const d = tcLireDateAnniversaire169(s); return d ? [d.jour, d.mois, d.annee] : null; };"
      + " return ['1985-03-12', '--03-12', '19850312', '12/03/1985', '0000-03-12', '1604-03-12', '2001-02-29', '--02-29', '2026-13-01', 'n’importe quoi'].map(l);");
    // 2. Les fiches : Léa (anniversaire saisi à la main, « Lea  MARTIN ») et Paul (aucun).
    R.fiches = await js(MONDE + ATT(400) + ETAT + " return { lea: ligne('cLea'), paul: ligne('cPaul') };");
    // 3. ✏️ sur Paul : le formulaire au nom de Paul ; 2 mars 1990 ; Enregistrer.
    R.paul = await js(ETAT + " crayon('cPaul');" + ATT(300) + " const f = form(); if (!f) return { pas: 'formulaire' }; const vu = { titre: f.titre, prenom: f.prenom, nom: f.nom };"
      + " const s = f.ov.querySelectorAll('select'); s[0].value = '2'; s[1].value = '3'; f.annee.value = '1990'; enregistrer();" + ATT(400)
      + " return { vu: vu, ligne: ligne('cPaul'), barre: barre(), b: birthdays.filter(function (x) { return x.contactId === 'cPaul'; }).map(function (x) { return [x.name, x.date, x.year]; }) };");
    // 4. La page Anniversaires montre Paul ; puis « Annuler » (dans les 8 s) retire l'anniversaire.
    R.page = await js(ETAT + " navigate('birthdays');" + ATT(300) + " const t = document.getElementById('birthdaysList').innerText; navigate('contacts');" + ATT(300)
      + " document.querySelector('#tcAnnivBarre169 button').click();" + ATT(300)
      + " return { page: /Paul Durand/.test(t), apres: ligne('cPaul'), n: birthdays.filter(function (x) { return x.contactId === 'cPaul'; }).length, barre: barre() };");
    // 5. ✏️ sur Léa : le même anniversaire (14 mai), passé au 15 mai, relié ; pas de doublon.
    R.lea = await js(ETAT + " crayon('cLea');" + ATT(300) + " const f = form(); if (!f) return { pas: 'formulaire' }; const vu = { titre: f.titre, jour: f.jour, mois: f.mois };"
      + " f.ov.querySelectorAll('select')[0].value = '15'; enregistrer();" + ATT(400)
      + " return { vu: vu, ligne: ligne('cLea'), b: birthdays.map(function (x) { return [x.id, x.date, x.contactId || null]; }) };");
    // 6. L'import du téléphone, avec les dates du carnet.
    R.import = await js(ETAT + " let toast = ''; const st = showToast; showToast = function (m) { toast = m; return st.apply(this, arguments); };"
      + " tcContactsRecus(JSON.stringify([{ nom: 'Léa Martin', telephone: '', email: '', anniversaire: '1988-01-01' }, { nom: 'Nora Petit', telephone: '0611', email: '', anniversaire: '--07-21' },"
      + "  { nom: 'Nora Petit', telephone: '0622', email: '', anniversaire: '--07-21' }, { nom: 'Sam Roy', telephone: '0633', email: '' }, { nom: 'Zoé Bad', telephone: '0644', email: '', anniversaire: '2001-02-29' }]));"
      + " showToast = st;" + ATT(300)
      + " const nora = contactsList.find(function (c) { return c.name === 'Nora Petit'; });"
      + " return { toast: toast, b: birthdays.map(function (x) { return [x.name, x.date, x.year, x.contactId === (nora && nora.id) ? 'nora' : (x.contactId || null)]; }), nora: nora ? ligne(nora.id) : null };");
    // 7. « 1 an » (chef) : fiche (âge aujourd'hui), page Anniversaires (âge au prochain anniversaire), agenda ; moins d'un an : rien.
    R.ans = await js(ETAT + " contactsList.push({ id: 'cBebe', name: 'Bébé Roux', phone: '', email: '', categories: [] }, { id: 'cNoe', name: 'Noé Lune', phone: '', email: '', categories: [] }); saveContacts();"
      + " birthdays.push({ id: 'bBebe', name: 'Bébé Roux', prenom: 'Bébé', nomFamille: 'Roux', date: '2025-06-01', year: 2025, agenda: false, contactId: 'cBebe' },"
      + "  { id: 'bNoe', name: 'Noé Lune', prenom: 'Noé', nomFamille: 'Lune', date: '2025-12-20', year: 2025, agenda: true, contactId: 'cNoe' }); saveBirthdays();"
      + " renderContacts();" + ATT(300) + " const fiche = { bebe: ligne('cBebe'), noe: ligne('cNoe') };"
      + " navigate('birthdays');" + ATT(300) + " const t = document.getElementById('birthdaysList').innerText.replace(/\\s+/g, ' ');"
      + " const rep = tcReperesDuJour('2026-12-20').map(function (r) { return r.nom; });"
      + " return { fiche: fiche, page: { noe: /Noé Lune[^·]*· 1 an(?!s)/.test(t), bebe: /Bébé Roux[^·]*· 2 ans/.test(t), uns: / 1 ans/.test(t) }, rep: rep };");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  verifie('les dates du carnet : avec ou sans année, formats courants ; année inconnue (0000, 1604) ignorée ; date impossible refusée',
    j(R.dates) === j([[12, 3, 1985], [12, 3, null], [12, 3, 1985], [12, 3, 1985], [12, 3, null], [12, 3, null], null, [29, 2, null], null, null]), j(R.dates));
  const f = R.fiches || {};
  verifie('fiche de Léa : l’anniversaire saisi à la main (« Lea MARTIN ») est retrouvé : « 🎂 14 mai »', f.lea === '🎂 14 mai✏️', j(f));
  verifie('fiche de Paul : « 🎂 Ajouter son anniversaire » avec ✏️', f.paul === '🎂 Ajouter son anniversaire✏️', j(f));
  const p = R.paul || {}, pv = p.vu || {};
  verifie('✏️ ouvre « Anniversaire de Paul Durand », prénom et nom déjà écrits', pv.titre === 'Anniversaire de Paul Durand' && pv.prenom === 'Paul' && pv.nom === 'Durand', j(p));
  verifie('Enregistrer : l’anniversaire est relié à Paul (2 mars 1990) et la fiche le montre, avec l’âge', j(p.b) === j([['Paul Durand', '1990-03-02', 1990]]) && p.ligne === '🎂 2 mars 1990 (36 ans)✏️', j(p));
  verifie('le message dit ce qui est fait et où le retrouver, avec « Annuler »', p.barre === '🎂 C’est noté : Paul Durand, le 2 mars. Il est aussi dans Anniversaires.Annuler', j(p.barre));
  const pg = R.page || {};
  verifie('la page Anniversaires le montre ; « Annuler » le retire, la fiche revient à « Ajouter son anniversaire »', pg.page === true && pg.n === 0 && pg.apres === '🎂 Ajouter son anniversaire✏️' && pg.barre === null, j(pg));
  const l = R.lea || {}, lv = l.vu || {};
  verifie('✏️ sur Léa ouvre l’anniversaire saisi (14 mai) au nom de Léa', lv.titre === 'Anniversaire de Léa Martin' && lv.jour === '14' && lv.mois === '5', j(l));
  verifie('modifié : le même anniversaire (pas de doublon), relié à Léa, 15 mai', j(l.b) === j([['bLea', '2000-05-15', 'cLea']]) && l.ligne === '🎂 15 mai✏️', j(l));
  const im = R.import || {};
  verifie('import : la date du carnet crée l’anniversaire de Nora (21 juillet, sans année), une seule fois', j((im.b || []).filter(function (x) { return x[3] === 'nora'; })) === j([['Nora Petit', '2000-07-21', null, 'nora']]) && im.nora === '🎂 21 juillet✏️', j(im));
  verifie('import : l’anniversaire déjà saisi de Léa est gardé (pas remplacé par le 1er janvier, pas de doublon) ; date impossible ignorée', (im.b || []).length === 2 && j(im.b[0]) === j(['Lea MARTIN', '2000-05-15', null, 'cLea']), j(im.b));
  verifie('import : le message compte les anniversaires ajoutés', im.toast === '✅ 3 contacts importés, 1 anniversaire ajouté dans Anniversaires', j(im.toast));
  const an = R.ans || {}, af = an.fiche || {}, ap = an.page || {};
  verifie('fiche : « (1 an) » ; moins d’un an : pas d’âge', af.bebe === '🎂 1 juin 2025 (1 an)✏️' && af.noe === '🎂 20 décembre 2025✏️', j(an));
  verifie('page Anniversaires : « · 1 an », « · 2 ans », jamais « 1 ans »', ap.noe === true && ap.bebe === true && ap.uns === false, j(an));
  verifie('agenda : « Noé Lune (1 an) »', Array.isArray(an.rep) && an.rep.indexOf('Noé Lune (1 an)') > -1, j(an.rep));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
