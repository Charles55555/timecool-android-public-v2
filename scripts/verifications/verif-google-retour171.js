// Mission 171a (chef, 08/12) : le retour de Google Agenda. Un rendez-vous créé par TimeCool (marque « timecool_uid » et
// lien), modifié ou supprimé dans Google, revient dans TimeCool ; la dernière modification gagne ; jamais un rendez-vous
// sans la marque ni sans le lien ; dans le doute sur une suppression, on garde. Pas de ping-pong.
// Tout est joué sous PHP, avec un faux Google et une fausse base : aucun appel réel à Google.
// Usage : node verif-google-retour171.js <index.html> <backend/api/index.php>
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const apiChemin = process.argv[3] || path.join(__dirname, '../../backend/api/index.php');
const api = fs.readFileSync(apiChemin, 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 600) : '')); };
const titre = (t) => { console.log(''); console.log('-- ' + t + ' --'); };
function fonction(texte, nom) {
  const d = texte.indexOf('function ' + nom + '(');
  if (d < 0) return null;
  let n = 0;
  for (let j = texte.indexOf('{', texte.indexOf(')', d)); j < texte.length; j++) {
    if (texte[j] === '{') n++;
    else if (texte[j] === '}') { n--; if (n === 0) return texte.slice(d, j + 1); }
  }
  return null;
}
const constante = (nom) => (api.match(new RegExp('const ' + nom + ' = [^;]+;')) || [''])[0];
const PHP = ['/opt/plesk/php/8.3/bin/php', '/opt/plesk/php/8.2/bin/php', '/usr/bin/php', 'C:/php/php.exe'].find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
const php = (code) => {
  const f = path.join(os.tmpdir(), 'verif-google-retour171-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.php');
  fs.writeFileSync(f, code);
  const r = cp.spawnSync(PHP, [f], { encoding: 'utf8' });
  try { fs.unlinkSync(f); } catch (e) {}
  let v = null; try { v = JSON.parse(r.stdout); } catch (e) {}
  return { v, err: (r.stderr || '') + (v === null ? (r.stdout || '').slice(0, 400) : '') };
};

titre('L’API est du PHP valide');
if (!PHP) { console.log('NON JOUÉ : pas de PHP sur ce poste'); process.exit(1); }
const lint = cp.spawnSync(PHP, ['-l', apiChemin], { encoding: 'utf8' });
verifie('php -l : aucune erreur de syntaxe', lint.status === 0, (lint.stdout || lint.stderr || '').trim());

titre('Le plan (fonction pure), joué sous PHP');
const SOURCES = ['googleAgendaInstant', 'googleAgendaRdvDepuisGoogle', 'googleAgendaRetourPlan', 'googleAgendaEvenement'].map((n) => fonction(api, n));
verifie('les quatre fonctions existent', SOURCES.every(Boolean), SOURCES.map((s) => !!s).join(','));
const T0 = 1796900000;   // une date fixe (décembre 2026), en secondes
const ENTETE = '<?php\ndeclare(strict_types=1);\n' + SOURCES.join('\n') + '\n'
  + '$f = "Europe/Paris"; $noms = ["c1" => "Léa Martin"]; $T0 = ' + T0 + ';\n'
  + '$rdv = ["title" => "Dentiste", "date" => "2026-12-10", "startH" => 10, "startM" => 0, "endH" => 11, "endM" => 0, "contact" => "c1", "cat" => "perso", "type" => "physique"];\n'
  + '$ev0 = googleAgendaEvenement($rdv, "r1", $f, "Léa Martin"); $E0 = sha1(json_encode($ev0, JSON_UNESCAPED_UNICODE));\n'
  + '$liens = ["g1" => ["uid" => "r1", "empreinte" => $E0, "ts" => $T0]];\n'
  + '$el = function (int $ts, bool $sup = false) use ($rdv) { return ["r1" => ["rdv" => $rdv, "supprime" => $sup, "ts" => $ts]]; };\n'
  + '$g = function (array $x) use ($ev0) { return array_replace_recursive(["id" => "g1", "status" => "confirmed", "summary" => "Dentiste", "description" => "👤 Avec Léa Martin",'
  + ' "start" => ["dateTime" => "2026-12-10T10:00:00+01:00", "timeZone" => "Europe/Paris"], "end" => ["dateTime" => "2026-12-10T11:00:00+01:00", "timeZone" => "Europe/Paris"],'
  + ' "extendedProperties" => ["private" => ["timecool_uid" => "r1"]], "updated" => gmdate("Y-m-d\\\\TH:i:s.000\\\\Z", ' + (T0 + 100) + ')], $x); };\n'
  + '$plan = function (array $items, ?array $l = null, ?array $e = null) use ($liens, $el, $f, $noms, $T0) { return googleAgendaRetourPlan($items, $l ?? $liens, $e ?? $el($T0 - 10), $f, $noms); };\n';
