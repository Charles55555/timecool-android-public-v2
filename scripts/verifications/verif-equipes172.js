// Mission 172 (Charles, 06/12) : « Créer mes équipes de travail ». Une équipe est un groupe de la messagerie (mêmes données, même
// synchronisation). Contacts : le bouton ; la liste ; le nom ; les membres (2 à 30, recherche) ; la fiche (renommer, ajouter,
// retirer, supprimer). Charly reconnaît le nom d'une équipe : ses membres avec TimeCool sont cités, ceux sans TimeCool dits. Le
// vocabulaire de la messagerie et de Maya dit « équipe » ; « Groupe sanguin », « Séance de groupe », « RDV de groupe »,
// « rendez-vous à plusieurs » ne bougent pas. Sans réseau. TC_CAPTURES=<dossier> : les captures des écrans.
// Usage : node verif-equipes172.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);
const CAPT = process.env.TC_CAPTURES || '';

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
const nb = (s) => page.split(s).length - 1;
verifie('« Groupe sanguin », « Séance de groupe », « RDV de groupe », « rendez-vous à plusieurs » toujours là', nb('Groupe sanguin') >= 2 && nb('Séance de groupe') >= 1 && nb('RDV de groupe') >= 4 && nb('rendez-vous à plusieurs') >= 20);
verifie('le vocabulaire « équipe » : plus de « Nouveau groupe », « Mes groupes », « Gérer mes groupes » (menu), « Créer le groupe », « Donne un nom au groupe »',
  nb('Nouveau groupe</div>') === 0 && nb('« 👥 Nouveau groupe »') === 0 && nb('👥 Mes groupes') === 0 && nb('Gérer mes groupes</div>') === 0 && nb('Cr\\u00e9er le groupe') === 0 && nb('Donne un nom au groupe') === 0
  && nb('Nouvelle équipe') >= 1 && nb('Gérer mes équipes') >= 2);
