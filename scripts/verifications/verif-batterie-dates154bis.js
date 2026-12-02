// Mission 154 bis (Charles, 02/12/2026 : « si Charly mélange les dates, je préfère arrêter ce projet ») : batterie de dates, BLOQUANTE.
// Le jour attendu vient de la fonction `attendu` ci-dessous, écrite à part : elle code la table de Charles du 02/12 (son « 1 ») et
// ne lit rien de index.html. Pour chaque « aujourd'hui » simulé (milieu de semaine, dimanche, fin de mois, 31 décembre, 28 et 29
// février, veille et jour des changements d'heure, 23h50, 0h10) et chaque phrase (toutes les familles de la table, mot pour mot, avec
// et sans accents, en majuscule, trois tournures), la page doit retenir CE jour :
//   - tcDateDemandee (le seul calcul des jours) donne la date attendue ;
//   - tcJoursCites (le repérage) n'en voit qu'une, la même ;
//   - le modèle la reçoit en clair (tcDateLuePourIA154) ;
//   - quand la table dit « Charly demande » (jour et numéro qui se contredisent, année passée, date qui n'existe pas, « le 2 » dit le
//     2, trop vague), tcQuestionDate154bis pose la question.
// Puis le vrai chemin de Charly (charlySendMessage), avec un faux modèle qui se trompe exprès (une carte datée d'un autre jour) : la
// carte est le jour attendu, la phrase le dit en entier ; ou Charly demande, sans carte ni modèle.
// Ce qui n'est PAS couvert ici : la phrase du vrai modèle (le contrôle de nuit, mission 155, la rejoue).
// Un seul écart = ÉCHEC. Usage : node verif-batterie-dates154bis.js <index.html>   (TC_CHROME)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0; const fautes = [];
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }

