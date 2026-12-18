// Mission 194 (chef, 11/12 ; vidéo « entreprises ») : la réunion à plusieurs.
//  1-2) Après « Aide-moi à créer une réunion. », ou « avec » deux contacts TimeCool et un moment, la suite prend le rendez-vous à
//       plusieurs même sans le mot « réunion », et même avec « la semaine prochaine » (jamais « Quel jour exactement ? ») ;
//  3)   une heure dite n'est jamais oubliée : libre pour tous, proposée en premier ; sinon « Nadia n’est pas libre mardi 15 décembre
//       à 10h. » puis les créneaux communs les plus proches ;
//  4)   le sujet dit devient le titre (titre_seul), cité dans la confirmation et le message reçu ; sans sujet, comme avant.
// Le vrai parcours dans Chrome, le serveur simulé (mêmes règles que creneauxCommuns), sans réseau, vendredi 11/12/2026 à 10h.
// Noms inventés seulement. Usage : node verif-reunion194.js <index.html> [<index.php>]
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
const apiChemin = process.argv[3] || path.join(__dirname, '../../backend/api/index.php');
const api = fs.existsSync(apiChemin) ? fs.readFileSync(apiChemin, 'utf8') : '';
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
    // Dix collègues inventés (semaine du lundi 14 au vendredi 18 décembre) ; plages lun-ven 9h-12h et 14h-17h.
    const L = '2026-12-14', MA = '2026-12-15', ME = '2026-12-16', J = '2026-12-17', V = '2026-12-18';
    const P = [
      ['Claire', 'Morel', [[L, 9, 11], [MA, 14, 16], [J, 15, 17], [V, 9, 10]]], ['Antoine', 'Girard', [[L, 11, 12], [L, 14, 16], [ME, 9, 11], [V, 14, 15]]],
      ['Sophie', 'Lambert', [[L, 10, 11], [ME, 9, 10], [V, 14, 15]]], ['Julien', 'Roche', [[L, 16, 17], [ME, 11, 12], [J, 11, 12], [V, 10, 12]]],
      ['Nadia', 'Benali', [[MA, 9, 11], [ME, 16, 17], [J, 14, 15]]], ['Marc', 'Fontaine', [[MA, 16, 17], [ME, 14, 15], [J, 9, 10], [V, 15, 17]]]
    ];
    const agenda = {}, prenomDe = {};
    P.forEach((p, i) => {
      const ref = 'REF194-' + i;
      contactsList.push({ id: 'r194_' + i, name: p[0] + ' ' + p[1], referenceCompte: ref, isTimeCool: true, categories: ['travail'], entreprise: 'Société Exemple' });
      agenda[ref] = p[2]; prenomDe[ref] = p[0];
    });
    saveContacts();
    // Le serveur simulé : creneauxCommuns (backend/api/index.php), mêmes règles.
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
      o = o || {}; duree = Number(duree) || 1; appels.push({ refs: refs.slice(), o: JSON.parse(JSON.stringify(o)) });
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
          if ((events || []).some((e) => e.date === date && !e.allDay && e.startH * 60 + (e.startM || 0) < (h + duree) * 60 && e.endH * 60 + (e.endM || 0) > h * 60)) continue;
          const manquants = refs.filter((r) => !libre(r, date, h, duree)).map((r) => prenomDe[r]);
          if (manquants.length >= refs.length) continue;
          const d = new Date(date + 'T12:00:00');
          duJour.push({ date: date, heure: h, minute: 0, duree: duree, libelle: JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + TC_MOIS_FR[d.getMonth()], manquants: manquants });
        }
        duJour.sort((a, b) => (a.manquants.length - b.manquants.length) || (a.heure - b.heure));
        duJour.slice(0, Math.max(1, o.par_jour || 1)).forEach((c) => cands.push(c));
      });
      cands.sort((a, b) => (a.manquants.length - b.manquants.length) || (a.date < b.date ? -1 : a.date > b.date ? 1 : a.heure - b.heure));
      return { creneaux: cands.slice(0, o.combien || 3), invites: refs.map((r) => prenomDe[r]), sans_acces: [], sans_acces_refs: [], duree: duree, type: type || 'physique' };
    };
    let confirme = null;
    TC_BACKEND.confirmerRdvGroupe = async function (refs, date, heure, duree, type, o) {
      confirme = { refs: refs.slice(), date: date, heure: heure, type: type, o: o ? JSON.parse(JSON.stringify(o)) : null };
      const d = new Date(date + 'T12:00:00');
      return { date: date, heure: String(heure).padStart(2, '0') + ':00', libelle: JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + TC_MOIS_FR[d.getMonth()], duree: duree, type: type, inclus: refs.map((r) => prenomDe[r]), exclus: [] };
    };
    const texte = (m) => String((m && m.content) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const raz = () => { charlyIA.history.length = 0; try { _tcQuestionnaire = null; } catch (e) {} try { _tcJourEnAttente154 = null; } catch (e) {} appels.length = 0; confirme = null; renderCharlyChat(); };
    const contexte = (rep) => {
      charlyIA.history.push({ role: 'user', content: 'Aide-moi à créer une réunion.', _corrige: 'Aide-moi à créer une réunion.' });
      charlyIA.history.push({ role: 'assistant', nature: 'reponse', content: rep || 'Bonjour ! Peux-tu me dire quel jour et à quelle heure tu souhaites la planifier ?' });
      renderCharlyChat();
    };
    const dire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(2500); };
    const question = () => charlyIA.history.slice().reverse().find((m) => m && m._questionType);
    const carte = () => charlyIA.history.slice().reverse().find((m) => m && m._groupe);
    const lireCarte = () => {
      const m = carte();
      if (!m) return null;
      const g = m._groupe;
      return { texte: tcRendreGroupe(m).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().replace(/^⚡\s*/, ''), creneaux: g.creneaux.map((c) => c.date + ' ' + c.heure + 'h' + (c.manquants.length ? ' sans ' + c.manquants.join('+') : '')),
        titre: g.options && g.options.titre || null, preambule: g.preambule || '', depuis: g.options && g.options.depuis || null, jusqua: g.options && g.options.jusqua || null };
    };
    // Une phrase, la question du mode, le type, la carte ; puis (facultatif) le créneau n° i.
    const jouer = async (avecContexte, phrase, type, choix) => {
      raz(); modele = 0;
      if (avecContexte) contexte();
      const n0 = charlyIA.history.length;
      await dire(phrase);
      const apres = charlyIA.history.slice(n0).map(texte);
      const q = question();
      const o = { bulles: apres, question: !!q, modele: modele };
      if (q && type) { await tcRepondreTypeGroupe(q._questionType.id, type); await attendre(3500); o.carte = lireCarte(); }
      if (o.carte && choix !== undefined) {
        const m = carte();
        await tcConfirmerRdvGroupe(m._groupe.id, choix); await attendre(3000);
        o.confirmation = texte(charlyIA.history[charlyIA.history.length - 1]);
        o.envoye = confirme;
      }
      o.dernier = texte(charlyIA.history[charlyIA.history.length - 1]);
      return o;
    };
    // 1) et 2)
    R.nuit = await jouer(true, 'La semaine prochaine, avec Claire, Antoine, Julien, Nadia et Marc, pour le lancement du nouveau projet.', 'visio', 1);
    R.noms = await jouer(true, 'Claire, Antoine, Julien, Nadia et Marc.', 'physique');
    R.reunionSemaine = await jouer(false, 'Une réunion la semaine prochaine avec Claire, Antoine, Julien, Nadia et Marc, pour le lancement du nouveau projet.', 'physique');
    R.sansMotAvec = await jouer(false, 'La semaine prochaine avec Claire, Antoine et Marc', 'physique');
    R.cetteNuit = await jouer(false, 'Réunion avec Claire, Antoine, Julien, Nadia et Marc.', 'visio', 1);
    // 3)
    R.heurePrise = await jouer(false, 'Mardi prochain à 10 heures, une réunion de lancement du nouveau projet avec Claire, Antoine, Julien, Nadia et Marc.', 'physique', 0);
    R.heureLibre = await jouer(false, 'Mardi prochain à 11h, réunion avec Claire, Antoine, Julien, Nadia et Marc.', 'physique');
    R.deuxPris = await jouer(false, 'Réunion lundi prochain à 10h avec Claire, Sophie et Marc', 'physique');
    R.moiPris = (events.push({ id: 'e194', date: '2026-12-15', startH: 11, startM: 0, endH: 12, endM: 0, title: 'Banque', cat: 'perso' }), await jouer(false, 'Réunion mardi prochain à 11h avec Claire et Marc', 'physique'));
    events.splice(events.findIndex((e) => e.id === 'e194'), 1);
    R.minutes = await jouer(false, 'Réunion mardi prochain à 11h30 avec Claire et Marc', 'physique');
    R.horsHeures = await jouer(false, 'Réunion mardi prochain à 21h avec Claire et Marc', 'physique');
    R.sansHeure = await jouer(false, 'Trouve un créneau pour une réunion avec Claire et Marc', 'physique');
    R.moments = {
      duree1: tcMomentDit194('Réunion avec Claire et Marc pendant 2 heures demain'),
      duree2: tcMomentDit194('Une réunion de 2 heures avec Claire et Marc'),
      deuxH: tcMomentDit194('Réunion avec Claire et Marc demain à 2h'),
      mardi10: tcMomentDit194('Mardi prochain à 10 heures, une réunion avec Claire et Marc'),
      sansJour9: tcMomentDit194('Réunion à 9h avec Claire et Marc'),
      sansJour15: tcMomentDit194('Réunion à 15h avec Claire et Marc')
    };
    // 4)
    R.sujets = ['Mardi prochain à 10 heures, une réunion de lancement du nouveau projet avec Claire et Marc.', 'réunion d’équipe avec Claire et Marc demain',
      'un point sur le budget avec Claire et Marc jeudi', 'une réunion de 2 heures avec Claire et Marc', 'une réunion d’une heure avec Claire et Marc',
      'rendez-vous de Claire Morel', 'Réunion avec Claire et Marc pour le lancement du nouveau projet', 'Réunion avec Claire et Marc pour aller boire un verre',
      'Réunion avec Claire et Marc pour le budget', 'Trouve un rendez-vous avec Claire et Marc demain'].map((t) => { const o = tcOptionsGroupeDepuisTexte(t, null); return o && o.titre || null; });
    // Ce qui ne change pas.
    const det = (t) => !!tcDetecterRdvGroupe(t);
    R.negatifs = {
      message: det('Envoie un message à Claire et Marc la semaine prochaine'),
      annule: det('Annule demain avec Claire et Marc'),
      sansAvec: det('Claire et Marc la semaine prochaine'),
      question: det('Claire et Marc sont avec moi demain ?'),
      unSeul: det('La semaine prochaine avec Claire'),
      tache: det('Ajoute une tâche demain avec Claire et Marc')
    };
    raz();
    R.dentiste = tcQuestionDate154bis('Rendez-vous chez le dentiste la semaine prochaine', new Date());
    R.unContact = tcQuestionDate154bis('Rdv avec Claire la semaine prochaine', new Date());
    R.deuxContacts = tcQuestionDate154bis('Réunion la semaine prochaine avec Claire et Marc', new Date());
    // Le contexte ne vaut que pour la réponse juste après.
    raz(); contexte();
    charlyIA.history.push({ role: 'user', content: 'Merci', _corrige: 'Merci' }, { role: 'assistant', content: 'Avec plaisir !' });
    R.contextePasse = tcApresAideReunion194();
    raz(); contexte();
    R.contexteActif = tcApresAideReunion194();
    raz();
    charlyIA.history.push({ role: 'user', content: 'Aide-moi à créer une réunion avec Claire mardi', _corrige: 'Aide-moi à créer une réunion avec Claire mardi' }, { role: 'assistant', content: '…' });
    R.contexteAutre = tcApresAideReunion194();
    raz();
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Lucie', lastname: 'Essai', email: 'lucie.reunion194@exemple-timecool.fr', reference: 'REFESSAIREUNION194' });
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
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-reunion194-'));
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
// Mission 205 : « Voici trois créneaux libres pour tous vos collaborateurs, selon vos agendas. » (aucune plage réglée ici).
const TOUS = 'Ok, un rendez-vous avec Claire, Antoine, Julien, Nadia et Marc. Voici trois créneaux libres pour tous vos collaborateurs, selon vos agendas.';
const SUJET = 'Ok, « Lancement du nouveau projet » avec Claire, Antoine, Julien, Nadia et Marc. Voici trois créneaux libres pour tous vos collaborateurs, selon vos agendas.';
const TROIS = j(['2026-12-15 11h', '2026-12-16 15h', '2026-12-17 10h']);

