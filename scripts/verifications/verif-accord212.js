// Mission 212 (Charles, 20/12 : « Oui » sur la phrase exacte) : une ligne d'accord aux messages, en petit texte gris,
// visible avant la creation du compte dans tous les parcours : sous le telephone (inscription), juste au-dessus de
// « Continuer avec Google » (accueil et connexion). 16 langues, STOP reste STOP. Pas de case, rien d'autre ne change.
// Usage : node verif-accord212.js <index.html>   (TC_CHROME : rejoue aussi dans un vrai Chrome, 360x640 et 390x844)
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2], 'utf8');
let ko = 0;
function verifie(l, c, d) { if (!c) ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (d ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 400) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }
function terminer() { console.log(''); console.log(ko + ' anomalie(s).'); process.exit(ko ? 1 : 0); }
function fonction(texte, nom) {
  let d = texte.indexOf('function ' + nom + '(');
  if (d < 0) return '';
  let n = 0;
  for (let j = texte.indexOf('{', d); j < texte.length; j++) {
    if (texte[j] === '{') n++;
    else if (texte[j] === '}') { n--; if (n === 0) return texte.slice(d, j + 1); }
  }
  return '';
}
const PHRASE = "En créant ton compte, tu acceptes que TimeCool t'écrive par WhatsApp, par SMS, par e-mail ou par courrier. Pour arrêter, réponds STOP.";

titre('La phrase, mot pour mot, aux trois endroits');
const lignes = [...page.matchAll(/<div class="tc-accord212" style="([^"]*)">([^<]*)<\/div>/g)];
verifie('trois lignes .tc-accord212, chacune la phrase exacte', lignes.length === 3 && lignes.every((m) => m[2] === PHRASE), lignes.length + ' trouvee(s)');
verifie('petit texte gris (11 px, var(--text-sec)), sans case ni champ', lignes.length === 3 && lignes.every((m) => /font-size:11px/.test(m[1]) && /color:var\(--text-sec\)/.test(m[1])));
const iSignup = page.indexOf('id="page-auth-signup"'), iWelcome = page.indexOf('id="page-auth-welcome"'), iLogin = page.indexOf('id="page-auth-login"');
const pos = lignes.map((m) => m.index);
verifie('inscription : juste sous le champ téléphone (après sa zone d erreur, avant « Adresse »)', pos.some((p) => p > iSignup && p > page.indexOf('id="err_signupPhone"') && p < page.indexOf('>Adresse *<') && page.slice(page.indexOf('id="err_signupPhone"'), p).split('<div').length <= 2));
const auDessusGoogle = (debut) => pos.some((p) => p > debut && /^<div class="tc-accord212"[^>]*>[^<]*<\/div>\s*<!-- Bouton Google Sign-In v6\.3 -->\s*<button[^>]*onclick="signInWithGoogle\(\)"/.test(page.slice(p)));
verifie('accueil : juste au-dessus de « Continuer avec Google » (un compte Google se crée par ce bouton)', auDessusGoogle(iWelcome) && pos.some((p) => p > iWelcome && p < iSignup));
verifie('connexion : juste au-dessus de « Continuer avec Google » (un nouveau compte Google peut naître ici aussi)', auDessusGoogle(iLogin));
const signupHtml = page.slice(iSignup, page.indexOf('id="page-auth-verify-method"'));
verifie('aucune case à cocher ajoutée : l inscription garde une seule case (conditions générales)', (signupHtml.match(/type="checkbox"/g) || []).length === 1);

