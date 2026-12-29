// Mission 234 (Charles, 29/12), parties A et B : hors démonstration, Charly ouvre ce qu'on lui demande (agenda, fiche, Paramètres),
// valide la proposition affichée quand on le lui demande, et une question ne laisse pas tomber la proposition qui attend.
// Usage : node verif-ecrans234.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const j = JSON.stringify;

console.log('-- Le code --');
verifie('la consigne du modèle : jamais de raison inventée, jamais « je ne peux pas » quand un écran existe', /Ne donne jamais une raison inventée \(« secret professionnel », « question de sécurité »…\)\. Quand un écran existe \(ton agenda, la fiche d'un contact, les Paramètres\), dis où le toucher : ne dis jamais « je ne peux pas »\./.test(page));
verifie('les écrans passent avant le reste de la conversation (juste après le début du tour)', /_tcAbandonApres163 = null; \}   \/\/ règle d'or 2 : un nouveau tour commence\n  if \(typeof tcEntreeEcrans234 === 'function' && tcEntreeEcrans234\(texteTape\)\) return;/.test(page));
const code234 = ((page.match(/MISSION 234 \(Charles, 29\/12\), partie A[\s\S]*?\n\}\n/) || [''])[0].split('═ */')[1]) || '';
verifie('pas de lookbehind, pas de « bientôt » dans le code', code234.length > 1000 && !/\(\?<[=!]/.test(code234) && !/bient[oô]t/i.test(code234));

console.log('-- Dans la page (Chrome) --');
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const js = `<script>window.addEventListener('load', function () { setTimeout(async function () {
  var attendre = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });
    localStorage.setItem('tc_permissions_shown', '1');
    window.fetch = function () { return Promise.reject(new Error('hors ligne')); };
    userAccount = { firstname: 'Charles', lastname: 'Essai', reference: 'REFTEST' };
    tcCharlyPret = function () { return true; };
    contactsList = [{ id: 'c1', name: 'Alice Martin', phone: '0612345678' }, { id: 'c2', name: 'Alice Durand', phone: '0687654321' }, { id: 'c3', name: 'Hugo Petit', phone: '0611223344' }];
    window.__modele = 0; var vrai = window.callOpenAI; window.callOpenAI = function () { window.__modele++; return vrai.apply(this, arguments); };
    hideAuthFlow(); navigate('assistant'); await attendre(800);
    var inp = document.getElementById('charlyInput');
    var dire = async function (t, ms) { inp.value = t; await charlySendMessage(); await attendre(ms || 600); };
    var derniere = function () { var h = charlyIA.history.filter(function (m) { return m.role === 'assistant'; }); var m = h[h.length - 1]; return m ? String(m.content || '') : ''; };
    var pageActive = function () { var p = document.querySelector('.page.active'); return p ? p.id : ''; };
    // 5. La page de l'agenda.
    await dire('Tu peux ouvrir la page de mon agenda ?');
    R.agenda = [derniere(), pageActive()];
    navigate('assistant'); await attendre(400);
    // 6. « Qu'est-ce qui t'empêche… » : il l'ouvre, sans raison inventée.
    await dire('Qu’est-ce qui t’empêche à ouvrir la page de mon agenda ?');
    R.empeche = [derniere(), pageActive()];
    navigate('assistant'); await attendre(400);
    // 9. Les Paramètres.
    await dire('Tu peux régler les paramètres ?');
    R.reglages = [derniere(), pageActive()];
    navigate('assistant'); await attendre(400);
    // 8. La fiche : une seule montrée, elle s'ouvre ; deux, « Laquelle ? », puis le nom suffit.
    charlyIA.history.push({ role: 'assistant', nature: 'reponse', content: 'Voici la fiche :', _fiches: { intro: 'Voici la fiche :', ids: ['c3'], fin: '' } });
    await dire('Tu peux ouvrir la fiche ?');
    R.ficheUne = [derniere(), pageActive(), typeof contactsSearchQuery !== 'undefined' ? contactsSearchQuery : null];
    navigate('assistant'); await attendre(400);
    charlyIA.history.push({ role: 'assistant', nature: 'reponse', content: 'Lequel ?', _fiches: { intro: 'J’en ai deux :', ids: ['c1', 'c2'], fin: 'Lequel ?' } });
    await dire('Tu peux ouvrir la fiche ?');
    R.ficheDeux = [derniere(), pageActive()];
    await dire('Ouvre la fiche de Durand');
    R.ficheNom = [derniere(), pageActive(), typeof contactsSearchQuery !== 'undefined' ? contactsSearchQuery : null];
    navigate('assistant'); await attendre(400);
    // 1. « Tu peux le valider dans mon agenda ? » juste après une proposition : elle est validée.
    var n0 = events.length;
    await dire('note dentiste demain à 15h', 1500);
    R.carte = !!tcPropositionEnAttente();
    await dire('Tu peux le valider dans mon agenda ?', 1200);
    R.valide = [derniere(), events.length - n0, charlyIA.history.some(function (m) { return /laissé tomber/.test(String(m.content || '')); })];
    // 11. Une question sur l'agenda ne laisse pas tomber la proposition qui attend.
    await dire('note kiné après-demain à 11h', 1500);
    var carte = tcPropositionEnAttente();
    await dire('Tu m’as dit demain, j’ai quoi d’autre ?', 1500);
    R.question = [!!carte && tcPropositionEnAttente() === carte, charlyIA.history.slice(-3).some(function (m) { return /laissé tomber/.test(String(m.content || '')); })];
    // Une vraie nouvelle demande, elle, laisse tomber la proposition (comme avant).
    await dire('note réunion vendredi à 9h', 1500);
    R.nouvelle = charlyIA.history.some(function (m) { return /J’ai laissé tomber la proposition précédente/.test(String(m.content || '')); });
    // --- Partie B ---
    navigate('assistant'); await attendre(300);
    var dem = new Date(); dem.setDate(dem.getDate() + 1); var demISO = tcISO(dem);
    // 2. Le titre dicté, proposé par le modèle avec ses hésitations : il devient « Maman ».
    window.callOpenAI = async function () { return 'Je te propose ceci.\\n[AGENDA]\\n' + demISO + ' | 15:00-16:00 | On peut on fait maman | rdv\\n[/AGENDA]'; };
    var PH = 'Tu peux me noter un rendez-vous on peut pour demain à 15h on fait chez ma maman au 47 avenue Paul Valéry 95200 à Sarcelles';
    events = events.filter(function (e) { return e.date !== demISO; });
    await dire(PH, 1500);
    var p2 = tcPropositionEnAttente();
    R.titre = p2 ? (extractAgendaProposals(p2.content)[0] || {}).title : null;
    await dire('oui', 1200);
    // 3. La même phrase encore : le rendez-vous est déjà là, à la même heure : pas de doublon.
    var nEv = events.length;
    await dire(PH, 1500);
    R.meme = [derniere(), events.length - nEv, /\[AGENDA\]/.test(derniere())];
    // 4. « Tu peux me faire voir mon agenda ? » : aujourd'hui et les 6 jours suivants (le rendez-vous de demain y est).
    await dire('Tu peux me faire voir mon agenda ?', 1200);
    R.agendaListe = derniere();
    // 10. Une adresse pour le rendez-vous dont on parle ; « enlève l'adresse » revient en arrière.
    window.callOpenAI = async function () { return 'Je te propose ceci.\\n[AGENDA]\\n' + demISO + ' | 08:00-08:30 | Sport | rdv\\n[/AGENDA]'; };
    await dire('note sport demain à 8h', 1500); await dire('oui', 1200);
    var sport = events.filter(function (e) { return e.date === demISO && /sport/i.test(e.title); })[0];
    await dire('Oui, si tu peux rajouter en fait une adresse au 47 avenue de la Grande Armée à Paris.', 800);
    R.adresse = [derniere(), sport ? sport.lieu : null];
    await dire('enlève l’adresse', 600);
    R.adresseDefaite = [derniere(), sport ? (sport.lieu || '') : null];
    // 12. Le temps de trajet : l'adresse du rendez-vous est demandée, puis le départ ; enfin le calcul et l'heure de départ.
    window.tcEstimerTrajet = async function (dest, opts) { window.__trajet = { dest: dest, opts: opts || {} }; return (opts && opts.origine) ? { minutes: 25, distanceKm: 12, adresseArrivee: '47 avenue de la Grande Armée, 75116 Paris' } : null; };
    await dire('Tu peux me dire combien de temps il va me falloir pour aller à mon rendez-vous de sport demain matin ?', 800);
    R.trajet1 = derniere();
    await dire('C’est au 47 avenue de la Grande Armée à Paris.', 1200);
    R.trajet2 = charlyIA.history.filter(function (m) { return m.role === 'assistant'; }).slice(-2).map(function (m) { return String(m.content || ''); });
    await dire('10 rue de Rivoli à Paris', 1200);
    R.trajet3 = [derniere(), window.__trajet];
    await dire('Dis-moi temps de trajet jusqu' + String.fromCharCode(39) + 'au 47 avenue de la Grande Armée à Paris et je le calcule.', 1200);
    R.trajet4 = derniere();
    await dire('10 rue de Rivoli à Paris', 1200);
    R.trajet5 = derniere();
  } catch (e) { R.erreur = String(e && e.stack || e); }
  var pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(R); document.body.appendChild(pre);
}, 1200); });</script>`;
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-234-'));
fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('</body>', () => js + '</body>'));
const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'pr'), '--window-size=390,844', '--virtual-time-budget=90000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')], { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28 });
try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
let S = null;
try { S = m ? JSON.parse(m[1].replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { S = null; }
if (!S) verifie('la page a rejoué les parcours', false, (r.stdout || '').slice(-300) + (r.stderr || '').slice(-300));
else if (S.erreur) verifie('aucune erreur', false, S.erreur);
else {
  const REV = 'Pour revenir me parler, touche ⚡ Charly IA dans le menu.';
  verifie('point 5 : « Tu peux ouvrir la page de mon agenda ? » : il l ouvre, et dit comment revenir', S.agenda[0] === 'J’ouvre ton agenda. ' + REV && S.agenda[1] === 'page-calendar', j(S.agenda));
  verifie('point 6 : « Qu’est-ce qui t’empêche… » : il l ouvre, sans raison inventée', S.empeche[0] === 'J’ouvre ton agenda. ' + REV && S.empeche[1] === 'page-calendar', j(S.empeche));
  verifie('point 9 : « Tu peux régler les paramètres ? » : il ouvre les Paramètres, sans « bientôt »', S.reglages[0] === 'J’ouvre tes Paramètres : touche le réglage que tu veux changer. ' + REV && S.reglages[1] === 'page-settings', j(S.reglages));
  verifie('point 8 : une fiche montrée : « Tu peux ouvrir la fiche ? » l ouvre', S.ficheUne[0] === 'J’ouvre la fiche de Hugo Petit. ' + REV && S.ficheUne[1] === 'page-contacts' && S.ficheUne[2] === 'Hugo Petit', j(S.ficheUne));
  verifie('point 8 : deux fiches montrées : « Laquelle ? », sans quitter la conversation', S.ficheDeux[0] === 'Laquelle ? Touche « Ouvrir la fiche » sous le bon contact, ou dis-moi son nom.' && S.ficheDeux[1] === 'page-assistant', j(S.ficheDeux));
  verifie('point 8 : … puis le nom suffit', S.ficheNom[0] === 'J’ouvre la fiche de Alice Durand. ' + REV && S.ficheNom[2] === 'Alice Durand', j(S.ficheNom));
  verifie('point 1 : « Tu peux le valider dans mon agenda ? » valide la proposition affichée (rien de laissé tomber)', S.carte === true && /^✅ C'est noté : rendez-vous ajouté à ton agenda\./.test(S.valide[0]) && S.valide[1] === 1 && S.valide[2] === false, j([S.carte, S.valide]));
  verifie('point 11 : une question sur l agenda ne laisse pas tomber la proposition qui attend', S.question[0] === true && S.question[1] === false, j(S.question));
  verifie('une vraie nouvelle demande laisse toujours tomber la proposition (comme avant)', S.nouvelle === true);
  verifie('point 2 : le titre proposé par le modèle perd ses hésitations : « Maman »', S.titre === 'Maman', S.titre);
  verifie('point 3 : le même rendez-vous à la même heure : « C’est déjà dans ton agenda », rien d’ajouté, pas de carte', /^C’est déjà dans ton agenda : « Maman », .* de 15h à 16h\. Je n’ajoute rien\. Si c’est un autre rendez-vous, dis-moi à quelle heure le noter\.$/.test(S.meme[0]) && S.meme[1] === 0 && S.meme[2] === false, j(S.meme));
  verifie('point 4 : « mon agenda » sans jour : aujourd’hui et les 6 jours suivants, avec le rendez-vous de demain', /^(Voici ce que tu as aujourd’hui et les 6 jours suivants \(\d+\) :[\s\S]*Maman)/.test(S.agendaListe), S.agendaListe);
  verifie('point 10 : l’adresse est ajoutée au rendez-vous dont on parle', /^C’est noté : l’adresse de « Sport », .*, est le 47 avenue de la Grande Armée, Paris\. Pour revenir en arrière, dis-moi « enlève l’adresse »\.$/.test(S.adresse[0]) && S.adresse[1] === '47 avenue de la Grande Armée, Paris', j(S.adresse));
  verifie('point 10 : « enlève l’adresse » revient en arrière', /^C’est remis comme avant : « Sport » n’a plus d’adresse\.$/.test(S.adresseDefaite[0]) && S.adresseDefaite[1] === '', j(S.adresseDefaite));
  verifie('point 12 : sans adresse, Charly la demande (pas de phrase à répéter, pas de géolocalisation)', /^Ton rendez-vous « Sport », .* n’a pas encore d’adresse\. Où a-t-il lieu \?/.test(S.trajet1), S.trajet1);
  verifie('point 12 : l’adresse dite, elle est notée, puis « D’où pars-tu ? » (ni position ni adresse de départ)', /^C’est noté : l’adresse de « Sport »/.test(S.trajet2[0] || '') && /^D’où pars-tu pour aller à « Sport » \? Dis-moi l’adresse de départ/.test(S.trajet2[1] || ''), j(S.trajet2));
  verifie('point 12 : « temps de trajet jusqu’au 47 avenue… » sans position ni adresse de départ : « D’où pars-tu ? » (plus de blocage sur la géolocalisation)', /^D’où pars-tu \? Dis-moi l’adresse de départ, par exemple « 10 rue de Rivoli à Paris »\. Pour ne plus avoir à le dire : Paramètres, puis « Mon adresse de départ »\.$/.test(S.trajet4), S.trajet4);
  verifie('point 12 : … le départ dit, le calcul', /^🚗 Depuis 10 rue de Rivoli à Paris, vers 47 avenue de la Grande Armée, 75116 Paris \(12 km\) : compte 25 minutes avec le trafic actuel\.$/.test(S.trajet5), S.trajet5);
  verifie('point 12 : le départ dit, le temps de trajet et l’heure de départ', /^🚗 Pour aller à « Sport » \(47 avenue de la Grande Armée, 75116 Paris\), .*, depuis 10 rue de Rivoli à Paris : compte 25 minutes avec le trafic actuel\. Pars vers 7h35 au plus tard\.$/.test(S.trajet3[0]) && S.trajet3[1] && S.trajet3[1].opts.origine === '10 rue de Rivoli à Paris', j(S.trajet3));
}
console.log(ko ? ko + ' anomalie(s) : ' + ok + ' vérifications' : 'OK : ' + ok + ' vérifications');
process.exit(ko ? 1 : 0);