const r = php(ENTETE + `
$o = [];
$o['echo'] = $plan([$g([])]);
$p = $plan([$g(['start' => ['dateTime' => '2026-12-10T14:00:00+01:00'], 'end' => ['dateTime' => '2026-12-10T15:00:00+01:00']])]);
$o['deplace'] = $p;
$o['deplaceEmpreinte'] = isset($p[0]) ? $p[0]['empreinte'] === sha1(json_encode(googleAgendaEvenement($p[0]['rdv'], 'r1', $f, 'Léa Martin'), JSON_UNESCAPED_UNICODE)) : null;
$o['pingpong'] = isset($p[0]) ? $plan([$g(['start' => ['dateTime' => '2026-12-10T14:00:00+01:00'], 'end' => ['dateTime' => '2026-12-10T15:00:00+01:00']])],
  ['g1' => ['uid' => 'r1', 'empreinte' => $p[0]['empreinte'], 'ts' => $T0 + 200]], ['r1' => ['rdv' => $p[0]['rdv'], 'supprime' => false, 'ts' => $T0 + 200]]) : null;
$o['texte'] = $plan([$g(['summary' => 'Dentiste Dr Roux', 'location' => '3 rue Haute, Lyon', 'description' => "👤 Avec Léa Martin\n\nCode porte 1234"])]);
$o['annuleSansDate'] = $plan([['id' => 'g1', 'status' => 'cancelled']]);
$o['annuleDouteux'] = $plan([['id' => 'g1', 'status' => 'cancelled']], null, $el($T0 + 50));
$o['annulePlusRecent'] = $plan([$g(['status' => 'cancelled'])], null, $el($T0 + 50));
$o['tcGagne'] = $plan([$g(['start' => ['dateTime' => '2026-12-10T14:00:00+01:00'], 'end' => ['dateTime' => '2026-12-10T15:00:00+01:00']])], null, $el($T0 + 200));
$o['sansLien'] = $plan([$g(['id' => 'g9', 'summary' => 'Cours de yoga'])]);
$o['sansLienAnnule'] = $plan([['id' => 'g9', 'status' => 'cancelled']]);
$o['autreMarque'] = $plan([$g(['extendedProperties' => ['private' => ['timecool_uid' => 'r2']], 'summary' => 'Autre'])]);
$sansMarque = $g(['summary' => 'Sans marque']); unset($sansMarque['extendedProperties']);
$o['sansMarque'] = $plan([$sansMarque]);
$o['repete'] = $plan([$g(['recurringEventId' => 'g1', 'summary' => 'Occurrence']), ['id' => 'g1', 'status' => 'cancelled', 'recurringEventId' => 'x']]);
$o['dejaSupprime'] = $plan([$g(['summary' => 'Renommé'])], null, $el($T0 - 10, true));
$o['journee'] = $plan([$g(['start' => ['date' => '2026-12-12', 'dateTime' => null], 'end' => ['date' => '2026-12-14', 'dateTime' => null]])]);
$o['utc'] = $plan([$g(['start' => ['dateTime' => '2026-12-10T13:00:00Z'], 'end' => ['dateTime' => '2026-12-10T14:30:00Z']])]);
$vide = $rdv; $vide['title'] = '';
$evv = googleAgendaEvenement($vide, 'r1', $f, 'Léa Martin');
$o['titreVide'] = googleAgendaRetourPlan([$g(['summary' => 'Rendez-vous', 'location' => 'Ici'])], ['g1' => ['uid' => 'r1', 'empreinte' => sha1(json_encode($evv, JSON_UNESCAPED_UNICODE)), 'ts' => $T0]], ['r1' => ['rdv' => $vide, 'supprime' => false, 'ts' => $T0 - 10]], $f, $noms);
$lp = function (string $u) use ($rdv, $f, $T0) { return ['g1' => ['uid' => $u, 'empreinte' => sha1(json_encode(googleAgendaEvenement($rdv, $u, $f, 'Léa Martin'), JSON_UNESCAPED_UNICODE)), 'ts' => $T0]]; };
$ep = function (string $u) use ($rdv, $T0) { return [$u => ['rdv' => $rdv, 'supprime' => false, 'ts' => $T0 - 10]]; };
$gp = function (string $u, array $x) use ($g) { return $g(array_replace_recursive(['extendedProperties' => ['private' => ['timecool_uid' => $u]]], $x)); };
$o['partageDeplace'] = googleAgendaRetourPlan([$gp('tc_rdv_42', ['start' => ['dateTime' => '2026-12-10T14:00:00+01:00'], 'end' => ['dateTime' => '2026-12-10T15:00:00+01:00']])], $lp('tc_rdv_42'), $ep('tc_rdv_42'), $f, $noms);
$o['partageAnnule'] = googleAgendaRetourPlan([['id' => 'g1', 'status' => 'cancelled']], $lp('tc_rdv_42'), $ep('tc_rdv_42'), $f, $noms);
$o['groupeDeplace'] = googleAgendaRetourPlan([$gp('tc_grp_7', ['summary' => 'Réunion déplacée'])], $lp('tc_grp_7'), $ep('tc_grp_7'), $f, $noms);
$o['partageEcho'] = googleAgendaRetourPlan([$gp('tc_rdv_42', [])], $lp('tc_rdv_42'), $ep('tc_rdv_42'), $f, $noms);
echo json_encode($o, JSON_UNESCAPED_UNICODE);
`);
const o = r.v || {};
if (!r.v) verifie('PHP joue le plan sans erreur (mode strict)', false, r.err);
const un = (x) => (Array.isArray(x) && x.length === 1 ? x[0] : null);
verifie('rien de neuf chez Google (ce que TimeCool a envoyé) : aucune action', Array.isArray(o.echo) && o.echo.length === 0, JSON.stringify(o.echo));
const dp = un(o.deplace);
verifie('déplacé à 14h dans Google : le rendez-vous TimeCool passe à 14h-15h, le contact, la catégorie et le type restent', dp && dp.action === 'maj' && dp.uid === 'r1' && dp.rdv.startH === 14 && dp.rdv.endH === 15 && dp.rdv.date === '2026-12-10'
  && dp.rdv.contact === 'c1' && dp.rdv.cat === 'perso' && dp.rdv.type === 'physique' && dp.rdv.title === 'Dentiste', JSON.stringify(o.deplace));