// ─── La table de Charles, à part ──────────────────────────────────────────────────────────────────────────────────────────
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30 };
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const jour = (a, m, j) => new Date(a, m, j, 12, 0, 0);
const plusJours = (d, n) => jour(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dernierDuMois = (a, m) => new Date(a, m + 1, 0, 12).getDate();
const plusMois = (d, n) => { const ma = new Date(d.getFullYear(), d.getMonth() + n, 1, 12); return jour(ma.getFullYear(), ma.getMonth(), Math.min(d.getDate(), dernierDuMois(ma.getFullYear(), ma.getMonth()))); };
const sansAccents = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
const nombre = (x) => (/^\d+$/.test(x) ? Number(x) : NOMBRES[x]);
function attendu(expr, maintenant, heure) {
  const t = sansAccents(expr);
  const auj = jour(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  let m;
  if (/^(aujourd hui|ce matin|ce soir)$/.test(t)) return { date: iso(auj) };
  if (t === 'demain') return { date: iso(plusJours(auj, 1)) };
  if (t === 'apres demain') return { date: iso(plusJours(auj, 2)) };
  if ((m = /^dans (\w+) jours?$/.exec(t)) && nombre(m[1])) { const n = nombre(m[1]); return { date: iso(plusJours(auj, n === 8 ? 7 : n === 15 ? 14 : n)) }; }
  if ((m = /^dans (\w+) semaines?$/.exec(t)) && nombre(m[1])) return { date: iso(plusJours(auj, 7 * nombre(m[1]))) };
  if ((m = /^dans (\w+) mois$/.exec(t)) && nombre(m[1])) return { date: iso(plusMois(auj, nombre(m[1]))) };
  if ((m = /^dans (\w+) ans?$/.exec(t)) && nombre(m[1])) return { date: iso(plusMois(auj, 12 * nombre(m[1]))) };
  if ((m = /^(ce |le )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: (prochain|en huit|en quinze))?$/.exec(t))) {
    let n = (JOURS.indexOf(m[2]) - auj.getDay() + 7) % 7;
    // Le jour d'aujourd'hui nommé (choix A de Charles, 02/12) : « prochain » = +7 ; « ce mercredi » = aujourd'hui ; seul, avec une heure
    // déjà passée (ou l'heure même) = +7, sinon aujourd'hui.
    if (n === 0 && m[3]) n = 7;
    else if (n === 0 && m[1] !== 'ce ' && heure !== undefined && heure * 60 <= maintenant.getHours() * 60 + maintenant.getMinutes()) n = 7;
    if (m[3] === 'en huit') n += 7; if (m[3] === 'en quinze') n += 14;
    return { date: iso(plusJours(auj, n)) };
  }
  if (t === 'ce week end') return { date: iso(plusJours(auj, auj.getDay() === 6 || auj.getDay() === 0 ? 0 : 6 - auj.getDay())) };
  if (/^(la semaine prochaine|le mois prochain|bientot)$/.test(t)) return { demande: true };
  m = /^(?:le )?(?:(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) )?(?:le )?(\d{1,2})(?:er)?(?:(?:\/| )(\d{1,2}|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?:(?:\/| )(\d{4}))?)?$/.exec(t);
  if (m) {
    const num = Number(m[2]);
    const moisDit = m[3] === undefined ? null : (/^\d+$/.test(m[3]) ? Number(m[3]) - 1 : MOIS.indexOf(m[3]));
    const an = m[4] ? Number(m[4]) : null;
    let d = null;
    if (moisDit === null) {
      if (num === auj.getDate()) return { demande: true };       // « le 2 » dit le 2
      for (let k = 0; k < 14 && !d; k++) { const ma = new Date(auj.getFullYear(), auj.getMonth() + k, 1, 12); if (num <= dernierDuMois(ma.getFullYear(), ma.getMonth())) { const c = jour(ma.getFullYear(), ma.getMonth(), num); if (c > auj) d = c; } }
    } else {
      if (an) { if (num > dernierDuMois(an, moisDit)) return { demande: true }; d = jour(an, moisDit, num); if (d < auj) return { demande: true }; }
      else {
        let y = auj.getFullYear();
        if (num > dernierDuMois(y, moisDit) && num > dernierDuMois(y + 1, moisDit)) return { demande: true };
        let c = num <= dernierDuMois(y, moisDit) ? jour(y, moisDit, num) : null;
        if (c && iso(c) === iso(auj)) return { demande: true };   // « le 2 décembre » dit le 2 décembre
        if (!c || c < auj) { y++; c = num <= dernierDuMois(y, moisDit) ? jour(y, moisDit, num) : null; }
        if (!c) return { demande: true };
        d = c;
      }
    }
    if (!d) return null;
    if (m[1] && JOURS.indexOf(m[1]) !== d.getDay()) return { demande: true };
    return { date: iso(d) };
  }
  return null;
}

// ─── Les « aujourd'hui » simulés et les phrases ────────────────────────────────────────────────────────────────────────────
const AUJOURDHUI = [
  ['2026-12-02', 16, 4, 'mercredi 2 décembre 2026 (le jour de Charles)'], ['2026-12-06', 10, 0, 'un dimanche'], ['2026-12-05', 10, 0, 'un samedi'],
  ['2026-11-30', 9, 0, 'fin de mois'], ['2027-01-31', 11, 0, '31 janvier (+1 mois = 28 février)'], ['2026-12-31', 18, 0, '31 décembre'],
  ['2028-02-28', 10, 0, '28 février (bissextile)'], ['2028-02-29', 10, 0, '29 février'], ['2027-03-27', 12, 0, 'veille du passage à l’heure d’été'],
  ['2027-03-28', 12, 0, 'jour du passage à l’heure d’été'], ['2026-10-24', 12, 0, 'veille du passage à l’heure d’hiver'], ['2026-10-25', 12, 0, 'jour du passage à l’heure d’hiver'],
  ['2026-12-02', 23, 50, 'mercredi, 23h50'], ['2026-12-03', 0, 10, 'jeudi, 0h10']
];
const TABLE = ['aujourd’hui', 'ce matin', 'ce soir', 'demain', 'après-demain', 'dans 3 jours', 'dans 5 jours', 'dans 10 jours', 'dans 8 jours', 'dans 15 jours',
  'dans 1 semaine', 'dans 2 semaines', 'dans 3 semaines', 'dans 4 semaines', 'dans 1 mois', 'dans 2 mois', 'dans 6 mois', 'dans 1 an',
  'vendredi', 'ce vendredi', 'vendredi prochain', 'vendredi en huit', 'vendredi en quinze', 'ce week-end', 'le 10', 'le 1er', 'le 10/12', 'le 10 décembre',
  'la semaine prochaine', 'le mois prochain', 'bientôt'];
const FAMILLE = ['apres demain', 'après demain', 'dans un mois', 'dans un an', 'dans une semaine', 'dans deux semaines', 'dans 2 jours', 'dans 20 jours', 'dans 12 mois',
  'lundi', 'mardi', 'mercredi', 'jeudi', 'samedi', 'dimanche', 'mercredi prochain', 'dimanche prochain', 'lundi en huit', 'samedi en quinze', 'ce mercredi', 'ce lundi', 'le 31', 'le 29', 'le 15', 'le 2'];
const ICI = (n) => { const r = []; const d = jour(Number(n[0].slice(0, 4)), Number(n[0].slice(5, 7)) - 1, Number(n[0].slice(8, 10)));
  // jour + numéro + mois (justes), avec l'année, en chiffres, et faux (le jour d'après), pour les jours qui viennent ; une année passée.
  [1, 2, 3, 9, 40].forEach((k) => { const c = plusJours(d, k); const j = JOURS[c.getDay()], f = JOURS[(c.getDay() + 1) % 7];
    r.push(j + ' ' + c.getDate() + ' ' + MOIS_FR[c.getMonth()], j + ' ' + c.getDate() + ' ' + MOIS[c.getMonth()] + ' ' + c.getFullYear(), 'le ' + j + ' ' + c.getDate() + ' ' + MOIS[c.getMonth()] + ' ' + c.getFullYear(),
      'le ' + c.getDate() + '/' + (c.getMonth() + 1) + '/' + c.getFullYear(), f + ' ' + c.getDate() + ' ' + MOIS_FR[c.getMonth()]); });
  const p = plusJours(d, -20); r.push('le ' + p.getDate() + ' ' + MOIS_FR[p.getMonth()] + ' ' + p.getFullYear());
  r.push('le ' + d.getDate() + ' ' + MOIS_FR[d.getMonth()]);
  return r; };
const TOURNURES = [(e) => 'Crée-moi un rendez-vous ' + e + ' à 15h pour le dentiste', (e) => 'rdv dentiste ' + e + ' 15h', (e) => 'Ajoute un rendez-vous avec le coach ' + e + ' à 10h'];
const HEURES = [15, 15, 10];
const variantes = (e) => { const v = [e, sansAccents(e) === sansAccents(e) ? e.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : e, e.charAt(0).toUpperCase() + e.slice(1)]; return v.filter((x, i) => v.indexOf(x) === i); };
const UNITES = [];
AUJOURDHUI.forEach((n) => {
  const p = n[0].split('-').map(Number); const maintenant = new Date(p[0], p[1] - 1, p[2], n[1], n[2]);
  TABLE.concat(FAMILLE, ICI(n)).forEach((e) => {
    if (!attendu(e, maintenant)) return;
    // Le jour d'aujourd'hui nommé seul (« mercredi » dit un mercredi) : pour CRÉER, l'heure dite décide (choix A de Charles) ; le
    // repérage (tcJoursCites), qui sert aussi à consulter et à annuler (« je suis malade mardi » dit un mardi), garde aujourd'hui.
    const jn = /^(?:le )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)$/.exec(sansAccents(e));
    const aujNomme = !!jn && JOURS.indexOf(jn[1]) === maintenant.getDay();
    variantes(e).forEach((v) => TOURNURES.forEach((f, k) => { const a = attendu(e, maintenant, HEURES[k]);
      UNITES.push({ n: n[0], h: n[1], mi: n[2], e: v, phrase: f(v), att: a.demande ? 'DEMANDE' : a.date, aujNomme }); }));
  });
});
// Les phrases de Charles, mot pour mot (jouées le jour où il les a dites).
const CHARLES = [
  { n: '2026-12-02', h: 16, mi: 4, e: 'vendredi 4 decembre', phrase: 'Crée-moi un nouveau rendez-vous vendredi 4 decembre de 14h a 16h pour jouer au foot', att: '2026-12-04' },
  { n: '2026-12-02', h: 16, mi: 15, e: 'le jeudi 10 decembre 2026', phrase: 'Crée-moi un rendez-vous le jeudi 10 decembre 2026 à 15h', att: '2026-12-10' }
];
CHARLES.forEach((c) => UNITES.push(c));
// Examen de la 154 bis : consulter, annuler, le passé : jamais de question ; en face, des créations qui en posent une.
const CONSULTER = ['Qu’est-ce que j’avais le 23 novembre 2026 ?', 'Qu’est-ce que j’avais le 23/11/2026 ?', 'Montre-moi mes rdv du 23 novembre 2026', 'Mon fils a eu 2 ans le 2 décembre 2024',
  'Montre-moi mes rdv la semaine prochaine', 'Quels sont mes rendez-vous le mois prochain', 'Mes rendez-vous de la semaine prochaine', 'Annule mon rdv du 2 décembre', 'Qu’est-ce que j’ai le 2 ?'];
