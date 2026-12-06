// Mission 159 (Charles, 06/12, dimanche 15h30, compte de démonstration gardé) : « quand suis je libre cette semaine ? ».
// A. Les jours (table à part, reference-dates.js : semaine159) : pour chaque « maintenant » simulé (les 7 jours, 0h10, 10h, 17h59,
//    18h, 23h50, fins de mois et d'année, changements d'heure), la page pose la question exactement le dimanche et le samedi à
//    partir de 18h ; jamais avec une demande déjà précise ; la réponse dite avec ses mots donne la période de la table, et le
//    libellé dit la vraie période (jamais « cette semaine » pour la semaine suivante).
// B. Le vrai chemin (charlySendMessage) dans Chrome, à l'heure simulée, sans réseau ni modèle :
//    - dimanche : la question, sans bouton ; « je te parle de la semaine à venir » : TOUS les créneaux de lundi à dimanche ;
//    - « ce soir », « cette fin de semaine », la réponse hors sujet (la question tombe) ;
//    - lundi : pas de question ; une période : plus de cinq créneaux, plus de deux par jour ; sans période : cinq, comme avant ;
//    - sans plage ouverte : les heures affichées de l'agenda (8h-22h ici), plus jamais « 9h à 18h », et la phrase le dit.
// Usage : node verif-libre-semaine159.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net'), vm = require('vm');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
const { semaine159, iso } = require('./reference-dates.js');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
function fonction(nom) {
  const d = page.indexOf('function ' + nom + '(');
  if (d < 0) return null;
  let n = 0;
  for (let j = page.indexOf('{', d); j < page.length; j++) { if (page[j] === '{') n++; else if (page[j] === '}') { n--; if (!n) return page.slice(d, j + 1); } }
  return null;
}