verifie('… et l’empreinte retenue est celle du nouveau rendez-vous (la recopie ne le renverra pas)', o.deplaceEmpreinte === true, JSON.stringify(o.deplaceEmpreinte));
verifie('pas de ping-pong : relu une seconde fois, plus aucune action', Array.isArray(o.pingpong) && o.pingpong.length === 0, JSON.stringify(o.pingpong));
const tx = un(o.texte);
verifie('titre, lieu et note changés dans Google : repris ; la ligne « 👤 Avec … » ne devient pas une note', tx && tx.rdv.title === 'Dentiste Dr Roux' && tx.rdv.lieu === '3 rue Haute, Lyon' && tx.rdv.notes === 'Code porte 1234' && tx.rdv.contact === 'c1', JSON.stringify(o.texte));
verifie('supprimé dans Google, TimeCool pas modifié depuis : supprimé dans TimeCool', JSON.stringify(o.annuleSansDate) === JSON.stringify([{ uid: 'r1', google_id: 'g1', action: 'supprimer' }]), JSON.stringify(o.annuleSansDate));
verifie('supprimé dans Google, mais modifié dans TimeCool depuis (et Google ne dit pas quand) : dans le doute, on garde', Array.isArray(o.annuleDouteux) && o.annuleDouteux.length === 0, JSON.stringify(o.annuleDouteux));
verifie('supprimé dans Google APRÈS la modification dans TimeCool : la dernière modification gagne, supprimé', un(o.annulePlusRecent) && un(o.annulePlusRecent).action === 'supprimer', JSON.stringify(o.annulePlusRecent));
verifie('modifié dans TimeCool APRÈS Google : TimeCool gagne, rien ne revient', Array.isArray(o.tcGagne) && o.tcGagne.length === 0, JSON.stringify(o.tcGagne));
verifie('un événement créé dans Google (sans lien) : jamais touché', Array.isArray(o.sansLien) && o.sansLien.length === 0 && Array.isArray(o.sansLienAnnule) && o.sansLienAnnule.length === 0, JSON.stringify([o.sansLien, o.sansLienAnnule]));
verifie('un lien, mais la marque d’un autre rendez-vous, ou pas de marque : jamais touché', Array.isArray(o.autreMarque) && o.autreMarque.length === 0 && Array.isArray(o.sansMarque) && o.sansMarque.length === 0, JSON.stringify([o.autreMarque, o.sansMarque]));
verifie('une occurrence d’un événement répété : jamais touchée', Array.isArray(o.repete) && o.repete.length === 0, JSON.stringify(o.repete));
verifie('déjà supprimé dans TimeCool : rien ne revient (la recopie supprime chez Google)', Array.isArray(o.dejaSupprime) && o.dejaSupprime.length === 0, JSON.stringify(o.dejaSupprime));
const jn = un(o.journee);
verifie('passé en journées entières dans Google (12 et 13 décembre) : allDay, du 12 au 13 (fin exclue chez Google)', jn && jn.rdv.allDay === true && jn.rdv.date === '2026-12-12' && jn.rdv.dateFin === '2026-12-13', JSON.stringify(o.journee));
const ut = un(o.utc);
verifie('une heure écrite en UTC par Google (13h00Z) : 14h00 à Paris, fin 15h30', ut && ut.rdv.startH === 14 && ut.rdv.startM === 0 && ut.rdv.endH === 15 && ut.rdv.endM === 30, JSON.stringify(o.utc));
const tv = un(o.titreVide);
const R42 = [{ uid: 'tc_rdv_42', google_id: 'g1', action: 'remettre' }];
verifie('rendez-vous partagé (tc_rdv_) déplacé dans Google : TimeCool ne change pas, Google est à remettre d’accord', JSON.stringify(o.partageDeplace) === JSON.stringify(R42), JSON.stringify(o.partageDeplace));
verifie('rendez-vous partagé supprimé dans Google : TimeCool le garde, Google est à remettre d’accord', JSON.stringify(o.partageAnnule) === JSON.stringify(R42), JSON.stringify(o.partageAnnule));
verifie('rendez-vous de groupe (tc_grp_) changé dans Google : jamais « maj » ni « supprimer »', JSON.stringify(o.groupeDeplace) === JSON.stringify([{ uid: 'tc_grp_7', google_id: 'g1', action: 'remettre' }]), JSON.stringify(o.groupeDeplace));
verifie('rendez-vous partagé sans changement chez Google : rien', Array.isArray(o.partageEcho) && o.partageEcho.length === 0, JSON.stringify(o.partageEcho));
verifie('un titre vide reste vide (« Rendez-vous » est ce que la recopie écrit pour lui)', tv && tv.rdv.title === '' && tv.rdv.lieu === 'Ici', JSON.stringify(o.titreVide));

