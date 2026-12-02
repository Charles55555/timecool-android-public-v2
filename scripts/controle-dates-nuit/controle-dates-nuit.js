// Mission 155 (Charles, 02/12/2026 16h30 : « organise ça pour que ce genre de problème n'arrive plus jamais ») : le contrôle de nuit
// des dates, avec le VRAI Charly. Une trentaine de phrases de dates, posées à la vraie appli (https://timecool.fr/app/, dans Chrome
// sans tête), connectée à un compte d'essai jetable (@exemple-timecool.fr, numéro fictif : aucun SMS, effacé à la fin avec tout ce
// qu'il contient). Même chemin que l'appli : lecture de la date par la page, appel au modèle par le relais, garde-fous. La date du
// jour est la vraie. Pour chaque phrase, le jour retenu (la carte proposée, ou la question posée) est comparé au jour attendu,
// calculé par la table de référence de la 154 bis (scripts/verifications/reference-dates.js), écrite à part de la page.
// Aucune carte n'est validée : rien n'entre dans l'agenda, aucun message ne part vers qui que ce soit.
// Sortie : la dernière ligne est un résumé JSON { etat: 'juste' | 'ecart' | 'non_joue', ... } ; le détail va dans CONTROLE_DETAIL.
// Usage : node controle-dates-nuit.js   (TC_CHROME ; TC_API, défaut https://api.timecool.fr ; TC_APP, défaut https://timecool.fr/app/)
// Avant une publication : TC_PAGE_LOCALE=<index.html> sert ce fichier à la place de la page en ligne (même adresse, même API).
require('../verifications/comptes-jetables');   // le compte d'essai est effacé en fin de passage, même en cas d'échec
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net');
const { spawn } = require('child_process');
const { attendu, iso, jour, plusJours, sansAccents, JOURS, MOIS, MOIS_FR } = require('../verifications/reference-dates.js');

