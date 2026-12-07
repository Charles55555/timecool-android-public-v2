// Mission 174 (Charles, 07/12) : « Mon adresse de départ ». Dans Paramètres, une seule adresse, vide par défaut. Vide : rien ne
// change. Remplie : chaque « Y aller » part de là (origin de Google Maps), et le temps de trajet (fiche, Charly) aussi, jamais la
// position de l'appareil ; « ma position actuelle » dite exprès reste la position de l'appareil. Un réglage du compte (clé tc_,
// famille « réglage », synchronisé). Dans la démonstration, « Y aller » part aussi de cette adresse. Sans réseau ni Google.
// Usage : node verif-depart174.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

console.log('-- A. Dans le code --');
verifie('la clé du réglage : tc_adresse_depart', page.indexOf("const TC_ADRESSE_DEPART_CLE = 'tc_adresse_depart';") > -1);
verifie('le texte d aide, mot pour mot', page.indexOf('« Y aller » et le temps de trajet de Charly partiront de cette adresse. Laisse vide pour partir de là où tu es.') > -1);
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.depart174@exemple-timecool.fr', reference: 'REFESSAI174' });
const PREPARER = "try { if (!sessionStorage.getItem('__p174')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p174', '1'); } } catch (e) {}";
// Le monde de l'essai : ni réseau ni Google ; les liens ouverts et les appels au relais sont notés ; une position d'appareil fixe.
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}"
  + " tcCharlyPret = function () { return true; }; tcGooglePret = function () { return true; };"
  + " window.__urls = []; window.__corps = []; tcOuvrirAilleurs = function (u) { window.__urls.push(u); };"
  + " navigator.geolocation.getCurrentPosition = function (ok) { ok({ coords: { latitude: 48.85, longitude: 2.35, accuracy: 10 } }); };"
  + " tcRelais = async function (f, corps) { window.__corps.push({ f: f, corps: corps }); return { ok: true, json: async function () { return { routes: [{ duration: '1200s', staticDuration: '1000s', distanceMeters: 8000 }] }; } }; };";