titre('La boucle complète (googleAgendaRelire), faux Google et fausse base, sous PHP');
const relire = fonction(api, 'googleAgendaRelire');
verifie('googleAgendaRelire existe', !!relire);
const BOUCLE = '<?php\ndeclare(strict_types=1);\n' + SOURCES.join('\n') + '\n' + constante('GOOGLE_AGENDA_EVENEMENTS') + '\n' + constante('GOOGLE_AGENDA_RELIRE_PAGES') + '\n' + relire + `
$etat = json_decode((string) stream_get_contents(STDIN), true);
$journal = ['appels' => [], 'poses' => [], 'req' => []];
function googleAgendaLiaison(int $c): ?array { global $etat; return $etat['liaison']; }
function googleAgendaAcces(int $c): ?string { return 'jeton-faux'; }
function googleAppel(string $m, string $url, array $o = []): array { global $etat, $journal; $journal['appels'][] = $m . ' ' . $url; $r = array_shift($etat['google']); return [$r[0], $r[1]]; }
function googleAgendaRecopier(int $c): void { global $journal; $journal['recopie'] = ($journal['recopie'] ?? 0) + 1; }
function elementsPoser(array $e): void { global $journal; foreach ($e as $x) { $journal['poses'][] = [$x['uid'], $x['contenu']]; } }
class Db {
  static function un(string $sql, array $p = []): ?array { global $journal; if (strpos($sql, 'GET_LOCK') !== false) { $journal['req'][] = 'lock ' . $p[0]; return ['ok' => 1]; }
    if (strpos($sql, 'RELEASE_LOCK') !== false) { $journal['req'][] = 'release'; return ['ok' => 1]; } return ['fuseau' => 'Europe/Paris']; }
  static function tous(string $sql, array $p = []): array { global $etat; if (strpos($sql, 'google_agenda_liens') !== false) return $etat['liens'];
    if (strpos($sql, "type = 'rdv'") !== false) return $etat['elements']; return []; }
  static function req(string $sql, array $p = []): void { global $journal; $journal['req'][] = trim(preg_replace('/\\s+/', ' ', $sql)) . ' | ' . json_encode($p, JSON_UNESCAPED_UNICODE); }
}
googleAgendaRelire(7);
echo json_encode($journal, JSON_UNESCAPED_UNICODE);
`;
const rdvJ = { title: 'Dentiste', date: '2026-12-10', startH: 10, startM: 0, endH: 11, endM: 0 };
const evJ = (h) => ({ id: 'g1', status: 'confirmed', summary: 'Dentiste', start: { dateTime: '2026-12-10T' + h + ':00:00+01:00' }, end: { dateTime: '2026-12-10T' + (h + 1) + ':00:00+01:00' },
  extendedProperties: { private: { timecool_uid: 'r1' } }, updated: new Date((T0 + 100) * 1000).toISOString() });