titre('16 langues : STOP reste STOP, TimeCool reste TimeCool');
const decl = (page.match(/var TC_ACCUEIL_FR = [\s\S]*?\nvar _tcAccueilIndex = null;/) || [''])[0];
const ctx = { console, String, Object, Array, currentLanguage: 'fr' };
vm.createContext(ctx);
try { vm.runInContext(decl, ctx); ['tcAccueilNormaliser', 'tcAccueilTrouver', 'tcTraduireFixe', 'tcT', 'tcLangueCourante'].forEach((n) => vm.runInContext(fonction(page, n), ctx)); } catch (e) { verifie('le dictionnaire se charge', false, e.message); }
const FR = ctx.TC_ACCUEIL_FR || [], TX = ctx.TC_ACCUEIL_TEXTES || {};
const k = FR.indexOf(PHRASE);
verifie('la phrase est une clé du dictionnaire des écrans d avant connexion', k >= 0);
const langues = Object.keys(TX);
const defauts = langues.filter((l) => { const t = (TX[l] || [])[k] || ''; return !t || t === PHRASE || !/\bSTOP\b/.test(t) || t.indexOf('TimeCool') < 0 || !/WhatsApp/.test(t); });
verifie(langues.length + ' langues : la phrase traduite, avec STOP, TimeCool et WhatsApp tels quels', langues.length === 16 && k >= 0 && defauts.length === 0, defauts.join(' '));
ctx.currentLanguage = 'en';
verifie('rejeu tcT en anglais', ctx.tcT(PHRASE) === (TX.en || [])[k], ctx.tcT(PHRASE));
ctx.currentLanguage = 'fr';
verifie('en français : mot pour mot', ctx.tcT(PHRASE) === PHRASE);