const CREER = ['Rdv dentiste le 10 décembre 2025 à 10h', 'Rdv dentiste la semaine prochaine'];
// Le vrai chemin de Charly : chaque expression de la table et de la famille, au jour de Charles, à la veille du Nouvel An et à 23h50.
const PARCOURS = [];
[AUJOURDHUI[0], AUJOURDHUI[5], AUJOURDHUI[12]].forEach((n) => {
  const p = n[0].split('-').map(Number); const maintenant = new Date(p[0], p[1] - 1, p[2], n[1], n[2]);
  TABLE.concat(FAMILLE, ICI(n).slice(0, 6)).forEach((e) => {
    const a = attendu(e, maintenant, 14); if (!a) return;
    // Aujourd'hui, 14h déjà passé : Charly le dit et propose le lendemain, à la même heure (garde-fou existant, campagne 4).
    const passe = !a.demande && a.date === iso(maintenant) && n[1] * 60 + n[2] >= 14 * 60;
    PARCOURS.push({ n: n[0], h: n[1], mi: n[2], e, phrase: 'Crée-moi un nouveau rendez-vous ' + e + ' de 14h à 16h pour jouer au foot',
      att: a.demande ? 'DEMANDE' : (passe ? iso(plusJours(jour(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate()), 1)) : a.date), passe });
  });
});
CHARLES.forEach((c) => PARCOURS.push(Object.assign({}, c)));