const jouer = (etat) => { const f = path.join(os.tmpdir(), 'verif-google-boucle171-' + process.pid + '.php'); fs.writeFileSync(f, BOUCLE);
  const rr = cp.spawnSync(PHP, [f], { input: JSON.stringify(etat), encoding: 'utf8' }); try { fs.unlinkSync(f); } catch (e) {}
  let v = null; try { v = JSON.parse(rr.stdout); } catch (e) {} if (v) v.journalServeur = rr.stderr || ''; return v || { erreur: (rr.stderr || '') + (rr.stdout || '').slice(0, 400) }; };
const empreinte0 = (() => { const x = php('<?php\n' + fonction(api, 'googleAgendaEvenement') + '\necho json_encode(sha1(json_encode(googleAgendaEvenement(' + "json_decode('" + JSON.stringify(rdvJ) + "', true)" + ', "r1", "Europe/Paris", null), JSON_UNESCAPED_UNICODE)));'); return x.v; })();
const liaison = { envoyer: 1, erreur: null, sync_token: null, page_token: null };
const L = [{ uid: 'r1', google_id: 'g1', empreinte: empreinte0, ts: T0 }];
const E = [{ uid: 'r1', contenu: JSON.stringify(rdvJ), supprime: 0, ts: T0 - 10 }];
// 1. Premier passage : deux pages, le rendez-vous déplacé à 14h est sur la seconde ; le jeton de Google est retenu.
const b1 = jouer({ liaison, liens: L, elements: E, google: [[200, { items: [{ id: 'g7', summary: 'Yoga', status: 'confirmed' }], nextPageToken: 'p2' }], [200, { items: [evJ(14)], nextSyncToken: 'S1' }]] });
verifie('premier passage : les deux pages sont lues (sans jeton, puis pageToken), Google n’est jamais appelé en écriture', b1.appels && b1.appels.length === 2 && /^GET .*showDeleted=true/.test(b1.appels[0]) && !/syncToken/.test(b1.appels[0]) && /pageToken=p2/.test(b1.appels[1]) && b1.appels.every((a) => /^GET /.test(a)), JSON.stringify(b1.appels || b1));
verifie('… le rendez-vous déplacé revient dans TimeCool (14h), Yoga (créé dans Google) n’est pas touché', b1.poses && b1.poses.length === 1 && b1.poses[0][0] === 'r1' && b1.poses[0][1] && b1.poses[0][1].startH === 14, JSON.stringify(b1.poses));
verifie('… l’empreinte du lien devient la nouvelle, le jeton S1 est gardé, relu_le est posé, le verrou est pris puis rendu', (b1.req || []).some((q) => /^UPDATE google_agenda_liens SET empreinte = \?/.test(q)) && (b1.req || []).some((q) => /SET sync_token = \?.*"S1"/.test(q))
  && (b1.req || []).some((q) => /SET relu_le = NOW\(\)/.test(q)) && (b1.req || [])[0] === 'lock google_agenda_7' && (b1.req || []).slice(-1)[0] === 'release', JSON.stringify(b1.req));
