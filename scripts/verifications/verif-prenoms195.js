// Mission 195 (chef, 11/12, tournage arrêté) : un prénom dit n'est jamais abandonné en silence.
// Cas de l'atelier : les exemples de la démonstration gardés sur l'appareil (« Julien Roux », « Marc Dubois », faux comptes DEMO-V-…)
// portent le même prénom que les vrais Julien et Marc ; « La semaine prochaine, avec Claire, Antoine, Julien, Nadia et Marc, … »
// répondait « avec Claire, Antoine et Nadia » et cherchait sans eux. Maintenant : la vraie fiche passe devant l'exemple ; deux vrais
// contacts du même prénom : « Quel contact « Julien » ? » (noms et postes, boutons ou réponse tapée) avant de chercher ; une fiche
// d'exemple à côté de vrais contacts est dite et laissée de côté ; un nom introuvable est dit ; deux fiches d'une même personne comptent
// pour une. Le vrai parcours dans Chrome, le serveur simulé (règles de creneauxCommuns), sans réseau, vendredi 11/12/2026 à 10h.
// Noms inventés seulement. Usage : node verif-prenoms195.js <index.html>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 900) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) {
  console.log('NON JOUÉ : pas de Chrome sur ce poste (sur le serveur : bash scripts/verifications/installer-chrome-serveur.sh, puis TC_CHROME=~/outils-tc/chrome)');
  process.exit(1);
}