titre('Dans un vrai Chrome sans tête');
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((c) => { try { return fs.existsSync(c); } catch (e) { return false; } });
if (!exe) { console.log('  (non joué : pas de Chrome sur ce poste)'); terminer(); }
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-accord212-'));
const sonde = `<script>
window.addEventListener('load', function () { setTimeout(function () {
  document.querySelectorAll('#onboardingScreen,[id^=ob]').forEach(function (e) { e.style.display = 'none'; });
  try { localStorage.setItem('tc_onboarding_done', '1'); } catch (e) {}
  var res = {}, H = window.innerHeight;
  var vue = function (el) { if (!el) return null; var r = el.getBoundingClientRect(); return { haut: Math.round(r.top), bas: Math.round(r.bottom), visible: !!el.offsetParent && r.height > 0 }; };
  var ligne = function (id) { var p = document.getElementById(id); var l = p && p.querySelector('.tc-accord212'); return l ? { texte: l.textContent, vue: vue(l), taille: getComputedStyle(l).fontSize, couleur: getComputedStyle(l).color } : null; };
  var etapes = [
    function () { showAuthFlow('auth-welcome'); },
    function () { var p = document.getElementById('page-auth-welcome'); var bs = p.querySelectorAll('button'); var g = [].find.call(bs, function (b) { return /signInWithGoogle/.test(b.getAttribute('onclick') || ''); });
      var der = [].filter.call(bs, function (b) { return /goToLogin/.test(b.getAttribute('onclick') || ''); })[0];
      p.scrollTop = 0; res.accueil = { ligne: ligne('page-auth-welcome'), google: vue(g), dernier: vue(der), H: H, defile: p.scrollHeight > p.clientHeight }; navigateAuth('auth-signup'); },
    function () { var p = document.getElementById('page-auth-signup'); var b = p.querySelector('button[type=submit]');
      var l = p.querySelector('.tc-accord212'); if (l) l.scrollIntoView({ block: 'center' });
      res.inscription = { ligne: ligne('page-auth-signup'), envoi: vue(b), H: H, telAvant: l ? (l.previousElementSibling && l.previousElementSibling.id) : '', cases: p.querySelectorAll('input[type=checkbox]').length };
      var lb = l ? l.getBoundingClientRect() : null, bb = b.getBoundingClientRect(); res.inscription.cacheParBouton = lb ? (lb.bottom > bb.top && lb.top < bb.bottom) : null;
      navigateAuth('auth-login'); },
    function () { var p = document.getElementById('page-auth-login'); var l = p.querySelector('.tc-accord212'); if (l) l.scrollIntoView({ block: 'center' }); res.connexion = { ligne: ligne('page-auth-login') }; navigateAuth('auth-welcome'); selectLanguage('es'); },
    function () { res.es = { accueil: ligne('page-auth-welcome') }; navigateAuth('auth-signup'); },
    function () { res.es.inscription = ligne('page-auth-signup'); selectLanguage('fr'); },
    function () { res.frRetour = ligne('page-auth-signup'); }
  ];
  var i = 0;
  var suite = function () { if (i >= etapes.length) { var pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); return; }
    try { etapes[i++](); } catch (e) { res['erreur' + i] = e.message; } setTimeout(suite, 700); };
  suite();
}, 1200); });
</script>`;
fs.writeFileSync(path.join(dossier, 'index-local.html'), page.replace('</body>', () => sonde + '</body>'));
const url = 'file:///' + path.join(dossier, 'index-local.html').replace(/\\/g, '/');
const lancer = (taille, n) => {
  const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'p' + n), '--window-size=' + taille, '--virtual-time-budget=20000', '--dump-dom', url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  if (!m) return null;
  try { return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'")); } catch (e) { return null; }
};
[['360,640', 'petit téléphone 360x640'], ['390,844', 'téléphone 390x844']].forEach(([taille, nom], n) => {
  const r = lancer(taille, n);
  if (process.env.TC_VOIR) console.log(JSON.stringify(r, null, 1));
  verifie(nom + ' : le parcours a rendu ses résultats', !!r && !Object.keys(r).some((x) => /^erreur/.test(x)), r ? JSON.stringify(r).slice(0, 300) : 'rien');
  if (!r) return;
  const a = r.accueil || {}, s = r.inscription || {}, c = r.connexion || {};
  const vueOk = (l) => !!l && l.texte === PHRASE && l.vue && l.vue.visible && l.taille === '11px';
  verifie(nom + ' : accueil, la phrase visible, en petit, au-dessus du bouton Google', vueOk(a.ligne) && a.google && a.ligne.vue.bas <= a.google.haut, JSON.stringify(a.ligne && a.ligne.vue) + ' / google ' + JSON.stringify(a.google));
  verifie(nom + ' : accueil, « Continuer avec Google » et « J ai déjà un compte » restent dans l écran', a.google && a.dernier && a.google.bas <= a.H && a.dernier.bas <= a.H, 'google ' + JSON.stringify(a.google) + ' dernier ' + JSON.stringify(a.dernier) + ' H ' + a.H);
  verifie(nom + ' : inscription, la phrase visible sous le téléphone, en petit', vueOk(s.ligne) && s.telAvant === 'err_signupPhone', JSON.stringify(s.ligne && s.ligne.vue) + ' ' + s.telAvant);
  verifie(nom + ' : inscription, « Continuer → » reste en bas de l écran et ne cache pas la phrase', s.envoi && s.envoi.bas <= s.H && s.envoi.visible && s.cacheParBouton === false, JSON.stringify(s.envoi) + ' H ' + s.H + ' cache ' + s.cacheParBouton);
  verifie(nom + ' : inscription, toujours une seule case (conditions générales)', s.cases === 1, s.cases);
  verifie(nom + ' : connexion, la phrase visible au-dessus du bouton Google', vueOk(c.ligne), JSON.stringify(c.ligne && c.ligne.vue));
  if (n === 0) {
    const es = r.es || {};
    const ok = (l) => !!l && /^Al crear tu cuenta/.test(l.texte) && /STOP\.$/.test(l.texte) && l.texte.indexOf('TimeCool') >= 0;
    verifie('espagnol sans compte : la phrase traduite à l accueil et à l inscription, STOP gardé', ok(es.accueil) && ok(es.inscription), es.accueil && es.accueil.texte);
    verifie('retour au français : la phrase d origine', r.frRetour && r.frRetour.texte === PHRASE, r.frRetour && r.frRetour.texte);
  }
});
try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
terminer();