// 2. Passage suivant : le jeton S1 est envoyé ; Google dit 410 (jeton trop vieux) : le jeton est effacé, rien d'autre.
const b2 = jouer({ liaison: Object.assign({}, liaison, { sync_token: 'S1' }), liens: L, elements: E, google: [[410, {}]] });
verifie('jeton envoyé (syncToken=S1) ; 410 de Google : le jeton est effacé, rien ne change dans TimeCool', b2.appels && /syncToken=S1/.test(b2.appels[0]) && b2.poses.length === 0 && b2.req.some((q) => /SET sync_token = NULL/.test(q)) && b2.req.slice(-1)[0] === 'release', JSON.stringify(b2));
// 3. Supprimé dans Google : le rendez-vous part de TimeCool, son lien aussi.
const b3 = jouer({ liaison: Object.assign({}, liaison, { sync_token: 'S1' }), liens: L, elements: E, google: [[200, { items: [{ id: 'g1', status: 'cancelled' }], nextSyncToken: 'S2' }]] });
verifie('supprimé dans Google : le rendez-vous est supprimé dans TimeCool (contenu null) et son lien retiré', b3.poses && b3.poses.length === 1 && b3.poses[0][0] === 'r1' && b3.poses[0][1] === null && b3.req.some((q) => /^DELETE FROM google_agenda_liens/.test(q)), JSON.stringify(b3));
// 4. Erreur de Google (500) : rien ne change, le jeton reste.
const b4 = jouer({ liaison: Object.assign({}, liaison, { sync_token: 'S1' }), liens: L, elements: E, google: [[500, {}]] });
verifie('Google en panne (500) : rien ne change, le jeton reste', b4.poses && b4.poses.length === 0 && !b4.req.some((q) => /sync_token/.test(q)), JSON.stringify(b4));
// 6. Plus de 8 pages (plus de 2000 événements) : le passage s'arrête à la page 8 et garde la page 9 ; le suivant reprend là,
//    applique la page 9 (le rendez-vous déplacé) et obtient enfin son jeton de synchronisation.
const pages = []; for (let i = 1; i <= 8; i++) pages.push([200, { items: [{ id: 'y' + i, summary: 'Page ' + i, status: 'confirmed' }], nextPageToken: 'p' + (i + 1) }]);
const b6a = jouer({ liaison, liens: L, elements: E, google: pages });
const b6b = jouer({ liaison: Object.assign({}, liaison, { page_token: 'p9' }), liens: L, elements: E, google: [[200, { items: [evJ(14)], nextSyncToken: 'S9' }]] });
verifie('plus de 8 pages : le premier passage lit 8 pages, n’a pas de jeton, et garde la page 9 (page_token)', b6a.appels && b6a.appels.length === 8 && b6a.req.some((q) => /SET page_token = \? .*"p9"/.test(q)) && !b6a.req.some((q) => /SET sync_token = \?/.test(q)), JSON.stringify(b6a.req || b6a));
verifie('… le passage suivant reprend à la page 9 (pas la page 1), applique le déplacement, garde le jeton S9 et oublie la page', b6b.appels && b6b.appels.length === 1 && /pageToken=p9/.test(b6b.appels[0])
  && b6b.poses.length === 1 && b6b.poses[0][1].startH === 14 && b6b.req.some((q) => /SET sync_token = \?, page_token = NULL .*"S9"/.test(q)), JSON.stringify(b6b));