/** Dans la page. */
async function dansLaPage() {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    navigate('assistant'); await attendre(300);
    tcCharlyPret = function () { return true; };
    let modele = 0;
    tcRelais = async function () { modele++; throw new Error('modele'); };
    TC_BACKEND.estConnecte = function () { return true; };
    tcSyncTour = function () {};
    // Les vrais collègues (inventés), semaine du lundi 14 au vendredi 18 décembre ; plages lun-ven 9h-12h et 14h-17h.
    const L = '2026-12-14', MA = '2026-12-15', ME = '2026-12-16', J = '2026-12-17', V = '2026-12-18';
    const P = [
      ['Claire', 'Morel', 'Directrice commerciale', [[L, 9, 11], [MA, 14, 16], [J, 15, 17], [V, 9, 10]]], ['Antoine', 'Girard', 'Directeur technique', [[L, 11, 12], [L, 14, 16], [ME, 9, 11], [V, 14, 15]]],
      ['Sophie', 'Lambert', 'Responsable produit', [[L, 10, 11], [ME, 9, 10], [V, 14, 15]]], ['Julien', 'Roche', 'Responsable marketing', [[L, 16, 17], [ME, 11, 12], [J, 11, 12], [V, 10, 12]]],
      ['Nadia', 'Benali', 'Responsable service client', [[MA, 9, 11], [ME, 16, 17], [J, 14, 15]]], ['Marc', 'Fontaine', 'Directeur financier', [[MA, 16, 17], [ME, 14, 15], [J, 9, 10], [V, 15, 17]]]
    ];
    const agenda = {}, prenomDe = {};
    const vrais = P.map((p, i) => {
      const ref = 'REF195-' + i;
      agenda[ref] = p[3]; prenomDe[ref] = p[0];
      return { id: 'r195_' + i, name: p[0] + ' ' + p[1], referenceCompte: ref, isTimeCool: true, categories: ['travail'], metier: p[2], entreprise: 'Société Exemple' };
    });
    // Comme l'atelier : les exemples de la démonstration gardés sur l'appareil, après les vrais contacts.
    const demo = tcDemoDonneesValerie();
    const base = vrais.concat(demo.contacts);
    const exemplesEv = demo.events.length;
    events = (events || []).concat(demo.events);
    // Le serveur simulé : creneauxCommuns (le serveur ne voit ni les exemples, ni leurs rendez-vous).
    const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const libre = (ref, date, h, duree) => {
      const js = new Date(date + 'T12:00:00').getDay();
      if (js === 0 || js === 6) return false;
      const dansPlage = (h >= 9 && h + duree <= 12) || (h >= 14 && h + duree <= 17);
      return dansPlage && !(agenda[ref] || []).some((r) => r[0] === date && h < r[2] && h + duree > r[1]);
    };
    const appels = [];
    TC_BACKEND.proposerRdvGroupe = async function (refs, duree, type, o) {
      o = o || {}; duree = Number(duree) || 1; appels.push(refs.slice());
      const lisibles = refs.filter((r) => prenomDe[r]);
      const now = new Date(), auj = iso(now);
      const jours = [];
      if (!o.depuis && !o.jusqua) { for (let j = 1; j <= 14; j++) { const d = new Date(now); d.setDate(d.getDate() + j); jours.push(iso(d)); } }
      else {
        let d = new Date((o.depuis && o.depuis > auj ? o.depuis : (o.depuis ? auj : iso(new Date(now.getTime() + 86400000)))) + 'T12:00:00');
        const f = o.jusqua || iso(new Date(d.getTime() + 13 * 86400000));
        for (let n = 0; iso(d) <= f && n < 31; n++) { jours.push(iso(d)); d.setDate(d.getDate() + 1); }
      }
      const cands = [];
      jours.forEach((date) => {
        const duJour = [];
        for (let h = Math.max(8, o.des || 8); h + duree <= 20; h++) {
          if (date === auj && h <= now.getHours()) continue;
          if ((events || []).some((e) => !e.exemple && e.date === date && !e.allDay && e.startH * 60 + (e.startM || 0) < (h + duree) * 60 && e.endH * 60 + (e.endM || 0) > h * 60)) continue;
          const manquants = lisibles.filter((r) => !libre(r, date, h, duree)).map((r) => prenomDe[r]);
          if (manquants.length >= lisibles.length) continue;
          const d = new Date(date + 'T12:00:00');
          duJour.push({ date: date, heure: h, minute: 0, duree: duree, libelle: JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + TC_MOIS_FR[d.getMonth()], manquants: manquants });
        }
        duJour.sort((a, b) => (a.manquants.length - b.manquants.length) || (a.heure - b.heure));
        duJour.slice(0, Math.max(1, o.par_jour || 1)).forEach((c) => cands.push(c));
      });
      cands.sort((a, b) => (a.manquants.length - b.manquants.length) || (a.date < b.date ? -1 : a.date > b.date ? 1 : a.heure - b.heure));
      return { creneaux: cands.slice(0, o.combien || 3), invites: lisibles.map((r) => prenomDe[r]), sans_acces: [], sans_acces_refs: [], duree: duree, type: type || 'physique' };
    };
    const texte = (m) => String((m && m.content) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const raz = (contacts) => {
      contactsList = contacts.map((c) => Object.assign({}, c)); saveContacts();
      charlyIA.history.length = 0; try { _tcQuestionnaire = null; } catch (e) {} try { _tcJourEnAttente154 = null; } catch (e) {} try { _tcChoixPrenoms195 = null; } catch (e) {}
      appels.length = 0; renderCharlyChat();
    };
    const contexte = () => {
      charlyIA.history.push({ role: 'user', content: 'Aide-moi à créer une réunion.', _corrige: 'Aide-moi à créer une réunion.' });
      charlyIA.history.push({ role: 'assistant', nature: 'reponse', content: 'Bonjour Lucie ! Peux-tu me dire quel jour et à quelle heure tu souhaites la planifier ?' });
      renderCharlyChat();
    };
    const dire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(2500); };
    const dernierAvec = (cle) => charlyIA.history.slice().reverse().find((m) => m && m[cle]);
    const lireCarte = () => {
      const m = dernierAvec('_groupe');
      if (!m) return null;
      const g = m._groupe;
      return { texte: tcRendreGroupe(m).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().replace(/^⚡\s*/, ''), creneaux: g.creneaux.map((c) => c.date + ' ' + c.heure + 'h'), refs: g.references.slice() };
    };
    const lirePrenom = () => {
      const m = dernierAvec('_prenom195');
      if (!m) return null;
      const el = document.createElement('div'); el.innerHTML = tcRendrePrenom195(m);
      return { texte: texte(m), etat: m._prenom195.etat, boutons: Array.from(el.querySelectorAll('button')).map((b) => Array.from(b.childNodes).map((x) => x.textContent.trim()).filter(Boolean).join(' | ')) };
    };
    const mode = async (type) => {
      const q = dernierAvec('_questionType');
      if (!q || q._questionType.etat !== 'choix') return false;
      await tcRepondreTypeGroupe(q._questionType.id, type); await attendre(3500);
      return true;
    };
    const suite = (n0) => charlyIA.history.slice(n0).map(texte);

    // 1) Le cas exact de l'atelier.
    raz(base); contexte();
    let n0 = charlyIA.history.length;
    await dire('La semaine prochaine, avec Claire, Antoine, Julien, Nadia et Marc, pour le lancement du nouveau projet.');
    R.atelier = { bulles: suite(n0), mode: await mode('physique'), carte: lireCarte(), modele: modele, cites: tcComptesCitesDansTexte('avec Claire, Antoine, Julien, Nadia et Marc').map((c) => c.name) };
    // 2) Deux vrais Julien : « Quel contact « Julien » ? », boutons avec nom et poste, rien de cherché avant le choix.
    const deuxJulien = base.concat([{ id: 'r195_j2', name: 'Julien Perrot', referenceCompte: 'REF195-J2', isTimeCool: true, categories: ['travail'], metier: 'Comptable', entreprise: 'Société Exemple' }]);
    agenda['REF195-J2'] = []; prenomDe['REF195-J2'] = 'Julien';
    raz(deuxJulien); contexte(); n0 = charlyIA.history.length;
    await dire('Réunion avec Claire, Julien et Marc.');
    R.question = { bulles: suite(n0), q: lirePrenom(), appels: appels.length };
    const bouton = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((b) => /Julien Roche/.test(b.textContent)).pop();
    if (bouton) { bouton.click(); await attendre(2500); }
    R.bouton = { bulles: suite(n0), q: lirePrenom(), mode: await mode('physique'), carte: lireCarte() };
    // 2b) La réponse tapée : « Perrot », puis « le premier ».
    raz(deuxJulien); n0 = 0;
    await dire('Réunion avec Claire, Julien et Marc.');
    await dire('Perrot');
    R.tapeNom = { bulles: suite(n0), mode: await mode('physique'), carte: lireCarte() };
    raz(deuxJulien);
    await dire('Réunion avec Claire, Julien et Marc.');
    await dire('le premier');
    R.tapeRang = { mode: await mode('physique'), carte: lireCarte() };
    // 2c) Une autre demande : la question tombe, la phrase suit son chemin.
    raz(deuxJulien);
    await dire('Réunion avec Claire, Julien et Marc.');
    await dire('Merci');
    R.autre = { q: lirePrenom(), appels: appels.length, bulles: suite(0) };
    // 2d) Deux prénoms en doute : une question, puis l'autre.
    const deuxMarc = deuxJulien.concat([{ id: 'r195_m2', name: 'Marc Lefort', referenceCompte: 'REF195-M2', isTimeCool: true, categories: ['travail'], metier: 'Juriste' }]);
    agenda['REF195-M2'] = []; prenomDe['REF195-M2'] = 'Marc';
    raz(deuxMarc);
    await dire('Réunion avec Claire, Julien et Marc.');
    const q1 = lirePrenom();
    await dire('Roche');
    const q2 = lirePrenom();
    await dire('Fontaine');
    R.deuxDoutes = { q1: q1, q2: q2, mode: await mode('physique'), carte: lireCarte() };
    // 2e) Le nom entier : pas de question.
    raz(deuxJulien);
    await dire('Réunion avec Claire, Julien Perrot et Marc.');
    R.nomEntier = { q: lirePrenom(), mode: await mode('physique'), carte: lireCarte() };
    // 3) Un nom introuvable est dit ; une fiche d'exemple seule de son prénom est dite et laissée de côté.
    raz(base);
    n0 = 0;
    await dire('Réunion avec Claire, Kevin et Marc.');
    R.introuvable = { bulles: suite(n0), mode: await mode('physique'), carte: lireCarte() };
    raz(base);
    await dire('Réunion avec Claire, Lucas et Marc.');
    R.exempleSeul = { bulles: suite(0), mode: await mode('physique'), carte: lireCarte() };
    // 4) Deux fiches d'une même personne comptent pour une.
    raz(vrais.concat([{ id: 'r195_double', name: 'Julien Roche', referenceCompte: 'REF195-3', isTimeCool: true, categories: ['travail'] }]));
    R.double = tcComptesCitesDansTexte('Réunion avec Claire, Julien et Marc').map((c) => c.referenceCompte);
    // Ce qui ne change pas : la démonstration seule (que des exemples) garde ses prénoms ; sans exemples, comme avant.
    raz(demo.contacts);
    R.demoSeule = tcComptesCitesDansTexte('Réunion avec Julien et Marc').map((c) => c.name);
    raz(vrais);
    R.sansExemples = tcComptesCitesDansTexte('Réunion avec Claire, Antoine, Julien, Nadia et Marc').map((c) => c.name);
    R.exemplesEv = exemplesEv;
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Lucie', lastname: 'Essai', email: 'lucie.prenoms195@exemple-timecool.fr', reference: 'REFESSAIPRENOMS195' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 11, 10, 0, 0).getTime(), t0 = Vrai.now();'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(T + (Vrai.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(T + (Vrai.now() - t0)); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return T + (Vrai.now() - t0); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-prenoms195-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=400000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
const CINQ = ['REF195-0', 'REF195-1', 'REF195-3', 'REF195-4', 'REF195-5'];
const TROIS = j(['2026-12-15 11h', '2026-12-16 15h', '2026-12-17 10h']);
titre('La page, dans Chrome, avec les exemples de la démonstration gardés (vendredi 11/12/2026, 10h)');
const T = jouer(500);
if (T.erreur || T.exception || !T.atelier) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  const a = T.atelier;
  verifie('le cas de l’atelier : les exemples sont chargés (Julien Roux, Marc Dubois, faux comptes) et la phrase retient les cinq vrais', a.cites.length === 5 && j(a.cites) === j(['Claire Morel', 'Antoine Girard', 'Julien Roche', 'Nadia Benali', 'Marc Fontaine']) && T.exemplesEv > 0, j(a.cites));
  verifie('le cas de l’atelier : « Ok, « Lancement du nouveau projet » avec Claire, Antoine, Julien, Nadia et Marc. Voici trois créneaux libres pour tous tes collaborateurs, selon vos agendas. » (mission 205), mardi 11h, mercredi 15h, jeudi 10h',
    a.mode && a.carte && a.carte.texte.indexOf('Ok, « Lancement du nouveau projet » avec Claire, Antoine, Julien, Nadia et Marc. Voici trois créneaux libres pour tous tes collaborateurs, selon vos agendas.') === 0 && j(a.carte.creneaux) === TROIS && j(a.carte.refs) === j(CINQ) && a.modele === 0, j(a));
  verifie('le cas de l’atelier : aucune fiche d’exemple n’est envoyée au serveur, aucune phrase en plus', a.carte && a.carte.refs.every((r) => !/^DEMO-V-/.test(r)) && j(a.bulles.slice(1)) === j(['Ok, je m’en occupe tout de suite. Tu peux bosser tranquille !', 'Par téléphone, en personne ou en visio ?']), j(a.bulles));
  const q = T.question;
  verifie('deux vrais Julien : « Quel contact « Julien » ? », un bouton par Julien avec son poste, et rien de cherché avant le choix',
    q.q && q.q.texte === 'Quel contact « Julien » ?' && q.q.etat === 'choix' && j(q.q.boutons) === j(['Julien Roche | Responsable marketing · Société Exemple', 'Julien Perrot | Comptable · Société Exemple']) && q.appels === 0
    && q.bulles[q.bulles.length - 1] === 'Quel contact « Julien » ?', j(q));
  const b = T.bouton;
  verifie('« Julien Roche » touché : sa bulle (règle d’or 1), la question du mode, puis « … avec Claire, Julien et Marc », Julien Roche invité',
    b.q && b.q.etat === 'fait' && /^✓ Julien Roche/.test(b.q.boutons[0]) && b.bulles.indexOf('Julien Roche') > -1 && b.mode && b.carte && /avec Claire, Julien et Marc/.test(b.carte.texte) && j(b.carte.refs) === j(['REF195-0', 'REF195-3', 'REF195-5']), j(b));
  verifie('réponse tapée « Perrot » : Julien Perrot invité ; « le premier » : Julien Roche', T.tapeNom.mode && T.tapeNom.carte && j(T.tapeNom.carte.refs) === j(['REF195-0', 'REF195-5', 'REF195-J2']) && T.tapeNom.bulles.indexOf('Perrot') > -1
    && T.tapeRang.mode && T.tapeRang.carte && j(T.tapeRang.carte.refs) === j(['REF195-0', 'REF195-3', 'REF195-5']), j([T.tapeNom, T.tapeRang]));
  verifie('une autre demande (« Merci ») : la question tombe (boutons inactifs), rien n’est cherché', T.autre.q && T.autre.q.etat === 'abandon' && T.autre.appels === 0, j(T.autre));
  const d = T.deuxDoutes;
  verifie('deux prénoms en doute : « Quel contact « Julien » ? », puis « Quel contact « Marc » ? », puis Julien Roche et Marc Fontaine invités',
    d.q1 && d.q1.texte === 'Quel contact « Julien » ?' && d.q2 && d.q2.texte === 'Quel contact « Marc » ?' && d.mode && d.carte && j(d.carte.refs) === j(['REF195-0', 'REF195-3', 'REF195-5']), j(d));
  verifie('« Julien Perrot » écrit en entier : pas de question', !T.nomEntier.q && T.nomEntier.mode && T.nomEntier.carte && j(T.nomEntier.carte.refs) === j(['REF195-0', 'REF195-5', 'REF195-J2']), j(T.nomEntier));
  verifie('un nom introuvable est dit : « Je n’ai pas trouvé Kevin dans tes contacts. », puis la recherche avec Claire et Marc',
    T.introuvable.bulles.indexOf('Je n’ai pas trouvé Kevin dans tes contacts.') > -1 && T.introuvable.mode && T.introuvable.carte && /avec Claire et Marc/.test(T.introuvable.carte.texte), j(T.introuvable));
  verifie('une fiche d’exemple seule de son prénom : « Lucas Bernard est une fiche d’exemple : rien ne lui est envoyé. Je cherche avec les autres. », jamais envoyée',
    T.exempleSeul.bulles.indexOf('Lucas Bernard est une fiche d’exemple : rien ne lui est envoyé. Je cherche avec les autres.') > -1 && T.exempleSeul.mode && T.exempleSeul.carte && j(T.exempleSeul.carte.refs) === j(['REF195-0', 'REF195-5']), j(T.exempleSeul));
  verifie('deux fiches d’une même personne comptent pour une (le prénom reste retenu)', j(T.double) === j(['REF195-0', 'REF195-3', 'REF195-5']), j(T.double));
  verifie('ce qui ne change pas : la démonstration seule garde ses prénoms (Julien Roux, Marc Dubois) ; sans exemples, les cinq', j(T.demoSeule) === j(['Marc Dubois', 'Julien Roux'])
    && j(T.sansExemples) === j(['Claire Morel', 'Antoine Girard', 'Julien Roche', 'Nadia Benali', 'Marc Fontaine']), j([T.demoSeule, T.sansExemples]));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