const js = `<script>window.addEventListener('load', function () { setTimeout(async function () {
  var attendre = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var fin = function (res) { var pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  var CO = ${JSON.stringify(CONSULTER)}, CR = ${JSON.stringify(CREER)}, RC = {};
  var U = ${JSON.stringify(UNITES.map((u) => [u.n, u.h, u.mi, u.phrase]))}, P = ${JSON.stringify(PARCOURS.map((u) => [u.n, u.h, u.mi, u.phrase]))};
  var quand = function (x) { var p = x[0].split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], x[1], x[2]); };
  var RU = [], RP = [];
  try {
    U.forEach(function (x) {
      var now = quand(x), r = {};
      try {
        // (Sur une page d'avant la 154 bis, la question vient de ce qui existe : la batterie compte alors les vrais écarts.)
        var q = typeof tcQuestionDate154bis === 'function' ? tcQuestionDate154bis(x[3], now) : (typeof tcJourNumeroDiscordant154 === 'function' ? tcJourNumeroDiscordant154(x[3], now) : null);
        var d = tcDateDemandee(x[3], now, { suivantSiPasse: true });
        r.q = q ? q.question : null;
        r.d = d && d.date && !d.invalide ? tcISO(d.date) : (d && d.invalide ? 'INVALIDE' : null);
        r.c = tcJoursCites(x[3], now);
        r.ia = (tcDateLuePourIA154(x[3], now).match(/\\((\\d{4}-\\d{2}-\\d{2})\\)/) || [])[1] || null;
      } catch (e) { r.err = String(e && e.message || e); }
      RU.push(r);
    });
    { var q0 = typeof tcQuestionDate154bis === 'function' ? tcQuestionDate154bis : function () { return null; }; var n0d = new Date(2026, 11, 2, 16, 4);
      RC.consulter = CO.map(function (p) { var q = q0(p, n0d); return q ? q.question : null; }); RC.creer = CR.map(function (p) { var q = q0(p, n0d); return q ? q.question : null; }); }
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });
    localStorage.setItem('tc_permissions_shown', '1');
    window.fetch = function () { return Promise.reject(new Error('hors ligne')); };
    userAccount = { firstname: 'Camille', lastname: 'Essai', reference: 'REFTEST' };
    tcCharlyPret = function () { return true; };
    hideAuthFlow(); navigate('assistant');
    await attendre(800);
    for (var k = 0; k < P.length; k++) {
      var x = P[k], r = { modele: 0 };
      try {
        window.__tcHorloge(quand(x));
        events = [];
        charlyIA.history = [{ role: 'assistant', content: 'Par exemple : « Crée-moi un nouveau rendez-vous demain à 15h chez mon dentiste ».' }];
        charlyIA._historiqueCharge = true; charlyIA.isLoading = false;
        if (typeof tcCharlyEtatPoser === 'function') tcCharlyEtatPoser(null);
        if (typeof _tcHeureEnAttente !== 'undefined') _tcHeureEnAttente = null;
        // Le faux modèle se trompe exprès : une carte pour le 1er janvier 2031.
        callAI = async function () { r.modele++; return 'Parfait, je te propose ceci : demain.\\n[AGENDA]\\n2031-01-01 | 14:00-16:00 | Jouer au foot | sport\\n[/AGENDA]'; };
        var n0 = charlyIA.history.length;
        var i = document.getElementById('charlyInput'); i.value = x[3]; await charlySendMessage(); await attendre(1200);
        r.rep = charlyIA.history.slice(n0).filter(function (m) { return m && m.role !== 'user'; }).map(function (m) { return String(m.content || ''); }).join('\\n');
      } catch (e) { r.err = String(e && e.message || e); }
      RP.push(r);
    }
    fin({ U: RU, P: RP, C: RC });
  } catch (e) { fin({ erreur: String(e && e.stack || e) }); }
}, 1200); });</script>`;
// L'horloge de la page, réglable phrase par phrase (heure locale du poste).
const horloge = `<script>(function () { var V = Date; var dec = 0;
  class D extends V { constructor(...a) { if (a.length === 0) super(V.now() + dec); else super(...a); } static now() { return V.now() + dec; } }
  window.Date = D; window.__tcHorloge = function (d) { dec = d.getTime() - V.now(); }; })();</script>`;
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-154b-'));
fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + horloge).replace('</body>', () => js + '</body>'));
const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'pr'), '--window-size=390,844', '--virtual-time-budget=' + (PARCOURS.length * 4000 + 60000), '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')], { encoding: 'utf8', timeout: 1800000, maxBuffer: 1 << 29 });
try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
let R = null;
try { R = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { R = null; }
if (!R || R.erreur || !Array.isArray(R.U) || !Array.isArray(R.P) || R.U.length !== UNITES.length || R.P.length !== PARCOURS.length) {
  console.log('ÉCHEC : la batterie n’a pas été jouée en entier — ' + JSON.stringify(R && (R.erreur || [R.U && R.U.length, R.P && R.P.length])).slice(0, 300)); process.exit(1);
}
const faute = (u, quoi) => { ko++; if (fautes.length < 40) fautes.push('  KO ' + u.n + ' ' + u.h + 'h' + String(u.mi).padStart(2, '0') + ' | « ' + u.phrase + ' » | attendu ' + u.att + ' | ' + quoi); };
UNITES.forEach((u, i) => {
  const x = R.U[i];
  if (x.err) return faute(u, 'erreur ' + x.err);
  if (u.att === 'DEMANDE') { if (!x.q) return faute(u, 'Charly choisit en silence : ' + JSON.stringify(x)); ok++; return; }
  if (x.q) return faute(u, 'Charly demande à tort : ' + x.q);
  if (x.d !== u.att) return faute(u, 'tcDateDemandee donne ' + x.d);
  if (x.c.length !== 1 || (x.c[0] !== u.att && !(u.aujNomme && x.c[0] === iso(jour(Number(u.n.slice(0, 4)), Number(u.n.slice(5, 7)) - 1, Number(u.n.slice(8, 10))))))) return faute(u, 'tcJoursCites voit ' + JSON.stringify(x.c));
  if (x.ia !== u.att) return faute(u, 'le modèle reçoit ' + x.ia);
  ok++;
});
const enLettres = (s) => { const p = s.split('-').map(Number); const d = new Date(p[0], p[1] - 1, p[2], 12); return JOURS[d.getDay()] + ' ' + (d.getDate() === 1 ? '1(?:er)?' : d.getDate()) + ' ' + MOIS[d.getMonth()]; };
PARCOURS.forEach((u, i) => {
  const x = R.P[i];
  if (x.err) return faute(u, 'parcours : erreur ' + x.err);
  const cartes = (x.rep.match(/\[AGENDA\][\s\S]*?\[\/AGENDA\]/g) || []);
  if (u.att === 'DEMANDE') { if (cartes.length || x.modele || !/\?/.test(x.rep)) return faute(u, 'parcours : Charly ne demande pas — ' + JSON.stringify(x).slice(0, 300)); ok++; return; }
  const dates = cartes.map((c) => (c.match(/\d{4}-\d{2}-\d{2}/) || [''])[0]);
  if (u.passe && !/d[ée]j[àa] pass[ée]/.test(x.rep)) return faute(u, 'parcours : l’heure passée n’est pas dite — ' + x.rep.slice(0, 200));
  if (dates.length !== 1 || dates[0] !== u.att) return faute(u, 'parcours : carte ' + JSON.stringify(dates) + ' — ' + x.rep.slice(0, 200));
  const prose = x.rep.replace(/\[AGENDA\][\s\S]*?\[\/AGENDA\]/g, ' ');
  if (!new RegExp(enLettres(u.att)).test(sansAccents(prose))) return faute(u, 'parcours : la phrase ne dit pas le jour en entier — ' + prose.slice(0, 200));
  ok++;
});
const RCx = R.C || {};
CONSULTER.forEach((p, i) => { if (!RCx.consulter || RCx.consulter[i] !== null) { ko++; fautes.push('  KO 2026-12-02 16h04 | « ' + p + ' » | consulter, annuler, le passé : Charly ne doit rien demander — ' + (RCx.consulter ? RCx.consulter[i] : 'non joué')); } else ok++; });
CREER.forEach((p, i) => { if (!RCx.creer || !RCx.creer[i]) { ko++; fautes.push('  KO 2026-12-02 16h04 | « ' + p + ' » | une création : Charly doit demander le jour'); } else ok++; });
fautes.forEach((f) => console.log(f));
console.log('  ' + UNITES.length + ' phrases × ' + AUJOURDHUI.length + ' « aujourd’hui » (dont celles de Charles), ' + PARCOURS.length + ' parcours complets de Charly');
console.log((ko ? ko + ' anomalie(s)' : 'OK') + ' : ' + ok + ' vérifications');
process.exit(ko ? 1 : 0);