// 7. Un rendez-vous partagé déplacé dans Google : rien n'est posé dans TimeCool, l'empreinte du lien est vidée, la recopie est lancée.
const Lp = [{ uid: 'tc_rdv_42', google_id: 'g1', empreinte: empreinte0, ts: T0 }];
const Ep = [{ uid: 'tc_rdv_42', contenu: JSON.stringify(rdvJ), supprime: 0, ts: T0 - 10 }];
const evP = evJ(14); evP.extendedProperties.private.timecool_uid = 'tc_rdv_42';
const b7 = jouer({ liaison, liens: Lp, elements: Ep, google: [[200, { items: [evP], nextSyncToken: 'S7' }]] });
verifie('rendez-vous partagé déplacé dans Google : rien ne change dans TimeCool, l’empreinte du lien est vidée et la recopie remet Google d’accord', b7.poses && b7.poses.length === 0
  && b7.req.some((q) => /^UPDATE google_agenda_liens SET empreinte = '' WHERE/.test(q) && /tc_rdv_42/.test(q)) && b7.recopie === 1, JSON.stringify(b7));
// 8. Une page gardée refusée par Google (400, ou 403) : le jeton de page est effacé (repartir du début), c'est écrit dans le
//    journal du serveur, rien d'autre ne change ; une erreur SANS jeton de page ne l'efface pas.
const b8 = [400, 403].map((c) => jouer({ liaison: Object.assign({}, liaison, { sync_token: 'S1', page_token: 'pX' }), liens: L, elements: E, google: [[c, {}]] }));
verifie('page gardée refusée (400, 403) : page_token effacé, écrit dans le journal du serveur, rien d’autre', b8.every((b) => b.appels && /pageToken=pX/.test(b.appels[0]) && b.poses.length === 0
  && b.req.some((q) => /^UPDATE google_agenda SET page_token = NULL WHERE/.test(q)) && !b.req.some((q) => /sync_token = NULL/.test(q)) && /page refusee \(4\d\d\), relecture reprise du debut, compte 7/.test(b.journalServeur)), JSON.stringify(b8));