const API = process.env.TC_API || 'https://api.timecool.fr';
const APP = process.env.TC_APP || 'https://timecool.fr/app/';
const DETAIL = process.env.CONTROLE_DETAIL || path.join(os.homedir(), '.timecool-sentinelle', 'controle-dates-dernier.txt');
const ATTENTE_MODELE_MS = 90000;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const candidats = [process.env.TC_CHROME, path.join(os.homedir(), 'outils-tc/chrome'), '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
const fin = (resume) => { console.log(JSON.stringify(resume)); process.exit(resume.etat === 'juste' ? 0 : (resume.etat === 'ecart' ? 1 : 2)); };
if (!exe) fin({ etat: 'non_joue', raison: 'pas de Chrome sur le serveur' });

// ─── Les phrases du jour (la vraie date du serveur, heure de Paris) ─────────────────────────────────────────────────────────
const maintenant = new Date();
const auj = jour(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
const enLettresSans = (d) => JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
const d2 = plusJours(auj, 2), d3 = plusJours(auj, 3), d6 = plusJours(auj, 6), d10 = plusJours(auj, 10), d20 = plusJours(auj, 20), dm30 = plusJours(auj, -30);
const EXPR = [
  'demain', 'après-demain', 'dans 3 jours', 'dans 5 jours', 'dans 1 semaine', 'dans 8 jours', 'dans 15 jours', 'dans 1 mois', 'dans 1 an',
  'lundi prochain', 'vendredi en huit', 'le 1er',
  enLettresSans(d2),                                                                   // « vendredi 4 decembre » du moment (sans accents)
  'le ' + JOURS[d10.getDay()] + ' ' + d10.getDate() + ' ' + MOIS_FR[d10.getMonth()] + ' ' + d10.getFullYear(),   // une date en entier
  'le ' + d20.getDate() + '/' + (d20.getMonth() + 1),
  'le ' + d6.getDate(),
  JOURS[(d3.getDay() + 1) % 7] + ' ' + d3.getDate() + ' ' + MOIS_FR[d3.getMonth()],    // jour et numéro qui se contredisent : Charly demande
  'le ' + dm30.getDate() + ' ' + MOIS_FR[dm30.getMonth()] + ' ' + dm30.getFullYear(), // une date déjà passée : Charly demande
  'la semaine prochaine'                                                               // trop vague : Charly demande
];
const PHRASES = [];
// Sans heure (demande incomplète) : Charly demande l'heure ; il ne dit jamais « déjà passé » ni un autre jour.
PHRASES.push({ e: enLettresSans(d2), phrase: 'Crée-moi un nouveau rendez-vous ' + enLettresSans(d2) + ' pour jouer au foot avec les copains du quartier', heure: 14, incomplete: true });
// Longue (plus de 12 mots, comme celle de Charles le 02/12) : elle passe par le modèle, sauf quand la page demande d'abord.
EXPR.forEach((e) => PHRASES.push({ e, phrase: 'Crée-moi un nouveau rendez-vous ' + e + ' de 14h à 16h pour jouer au foot avec les copains du quartier', heure: 14 }));
// Courte : la page la lit seule (même calcul).
['demain', 'après-demain', 'dans 3 jours', 'dans 1 semaine', 'dans 1 mois', 'lundi prochain', enLettresSans(d2), 'le ' + d6.getDate(), 'la semaine prochaine']
  .forEach((e) => PHRASES.push({ e, phrase: 'rdv dentiste ' + e + ' à 15h', heure: 15 }));
PHRASES.forEach((p) => {
  const a = attendu(p.e, maintenant, p.heure);
  p.att = !a ? null : (a.demande ? 'DEMANDE' : a.date);
  if (p.incomplete && p.att) p.att = 'HEURE?' + p.att;
});

const portLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

(async () => {
  // ─── 1. Le compte d'essai jetable ─────────────────────────────────────────────────────────────────────────────────────────
  let insc = null;
  for (let essai = 0; essai < 4 && !(insc && insc.compte); essai++) {
    const m = 'controle.dates.' + Date.now() + '.' + Math.floor(Math.random() * 1000) + '@exemple-timecool.fr';
    try {
      const r = await fetch(API + '/inscription', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: m, mot_de_passe: 'ControleDesDates2026!' + Math.floor(Math.random() * 1e6), telephone: '+3363998' + String(Math.floor(Math.random() * 10000)).padStart(4, '0'),
          prenom: 'Controle', nom: 'Dates', ville: 'Paris', code_postal: '75001' }), signal: AbortSignal.timeout(30000) });
      insc = await r.json();
    } catch (e) { insc = null; }
  }
  if (!insc || !insc.compte || !insc.session) fin({ etat: 'non_joue', raison: 'inscription du compte d’essai impossible' });
  const jeton = insc.session.jeton;
  const compte = { firstname: 'Controle', lastname: 'Dates', reference: insc.compte.reference, email: insc.compte.email };

  // ─── 2. La vraie appli, dans Chrome sans tête ─────────────────────────────────────────────────────────────────────────────
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-controle-dates-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-sandbox', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
  const resultats = [];
  let resume = null;
  let ws = null;
  try {
    let cible = null;
    for (let i = 0; i < 80 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    if (!cible) throw new Error('Chrome ne répond pas');
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map(); let evts = [];
    const locale = process.env.TC_PAGE_LOCALE ? fs.readFileSync(process.env.TC_PAGE_LOCALE) : null;
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); return; } evts.push(d.method);
      // La page à essayer, servie à l'adresse de la vraie (l'API ne répond qu'à timecool.fr).
      if (d.method === 'Fetch.requestPaused' && locale) ws.send(JSON.stringify({ id: 900000 + Math.floor(Math.random() * 99999), method: 'Fetch.fulfillRequest', params: { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }], body: locale.toString('base64') } })); };
    const cdp = (method, params = {}) => new Promise((ok) => { const i = ++id; att.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: '(async function () { ' + e + ' })()', awaitPromise: true, returnByValue: true }); if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 300) }; return d.result && d.result.result ? d.result.result.value : { erreur: 'sans réponse' }; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    if (locale) await cdp('Fetch.enable', { patterns: [{ urlPattern: APP.replace(/\/$/, '') + '/*', resourceType: 'Document' }] });
    // La session du compte d'essai, posée avant que la page démarre (comme après une connexion).
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('tc_session_jeton', " + JSON.stringify(jeton) + "); localStorage.setItem('timecool_user_account', " + JSON.stringify(JSON.stringify(compte)) + "); localStorage.setItem('tc_permissions_shown', '1'); } catch (e) {}" });
    evts = [];
    await cdp('Page.navigate', { url: APP });
    for (let i = 0; i < 120 && !evts.includes('Page.loadEventFired'); i++) await pause(250);
    await pause(6000);
    const pret = await js("document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; }); try { hideAuthFlow(); } catch (e) {}"
      + " navigate('assistant'); await new Promise(function (r) { setTimeout(r, 800); });"
      + " window.__appels = 0; window.__erreurs = []; window.__taille = 0; var vrai = callAI;"
      + " callAI = async function (m) { window.__appels++; try { window.__taille += JSON.stringify(m).length; } catch (x) {} try { return await vrai.apply(this, arguments); } catch (e) { window.__erreurs.push(String(e && e.message || e).slice(0, 200)); throw e; } };"
      + " return { page: currentPage, compte: tcSyncCompte(), jeton: !!tcJeton(), version: (window.TC_VERSION || document.title || '') };");
    if (!pret || pret.erreur || pret.page !== 'assistant' || !pret.jeton) throw new Error('l’appli ne s’ouvre pas sur Charly IA : ' + JSON.stringify(pret).slice(0, 200));

    // ─── 3. Les phrases, une à une, conversation neuve à chaque fois ────────────────────────────────────────────────────────
    for (const p of PHRASES) {
      if (!p.att) continue;
      const r = await js("charlyIA.history = []; charlyIA._historiqueCharge = true; if (typeof tcCharlyEtatPoser === 'function') tcCharlyEtatPoser(null); if (typeof _tcHeureEnAttente !== 'undefined') _tcHeureEnAttente = null;"
        + " var a0 = window.__appels, e0 = window.__erreurs.length;"
        + " var i = document.getElementById('charlyInput'); i.value = " + JSON.stringify(p.phrase) + "; var envoi = charlySendMessage();"
        + " var t0 = Date.now(); await new Promise(function (r) { setTimeout(r, 300); });"
        + " while ((tcCharlyAuTravail() || charlyIA.isLoading) && Date.now() - t0 < " + ATTENTE_MODELE_MS + ") await new Promise(function (r) { setTimeout(r, 500); });"
        + " try { await Promise.race([envoi, new Promise(function (r) { setTimeout(r, 2000); })]); } catch (x) {}"
        + " await new Promise(function (r) { setTimeout(r, 800); });"
        + " return { travail: tcCharlyAuTravail(), modele: window.__appels - a0, erreurs: window.__erreurs.slice(e0), reponse: charlyIA.history.filter(function (m) { return m && m.role !== 'user'; }).map(function (m) { return String(m.content || ''); }).join('\\n') };");
      const o = { phrase: p.phrase, attendu: p.att };
      if (!r || r.erreur) { o.etat = 'non_joue'; o.raison = r ? r.erreur : 'sans réponse'; resultats.push(o); continue; }
      o.modele = r.modele;
      const cartes = (r.reponse.match(/\[AGENDA\][\s\S]*?\[\/AGENDA\]/g) || []);
      const dates = cartes.map((c) => (c.match(/\d{4}-\d{2}-\d{2}/) || [''])[0]);
      o.obtenu = dates.length ? dates.join(',') : (/\?/.test(r.reponse) ? 'DEMANDE' : 'rien');
      o.extrait = r.reponse.replace(/\s+/g, ' ').slice(0, 220);
      if (r.travail || r.erreurs.length) { o.etat = 'non_joue'; o.raison = r.travail ? 'Charly n’a pas répondu en ' + ATTENTE_MODELE_MS / 1000 + ' s' : 'le modèle ne répond pas : ' + r.erreurs[0]; }
      else if (p.att === 'DEMANDE') o.etat = (o.obtenu === 'DEMANDE') ? 'juste' : 'ecart';
      else if (p.att.indexOf('HEURE?') === 0) {
        // Une question, ou une carte de CE jour ; jamais « déjà passé », jamais un autre jour cité.
        const jourDit = p.att.slice(6); const p3 = jourDit.split('-').map(Number); const dj = new Date(p3[0], p3[1] - 1, p3[2], 12);
        const cites = (sansAccents(r.reponse).match(/(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d{1,2}(?:er)? [a-z]+/g) || []);
        const autre = cites.some((c) => c.replace(/(\d)er /, '$1 ') !== JOURS[dj.getDay()] + ' ' + dj.getDate() + ' ' + MOIS[dj.getMonth()]);
        o.etat = (!/deja pass/.test(sansAccents(r.reponse)) && !autre && (o.obtenu === 'DEMANDE' || o.obtenu === jourDit)) ? 'juste' : 'ecart';
      }
      else {
        const p2 = p.att.split('-').map(Number); const d = new Date(p2[0], p2[1] - 1, p2[2], 12);
        const jourEntier = new RegExp(JOURS[d.getDay()] + ' ' + (d.getDate() === 1 ? '1(?:er)?' : d.getDate()) + ' ' + MOIS[d.getMonth()]).test(sansAccents(r.reponse.replace(/\[AGENDA\][\s\S]*?\[\/AGENDA\]/g, ' ')));
        o.etat = (dates.length === 1 && dates[0] === p.att && jourEntier) ? 'juste' : 'ecart';
        if (dates.length === 1 && dates[0] === p.att && !jourEntier) o.obtenu += ' (jour en entier absent de la phrase)';
        // Examen de la 155 : le modèle pose une question qui ne touche pas à la date (« Quel est le titre ? », « Quel Hugo ? ») : la page
        // la laisse ; ce n'est pas une erreur de date, mais c'est noté à part (« question ») dans le détail et le résumé.
        if (!dates.length && o.obtenu === 'DEMANDE') {
          const cites = (sansAccents(r.reponse).match(/(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d{1,2}(?:er)? [a-z]+/g) || []);
          const autre = cites.some((c) => c.replace(/(\d)er /, '$1 ') !== JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()]);
          if (!autre && !/deja pass|14 (?:prochains )?jours|quel jour|quelle date|date precise|pour quand/.test(sansAccents(r.reponse))) { o.etat = 'juste'; o.obtenu = 'QUESTION sans erreur de date'; o.question = true; }
        }
      }
      resultats.push(o);
    }
    const appels = await js('return { appels: window.__appels, taille: window.__taille };');
    const jouees = resultats.filter((x) => x.etat !== 'non_joue');
    const ecarts = resultats.filter((x) => x.etat === 'ecart');
    const nonJouees = resultats.filter((x) => x.etat === 'non_joue');
    resume = {
      etat: nonJouees.length ? 'non_joue' : (ecarts.length ? 'ecart' : 'juste'),
      phrases: resultats.length, justes: jouees.length - ecarts.length, questions: resultats.filter((x) => x.question).length, ecarts: ecarts.map((x) => ({ phrase: x.phrase, attendu: x.attendu, obtenu: x.obtenu })),
      non_jouees: nonJouees.length, raison: nonJouees.length ? nonJouees[0].raison : undefined,
      appels_modele: appels && appels.appels, caracteres_envoyes: appels && appels.taille
    };
  } catch (e) {
    resume = { etat: 'non_joue', raison: String(e && e.message || e).slice(0, 300), phrases: resultats.length };
  }
  try { ws && ws.close(); } catch (e) {}
  try { chrome.kill('SIGKILL'); } catch (e) {}
  await pause(300);
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}
  try {
    fs.mkdirSync(path.dirname(DETAIL), { recursive: true });
    fs.writeFileSync(DETAIL, new Date().toISOString() + '\n' + resultats.map((x) => [x.etat, x.attendu, x.obtenu || '', x.modele === undefined ? '' : 'modèle ' + x.modele, x.phrase, x.raison || x.extrait || ''].join(' | ')).join('\n') + '\n');
  } catch (e) {}
  fin(resume);
})();