const fiche = (page.match(/<script type="application\/json" id="tcFicheHotline">([\s\S]*?)<\/script>/) || [])[1] || '';
let maya = null; try { maya = JSON.parse(fiche); } catch (e) { maya = null; }
verifie('la fiche de Maya reste lisible et dit « Nouvelle équipe », « Créer l’équipe », « Créer mes équipes de travail »', !!maya && /Nouvelle équipe.*Créer l’équipe.*Créer mes équipes de travail/.test(fiche));

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.equipes172@exemple-timecool.fr', reference: 'REFESSAI172' });
// Mardi 8 décembre 2026, 10h : « jeudi » est le 10 décembre, quel que soit le jour où la suite tourne.
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })(); try { if (!sessionStorage.getItem('__p172')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p172', '1'); } } catch (e) {}";
const NOMS = ['Alice Martin', 'Bruno Lefèvre', 'Chloé Durand', 'David Morel', 'Emma Petit', 'Fabien Roux', 'Gaëlle Simon', 'Hugo Laurent'];
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () { window.__sync = (window.__sync || 0) + 1; }; } catch (e) {}"
  + " window.tcConfirm = async function () { return true; }; tcConfirm = window.tcConfirm;"
  + " const N = " + JSON.stringify(NOMS) + "; N.forEach(function (n, i) { contactsList.push({ id: 'c172_' + i, name: n, phone: '063998172' + i, categories: ['travail'], isTimeCool: n !== 'Hugo Laurent' && n !== 'Chloé Durand', referenceCompte: (n !== 'Hugo Laurent' && n !== 'Chloé Durand') ? 'REF172' + i : undefined }); });"
  + " for (let i = 0; i < 30; i++) contactsList.push({ id: 'x172_' + i, name: 'Zoé Essai' + String(i).padStart(2, '0'), phone: '06399880' + String(i).padStart(2, '0'), referenceCompte: 'REFX' + i });"
  + " if (typeof saveContacts === 'function') saveContacts(); navigate('contacts');";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
const ECRAN = " const f = document.getElementById('tcEquipes172'); const txt = f ? f.innerText.replace(/\\s+/g, ' ').trim() : '';"
  + " const btn = function (re) { return f ? Array.from(f.querySelectorAll('button')).filter(function (b) { return re.test(b.textContent); }).length : 0; };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-172-'));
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
    const capture = async (nom) => { if (!CAPT) return; fs.mkdirSync(CAPT, { recursive: true }); const c = await cdp('Page.captureScreenshot', { format: 'png' }); if (c.result) fs.writeFileSync(path.join(CAPT, nom + '.png'), Buffer.from(c.result.data, 'base64')); };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);
    // 1. Contacts : le bouton ; la liste vide.
    R.contacts = await js(MONDE + ATT(700) + " const b = Array.from(document.querySelectorAll('button')).filter(function (x) { return /Créer mes équipes de travail/.test(x.textContent) && x.getClientRects().length; });"
      + " const r = { boutons: b.length }; if (b[0]) b[0].click();" + ATT(300) + ECRAN + " r.liste = txt; r.creer = btn(/Créer une équipe/); return r;");
    await capture('1-liste-vide');
    // 2. Le nom : vide refusé ; puis « Service commercial ».
    R.nom = await js(ECRAN + " Array.from(f.querySelectorAll('button')).filter(function (b) { return /Créer une équipe/.test(b.textContent); })[0].click();" + ATT(200)
      + " const f2 = document.getElementById('tcEquipes172'); const t1 = f2.innerText.replace(/\\s+/g, ' '); tcNomEquipe172(); const vide = document.getElementById('tcEquipeMsg172').textContent;"
      + " document.getElementById('tcEquipeNom172').value = '  Service   commercial '; return { ecran: t1, vide: vide };");
    await capture('2-nom');
    // 3. Les membres : 6 cochés (dont Hugo sans TimeCool), la recherche, puis « Créer l’équipe (6) ».
    R.membres = await js(" tcNomEquipe172();" + ATT(200) + ECRAN + " const t0 = txt;"
      + " ['c172_0', 'c172_1', 'c172_3', 'c172_4', 'c172_6', 'c172_7'].forEach(function (id) { tcCocherMembre172(id); });" + ATT(100)
      + " const f3 = document.getElementById('tcEquipes172'); const t1 = f3.innerText.replace(/\\s+/g, ' ');"
      + " const c = document.getElementById('tcEquipeCherche172'); c.value = 'chlo'; c.dispatchEvent(new Event('input'));" + ATT(150)
      + " const t2 = document.getElementById('tcEquipes172').innerText.replace(/\\s+/g, ' '); _tcEq172.cherche = ''; tcRendreEquipes172();"
      + " return { avant: t0, apres: t1, cherche: t2 };");
    await capture('3-membres');
    R.creee = await js(" const n = messages[mode].length; tcValiderMembres172();" + ATT(300) + ECRAN
      + " const g = messages[mode].filter(function (m) { return m.isGroup && m.with === 'Service commercial'; })[0];"
      + " return { n: messages[mode].length - n, g: g ? { membres: g.membres.map(function (m) { return [m.name, m.reference]; }), members: g.members, systeme: g.thread[0].text } : null, fiche: txt, sync: window.__sync || 0,"
      + "  boutons: [btn(/Renommer/), btn(/Ajouter un membre/), btn(/Retirer/), btn(/Supprimer l’équipe/)] };");
    await capture('4-fiche');
    // 4. Renommer (un nom déjà pris refusé), ajouter Chloé, retirer Bruno, 30 au plus.
    R.edition = await js(" tcEditerEquipe172('nom');" + ATT(100) + " document.getElementById('tcEquipeNom172').value = 'Service commercial 2'; tcNomEquipe172();" + ATT(100)
      + " const g = messages[mode].filter(function (m) { return m.isGroup; })[0]; const nom = g.with;"
      + " tcEditerEquipe172('membres');" + ATT(100) + " tcCocherMembre172('c172_2'); tcValiderMembres172();" + ATT(100)
      + " const apresAjout = g.membres.map(function (m) { return m.name; });"
      + " tcRetirerMembre172('c172_1');" + ATT(100) + " const toast = document.getElementById('toast').textContent; const apresRetrait = g.membres.map(function (m) { return m.name; });"
      + " tcEditerEquipe172('membres');" + ATT(100) + " for (let i = 0; i < 30; i++) tcCocherMembre172('x172_' + i);"
      + " const plein = _tcEq172.choisis.length; const f = document.getElementById('tcEquipes172'); const desactives = Array.from(f.querySelectorAll('input[type=checkbox][disabled]')).length; const dit = /30 membres au plus/.test(f.innerText);"
      + " tcRetourEquipes172();" + ATT(100) + " return { toast: toast, nom: nom, apresAjout: apresAjout, apresRetrait: apresRetrait, plein: plein, desactives: desactives, dit: dit, ecran: _tcEq172.ecran };");
    // 5. Charly : le nom de l'équipe dans la phrase.
    R.charly = await js(" const t = 'réunion avec le service commercial 2 jeudi à 10h';"
      + " const cites = tcComptesCitesDansTexte(t).map(function (c) { return c.name; }); const det = tcDetecterRdvGroupe(t);"
      + " const eq = tcEquipeCiteeDansTexte(t); window.__prop = null; const avant = TC_BACKEND.proposerRdvGroupe; TC_BACKEND.proposerRdvGroupe = async function (refs) { window.__prop = refs; return { creneaux: [], invites: [] }; };"
      + " charlyIA.history.length = 0; navigate('assistant'); try { await tcGererRdvGroupe(t, det); } catch (e) {} TC_BACKEND.proposerRdvGroupe = avant;"
      + " return { cites: cites, det: det ? det.contacts.map(function (c) { return c.name; }) : null, sans: eq ? eq.sans.map(function (c) { return c.name; }) : null, refs: window.__prop,"
      + "  dit: charlyIA.history.map(function (m) { return m.role + ':' + String(m.content || '').slice(0, 160); }), forme: tcComptesCitesDansTexte('réunion avec l’équipe Service commercial 2 jeudi à 10h').length, rien: tcComptesCitesDansTexte('réunion avec Alice et Emma demain').map(function (c) { return c.name; }) };");
    // 5 bis. Examen, chef : une équipe avec un seul membre sur TimeCool, ou aucun ; une personne citée à côté de l'équipe.
    R.charly2 = await js(" const ajoute = function (id, nom, M) { messages[mode].push({ id: id, isGroup: true, with: nom, membres: M, members: M.map(function (m) { return m.name; }), thread: [], quand: new Date().toISOString() }); };"
      + " ajoute('g172a', 'Compta', [{ id: 'c172_0', name: 'Alice Martin', reference: 'REF1720' }, { id: 'c172_7', name: 'Hugo Laurent', reference: '' }]);"
      + " ajoute('g172b', 'Externes', [{ id: 'c172_2', name: 'Chloé Durand', reference: '' }, { id: 'c172_7', name: 'Hugo Laurent', reference: '' }]);"
      + " const avant = TC_BACKEND.proposerRdvGroupe; TC_BACKEND.proposerRdvGroupe = async function () { return { creneaux: [], invites: [] }; };"
      + " const joue = async function (t) { charlyIA.history.length = 0; const det = tcDetecterRdvGroupe(t); if (det) { try { await tcGererRdvGroupe(t, det); } catch (e) {} } return { det: det ? det.contacts.map(function (c) { return c.name; }) : null, dit: charlyIA.history.map(function (m) { return m.role + ':' + String(m.content || '').replace(/\\[AGENDA\\][\\s\\S]*?\\[\\/AGENDA\\]/, '[AGENDA]'); }), agenda: charlyIA.history.some(function (m) { return /\\[AGENDA\\][\\s\\S]*Réunion avec l’équipe Externes \\| travail/.test(String(m.content || '')); }) }; };"
      + " const A = await joue('réunion avec l’équipe Compta jeudi à 10h'); navigate('assistant'); const B = await joue('réunion avec l’équipe Externes jeudi à 10h'); TC_BACKEND.proposerRdvGroupe = avant;"
      + " renderCharlyChat(); await new Promise(function (r) { setTimeout(r, 300); }); B.ecran = document.getElementById('charlyChatBody').innerText;"
      + " const n0 = events.length; const v = Array.from(document.querySelectorAll('#charlyChatBody button')).filter(function (x) { return /Valider mon agenda/.test(x.textContent); }).pop(); if (v) v.click(); await new Promise(function (r) { setTimeout(r, 600); });"
      + " const ev = events.slice(n0)[0]; B.ajout = ev ? { date: ev.date, h: ev.startH, titre: ev.title } : null;"
      + " const U = tcComptesCitesDansTexte('réunion avec l’équipe Service commercial 2 et Fabien Roux jeudi à 10h').map(function (c) { return c.name; });"
      + " messages[mode] = messages[mode].filter(function (m) { return m.id !== 'g172a' && m.id !== 'g172b'; }); return { A: A, B: B, U: U };");
    // 6. La messagerie : « Nouvelle équipe » et « Gérer mes équipes » ouvrent les écrans des équipes ; supprimer ; la liste suit.
    R.redessin = await js("navigate('messages');" + ATT(400) + " msgAction('newgroup');" + ATT(150) + " document.getElementById('tcEquipeNom172').value = 'Direction'; tcNomEquipe172();" + ATT(100)
      + " tcCocherMembre172('c172_0'); tcCocherMembre172('c172_4'); tcValiderMembres172();" + ATT(150) + " tcRetourEquipes172(); tcRetourEquipes172();" + ATT(300)
      + " const apresCreation = (document.getElementById('messagesList') || document.body).innerText;"
      + " const g = messages[mode].filter(function (m) { return m.with === 'Direction'; })[0]; tcOuvrirEquipes172('fiche', g.id);" + ATT(100) + " await tcSupprimerEquipe172();" + ATT(150) + " tcRetourEquipes172();" + ATT(300)
      + " const apresSuppression = (document.getElementById('messagesList') || document.body).innerText;"
      + " return { cree: /Direction/.test(apresCreation), supprime: !/Direction/.test(apresSuppression), ferme: !document.getElementById('tcEquipes172') };");
    R.messagerie = await js("navigate('messages');" + ATT(400) + " msgAction('newgroup');" + ATT(200) + ECRAN + " const nom = txt; tcFermerEquipes172();"
      + " openMsgSettings();" + ATT(200) + " const ligne = Array.from(document.querySelectorAll('.msg-sheet-i')).filter(function (x) { return /Gérer mes équipes/.test(x.textContent); }); if (ligne[0]) ligne[0].click();" + ATT(200)
      + " const f2 = document.getElementById('tcEquipes172'); const liste = f2 ? f2.innerText.replace(/\\s+/g, ' ') : '';"
      + " return { nom: nom, ligne: ligne.length, liste: liste };");
    await capture('5-liste');
    R.supprime = await js(" const g = messages[mode].filter(function (m) { return m.isGroup; })[0]; tcOuvrirEquipes172('fiche', g.id);" + ATT(100) + " await tcSupprimerEquipe172();" + ATT(200)
      + " return { reste: messages[mode].filter(function (m) { return m.isGroup; }).length, contacts: contactsList.filter(function (c) { return /^c172_/.test(c.id); }).length, ecran: _tcEq172.ecran };");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const c = R.contacts || {};
  verifie('Contacts : un bouton « 👥 Créer mes équipes de travail » ; il ouvre « Mes équipes de travail », vide, avec « + Créer une équipe »', c.boutons === 1 && /Mes équipes de travail/.test(c.liste || '') && /Tu n’as pas encore d’équipe\./.test(c.liste || '') && c.creer === 1, j(c));
  const n = R.nom || {};
  verifie('« Nouvelle équipe » : « 1. Le nom de l’équipe », des exemples, « Suivant : choisir les membres » ; sans nom : « Écris le nom de l’équipe. »', /Nouvelle équipe/.test(n.ecran || '') && /1\. Le nom de l’équipe/.test(n.ecran || '') && /Suivant : choisir les membres/.test(n.ecran || '') && n.vide === 'Écris le nom de l’équipe.', j(n));
  const m = R.membres || {};
  verifie('les membres : « Service commercial » en titre (espaces nettoyés), « 2. Coche les membres » ; 6 cochés : « CHOISIS (6) », « Créer l’équipe (6) », le badge TimeCool', /^← Service commercial 2\. Coche les membres/.test(m.avant || '') && /CHOISIS \(6\)/.test(m.apres || '') && /Créer l’équipe \(6\)/.test(m.apres || '') && /TimeCool/.test(m.apres || ''), j(m).slice(0, 600));
  verifie('la recherche « chlo » : Chloé Durand, et les choisis restent', /Chloé Durand/.test(m.cherche || '') && !/Fabien Roux/.test(m.cherche || '') && /CHOISIS \(6\)/.test(m.cherche || ''), m.cherche);
  const cr = R.creee || {};
  verifie('« Créer l’équipe (6) » : un groupe de la messagerie (membres, références, « Équipe créée avec … »), synchronisé', cr.n === 1 && cr.g && cr.g.membres.length === 6 && cr.g.membres.some(function (x) { return x[0] === 'Hugo Laurent' && x[1] === ''; }) && /^Équipe créée avec Alice Martin/.test(cr.g.systeme) && cr.sync > 0, j(cr).slice(0, 500));
  verifie('la fiche : « Renommer », « + Ajouter un membre », un « Retirer » par membre (6), « Supprimer l’équipe » ; « (sans TimeCool) » ; la phrase pour Charly et le rappel des droits',
    j(cr.boutons) === j([1, 1, 6, 1]) && /Hugo Laurent \(sans TimeCool\)/.test(cr.fiche || '') && /Dis à Charly : « réunion avec l’équipe Service commercial jeudi à 10h »\./.test(cr.fiche || '') && /L’équipe ne change ni les rubriques, ni qui peut prendre rendez-vous\./.test(cr.fiche || ''), cr.fiche);
  const e = R.edition || {};
  verifie('renommer : « Service commercial 2 » ; ajouter Chloé ; retirer Bruno', e.nom === 'Service commercial 2' && e.apresAjout.length === 7 && e.apresAjout.indexOf('Chloé Durand') > -1 && e.apresRetrait.length === 6 && e.apresRetrait.indexOf('Bruno Lefèvre') < 0, j(e));
  verifie('30 membres au plus : la 31e case est grisée et l’écran le dit', e.plein === 30 && e.desactives > 0 && e.dit === true && e.ecran === 'fiche', j(e));
  const ch = R.charly || {};
  verifie('Charly : « réunion avec le service commercial 2 jeudi à 10h » : les membres avec TimeCool sont cités (Alice, David, Emma, Gaëlle : Bruno a été retiré), le rendez-vous à plusieurs (165) commence par sa question', j(ch.cites) === j(['Alice Martin', 'David Morel', 'Emma Petit', 'Gaëlle Simon']) && Array.isArray(ch.det) && ch.det.length === 4 && Array.isArray(ch.dit) && ch.dit[ch.dit.length - 1] === 'assistant:Par téléphone, en personne ou en visio ?', j(ch).slice(0, 700));
  verifie('Charly dit qui n’a pas TimeCool : « Dans l’équipe « Service commercial 2 », Chloé Durand et Hugo Laurent n’ont pas TimeCool : je ne vois pas leur agenda. Je cherche avec les autres membres. »',
    Array.isArray(ch.dit) && ch.dit.some(function (x) { return x === 'assistant:Dans l’équipe « Service commercial 2 », Chloé Durand et Hugo Laurent n’ont pas TimeCool : je ne vois pas leur agenda. Je cherche avec les autres membres.'; }), j(ch.dit));
  verifie('chef : la forme « réunion avec l’équipe Service commercial 2 … » est comprise aussi', ch.forme === 4, j(ch.forme));
  verifie('sans nom d’équipe, rien ne change (« Alice et Emma »)', j(ch.rien) === j(['Alice Martin', 'Emma Petit']), j(ch.rien));
  const ms = R.messagerie || {};
  verifie('messagerie : « Nouvelle équipe » ouvre l’écran du nom ; « Gérer mes équipes » ouvre « Mes équipes de travail » avec l’équipe', /Nouvelle équipe 1\. Le nom de l’équipe/.test(ms.nom || '') && ms.ligne === 1 && /Service commercial 2 \(6\)/.test(ms.liste || ''), j(ms));
  const c2 = R.charly2 || {}, A = c2.A || {}, Bq = c2.B || {};
  verifie('examen (chef) : équipe « Compta » (Alice sur TimeCool, Hugo sans) : reconnue ; « Dans l’équipe « Compta », une seule personne a TimeCool : Alice Martin. Je ne vois pas l’agenda de Hugo Laurent. Je cherche avec Alice Martin. » (sans genre)',
    j(A.det) === j(['Alice Martin']) && Array.isArray(A.dit) && A.dit.indexOf('assistant:Dans l’équipe « Compta », une seule personne a TimeCool : Alice Martin. Je ne vois pas l’agenda de Hugo Laurent. Je cherche avec Alice Martin.') > -1 && !A.dit.some(function (x) { return /C’est avec quelqu’un de tes contacts/.test(x); }), j(A));
  verifie('examen (chef) : équipe « Externes » (personne sur TimeCool) : « … personne n’a TimeCool (Chloé Durand et Hugo Laurent) : je ne vois pas leur agenda. Je crée la réunion dans ton agenda. À toi de les prévenir. », puis la réunion à valider (jeudi 10h) ; aucune question sans bouton',
    Array.isArray(Bq.dit) && Bq.dit.some(function (x) { return x.indexOf('assistant:Dans l’équipe « Externes », personne n’a TimeCool (Chloé Durand et Hugo Laurent) : je ne vois pas leur agenda. Je crée la réunion dans ton agenda. À toi de les prévenir.') === 0 && /Réunion avec l’équipe Externes, jeudi 10 décembre[^\n]* à 10h : je te propose ceci\./.test(x); })
    && Bq.agenda === true && !Bq.dit.some(function (x) { return /C’est avec quelqu’un de tes contacts|préviens \?/.test(x); }), j(Bq));
  verifie('examen : À L’ÉCRAN, la phrase et la carte de jeudi 10 décembre (pas de « C’est avec quelqu’un de tes contacts ? ») ; « Valider » ajoute la réunion le 2026-12-10 à 10h',
    /personne n’a TimeCool/.test(Bq.ecran || '') && /jeudi 10 décembre/i.test(Bq.ecran || '') && !/C’est avec quelqu’un de tes contacts|qui est-ce/.test(Bq.ecran || '') && /👥 Équipe Externes : Chloé Durand, Hugo Laurent/.test(Bq.ecran || '') && Bq.ajout && Bq.ajout.date === '2026-12-10' && Bq.ajout.h === 10 && /Externes/.test(Bq.ajout.titre), j([Bq.ecran, Bq.ajout]));
  verifie('examen (chef) : une personne citée à côté de l’équipe s’ajoute (« … et Fabien Roux »)', Array.isArray(c2.U) && c2.U.length === 5 && c2.U.indexOf('Fabien Roux') > -1, j(c2.U));
  verifie('examen (chef) : le toast du retrait sans accord de genre : « Bruno Lefèvre ne fait plus partie de l’équipe. »', (R.edition || {}).toast === 'Bruno Lefèvre ne fait plus partie de l’équipe.', j((R.edition || {}).toast));
  verifie('examen : la messagerie suit : l’équipe créée par « Nouvelle équipe » apparaît, la supprimée disparaît', R.redessin && R.redessin.cree && R.redessin.supprime && R.redessin.ferme, j(R.redessin));
  const s = R.supprime || {};
  verifie('supprimer l’équipe : elle part, les contacts restent, retour à la liste', s.reste === 0 && s.contacts === 8 && s.ecran === 'liste', j(s));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