verifie('… sans jeton de page, une erreur ne touche à rien (le jeton de synchronisation reste)', b4 && !b4.req.some((q) => /page_token/.test(q)) && /relecture refusee \(500\)/.test(b4.journalServeur || ''), JSON.stringify(b4));
// 5. « Envoyer » décoché, accès en erreur, ou migration 021 pas jouée : Google n'est même pas appelé.
const b5 = [Object.assign({}, liaison, { envoyer: 0 }), Object.assign({}, liaison, { erreur: 'acces_retire' }), { envoyer: 1, erreur: null }, { envoyer: 1, erreur: null, sync_token: null }]
  .map((li) => jouer({ liaison: li, liens: L, elements: E, google: [] }));
verifie('« Envoyer » décoché, accès retiré, ou colonnes sync_token / page_token absentes : rien, pas un appel', b5.every((b) => b.appels && b.appels.length === 0 && b.poses.length === 0), JSON.stringify(b5));

titre('Les déclencheurs et la migration');
const sync = api.slice(api.indexOf("case 'GET /sync':"), api.indexOf("case 'POST /sync':"));
verifie('GET /sync (ouverture de l’appli) demande une relecture, au plus une fois toutes les 2 minutes, après la réponse', /googleAgendaRelireBientot\(\(int\) \$compte\['id'\]\);/.test(sync) && /const GOOGLE_AGENDA_RELIRE_INTERVALLE = 120;/.test(api)
  && /register_shutdown_function/.test(fonction(api, 'googleAgendaRelireBientot') || '') && /relu_le < DATE_SUB\(NOW\(\), INTERVAL \? SECOND\)/.test(fonction(api, 'googleAgendaRelireBientot') || ''));
const tache = api.slice(api.indexOf("case 'GET /taches/google-relire':"), api.indexOf("case 'GET /taches/rappels':"));
verifie('la tâche du serveur GET /taches/google-relire : fermée depuis l’extérieur (404), tous les comptes reliés, les plus anciens d’abord', tache.length > 200 && /Rep::erreur\(404, 'route_inconnue'/.test(tache) && /\['127\.0\.0\.1', '::1', '82\.165\.253\.73'\]/.test(tache) && /ORDER BY relu_le IS NOT NULL, relu_le/.test(tache) && /googleAgendaRelire\(/.test(tache));
const sql = (() => { try { return fs.readFileSync(path.join(path.dirname(apiChemin), '..', 'sql', '021_google_agenda_retour.sql'), 'utf8'); } catch (e) { return ''; } })();
verifie('migration 021 : sync_token, relu_le et page_token, rejouable (ajoutées seulement si elles manquent)', /ADD COLUMN sync_token VARCHAR\(512\) NULL/.test(sql) && /ADD COLUMN relu_le DATETIME NULL/.test(sql) && /ADD COLUMN page_token VARCHAR\(512\) NULL/.test(sql) && (sql.match(/information_schema\.COLUMNS/g) || []).length === 3);
const recop = fonction(api, 'googleAgendaRecopier') || '';
verifie('la recopie renvoie un lien à l’empreinte vide avec status confirmed (Google revient d’accord, même après une suppression), et garde l’empreinte sans le statut', /\$evEnvoi = \$r\['empreinte'\] === '' \? \$ev \+ \['status' => 'confirmed'\] : \$ev;/.test(recop) && /'json' => \$evEnvoi\]/.test(recop) && /\$empreinte = sha1\(json_encode\(\$ev, JSON_UNESCAPED_UNICODE\)\);/.test(recop));
verifie('la recopie (TimeCool → Google) ne change pas', /function googleAgendaRecopier\(int \$compteId\): void/.test(api) && api.indexOf("'privateExtendedProperty' => 'timecool_uid=' . $r['uid']") > -1);

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