// ─── A. Les jours, contre la table ───────────────────────────────────────────────────────────
console.log('-- A. La question et les périodes, contre la table de référence --');
const src = ['tcSansAccents', 'tcSemaineAmbigue159', 'tcPeriodeReponse159'].map(fonction);
verifie('les fonctions de la mission existent', src.every(Boolean));
const fautes = [];
if (src.every(Boolean)) {
  const ctx = vm.createContext({});
  vm.runInContext(src.join('\n'), ctx);
  const MAINTENANTS = [];
  for (let d = 30; d <= 36; d++) [[0, 10], [10, 0], [17, 59], [18, 0], [23, 50]].forEach(([h, m]) => MAINTENANTS.push(new Date(2026, 10, d, h, m)));
  [[2026, 11, 27], [2026, 11, 26], [2027, 0, 31], [2027, 0, 30], [2026, 2, 29], [2026, 9, 25], [2026, 1, 28], [2028, 1, 27], [2028, 3, 30]]
    .forEach(([a, mo, j]) => [[10, 0], [18, 30], [23, 50]].forEach(([h, m]) => MAINTENANTS.push(new Date(a, mo, j, h, m))));
  const REPONSES = [['je te parle de la semaine à venir', 'a venir'], ['la semaine prochaine', 'a venir'], ['LA SEMAINE A VENIR', 'a venir'],
    ['cette fin de semaine', 'fin'], ['ce week-end', 'fin'], ['la fin de la semaine', 'fin'], ['ce soir', 'soir'], ['aujourd’hui', 'soir']];
  const PRECISES = ['quand suis-je libre la semaine prochaine ?', 'quand suis-je libre aujourd’hui cette semaine ?', 'quand suis-je libre ce soir ?', 'quand suis-je libre ce week-end ?'];
  let n = 0;
  MAINTENANTS.forEach((mt) => {
    const att = semaine159(mt);
    const q = !!ctx.tcSemaineAmbigue159('quand suis je libre cette semaine ?', mt);
    n++; if (q !== att.question) fautes.push(mt.toString().slice(0, 21) + ' question ' + q);
    const q2 = !!ctx.tcSemaineAmbigue159('Quand suis-je libre cette semaine ?', mt);
    n++; if (q2 !== att.question) fautes.push(mt.toString().slice(0, 21) + ' (tiret) question ' + q2);
    PRECISES.forEach((p) => { n++; if (ctx.tcSemaineAmbigue159(p, mt)) fautes.push(mt.toString().slice(0, 21) + ' précis questionné : ' + p); });
    REPONSES.forEach(([r, choix]) => {
      const p = ctx.tcPeriodeReponse159(r, mt), e = semaine159(mt, choix);
      n++;
      if (!p || iso(p.debut) !== e.debut || iso(p.fin) !== e.fin) { fautes.push(mt.toString().slice(0, 21) + ' « ' + r + ' » ' + (p ? iso(p.debut) + '→' + iso(p.fin) : 'rien') + ' (attendu ' + e.debut + '→' + e.fin + ')'); return; }
      // Le libellé : jamais « cette semaine » ; il nomme les vrais jours (le lundi et le dimanche, ou le dimanche de la fin de semaine).
      const lib = p.label;
      const nomme = (d) => new RegExp(['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][d.getDay()] + ' ' + (d.getDate() === 1 ? '1er' : d.getDate())).test(lib);
      if (/cette semaine/.test(lib)) fautes.push('« cette semaine » dans le libellé : ' + lib);
      if (choix === 'a venir' && !(/^la semaine à venir \(du /.test(lib) && nomme(p.debut) && nomme(p.fin))) fautes.push('libellé faux : ' + lib);
      if (choix === 'fin' && !(/^cette fin de semaine \(/.test(lib) && nomme(p.fin))) fautes.push('libellé faux : ' + lib);
    });
    ['quel temps fera-t-il demain ?', 'oui', 'Paul'].forEach((r) => { n++; if (ctx.tcPeriodeReponse159(r, mt)) fautes.push('« ' + r + ' » pris pour une période'); });
  });
  verifie(n + ' cas (' + MAINTENANTS.length + ' « maintenant ») : question le dimanche et le samedi dès 18h, périodes et libellés de la table', !fautes.length, fautes.slice(0, 6).join(' | '));
}
verifie('la question, mot pour mot', page.indexOf("const TC_QUESTION_SEMAINE159 = 'Tu parles de la semaine à venir ou de cette fin de semaine ?';") > -1);
verifie('plus de « journée de 9h à 18h » dans la page', !/journée de 9h à 18h/.test(page) && !/debut: 9 \* 60, fin: 18 \* 60 \}\], protegees\), defaut: true/.test(page));
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

// ─── B. Le vrai chemin, dans Chrome ──────────────────────────────────────────────────────────
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
// Une horloge simulée (heure locale de la page) : Date et Date.now décalés, tout le reste inchangé.
const horloge = (quand) => "(function () { const R = Date, d = new R('" + quand + "').getTime() - R.now();"
  + " function D() { const a = Array.prototype.slice.call(arguments); if (!(this instanceof D)) return new R(R.now() + d).toString();"
  + " return a.length ? new (Function.prototype.bind.apply(R, [null].concat(a)))() : new R(R.now() + d); }"
  + " D.prototype = R.prototype; D.now = function () { return R.now() + d; }; D.parse = R.parse; D.UTC = R.UTC; window.Date = D; })();";
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.libre159@exemple-timecool.fr', reference: 'REFESSAI159' });
const PREPARER = "try { if (!sessionStorage.getItem('__p159')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " localStorage.setItem('tc_agenda_start', '8'); localStorage.setItem('tc_agenda_end', '22'); sessionStorage.setItem('__p159', '1'); } } catch (e) {}";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-159-'));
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
    // Une conversation à l'heure dite : la page rechargée avec son horloge, les messages envoyés un à un par le vrai chemin.
    const conversation = async (quand, phrases, gardes) => {
      const h = await cdp('Page.addScriptToEvaluateOnNewDocument', { source: horloge(quand) });
      await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/?t=' + encodeURIComponent(quand) }); await pause(2500);
      await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: h.result.identifier });
      return js("document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
        + " if (typeof hideAuthFlow === 'function') hideAuthFlow(); navigate('assistant');"
        + " if (typeof tcSupprimerExemples === 'function') await tcSupprimerExemples(); _dispoData = null;"
        + " let modele = 0; tcRelais = async function () { modele++; throw new Error('modele'); }; tcCharlyPret = function () { return true; };"
        + (gardes ? " await tcOuvrirDemo({ valerie: true }); const g = { contacts: contactsList.map(function (c) { return Object.assign({}, c, { exemple: true }); }),"
          + " events: events.map(function (e) { return Object.assign({}, e, { exemple: true }); }) }; tcQuitterDemo({ garder: g, sansRetour: true });" : '')
        + " const garde = charlyIA.history.map(function (m) { return String(m.content || ''); }).filter(function (c) { return /^C’est gardé/.test(c); });"
        + " charlyIA.history.length = 0; const P = " + JSON.stringify(phrases) + ";"
        + " const boutons = []; for (const p of P) { document.getElementById('charlyInput').value = p; await charlySendMessage(); await new Promise(function (r) { setTimeout(r, 400); }); const bb = document.getElementById('charlyChatBody'); boutons.push(bb ? bb.querySelectorAll('button').length : -1); }"
        + " const body = document.getElementById('charlyChatBody');"
        + " return { garde: garde, aujourdhui: tcISO(new Date()), h: charlyIA.history.map(function (m) { return { r: m.role, c: String(m.content || ''), cr: m._creneaux || null }; }), modele: modele,"
        + "  boutons: boutons, pris: events.filter(function (e) { return e && !e.allDay && e.date >= '2026-12-06' && e.date <= '2026-12-13'; }).map(function (e) { return { date: e.date, debut: e.startH * 60 + e.startM, fin: e.endH * 60 + e.endM }; }) };");
    };
    R.dimAvenir = await conversation('2026-12-06T15:30:00', ['quand suis je libre cette semaine ?', 'je te parle de la semaine à venir'], true);
    R.dimSoir = await conversation('2026-12-06T15:30:00', ['quand suis je libre cette semaine ?', 'ce soir'], true);
    R.dimFin = await conversation('2026-12-06T10:00:00', ['quand suis-je libre cette semaine ?', 'cette fin de semaine'], true);
    R.dimHors = await conversation('2026-12-06T15:30:00', ['quand suis-je libre cette semaine ?', 'Paul', 'je te parle de la semaine à venir'], false);
    R.samSoir = await conversation('2026-12-05T20:00:00', ['quand suis-je libre cette semaine ?', 'la semaine prochaine'], false);
    R.lundi = await conversation('2026-12-07T10:00:00', ['quand suis-je libre cette semaine ?'], true);
    R.sansPeriode = await conversation('2026-12-07T10:00:00', ['quand suis-je libre ?'], true);
    R.vide = await conversation('2026-12-07T10:00:00', ['quand suis-je libre cette semaine ?'], false);
    // Choix 1 (Charles, 06/12) : pour soi, le week-end sans plage est ouvert ; pour un contact, la règle 43b reste.
    R.weekend = await conversation('2026-12-05T10:00:00', ['quand suis-je libre ce week-end ?'], false);
    R.contact = await js("const sam = new Date(2026, 11, 5), dim = new Date(2026, 11, 6), p = { debut: sam, fin: dim, label: 'ce week-end' };"
      + " return { plages: tcDesPlagesDeclarees(), contact: tcCreneauxDisponibles(p, 1000).creneaux.length, soi: tcCreneauxDisponibles(p, 1000, { heuresAgenda: true }).creneaux.length,"
      + " premier: tcPremierCreneauLibre(p, {}, null), samedi: tcPlagesDuJour(sam).plages.length, samediSoi: tcPlagesDuJour(sam, true).plages.length };");
    // Choix 2 (Charles, 06/12) : « Garder les exemples » garde aussi les plages, marquées « Exemple », sur cet appareil seulement.
    R.gardees = await conversation('2026-12-05T10:00:00', ['quand suis-je libre ce week-end ?'], true);
    R.plages = await js("const sam = new Date(2026, 11, 5), p = { debut: sam, fin: new Date(2026, 11, 6), label: 'ce week-end' };"
      + " const garde = charlyIA.history.length; navigate('dispo'); await new Promise(function (r) { setTimeout(r, 300); });"
      + " const page = document.getElementById('page-dispo'); const marques = page.querySelectorAll('.tc-exemple').length;"
      + " const vraies = JSON.parse(localStorage.getItem('timecool_disponibilites') || '{}'); const nVraies = Object.keys(vraies).reduce(function (n, k) { return n + (Array.isArray(vraies[k]) ? vraies[k].length : 0); }, 0);"
      + " const ex = JSON.parse(localStorage.getItem('timecool_dispo_exemples159') || 'null');"
      + " const transf = tcReglagesTransferables(); const regl = TC_SYNC_TYPES.reglage.lire().map(function (o) { return o.id; });"
      + " const r = { nVraies: nVraies, nEx: ex ? Object.keys(ex).reduce(function (n, k) { return n + ex[k].length; }, 0) : 0, marques: marques, transfere: 'timecool_dispo_exemples159' in transf, synchro: regl.indexOf('timecool_dispo_exemples159') > -1,"
      + "  contact: tcCreneauxDisponibles(p, 1000).creneaux.length, premier: tcPremierCreneauLibre(p, {}, null), declareContact: tcDesPlagesDeclarees(), declareSoi: tcDesPlagesDeclarees(true), cadre: tcExemplesGardes().plages };"
      + " const nDouces = tcOuvrirPlagesDouces(); const v2 = JSON.parse(localStorage.getItem('timecool_disponibilites') || '{}');"
      + " r.douces = { n: nDouces, travail: v2.travail || null, contact: tcDesPlagesDeclarees(false), exemplesGardes: tcExemplesGardes().plages };"
      + " await tcSupprimerExemples(); loadDispo(); r.apres = { ex: localStorage.getItem('timecool_dispo_exemples159'), vraies: (JSON.parse(localStorage.getItem('timecool_disponibilites') || '{}').travail || []).length, total: tcExemplesGardes().total };"
      + " return r;");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Le vrai chemin, dans Chrome (heure simulée, sans réseau ni modèle) --');
  if (R.erreur) verifie('la page joue les conversations', false, R.erreur);
  const der = (x) => (x && x.h && x.h.length ? x.h[x.h.length - 1] : { c: '' });
  const charly = (x) => (x && x.h ? x.h.filter((m) => m.r === 'assistant') : []);
  const Q = 'Tu parles de la semaine à venir ou de cette fin de semaine ?';
  const a = R.dimAvenir || {};
  verifie('dimanche 6/12 15h30, exemples gardés : « quand suis je libre cette semaine ? » → la question, mot pour mot', charly(a)[0] && charly(a)[0].c === Q, JSON.stringify(a.h || a).slice(0, 400));
  verifie('la question n’a aucun bouton : on répond avec ses mots', a.boutons && a.boutons[0] === 0, JSON.stringify(a.boutons));
  const cr = der(a).cr || [];
  verifie('« je te parle de la semaine à venir » → « la semaine à venir (du lundi 7 décembre au dimanche 13 décembre) »', /^Voici ce qui est libre la semaine à venir \(du lundi 7 décembre au dimanche 13 décembre\) :/.test(der(a).c), der(a).c.slice(0, 200));
  verifie('jamais « cette semaine » pour la semaine suivante', !/cette semaine/.test(der(a).c));
  verifie('TOUS les créneaux : plus de cinq, plus de deux certains jours, tous entre le lundi 7 et le dimanche 13', cr.length > 5 && cr.every((c) => c.date >= '2026-12-07' && c.date <= '2026-12-13')
    && Object.values(cr.reduce((o, c) => { o[c.date] = (o[c.date] || 0) + 1; return o; }, {})).some((n) => n > 2), cr.length + ' créneaux');
  verifie('la liste va jusqu’au dernier jour libre de la période (vendredi 11 au moins) et n’ajoute pas « je t’en montre d’autres »', cr.some((c) => c.date >= '2026-12-11') && !/autres\s*\?|d.autres cr/.test(der(a).c));
  verifie('les rendez-vous d’exemple sont respectés : aucun créneau ne chevauche l’un d’eux', cr.length > 0 && (a.pris || []).length > 5 && cr.every((c) => (a.pris || []).every((e) => e.date !== c.date || e.fin <= c.debut || e.debut >= c.fin)), (a.pris || []).length + ' rendez-vous');
  verifie('le modèle n’est jamais appelé', a.modele === 0, a.modele);
  const s = R.dimSoir || {};
  verifie('« ce soir » → « d’ici ce soir », le dimanche 6 seulement', /libre d’ici ce soir|d’ici ce soir/.test(der(s).c) && (der(s).cr || []).every((c) => c.date === '2026-12-06'), der(s).c.slice(0, 200));
  const f = R.dimFin || {};
  verifie('« cette fin de semaine » → « cette fin de semaine (ce dimanche 6 décembre) », le dimanche seulement', /cette fin de semaine \(ce dimanche 6 décembre\)/.test(der(f).c) && (der(f).cr || []).every((c) => c.date === '2026-12-06'), der(f).c.slice(0, 200));
  const hs = R.dimHors || {};
  verifie('une réponse hors sujet (« Paul ») : la question tombe, la phrase suit son chemin ; « la semaine à venir » ensuite n’est plus une réponse',
    hs.h && charly(hs)[0] && charly(hs)[0].c === Q && !/la semaine à venir \(du lundi/.test(hs.h.map((m) => m.c).join('\n')), JSON.stringify((hs.h || []).map((m) => m.c.slice(0, 80))));
  const sa = R.samSoir || {};
  verifie('samedi 5/12 20h : la question aussi ; « la semaine prochaine » → du lundi 7 au dimanche 13', charly(sa)[0] && charly(sa)[0].c === Q && /la semaine à venir \(du lundi 7 décembre au dimanche 13 décembre\)/.test(der(sa).c), der(sa).c.slice(0, 200));
  const l = R.lundi || {};
  verifie('lundi 7/12 10h : pas de question, « cette semaine », tous les créneaux de la semaine (plus de cinq)', charly(l).every((m) => m.c !== Q) && /^Voici ce qui est libre cette semaine :/.test(der(l).c) && (der(l).cr || []).length > 5, der(l).c.slice(0, 160));
  const sp = R.sansPeriode || {};
  verifie('sans période (« quand suis-je libre ? ») : cinq créneaux sur deux semaines, comme avant', /dans les deux semaines qui viennent/.test(der(sp).c) && (der(sp).cr || []).length === 5, (der(sp).cr || []).length);
  const v = R.vide || {};
  verifie('sans plage ouverte : les heures de l’agenda (8h-22h), jamais 9h-18h, et la phrase le dit', /de 8h à 22h/.test(der(v).c) && /je pars des heures de ton agenda, de 8h à 22h/.test(der(v).c) && !/9h à 18h/.test(der(v).c), der(v).c.slice(-260));
  const w = R.weekend || {}, wc = der(w).cr || [];
  verifie('choix 1, pour soi : samedi 5/12 10h, sans plage, « quand suis-je libre ce week-end ? » → les créneaux du samedi et du dimanche, aux heures de l’agenda', /^Voici ce qui est libre ce week-end/.test(der(w).c) && wc.some((c) => c.date === '2026-12-05') && wc.some((c) => c.date === '2026-12-06') && wc.every((c) => c.debut >= 8 * 60 && c.fin <= 22 * 60) && !/je ne propose pas de créneau le week-end/.test(der(w).c), der(w).c.slice(0, 260));
  const k = R.contact || {};
  verifie('choix 1, pour un contact (règle 43b) : sans plage, aucun créneau le week-end (moteur sans les heures de l’agenda, premier créneau libre)', k.plages === false && k.contact === 0 && k.premier === null && k.samedi === 0 && k.soi > 0 && k.samediSoi === 1, JSON.stringify(k));
  const g = R.gardees || {}, gc = der(g).cr || [];
  verifie('choix 2 : « Garder les exemples » → la phrase dit que les horaires d’exemple sont gardés et ne servent qu’à soi', (g.garde || []).some((c) => /chaque horaire d’exemple porte le mot « Exemple »/.test(c) && /tes contacts ne voient pas ces horaires/.test(c)), JSON.stringify(g.garde));
  verifie('choix 2, pour soi : samedi 5/12 10h, « quand suis-je libre ce week-end ? » → les créneaux dans les plages d’exemple (samedi 10h-12h sport, 14h-23h amis…), sans la phrase des heures de l’agenda', /^Voici ce qui est libre ce week-end/.test(der(g).c) && gc.some((c) => c.date === '2026-12-05') && !/je pars des heures de ton agenda/.test(der(g).c), der(g).c.slice(0, 300));
  const pl = R.plages || {};
  verifie('choix 2 : les 12 plages d’exemple sont à part, sur l’appareil, aucune dans les vraies disponibilités', pl.nEx === 12 && pl.nVraies === 0, JSON.stringify(pl));
  verifie('choix 2 : chaque plage porte le mot « Exemple » dans « Mes disponibilités »', pl.marques === 12, pl.marques);
  verifie('choix 2 : jamais au serveur ni à l’appairage (synchronisation des réglages, paquet d’appairage)', pl.transfere === false && pl.synchro === false, JSON.stringify([pl.transfere, pl.synchro]));
  verifie('choix 2 : pour un contact, les plages d’exemple n’existent pas (règle 43b : rien le week-end)', pl.contact === 0 && pl.premier === null && pl.declareContact === false && pl.declareSoi === true, JSON.stringify(pl));
  verifie('examen : « Démarrer doucement » (case décochée) ouvre les plages douces partout, comme sans démonstration ; les exemples restent à côté', pl.douces && pl.douces.n === 5 && JSON.stringify(pl.douces.travail) === JSON.stringify([{ jours: [2, 4], debut: '11:00', fin: '12:00' }, { jours: [2, 4], debut: '14:00', fin: '15:00' }]) && pl.douces.contact === true && pl.douces.exemplesGardes === 12, JSON.stringify(pl.douces));
  verifie('choix 2 : Paramètres les compte, « Supprimer les exemples » les enlève (les vraies plages restent)', pl.cadre === 12 && pl.apres && pl.apres.ex === null && pl.apres.vraies === 2 && pl.apres.total === 0, JSON.stringify([pl.cadre, pl.apres]));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