titre('L’API');
verifie('titre_seul : le sujet est le titre entier, avec sa majuscule ; sinon « RDV … : sujet », comme avant', /\$titreSeul = \$titreDonne !== null && !empty\(\$corps\['titre_seul'\]\);/.test(api)
  && /\$titre = \$titreSeul \? \$titreCap : 'RDV ' \. \$noms \. \(\$titreDonne !== null \? ' : ' \. \$titreDonne : ''\);/.test(api));
verifie('le message reçu cite le sujet : « Rendez-vous confirmé en visio : « … », mercredi 16 décembre à 15h00, avec … »', /'Rendez-vous confirmé' \. motTypeMessage\(\$typeRdv\) \. ' : ' \. \(\$titreSeul \? '« ' \. \$titreCap \. ' », ' : ''\) \. \$libelle/.test(api));

titre('La page, dans Chrome (vendredi 11/12/2026, 10h)');
const T = jouer(500);
if (T.erreur || T.exception || !T.nuit) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  const n = T.nuit;
  verifie('1) après « Aide-moi à créer une réunion. », « La semaine prochaine, avec Claire, Antoine, Julien, Nadia et Marc, pour le lancement du nouveau projet. » : « Par téléphone, en personne ou en visio ? », sans le modèle',
    n.question && n.modele === 0 && /Par téléphone, en personne ou en visio/.test(n.bulles.join(' | ')) && !/Quel jour/.test(n.bulles.join(' | ')), j(n.bulles));
  verifie('2) « la semaine prochaine » : les créneaux communs du lundi 14 au dimanche 20 décembre, mardi 11h, mercredi 15h, jeudi 10h', n.carte && n.carte.depuis === '2026-12-14' && n.carte.jusqua === '2026-12-20' && j(n.carte.creneaux) === TROIS, j(n.carte));
  verifie('4) la carte dit le sujet : « ' + SUJET + ' »', n.carte && n.carte.texte.indexOf(SUJET) === 0, n.carte && n.carte.texte);
  verifie('4) la confirmation le dit : « ✅ C’est noté : « Lancement du nouveau projet », mercredi 16 décembre à 15h00, avec Claire, Antoine, Julien, Nadia et Marc. Chacun l’a dans son agenda. »',
    n.confirmation === '✅ C’est noté : « Lancement du nouveau projet », mercredi 16 décembre à 15h00, avec Claire, Antoine, Julien, Nadia et Marc. Chacun l’a dans son agenda.', n.confirmation);
  verifie('4) au serveur : titre « Lancement du nouveau projet » et titre_seul, en visio, les cinq', n.envoye && n.envoye.o && n.envoye.o.titre === 'Lancement du nouveau projet' && n.envoye.o.titre_seul === true && n.envoye.type === 'visio' && n.envoye.refs.length === 5, j(n.envoye));
  verifie('2) la réponse de la nuit (les cinq prénoms seuls) après « Aide-moi à créer une réunion. » : la question du mode, puis les trois créneaux, sans le modèle',
    T.noms.question && T.noms.modele === 0 && T.noms.carte && j(T.noms.carte.creneaux) === TROIS && T.noms.carte.texte.indexOf(TOUS) === 0, j(T.noms));
  verifie('1) « Une réunion la semaine prochaine avec … » sans contexte : plus de « Quel jour exactement ? », la semaine prochaine cherchée', T.reunionSemaine.question && !/Quel jour exactement/.test(T.reunionSemaine.bulles.join(' ')) && T.reunionSemaine.carte && T.reunionSemaine.carte.depuis === '2026-12-14', j(T.reunionSemaine));
  verifie('1) sans le mot « réunion » ni contexte : « La semaine prochaine avec Claire, Antoine et Marc » prend le chemin à plusieurs', T.sansMotAvec.question && T.sansMotAvec.modele === 0 && T.sansMotAvec.carte && T.sansMotAvec.carte.creneaux.length === 3, j(T.sansMotAvec));
  verifie('sans sujet, comme cette nuit : la carte « ' + TOUS + ' », la confirmation sans titre, rien de plus au serveur',
    T.cetteNuit.carte && T.cetteNuit.carte.texte.indexOf(TOUS) === 0 && T.cetteNuit.confirmation === '✅ C’est noté : mercredi 16 décembre à 15h00, avec Claire, Antoine, Julien, Nadia et Marc. Chacun l’a dans son agenda.'
    && T.cetteNuit.envoye && T.cetteNuit.envoye.o === null, j(T.cetteNuit));
  const hp = T.heurePrise;
  verifie('3) « Mardi prochain à 10 heures, … » : « Nadia n’est pas libre mardi 15 décembre à 10h. » en tête, puis les créneaux communs les plus proches (mardi 11h, mercredi 15h, jeudi 10h)',
    hp.carte && hp.carte.preambule === 'Nadia n’est pas libre mardi 15 décembre à 10h.' && j(hp.carte.creneaux) === TROIS && hp.carte.texte.indexOf('Nadia n’est pas libre mardi 15 décembre à 10h. ' + SUJET) === 0, j(hp.carte));
  verifie('3) et 4) le premier créneau touché : « ✅ C’est noté : « Lancement du nouveau projet », mardi 15 décembre à 11h00, … »', /^✅ C’est noté : « Lancement du nouveau projet », mardi 15 décembre à 11h00, avec Claire, Antoine, Julien, Nadia et Marc\./.test(hp.confirmation || ''), hp.confirmation);
  verifie('3) « Mardi prochain à 11h » (tous libres) : proposé en premier, sans phrase en plus', T.heureLibre.carte && T.heureLibre.carte.creneaux[0] === '2026-12-15 11h' && T.heureLibre.carte.preambule === '' && T.heureLibre.carte.creneaux.length === 3, j(T.heureLibre.carte));
  verifie('3) deux personnes prises : « Claire et Sophie ne sont pas libres lundi 14 décembre à 10h. »', T.deuxPris.carte && T.deuxPris.carte.preambule === 'Claire et Sophie ne sont pas libres lundi 14 décembre à 10h.', j(T.deuxPris.carte));
  verifie('3) moi pris : « Tu n’es pas libre mardi 15 décembre à 11h. »', T.moiPris.carte && T.moiPris.carte.preambule === 'Tu n’es pas libre mardi 15 décembre à 11h.' && T.moiPris.carte.creneaux.indexOf('2026-12-15 11h') < 0, j(T.moiPris.carte));
  verifie('3) 11h30 : « À plusieurs, je cherche des heures pleines : mardi 15 décembre à 11h30 n’en est pas une. »', T.minutes.carte && T.minutes.carte.preambule === 'À plusieurs, je cherche des heures pleines : mardi 15 décembre à 11h30 n’en est pas une.', j(T.minutes.carte));
  verifie('3) 21h : « À plusieurs, je cherche entre 8h et 20h : mardi 15 décembre à 21h, c’est en dehors. »', T.horsHeures.carte && T.horsHeures.carte.preambule === 'À plusieurs, je cherche entre 8h et 20h : mardi 15 décembre à 21h, c’est en dehors.', j(T.horsHeures.carte));
  verifie('sans heure dite : rien ne change (pas de phrase, la recherche d’avant)', T.sansHeure.carte && T.sansHeure.carte.preambule === '' && T.sansHeure.carte.creneaux.length === 3, j(T.sansHeure.carte));
  const mo = T.moments;
  verifie('une durée n’est pas une heure (« pendant 2 heures », « une réunion de 2 heures ») ; « demain à 2h » = 14h ; « mardi prochain à 10 heures » ; sans jour : aujourd’hui ou demain',
    mo.duree1 === null && mo.duree2 === null && mo.deuxH && mo.deuxH.date === '2026-12-12' && mo.deuxH.h === 14 && j(mo.mardi10) === j({ date: '2026-12-15', h: 10, m: 0 })
    && mo.sansJour9 && mo.sansJour9.date === '2026-12-12' && mo.sansJour15 && mo.sansJour15.date === '2026-12-11', j(mo));
  verifie('4) les sujets : « Lancement du nouveau projet », « Réunion d’équipe », « Point sur le budget », pas de durée ni de contact, « pour le … » sans article, « boire un verre » et « le budget » comme avant',
    j(T.sujets) === j(['Lancement du nouveau projet', 'Réunion d’équipe', 'Point sur le budget', null, null, null, 'Lancement du nouveau projet', 'boire un verre', 'le budget', null]), j(T.sujets));
  verifie('ce qui ne change pas : un message, une annulation, sans « avec », une question, un seul contact, une tâche ne prennent pas le chemin à plusieurs',
    j(T.negatifs) === j({ message: false, annule: false, sansAvec: false, question: false, unSeul: false, tache: false }), j(T.negatifs));
  verifie('« Quel jour exactement ? » reste pour le dentiste et pour un seul contact « la semaine prochaine » ; plus pour deux contacts TimeCool',
    T.dentiste && /^Quel jour exactement \?/.test(T.dentiste.question) && T.unContact && /^Quel jour exactement \?/.test(T.unContact.question) && T.deuxContacts === null, j([T.dentiste, T.unContact, T.deuxContacts]));
  verifie('le contexte « Aide-moi à créer une réunion. » vaut pour la réponse juste après, seulement ; pas pour une demande déjà complète', T.contexteActif === true && T.contextePasse === false && T.contexteAutre === false, j([T.contexteActif, T.contextePasse, T.contexteAutre]));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

// Aucun nom réel : seulement les noms inventés de la mission (vérification sur ce fichier).
console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