const DEST = '8 rue Oberkampf, 75011 Paris';

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-174-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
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
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);
    const D = JSON.stringify(DEST);
    // 1. Champ vide : rien ne change.
    R.vide = await js(MONDE + " navigate('settings'); await new Promise(function (r) { setTimeout(r, 500); });"
      + " const z = document.getElementById('tcAdresseDepartZone'), v = document.getElementById('tcLienVisioZone');"
      + " const ordre = !!(z && v && (v.compareDocumentPosition(z) & Node.DOCUMENT_POSITION_FOLLOWING));"
      + " const titre = z ? z.parentNode.innerText.split('\\n')[0] : null;"
      + " tcYAller(" + D + "); const url = window.__urls.pop(); const t = await tcEstimerTrajet(" + D + "); const o = window.__corps.pop().corps.origin;"
      + " return { zone: !!z, ordre: ordre, titre: titre, champ: (document.getElementById('tcAdresseDepartChamp') || {}).value, texte: z ? z.innerText : null, retirer: z ? /Retirer/.test(z.innerText) : null,"
      + "  url: url, origine: o, depuis: t.depuisAdresse, cle: localStorage.getItem('tc_adresse_depart') };");
    // 1 bis. Règles d'or 2 et 4 : la ligne d'état sous les boutons ; le refus dit la vraie raison.
    R.ecran = await js("const bas = function () { const b = Array.from(document.querySelectorAll('#tcAdresseDepartZone button')).find(function (x) { return /Enregistrer/.test(x.textContent); }); const e = document.getElementById('tcAdresseDepartEtat'); return { sous: e.getBoundingClientRect().top >= b.getBoundingClientRect().bottom, texte: e.textContent }; };"
      + " const clic = function (v) { document.getElementById('tcAdresseDepartChamp').value = v; Array.from(document.querySelectorAll('#tcAdresseDepartZone button')).find(function (x) { return /Enregistrer/.test(x.textContent); }).click(); return bas(); };"
      + " return { depart: bas(), vide: clic(''), balise: clic('12 rue <A> Paris'), cle: localStorage.getItem('tc_adresse_depart') };");
    // 2. Remplie par l'écran (champ + Enregistrer).
    R.remplie = await js("const c = document.getElementById('tcAdresseDepartChamp'); c.value = '  15 avenue  de l’Opéra, 75001 Paris '; "
      + " Array.from(document.querySelectorAll('#tcAdresseDepartZone button')).find(function (b) { return /Enregistrer/.test(b.textContent); }).click();"
      + " await new Promise(function (r) { setTimeout(r, 300); }); const z = document.getElementById('tcAdresseDepartZone'); const toast = document.getElementById('toast').textContent;"
      + " const _e = document.getElementById('tcAdresseDepartEtat'), _b = Array.from(z.querySelectorAll('button')).pop(); const sous = _e.getBoundingClientRect().top >= _b.getBoundingClientRect().bottom;"
      + " tcYAller(" + D + "); const url = window.__urls.pop();"
      + " const t = await tcEstimerTrajet(" + D + "); const o = window.__corps.pop().corps.origin;"
      + " await tcEstimerTrajet(" + D + ", { positionAppareil: true }); const o2 = window.__corps.pop().corps.origin;"
      + " await tcEstimerTrajet(" + D + ", { origine: '1 place de la Bastille, 75011 Paris' }); const o3 = window.__corps.pop().corps.origin;"
      + " const zt = document.createElement('div'); zt.id = 'emTrajet'; document.body.appendChild(zt); await tcTempsDeTrajet(" + D + "); const fiche = zt.innerText; zt.remove();"
      + " charlyIA.history.length = 0; navigate('assistant'); await tcGererDemandeTrajet('combien de temps pour aller au 8 rue Oberkampf', " + D + ");"
      + " const charly = charlyIA.history[charlyIA.history.length - 1].content;"
      + " return { cle: localStorage.getItem('tc_adresse_depart'), texte: z ? z.innerText : null, retirer: z ? /Retirer/.test(z.innerText) : null, url: url, origine: o, depuis: t.depuisAdresse,"
      + "  positionAppareil: o2, origineDite: o3, toast: toast, sous: sous, fiche: fiche, charly: charly, reglage: tcCleReglage('tc_adresse_depart'),"
      + "  synchro: TC_SYNC_TYPES.reglage.lire().some(function (x) { return x.id === 'tc_adresse_depart' && x.v === '15 avenue de l’Opéra, 75001 Paris'; }) };");
    // 2 bis. Règle d'or 5 : la phrase de retour de Charly marche (chemin rapide, adresse de départ remplie).
    R.ici = await js("charlyIA.history.length = 0; window.__corps.length = 0; const q = 'combien de temps pour aller au 8 rue Oberkampf, 75011 Paris depuis ma position actuelle';"
      + " await tcGererDemandeTrajet(q, detecterDemandeTrajet(q)); const c = window.__corps.pop(); return { cle: localStorage.getItem('tc_adresse_depart'), corps: c ? c.corps : null, charly: charlyIA.history[charlyIA.history.length - 1].content };");
    // 3. « Calculer trajet » : « ma position actuelle » dite exprès reste la position de l'appareil.
    R.etapes = await js("charlyIA.history.length = 0; tcDemarrerCalculTrajet('Calculer trajet'); await tcRepondreEtapeTrajet('ma position actuelle'); await tcRepondreEtapeTrajet(" + D + ");"
      + " window.__corps.length = 0; await tcRepondreEtapeTrajet('14h30'); const c = window.__corps.filter(function (x) { return x.f === 'google/itineraire'; }).pop(); return c ? c.corps.origin : null;");
    // 4. Saisies refusées : rien ne change.
    R.saisie = await js("return { court: tcDefinirAdresseDepart('ab'), long: tcDefinirAdresseDepart('x'.repeat(201)), balise: tcDefinirAdresseDepart('<b>12 rue</b>'), cle: localStorage.getItem('tc_adresse_depart') };");
    // 5. La démonstration : « Y aller » part aussi de l'adresse de départ.
    R.demo = await js("await tcOuvrirDemo({ valerie: true }); await new Promise(function (r) { setTimeout(r, 1500); });"
      + " const ev = events.find(function (e) { return e && e.lieu && e.lieu.length > 5; }); window.__urls.length = 0; tcYAller(ev ? ev.lieu : " + D + ");"
      + " const url = window.__urls.pop() || null; tcQuitterDemo(); await new Promise(function (r) { setTimeout(r, 800); }); return { url: url };");
    // 6. Retirer : de nouveau comme avant.
    R.retire = await js("navigate('settings'); await new Promise(function (r) { setTimeout(r, 400); });"
      + " Array.from(document.querySelectorAll('#tcAdresseDepartZone button')).find(function (b) { return /Retirer/.test(b.textContent); }).click(); await new Promise(function (r) { setTimeout(r, 300); });"
      + " tcYAller(" + D + "); const url = window.__urls.pop(); const t = await tcEstimerTrajet(" + D + "); const o = window.__corps.pop().corps.origin;"
      + " return { cle: localStorage.getItem('tc_adresse_depart'), url: url, origine: o, depuis: t.depuisAdresse, texte: document.getElementById('tcAdresseDepartZone').innerText };");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (sans réseau ni Google) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const j = (x) => JSON.stringify(x || null);
  const PLATEFORME = 'https://www.google.com/maps/dir/?api=1';
  const v = R.vide || {};
  verifie('Paramètres : la rubrique « 🏠 Mon adresse de départ », juste après « Mon lien visio », vide par défaut, sans « Retirer »', v.zone && v.ordre && /Mon adresse de départ/i.test(v.titre || '') && v.champ === '' && v.retirer === false && v.cle === null, j(v));
  verifie('règle d or 4 : sous le titre, « « Y aller » et le temps de trajet de Charly partiront de cette adresse. Laisse vide pour partir de là où tu es. »', /«\u00a0Y aller\u00a0» et le temps de trajet de Charly partiront de cette adresse\. Laisse vide pour partir de là où tu es\./.test(v.texte || ''), v.texte);
  verifie('règle d or 4 : vide, « Pas d’adresse pour l’instant. », et « là où tu es » une seule fois dans la rubrique', /Pas d’adresse pour l’instant\./.test(v.texte || '') && (v.texte || '').split('là où tu es').length === 2, v.texte);
  const e = R.ecran || {};
  verifie('règle d or 2 : la ligne d état est sous les boutons (au départ, champ vide, adresse avec < >)', !!(e.depart && e.depart.sous && e.vide && e.vide.sous && e.balise && e.balise.sous), j(e));
  verifie('règle d or 4 : champ vide, « Écris d’abord ton adresse… » ; « 12 rue <A> Paris », « Enlève les signes < et >. » (pas « trop ») ; rien d enregistré', !!(e.vide && /^Écris d’abord ton adresse/.test(e.vide.texte) && e.balise && e.balise.texte === 'Enlève les signes < et >.' && e.cle === null), j(e));
  verifie('vide : « Y aller » comme avant (destination seule) ; le trajet part de la position de l appareil', v.url === PLATEFORME + '&destination=8%20rue%20Oberkampf%2C%2075011%20Paris' && v.origine && v.origine.location && v.depuis === false, j(v));
  const r = R.remplie || {};
  verifie('Enregistrer : l adresse est rangée (espaces nettoyés), « ✓ Ton adresse de départ est enregistrée. », et « Retirer » apparaît', r.cle === '15 avenue de l’Opéra, 75001 Paris' && /✓ Ton adresse de départ est enregistrée\./.test(r.texte || '') && r.retirer === true && r.sous === true, j(r));
  verifie('règle d or 5 (chef, 07/12) : « 🏠 Adresse de départ enregistrée. Pour l’enlever : touche « Retirer ». »', /^🏠 Adresse de départ enregistrée\. Pour l’enlever\u00a0: touche «\u00a0Retirer\u00a0»\.$/.test(r.toast || ''), r.toast);
  verifie('remplie : « Y aller » ajoute l adresse en départ (origin), avant la destination', r.url === PLATEFORME + '&origin=15%20avenue%20de%20l%E2%80%99Op%C3%A9ra%2C%2075001%20Paris&destination=8%20rue%20Oberkampf%2C%2075011%20Paris', r.url);
  verifie('remplie : le temps de trajet part de cette adresse, jamais de la position de l appareil', r.origine && r.origine.address === '15 avenue de l’Opéra, 75001 Paris' && !r.origine.location && r.depuis === true, j(r.origine));
  verifie('« ma position actuelle » (positionAppareil) : la position de l appareil ; une adresse dite : cette adresse', r.positionAppareil && r.positionAppareil.location && r.origineDite && r.origineDite.address === '1 place de la Bastille, 75011 Paris', j([r.positionAppareil, r.origineDite]));
  verifie('la fiche du rendez-vous dit « Depuis ton adresse de départ » sous la durée', /de trajet[\s\S]*Depuis ton adresse de départ/.test(r.fiche || ''), r.fiche);
  verifie('règle d or 5 : Charly, « 🚗 Depuis ton adresse de départ, vers 8 rue Oberkampf… : compte entre … minutes. Pour partir de là où tu es, ajoute « depuis ma position actuelle » à ta demande. »', /^🚗 Depuis ton adresse de départ, vers 8 rue Oberkampf, 75011 Paris \(8 km\) : compte entre 17 et 22 minutes avec le trafic actuel\. Pour partir de là où tu es, ajoute «\u00a0depuis ma position actuelle\u00a0» à ta demande\.$/.test(r.charly || ''), r.charly);
  verifie('chef, 07/12 : l adresse elle-même n est jamais écrite, ni dans la fiche ni dans la réponse de Charly (seulement « ton adresse de départ »)', !/Op[ée]ra|15 avenue/i.test((r.fiche || '') + ' ' + (r.charly || '')), j([r.fiche, r.charly]));
  const i = R.ici || {};
  verifie('règle d or 5 et 6 : « … 8 rue Oberkampf, 75011 Paris depuis ma position actuelle » : la position de l appareil, la bonne arrivée, « 🚗 Depuis ta position actuelle, vers … »', !!(i.cle && i.corps && i.corps.origin && i.corps.origin.location && !i.corps.origin.address) && /^🚗 Depuis ta position actuelle, vers 8 rue Oberkampf, 75011 Paris \(8 km\) : compte entre 17 et 22 minutes avec le trafic actuel\.$/.test(i.charly || ''), j(i));
  verifie('un réglage du compte : synchronisé par la famille « réglage »', r.reglage === true && r.synchro === true, j([r.reglage, r.synchro]));
  verifie('« Calculer trajet », départ « ma position actuelle » : la position de l appareil, même avec l adresse de départ', R.etapes && R.etapes.location && !R.etapes.address, j(R.etapes));
  const s = R.saisie || {};
  verifie('trop court, trop long, avec des balises : refusé, l adresse d avant reste', s.court === false && s.long === false && s.balise === false && s.cle === '15 avenue de l’Opéra, 75001 Paris', j(s));
  verifie('démonstration : « Y aller » part aussi de l adresse de départ (la position n apparaît pas)', R.demo && /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&origin=15%20avenue%20de%20l%E2%80%99Op%C3%A9ra%2C%2075001%20Paris&destination=[^&#]+$/.test(R.demo.url || ''), j(R.demo));
  const t = R.retire || {};
  verifie('Retirer : plus d adresse, « Y aller » et le trajet comme avant', t.cle === null && t.url === PLATEFORME + '&destination=8%20rue%20Oberkampf%2C%2075011%20Paris' && t.origine && t.origine.location && t.depuis === false
    && /Pas d’adresse pour l’instant\./.test(t.texte || '') && !/part de là/.test(t.texte || ''), j(t));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
