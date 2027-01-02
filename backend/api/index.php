<?php
/**
 * API TimeCool — point d'entrée unique.
 *
 * Sert les fonctions TC_BACKEND de l'application :
 * inscription, connexion, synchronisation entre utilisateurs,
 * appairage d'appareils, échange de clés publiques, et liens de
 * réponse RDV pour les contacts sans application.
 */

declare(strict_types=1);

/*
 * lib.php et config.php vivent hors de la racine web : même si PHP
 * venait à être désactivé sur le vhost, leur source — donc le mot de
 * passe de la base et le poivre — ne pourrait pas être servie.
 */
require __DIR__ . '/../private/lib.php';

Conf::charger(__DIR__ . '/../private/config.php');
Rep::entetes();

// Pré-vol CORS : répondre sans rien exécuter.
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$chemin  = '/' . trim(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '', '/');
$route   = $methode . ' ' . $chemin;

/** Algorithme de hachage des mots de passe, Argon2id si disponible. */
function algoMotDePasse(): string
{
    return defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT;
}

/** Ouvre une session et retourne le jeton en clair (jamais restocké). */
function ouvrirSession(int $compteId, ?string $appareil): array
{
    $jeton = Jeton::creer();
    $jours = (int) Conf::get('session_jours', 30);
    $ip    = $_SERVER['REMOTE_ADDR'] ?? null;
    $appareil = sessionAppareilMarque($appareil);   // mission 213

    Db::req(
        'INSERT INTO sessions (compte_id, jeton_hash, appareil, ip_creation, expire_le)
         VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))',
        [
            $compteId,
            Jeton::hacher($jeton),
            $appareil,
            $ip !== null ? @inet_pton($ip) : null,
            $jours,
        ]
    );

    // Mission 213 : une connexion (e-mail, téléphone ou Google) depuis un appareil jamais vu : alerte douce.
    if (in_array($GLOBALS['route'] ?? '', ['POST /connexion', 'POST /connexion/google'], true)) {
        alerteNouvelAppareil($compteId, (int) Db::pdo()->lastInsertId(), $appareil);
    }

    return ['jeton' => $jeton, 'expire_dans_jours' => $jours];
}

/** Vue publique d'un compte : jamais le hash ni les empreintes. */
function vueCompte(array $c): array
{
    return [
        'reference'   => $c['reference'],
        'prenom'      => $c['prenom'],
        'nom'         => $c['nom'],
        'email'       => $c['email'],
        'telephone'   => $c['telephone'],
        'ville'       => $c['ville'],
        'code_postal' => $c['code_postal'],
        'pays'        => $c['pays'],
        'langue'      => $c['langue'],
        'fuseau'      => $c['fuseau'],
        'provenance'        => $c['provenance'] ?? null,
        'provenance_detail' => $c['provenance_detail'] ?? null,
    ];
}


/* ═══════════════════════════════════════════════════════════════
   RENDEZ-VOUS ENTRE DEUX COMPTES

   Le serveur ne « pousse » rien : il écrit dans le magasin synchronisé
   du destinataire, et la sonde de son appareil vient le chercher dans
   la seconde. Tout passe donc par elementsPoser().
   ═══════════════════════════════════════════════════════════════ */

/**
 * Écrit des éléments dans un ou plusieurs comptes, chacun sous son
 * propre numéro de version.
 *
 * @param array $ecritures  [['compte_id'=>int,'type'=>string,'uid'=>string,'contenu'=>?array], ...]
 */
/**
 * Jeton court, pour un lien qu'un humain va lire dans un message.
 *
 * Un jeton de 64 caractères occupait trois lignes dans WhatsApp, et le
 * message en contenait trois. La table ne garde que l'EMPREINTE du
 * jeton : sa longueur est donc libre.
 *
 * Douze caractères sur un alphabet de trente-deux font soixante bits —
 * pour un lien à usage unique qui expire en 48 heures, c'est hors
 * d'atteinte. Les caractères qu'on confond à la lecture (I, O, 0, 1)
 * sont écartés : un lien peut être recopié à la main.
 *
 * Ici et non dans lib.php : ce fichier-là vit hors de la racine web et
 * n'est pas déployable par l'agent. Un index.php qui appellerait une
 * méthode nouvelle de lib.php partirait en erreur 500.
 */
function jetonCourt(int $longueur = 12): string
{
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $sortie = '';
    for ($i = 0; $i < $longueur; $i++) {
        $sortie .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    }
    return $sortie;
}


/**
 * Envoie un e-mail par le serveur d'envoi configuré.
 *
 * Écrit ici plutôt qu'avec une bibliothèque : mail() ne sait pas
 * s'authentifier auprès d'un serveur externe, et déposer une
 * bibliothèque dans la racine web ajouterait de la surface pour rien.
 *
 * @throws RuntimeException si la configuration manque ou si le serveur
 *         refuse. L'appelant décide quoi en dire.
 */
function envoyerEmail(string $vers, string $sujet, string $texte, ?string $html = null, array $entetesEnPlus = []): void
{
    $adresse = (string) Conf::get('email_expediteur', '');
    $motDePasse = (string) Conf::get('email_mot_de_passe', '');
    if ($adresse === '' || $motDePasse === '') {
        throw new RuntimeException(
            'Envoi d e-mail non configuré : renseigner email_expediteur et '
            . 'email_mot_de_passe dans config.php.'
        );
    }
    $hote = (string) Conf::get('email_smtp', 'smtp.ionos.fr');
    $port = (int) Conf::get('email_port', 465);
    $nom  = (string) Conf::get('email_nom', 'TimeCool');

    // Port 465 : le chiffrement commence dès la connexion. Plus simple et
    // plus sûr qu'une négociation STARTTLS qu'un intermédiaire peut faire
    // échouer pour rester en clair.
    $cible = ($port === 465 ? 'ssl://' : 'tcp://') . $hote . ':' . $port;
    $flux = @stream_socket_client($cible, $err, $errMsg, 20);
    if ($flux === false) {
        throw new RuntimeException('Serveur d envoi injoignable : ' . $errMsg);
    }
    stream_set_timeout($flux, 20);

    $lire = static function () use ($flux): string {
        $reponse = '';
        while (($ligne = fgets($flux, 1024)) !== false) {
            $reponse .= $ligne;
            // Une réponse SMTP se termine par « 250 » et non « 250- ».
            if (strlen($ligne) < 4 || $ligne[3] !== '-') {
                break;
            }
        }
        return $reponse;
    };
    $dire = static function (string $ordre, string $attendu) use ($flux, $lire): string {
        if ($ordre !== '') {
            fwrite($flux, $ordre . "\r\n");
        }
        $reponse = $lire();
        if (strncmp($reponse, $attendu, strlen($attendu)) !== 0) {
            throw new RuntimeException('SMTP : ' . trim(substr($reponse, 0, 120)));
        }
        return $reponse;
    };

    try {
        $dire('', '220');
        $dire('EHLO timecool.fr', '250');
        $dire('AUTH LOGIN', '334');
        $dire(base64_encode($adresse), '334');
        $dire(base64_encode($motDePasse), '235');
        $dire('MAIL FROM:<' . $adresse . '>', '250');
        $dire('RCPT TO:<' . $vers . '>', '250');
        $dire('DATA', '354');

        // Le sujet est encodé : sans cela, un accent arrive illisible.
        $communs = [
            'From: ' . mb_encode_mimeheader($nom, 'UTF-8') . ' <' . $adresse . '>',
            'To: <' . $vers . '>',
            'Subject: ' . mb_encode_mimeheader($sujet, 'UTF-8'),
            'Date: ' . date('r'),
            'MIME-Version: 1.0',
        ];
        // Mission 85 : en-têtes en plus (List-Unsubscribe des rappels). Une ligne qui contiendrait un retour à la ligne
        // ouvrirait la porte à d'autres en-têtes : elle est écartée.
        foreach ($entetesEnPlus as $l) {
            if (is_string($l) && $l !== '' && !preg_match('/[\r\n]/', $l)) {
                $communs[] = $l;
            }
        }

        if ($html === null) {
            $entetes = implode("\r\n", array_merge($communs, [
                'Content-Type: text/plain; charset=UTF-8',
                'Content-Transfer-Encoding: 8bit',
            ]));
            $corps = $texte;
        } else {
            /*
             * Les deux versions dans le même message : le texte d'abord,
             * la mise en page ensuite. Un client qui refuse l'HTML tombe
             * sur le texte, et le code reste lisible partout.
             */
            $limite = 'tc' . bin2hex(random_bytes(12));
            $entetes = implode("\r\n", array_merge($communs, [
                'Content-Type: multipart/alternative; boundary="' . $limite . '"',
            ]));
            $corps = "--{$limite}\n"
                . "Content-Type: text/plain; charset=UTF-8\n"
                . "Content-Transfer-Encoding: 8bit\n\n"
                . $texte . "\n"
                . "--{$limite}\n"
                . "Content-Type: text/html; charset=UTF-8\n"
                . "Content-Transfer-Encoding: 8bit\n\n"
                . $html . "\n"
                . "--{$limite}--\n";
        }

        // Une ligne réduite à un point termine le message : celles du
        // corps sont donc doublées, sinon le message serait tronqué là.
        $corps = preg_replace('/^\./m', '..', str_replace("\n", "\r\n", $corps));
        fwrite($flux, $entetes . "\r\n\r\n" . $corps . "\r\n.\r\n");
        $reponse = $lire();
        if (strncmp($reponse, '250', 3) !== 0) {
            throw new RuntimeException('SMTP refus : ' . trim(substr($reponse, 0, 120)));
        }
        @fwrite($flux, "QUIT\r\n");
    } finally {
        @fclose($flux);
    }
}


/**
 * Habillage TimeCool d'un e-mail.
 *
 * Tableaux et styles écrits sur chaque balise : un e-mail n'a ni
 * feuille de style ni flexbox, Gmail et Outlook retirent tout le reste.
 * Les couleurs sont celles du logo — TIME en rouge, COOL en jaune, et
 * les quatre points bleu, rouge, jaune, vert.
 */
function emailHabille(string $titre, string $corpsHtml): string
{
    $point = static function (string $couleur): string {
        return '<span style="display:inline-block; width:7px; height:7px; '
            . 'border-radius:50%; background:' . $couleur . '; margin:0 2px;"></span>';
    };
    $points = $point('#1a73e8') . $point('#ea4335') . $point('#fbbc04') . $point('#34a853');

    return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<title>' . htmlspecialchars($titre, ENT_QUOTES, 'UTF-8') . '</title></head>'
        . '<body style="margin:0; padding:0; background:#f2f4f7;">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        .   'style="background:#f2f4f7; padding:28px 12px;"><tr><td align="center">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        .   'style="max-width:520px; background:#ffffff; border-radius:16px; '
        .   'font-family:Arial,Helvetica,sans-serif; overflow:hidden;">'

        . '<tr><td style="padding:26px 28px 6px; text-align:center;">'
        .   '<div style="font-size:26px; font-weight:bold; letter-spacing:-0.5px;">'
        .     '<span style="color:#ea4335;">TIME</span>'
        .     '<span style="color:#fbbc04;">COOL</span>'
        .   '</div>'
        .   '<div style="margin-top:6px;">' . $points . '</div>'
        .   '<div style="font-size:12px; color:#9aa0a6; margin-top:8px;">'
        .     'Votre agenda intelligent</div>'
        . '</td></tr>'

        . '<tr><td style="padding:22px 28px 8px;">'
        .   '<div style="font-size:18px; font-weight:bold; color:#202124;">'
        .     htmlspecialchars($titre, ENT_QUOTES, 'UTF-8') . '</div>'
        . '</td></tr>'

        . '<tr><td style="padding:0 28px 26px; font-size:15px; color:#3c4043; '
        .   'line-height:1.6;">' . $corpsHtml . '</td></tr>'

        . '<tr><td style="padding:16px 28px 24px; border-top:1px solid #e8eaed; '
        .   'font-size:11.5px; color:#9aa0a6; text-align:center; line-height:1.5;">'
        .   'Message automatique — TimeCool<br>'
        .   '<a href="https://timecool.fr" style="color:#1a73e8; text-decoration:none;">'
        .     'timecool.fr</a>'
        . '</td></tr>'

        . '</table></td></tr></table></body></html>';
}


/*
 * Mission 71 : aucune clé de l'administrateur ne sort du serveur. Le téléphone appelle ces relais avec sa session,
 * le serveur ajoute la clé (celle du compte, sinon celle de l'administrateur, relue en base à chaque appel), appelle
 * le service et renvoie sa réponse telle quelle. L'application n'utilise pas le mode streaming.
 */
const RELAIS = [
    'anthropic'          => ['cle' => 'anthropic', 'groupe' => 'charly', 'url' => 'https://api.anthropic.com/v1/messages'],
    'openai'             => ['cle' => 'openai', 'groupe' => 'charly', 'url' => 'https://api.openai.com/v1/chat/completions'],
    'google/suggestions' => ['cle' => 'gmaps', 'groupe' => 'lieux', 'url' => 'https://places.googleapis.com/v1/places:autocomplete'],
    'google/lieux'       => ['cle' => 'gmaps', 'groupe' => 'lieux', 'url' => 'https://places.googleapis.com/v1/places:searchText',
        'masque' => 'places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.nationalPhoneNumber,places.internationalPhoneNumber'],
    'google/itineraire'  => ['cle' => 'gmaps', 'groupe' => 'itineraire', 'url' => 'https://routes.googleapis.com/directions/v2:computeRoutes',
        'masque' => 'routes.duration,routes.staticDuration,routes.distanceMeters'],
    'google/recherche'   => ['cle' => 'gmaps', 'groupe' => 'recherche', 'url' => 'https://www.googleapis.com/customsearch/v1'],
    'google/traduction'  => ['cle' => 'google_translate', 'groupe' => 'traduction', 'url' => 'https://translation.googleapis.com/language/translate/v2'],
];

/** Par groupe : appels par minute, appels par jour, pour un usage humain. */
const RELAIS_LIMITES = [
    'charly'     => [30, 500],
    'lieux'      => [60, 1000],
    'itineraire' => [20, 200],
    'recherche'  => [20, 200],
    'traduction' => [120, 3000],
    'test'       => [10, 50],
];

/** Les comptes de test rejouent la batterie Charly : 690 phrases à la suite. */
const RELAIS_FACTEUR_TEST = 20;

const RELAIS_JETONS_MAX = 8000;

/** Les modèles que l'application propose dans Configuration IA : le téléphone ne choisit rien d'autre. */
const RELAIS_MODELES = [
    'anthropic' => ['claude-sonnet-5', 'claude-opus-5', 'claude-haiku-4-5'],
    'openai'    => ['gpt-4o-mini', 'gpt-4o', 'gpt-3.5-turbo'],
];

/**
 * Taille d'une demande, en octets. Charly n'envoie que du texte : photos et PDF scannés ne partent pas, un fichier
 * importé est coupé à 4 000 caractères. Mesuré le 02/11 : 65 Ko pour un message, 125 Ko avec 50 échanges, un agenda
 * chargé et 5 fichiers. Traduction : un lot fait au plus 20 000 caractères.
 */
const RELAIS_CORPS_MAX = [
    'charly'     => 200000,
    'lieux'      => 8000,
    'itineraire' => 8000,
    'recherche'  => 2000,
    'traduction' => 64000,
];
const RELAIS_CSE_CX_DEFAUT = 'b5384d87b75fc4d3e';

function relaisEstCompteTest(array $compte): bool
{
    return str_ends_with(strtolower((string) ($compte['email'] ?? '')), '@exemple-timecool.fr');
}

/** La clé (chiffrée) la plus récente de l'administrateur pour ce service, ou null. */
function cleAdministrateur(string $service): ?string
{
    $ligne = Db::un(
        'SELECT k.valeur_chiffree
           FROM cles_api k
           JOIN comptes c ON c.id = k.compte_id
          WHERE c.admin = 1 AND c.cloture_le IS NULL AND k.service = ?
          ORDER BY k.maj_le DESC
          LIMIT 1',
        [$service]
    );
    return $ligne === null ? null : $ligne['valeur_chiffree'];
}

/** La clé à utiliser pour ce compte : la sienne, sinon celle de l'administrateur. Relue à chaque appel, jamais gardée. */
function cleDuService(int $compteId, string $service): ?string
{
    $ligne = Db::un('SELECT valeur_chiffree FROM cles_api WHERE compte_id = ? AND service = ?', [$compteId, $service]);
    $chiffree = $ligne === null ? cleAdministrateur($service) : $ligne['valeur_chiffree'];
    if ($chiffree === null) {
        return null;
    }
    $clair = Coffre::dechiffrer($chiffree);
    if ($clair === null || $clair === '') {
        error_log('relais : cle illisible, service ' . $service . ', compte ' . $compteId);
        Rep::erreur(500, 'cle_illisible', "Ce service n'est pas disponible pour le moment.");
    }
    return $clair;
}

/* ═══════════════════════════════════════════════════════════════
   MISSION 80 (Charles, 12/11) : le portable confirmé par SMS à l'inscription.
   Un code à 6 chiffres, 10 minutes, 5 essais, usage unique ; un numéro, un compte.
   Les clés Twilio viennent de Configuration IA (compte administrateur, chiffrées en base),
   sinon de config.php. Les comptes @exemple-timecool.fr ne reçoivent pas de SMS seulement
   avec un numéro fictif de l'ARCEP (06 39 98 00 00 à 06 39 98 99 99) ET depuis une adresse
   IP de ip_tests (le serveur, le PC de Charles).
   ═══════════════════════════════════════════════════════════════ */

/** Portables acceptés au départ : France et outre-mer, Europe proche, Royaume-Uni, +1 (Canada et États-Unis). */
const SMS_PREFIXES_DEFAUT = ['+336', '+337', '+262', '+590', '+594', '+596', '+508', '+681', '+687', '+689',
    '+32', '+41', '+352', '+377', '+49', '+34', '+39', '+351', '+31', '+44', '+1'];

/** Mission 103 : la colonne comptes.range_tests_le existe-t-elle (migration 020 jouée) ? Lu une fois par requête. */
function colonneRangeTests(): bool
{
    static $oui = null;
    if ($oui === null) {
        $l = Db::un("SELECT COUNT(*) AS n FROM information_schema.COLUMNS
                      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'comptes' AND COLUMN_NAME = 'range_tests_le'");
        $oui = (int) ($l['n'] ?? 0) > 0;
    }
    return $oui;
}

/* ═══════════════════════════════════════════════════════════════
   Mission 200 (Charles, 16/12) : les 5 dernières connexions de chaque inscrit, sur la page administrateur.
   Une connexion = une requête avec session qui arrive après au moins 30 minutes sans activité du compte : aucune
   session du compte vue depuis 30 minutes (sessions.vu_le), ou, s'il n'y a jamais eu de passage, une inscription
   vieille de plus de 30 minutes. Jamais une ligne par clic. Une session toute neuve (vu_le = cree_le, posés à la
   connexion) ne compte pas comme activité : revenir après une longue absence fait bien une connexion.
   Lu AVANT que Auth::compte() ne note le passage (lib.php n'est pas modifié). Table connexions (migration 022) ;
   on garde les 5 plus récentes par compte. Sans la table (migration pas encore jouée), rien n'est noté et la page
   montre le dernier passage connu. Rien ici ne fait échouer une requête.
   ═══════════════════════════════════════════════════════════════ */
const CONNEXION_PAUSE_MINUTES = 30;
const CONNEXIONS_GARDEES = 5;

/** La table connexions existe-t-elle (migration 022 jouée) ? Lu une fois par requête, et seulement quand il le faut. */
function tableConnexions(): bool
{
    static $oui = null;
    if ($oui === null) {
        $l = Db::un("SELECT COUNT(*) AS n FROM information_schema.TABLES
                      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'connexions'");
        $oui = (int) ($l['n'] ?? 0) > 0;
    }
    return $oui;
}

/* ═══════════════════════════════════════════════════════════════
   Mission 236 (Charles, 02/01) : quels écrans sont ouverts, et où les gens s'arrêtent. Sans nom, stocké chez nous.
   La page envoie par paquets le nom d'un écran ou d'un geste (POST /mesures). Une ligne de mesures_usage (migration 024)
   ne garde que : le nom, le jour et l'heure (à la minute), le numéro de visite (tiré au hasard par la page à chaque
   ouverture de l'appli), le rang du jour depuis l'inscription (jour 0, 1, 2…, heure de Paris), la provenance déclarée,
   le type d'appareil (web, android, iphone). Jamais le compte, son nom, son téléphone, son e-mail, l'adresse IP, un
   texte saisi, un titre de rendez-vous ni une phrase dite à Charly. Aucun service extérieur, aucun cookie.
   Exclus : les comptes de test (adresses d'essai, « sonde. », « e2erdv », rangés dans Tests) et les administrateurs.
   Effacé après 13 mois (MESURE_GARDE_MOIS). Sans la table (migration pas encore jouée) : rien n'est gardé, rien n'échoue.
   ═══════════════════════════════════════════════════════════════ */
const MESURE_ECRANS = ['calendar', 'assistant', 'contacts', 'conv', 'messages', 'tasks', 'birthdays', 'holidays',
    'calendars', 'dispo', 'google', 'importagenda', 'documents', 'demarches', 'profile', 'settings', 'help', 'privacy',
    'cgu', 'pros', 'premium', 'dashboard', 'configpro', 'charly-quiz', 'aiconfig',
    'auth-welcome', 'auth-signup', 'auth-verify-method', 'auth-verify-code', 'auth-login', 'auth-oubli',
    'auth-oubli-code', 'auth-success', 'auth-provenance'];
const MESURE_GESTES = ['ouverture', 'inscription_finie', 'contacts_importes', 'rdv_cree', 'phrase_charly', 'reglages_ouverts'];
const MESURE_APPAREILS = ['web', 'android', 'iphone'];
const MESURE_PAQUET_MAX = 50;
const MESURE_GARDE_MOIS = 13;

/** Mission 236 : la table mesures_usage existe-t-elle (migration 024 jouée) ? Lu une fois par requête. */
function tableMesures(): bool
{
    static $oui = null;
    if ($oui === null) {
        $l = Db::un("SELECT COUNT(*) AS n FROM information_schema.TABLES
                      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'mesures_usage'");
        $oui = (int) ($l['n'] ?? 0) > 0;
    }
    return $oui;
}

/** Compte de test ou administrateur : aucune mesure. */
function mesureExclue(array $c): bool
{
    if ((int) ($c['admin'] ?? 0) === 1 || !empty($c['range_tests_le'])) {
        return true;
    }
    $email = strtolower(trim((string) ($c['email'] ?? '')));
    return $email !== '' && (preg_match('/@(exemple-timecool\.fr|exemple-test\.fr|exemple-timecool\.test)$/', $email) === 1
        || str_starts_with($email, 'sonde.') || str_contains($email, 'e2erdv'));
}

/** Le rang du jour depuis l'inscription, à l'heure de Paris : 0 le jour même, 1 le lendemain… */
function mesureRangJour(?string $creeLeUtc, int $maintenant): int
{
    try {
        $paris = new DateTimeZone('Europe/Paris');
        $debut = (new DateTime((string) $creeLeUtc, new DateTimeZone('UTC')))->setTimezone($paris);
        $jour = (new DateTime('@' . $maintenant))->setTimezone($paris);
        $debut->setTime(0, 0);
        $jour->setTime(0, 0);
        return max(0, min(9999, (int) round(($jour->getTimestamp() - $debut->getTimestamp()) / 86400)));
    } catch (Throwable $e) {
        return 0;
    }
}

/** Les lignes à garder pour un paquet : [nom, visite, rang_jour, provenance, appareil]. [] si le compte est exclu ou le paquet illisible. */
function mesureLignes($corps, array $compte, int $maintenant): array
{
    if (!is_array($corps) || mesureExclue($compte)) {
        return [];
    }
    $visite = $corps['visite'] ?? '';
    $appareil = $corps['appareil'] ?? '';
    $noms = $corps['noms'] ?? null;
    if (!is_string($visite) || preg_match('/^[0-9a-f]{16}$/', $visite) !== 1
        || !is_string($appareil) || !in_array($appareil, MESURE_APPAREILS, true) || !is_array($noms)) {
        return [];
    }
    $rang = mesureRangJour(isset($compte['cree_le']) ? (string) $compte['cree_le'] : null, $maintenant);
    $prov = $compte['provenance'] ?? null;
    $prov = is_string($prov) && $prov !== '' ? mb_substr($prov, 0, 40) : null;
    $lignes = [];
    foreach (array_slice(array_values($noms), 0, MESURE_PAQUET_MAX) as $nom) {
        if (is_string($nom) && (in_array($nom, MESURE_ECRANS, true) || in_array($nom, MESURE_GESTES, true))) {
            $lignes[] = [$nom, $visite, $rang, $prov, $appareil];
        }
    }
    return $lignes;
}

/** Efface les mesures de plus de 13 mois. */
function mesuresPurger(): void
{
    Db::req('DELETE FROM mesures_usage WHERE le < NOW() - INTERVAL ' . MESURE_GARDE_MOIS . ' MONTH LIMIT 20000');
}

/** Note une connexion si le compte de la session revient après 30 minutes sans activité. Appelée avant chaque route. */
function connexionNoter(): void
{
    $entete = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if ($entete === '' && function_exists('apache_request_headers')) {
        $h = apache_request_headers();
        $entete = $h['Authorization'] ?? $h['authorization'] ?? '';
    }
    if (!preg_match('/^Bearer\s+([0-9a-f]{64})$/i', $entete, $m)) {
        return;
    }
    try {
        $l = Db::un(
            'SELECT c.id,
                    COALESCE((SELECT MAX(s2.vu_le) FROM sessions s2
                               WHERE s2.compte_id = c.id AND NOT (s2.id = s.id AND s2.vu_le <= s2.cree_le)), c.cree_le)
                      < NOW() - INTERVAL ' . CONNEXION_PAUSE_MINUTES . ' MINUTE AS revient
               FROM sessions s
               JOIN comptes c ON c.id = s.compte_id
              WHERE s.jeton_hash = ? AND s.revoque_le IS NULL AND s.expire_le > NOW() AND c.cloture_le IS NULL',
            [Jeton::hacher(strtolower($m[1]))]
        );
        if ($l === null || (int) $l['revient'] !== 1 || !tableConnexions()) {
            return;
        }
        $id = (int) $l['id'];
        // Deux requêtes parties ensemble à l'ouverture ne font qu'une ligne.
        Db::req(
            'INSERT IGNORE INTO connexions (compte_id, le)
             SELECT ?, NOW() FROM DUAL
              WHERE NOT EXISTS (SELECT 1 FROM connexions WHERE compte_id = ? AND le > NOW() - INTERVAL ' . CONNEXION_PAUSE_MINUTES . ' MINUTE)',
            [$id, $id]
        );
        $cinquieme = Db::un('SELECT le FROM connexions WHERE compte_id = ? ORDER BY le DESC LIMIT 1 OFFSET ' . (CONNEXIONS_GARDEES - 1), [$id]);
        if ($cinquieme !== null) {
            Db::req('DELETE FROM connexions WHERE compte_id = ? AND le < ?', [$id, $cinquieme['le']]);
        }
    } catch (Throwable $e) {
        error_log('TimeCool connexions : non notee (' . $e->getMessage() . ')');
    }
}

/** Mission 200 : ajoute à chaque inscrit ses connexions (5 au plus, la plus récente d'abord, heure UTC de la base). */
function connexionsAjouter(array $utilisateurs): array
{
    $par = [];
    try {
        $lignes = tableConnexions()
            ? Db::tous('SELECT c.reference, x.le FROM connexions x JOIN comptes c ON c.id = x.compte_id ORDER BY x.le DESC')
            // Migration 022 pas encore jouée : le dernier passage connu, s'il vient plus de 30 minutes après l'inscription.
            : Db::tous('SELECT c.reference, MAX(s.vu_le) AS le FROM sessions s JOIN comptes c ON c.id = s.compte_id
                         WHERE s.vu_le > c.cree_le + INTERVAL ' . CONNEXION_PAUSE_MINUTES . ' MINUTE GROUP BY c.reference');
        foreach ($lignes as $l) {
            $r = (string) $l['reference'];
            if (count($par[$r] ?? []) < CONNEXIONS_GARDEES) {
                $par[$r][] = (string) $l['le'];
            }
        }
    } catch (Throwable $e) {
        error_log('TimeCool connexions : liste indisponible (' . $e->getMessage() . ')');
    }
    foreach ($utilisateurs as $i => $u) {
        $utilisateurs[$i]['connexions'] = $par[(string) ($u['reference'] ?? '')] ?? [];
    }
    return $utilisateurs;
}

/** Les identifiants Twilio : ceux de l'administrateur (Configuration IA), sinon config.php ; null si rien n'est posé. */
function smsIdentifiants(): ?array
{
    $lire = static function (string $service): ?string {
        $c = cleAdministrateur($service);
        if ($c === null) {
            return null;
        }
        $v = Coffre::dechiffrer($c);
        return ($v === null || trim($v) === '') ? null : trim($v);
    };
    $id = ['sid' => $lire('twilio'), 'jeton' => $lire('twilio_jeton'), 'depuis' => $lire('twilio_expediteur')];
    if ($id['sid'] === null || $id['jeton'] === null || $id['depuis'] === null) {
        $id = [
            'sid'    => (string) Conf::get('twilio_account_sid', ''),
            'jeton'  => (string) Conf::get('twilio_auth_token', ''),
            'depuis' => (string) Conf::get('twilio_numero_expediteur', ''),
        ];
    }
    foreach ($id as $v) {
        if ($v === null || $v === '' || $v === 'A_RENSEIGNER') {
            return null;
        }
    }
    // L'identifiant du compte commence par AC ; une clé d'API (SK…) seule ne suffit pas à envoyer.
    if (!preg_match('/^AC[0-9a-fA-F]{32}$/', $id['sid'])) {
        error_log('TimeCool SMS : identifiant Twilio inattendu (attendu : AC suivi de 32 caracteres)');
        return null;
    }
    return $id;
}

/* ═══════════════════════════════════════════════════════════════
   MISSION 86 (Charles, 14/11) : les SMS partent par OVHcloud, fournisseur français, quand ses clés sont posées
   (Twilio refusait l'envoi : profil de conformité non approuvé). Sinon Twilio, comme avant : rien n'est retiré.
   OVHcloud par http2sms : un appel HTTPS, compte SMS (sms-ab12345-1) + utilisateur API + mot de passe. Tout part
   dans le CORPS de la requête (POST) : le mot de passe n'apparaît dans aucune adresse, ni chez nous ni chez OVHcloud.
   ═══════════════════════════════════════════════════════════════ */

/** Une clé de l'administrateur (Configuration IA), en clair, ou null. */
function smsCleAdministrateur(string $service): ?string
{
    $c = cleAdministrateur($service);
    if ($c === null) {
        return null;
    }
    $v = Coffre::dechiffrer($c);
    return ($v === null || trim($v) === '') ? null : trim($v);
}

/**
 * Les identifiants OVHcloud : ceux de config.php s'ils y sont (les vérifications locales), sinon ceux de
 * Configuration IA ; null si l'un des trois manque. L'expéditeur est facultatif ('' : numéro court).
 */
function smsIdentifiantsOvh(): ?array
{
    $id = [
        'compte'       => trim((string) Conf::get('ovh_sms_compte', '')),
        'utilisateur'  => trim((string) Conf::get('ovh_sms_utilisateur', '')),
        'mot_de_passe' => trim((string) Conf::get('ovh_sms_mot_de_passe', '')),
        'expediteur'   => trim((string) Conf::get('ovh_sms_expediteur', '')),
    ];
    if ($id['compte'] === '' || $id['utilisateur'] === '' || $id['mot_de_passe'] === '') {
        $id = [
            'compte'       => smsCleAdministrateur('ovh_sms_compte') ?? '',
            'utilisateur'  => smsCleAdministrateur('ovh_sms_utilisateur') ?? '',
            'mot_de_passe' => smsCleAdministrateur('ovh_sms_mot_de_passe') ?? '',
            'expediteur'   => smsCleAdministrateur('ovh_sms_expediteur') ?? '',
        ];
    }
    if ($id['compte'] === '' || $id['utilisateur'] === '' || $id['mot_de_passe'] === '') {
        return null;
    }
    $id['compte'] = strtolower($id['compte']);
    if (!preg_match('/^sms-[a-z]{2}[0-9]+-[0-9]+$/', $id['compte'])) {
        error_log('TimeCool SMS : nom du compte OVHcloud inattendu (attendu : sms-ab12345-1)');
        return null;
    }
    return $id;
}

/**
 * Le fournisseur qui enverra : 'ovh', 'twilio', ou null si aucun n'est configuré. Réglage sms_fournisseur
 * ('auto' par défaut : OVHcloud s'il est configuré, sinon Twilio ; 'ovh' ou 'twilio' pour n'en garder qu'un).
 */
function smsFournisseur(): ?string
{
    $voulu = (string) Conf::get('sms_fournisseur', 'auto');
    if ($voulu !== 'twilio' && smsIdentifiantsOvh() !== null) {
        return 'ovh';
    }
    if ($voulu !== 'ovh' && smsIdentifiants() !== null) {
        return 'twilio';
    }
    return null;
}

/**
 * Envoie un SMS par le fournisseur configuré. Rend ['fournisseur' => …] (et pour OVHcloud les crédits restants,
 * l'expéditeur réellement utilisé). Lève une exception si rien n'est configuré ou si le fournisseur refuse.
 */
function smsEnvoyer(string $numeroE164, string $message): array
{
    $f = smsFournisseur();
    if ($f === 'ovh') {
        return smsEnvoyerOvh(smsIdentifiantsOvh(), $numeroE164, $message);
    }
    if ($f === 'twilio') {
        smsEnvoyerTwilio($numeroE164, $message);
        return ['fournisseur' => 'twilio'];
    }
    throw new RuntimeException('Aucun fournisseur de SMS configure');
}

/** Le message d'OVHcloud, sans son renvoi vers la documentation. */
function smsMessageOvh(array $rep): string
{
    $m = trim((string) ($rep['message'] ?? ''));
    $m = trim((string) preg_replace('/\s*For more informations?\s*:.*$/is', '', $m));
    return $m !== '' ? $m : 'statut ' . (int) ($rep['status'] ?? 0);
}

/** Envoie un SMS par OVHcloud (http2sms). */
function smsEnvoyerOvh(array $id, string $numeroE164, string $message): array
{
    $base = 'https://www.ovh.com';
    if (PHP_SAPI === 'cli-server') {
        // Les vérifications locales (php -S) visent un faux OVHcloud, jamais le vrai.
        $faux = (string) getenv('TC_SMS_FAUX_OVH');
        if ($faux === '') {
            throw new RuntimeException('OVHcloud : envoi reel refuse en local');
        }
        $base = rtrim($faux, '/');
    }
    // OVHcloud attend le format 0033612345678.
    $vers = '00' . ltrim($numeroE164, '+');
    $appeler = static function (array $expediteur) use ($base, $id, $vers, $message): array {
        $ch = curl_init($base . '/cgi-bin/sms/http2sms.cgi');
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => http_build_query([
                'account'     => $id['compte'],
                'login'       => $id['utilisateur'],
                'password'    => $id['mot_de_passe'],
                'to'          => $vers,
                'message'     => $message,
                // Messages de service, pas de publicité : pas de mention « STOP » ajoutée.
                'noStop'      => '1',
                'contentType' => 'application/json',
            ] + $expediteur),
            CURLOPT_TIMEOUT        => 15,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        $brut = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err  = curl_error($ch);
        curl_close($ch);
        if ($brut === false) {
            throw new RuntimeException('OVHcloud : echec reseau ' . $err);
        }
        $rep = json_decode((string) $brut, true);
        if (!is_array($rep) || !isset($rep['status'])) {
            throw new RuntimeException('OVHcloud : reponse illisible (HTTP ' . $code . ')');
        }
        return $rep;
    };
    $reussi = static fn (array $r): bool => (int) $r['status'] >= 100 && (int) $r['status'] < 200;
    // Sans expéditeur validé : le numéro court d'OVHcloud (France), qui marche dès l'achat du pack.
    $numeroCourt = ['from' => '', 'senderForResponse' => '1'];

    $utilise = $id['expediteur'] !== '' ? $id['expediteur'] : 'numero_court';
    $rep = $appeler($id['expediteur'] !== '' ? ['from' => $id['expediteur']] : $numeroCourt);
    if (!$reussi($rep) && $id['expediteur'] !== '' && preg_match('/sender|exp[ée]diteur|\bfrom\b/i', smsMessageOvh($rep))) {
        // « TimeCool » pas encore validé chez OVHcloud : le numéro court plutôt qu'un échec.
        error_log('TimeCool SMS : expediteur OVHcloud refuse (' . smsMessageOvh($rep) . '), envoi par le numero court');
        $rep = $appeler($numeroCourt);
        $utilise = 'numero_court';
    }
    if (!$reussi($rep)) {
        throw new RuntimeException('OVHcloud : ' . smsMessageOvh($rep));
    }
    return [
        'fournisseur' => 'ovh',
        'expediteur'  => $utilise,
        'credits'     => isset($rep['creditLeft']) ? (string) $rep['creditLeft'] : null,
    ];
}

/** Envoie un SMS par Twilio. Lève une exception si rien n'est configuré ou si Twilio refuse. */
function smsEnvoyerTwilio(string $numeroE164, string $message): void
{
    $id = smsIdentifiants();
    if ($id === null) {
        throw new RuntimeException('Twilio non configure');
    }
    $base = 'https://api.twilio.com';
    // Les vérifications locales (php -S) visent un faux Twilio, jamais le vrai.
    if (PHP_SAPI === 'cli-server' && getenv('TC_SMS_FAUX')) {
        $base = rtrim((string) getenv('TC_SMS_FAUX'), '/');
    }
    $ch = curl_init($base . '/2010-04-01/Accounts/' . rawurlencode($id['sid']) . '/Messages.json');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => http_build_query(['To' => $numeroE164, 'From' => $id['depuis'], 'Body' => $message]),
        CURLOPT_USERPWD        => $id['sid'] . ':' . $id['jeton'],
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $brut = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);
    if ($brut === false) {
        throw new RuntimeException('Twilio : echec reseau ' . $err);
    }
    if ($code < 200 || $code >= 300) {
        $rep = json_decode((string) $brut, true);
        throw new RuntimeException('Twilio : ' . (is_array($rep) && isset($rep['message']) ? (string) $rep['message'] : 'HTTP ' . $code));
    }
}

/** Un numéro fictif de l'ARCEP : il n'appartient à personne, aucun SMS n'y arrive. */
function smsNumeroFictif(string $e164): bool
{
    return (bool) preg_match('/^\+3363998[0-9]{4}$/', $e164);
}

/** La requête vient d'une adresse de test (le serveur, le PC de Charles : réglage ip_tests). */
function smsIpDeTest(): bool
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $liste = Conf::get('ip_tests', []);
    return $ip !== '' && is_array($liste) && in_array($ip, $liste, true);
}

/** Un portable d'un pays accepté (réglage sms_prefixes). */
function smsNumeroAccepte(string $e164): bool
{
    $liste = Conf::get('sms_prefixes', SMS_PREFIXES_DEFAUT);
    foreach (is_array($liste) ? $liste : SMS_PREFIXES_DEFAUT as $p) {
        if (is_string($p) && $p !== '' && str_starts_with($e164, $p)) {
            return true;
        }
    }
    return false;
}

/** Les envois réels de SMS (hors numéros fictifs) depuis $heures heures, pour ce numéro ou cette adresse IP. */
function smsEnvoisRecents(int $heures, ?string $destEmpreinte, ?string $ipBinaire): int
{
    $sql = "SELECT COUNT(*) AS n FROM verifications
             WHERE canal = 'sms' AND destination NOT LIKE '+3363998%'
               AND cree_le > DATE_SUB(NOW(), INTERVAL ? HOUR)";
    $p = [$heures];
    if ($destEmpreinte !== null) {
        $sql .= ' AND destination_empreinte = ?';
        $p[] = $destEmpreinte;
    }
    if ($ipBinaire !== null) {
        $sql .= ' AND ip_creation = ?';
        $p[] = $ipBinaire;
    }
    return (int) Db::un($sql, $p)['n'];
}

/**
 * Mission 89 : un controle d'inscription de plus pour cette adresse IP, dans l'heure. Un fichier par IP et par heure
 * dans le dossier prive de l'API (a cote des documents), un octet par appel : sa taille est le compte. Aucune table.
 * Renvoie false au-dela de $max. Sans dossier utilisable, ne bloque personne (et le dit dans le journal du serveur).
 */
/** Ce que compte la limite : l'adresse IPv4 exacte ; en IPv6, son prefixe /64 (une seule box en a un entier). */
function inscriptionControleCle(string $ip): string
{
    $bin = @inet_pton($ip);
    if ($bin !== false && strlen($bin) === 16) {
        return bin2hex(substr($bin, 0, 8)) . '::/64';
    }
    return $ip;
}

function inscriptionControleCompter(string $dossier, string $ip, int $max, string $prefixe = 'inscription'): bool
{
    if (!is_dir($dossier) && !@mkdir($dossier, 0700, true) && !is_dir($dossier)) {
        error_log('controle d inscription : dossier inutilisable ' . $dossier);
        return true;
    }
    $heure = date('YmdH');
    $f = $dossier . '/' . $prefixe . '-' . hash_hmac('sha256', $ip, (string) Conf::get('poivre', '')) . '-' . $heure;
    if (@file_put_contents($f, '1', FILE_APPEND | LOCK_EX) === false) {
        error_log('controle d inscription : compteur illisible ' . $f);
        return true;
    }
    clearstatcache(true, $f);
    $n = (int) @filesize($f);
    if (random_int(1, 50) === 1) {   // menage : les heures passees
        foreach (glob($dossier . '/' . $prefixe . '-*') ?: [] as $vieux) {
            if (substr($vieux, -10) !== $heure && (int) @filemtime($vieux) < time() - 7200) {
                @unlink($vieux);
            }
        }
    }
    return $n <= $max;
}

/** Le plafond global est atteint : un e-mail aux administrateurs, une fois par jour. */
function smsAlerterPlafond(int $plafond): void
{
    try {
        Db::req(
            'CREATE TABLE IF NOT EXISTS alertes_envoyees (
                 cle       VARCHAR(64) NOT NULL,
                 envoye_le DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
                 PRIMARY KEY (cle)
             ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        Db::req('INSERT INTO alertes_envoyees (cle) VALUES (?)', ['sms-plafond-' . date('Y-m-d')]);
    } catch (PDOException $e) {
        return;   // déjà prévenu aujourd'hui
    }
    foreach (Db::tous('SELECT email FROM comptes WHERE admin = 1 AND cloture_le IS NULL', []) as $a) {
        try {
            envoyerEmail(
                (string) $a['email'],
                'TIMECOOL - PLAFOND DE SMS ATTEINT',
                "Bonjour,\n\nLe plafond de {$plafond} SMS de vérification sur 24 heures est atteint : "
                . "les nouvelles inscriptions attendent que le compteur redescende.\n\n"
                . "Pour le changer : réglage sms_plafond_jour de config.php.\n\n— TimeCool\n"
            );
        } catch (Throwable $e) {
            error_log('TimeCool SMS plafond : ' . $e->getMessage());
        }
    }
}

/* ═══════════════════════════════════════════════════════════════
   MISSION 220 (Charles, 27/12) : l'appel vocal en direct avec Charly, étape 1 (la route du jeton).
   Le téléphone ne voit jamais la clé de Google : le serveur demande à Gemini Live un jeton éphémère,
   valable pour UN appel, qui fige le modèle, les consignes et l'outil unique demander_a_charly.
   Le téléphone parle ensuite directement à Google avec ce jeton. Rien n'est enregistré chez nous :
   ni son, ni transcription ; seulement les secondes d'appel par compte et par mois.
   Limites : 5 minutes par appel (le jeton expire au bout de la durée accordée), 30 minutes par mois.
   Compteur : la table relais_compteurs (pas de nouvelle table), une ligne par compte et par mois :
     service 'voix', jour = le 1er du mois ;
     n_jour   = secondes comptées dans le mois (l'appel en cours est compté en entier dès le jeton) ;
     n_minute = secondes réservées par l'appel en cours, 0 quand il est terminé ;
     minute   = début de l'appel en cours ; refus = demandes refusées pour le mois épuisé.
   POST /voix/fin rend la part non utilisée (au moins 60 secondes restent comptées par appel).
   Sans clé (le cas normal tant que Charles n'a pas activé la voix) : « pas encore activée », rien ne part.
   ═══════════════════════════════════════════════════════════════ */

const VOIX_MODELE = 'models/gemini-live-1';
const VOIX_URL_JETON = 'https://generativelanguage.googleapis.com/v1beta/auth_tokens';
const VOIX_SECONDES_APPEL = 300;
const VOIX_SECONDES_MOIS = 1800;
const VOIX_SECONDES_MINIMUM = 60;
// Mission 232 (Charles, 29/12) : le compte administrateur (comptes.admin = 1) teste librement : pas de limite par mois
// (un plafond qu'on n'atteint pas), 15 minutes par appel. Rien ne change pour les autres comptes.
const VOIX_SECONDES_APPEL_ADMIN = 900;
const VOIX_SECONDES_MOIS_ADMIN = 100000000;

function voixEstAdmin(array $compte): bool
{
    return (int) ($compte['admin'] ?? 0) === 1;
}

/** [secondes au plus par appel, secondes au plus par mois] pour ce compte. */
function voixLimites(bool $admin): array
{
    return $admin ? [VOIX_SECONDES_APPEL_ADMIN, VOIX_SECONDES_MOIS_ADMIN] : [VOIX_SECONDES_APPEL, VOIX_SECONDES_MOIS];
}
const VOIX_DEMARRAGE_SECONDES = 60;
// Mission 229 : un appel qui casse de notre côté (code M2 à M5, V1 à V4, dit par l'appli) dans les 25 premières secondes ne coûte rien.
const VOIX_ECHEC_SECONDES = 25;

// Mission 235 (Charles, 29/12) : le combiné comme chez Muse. La voix parle elle-même, avec ses mots ; pour l'agenda et toute
// action, elle passe par le vrai Charly (outil demander_a_charly) et ne dit que ce qu'il a renvoyé.
const VOIX_CONSIGNES = "Tu es Charly, l'assistant de l'agenda TimeCool. Tu es au téléphone avec l'utilisateur et tu le tutoies.\n"
    . "Au début de l'appel, tu parles en premier, tout de suite, et tu dis seulement : « Bonjour, c'est Charly. Je t'écoute. »\n"
    . "Tu parles avec tes propres mots, en phrases courtes et naturelles, chaleureuses, comme au téléphone. Jamais de liste, de symbole ni de longue lecture.\n"
    . "Pour tout ce qui touche à son agenda, ses rendez-vous, ses créneaux libres, ses contacts, ses trajets, ses messages ou ses réglages, "
    . "pour toute action (créer, déplacer, annuler, montrer, envoyer), et pour toute réponse à une question de Charly (oui, non, un choix, un jour, une heure), "
    . "tu appelles l'outil demander_a_charly avec la phrase de l'utilisateur, mot pour mot. C'est Charly qui sait et qui agit.\n"
    . "Tu ne calcules jamais une date toi-même. Tu n'inventes jamais un rendez-vous, une date, une heure, un nom, ni « c'est fait » : "
    . "tu dis seulement ce que l'outil a renvoyé. Tant que l'outil n'a pas répondu, tu ne dis rien d'autre que « je regarde ».\n"
    . "Quand l'outil répond, sa réponse est déjà affichée à l'écran : tu en dis l'essentiel en une ou deux phrases courtes, sans tout lire, "
    . "et tu suis la consigne qui l'accompagne. Si Charly demande un accord, tu poses la question à voix haute ; un oui ou un non passe par l'outil. "
    . "Si la réponse de l'utilisateur n'est pas claire, tu ne fais rien et tu lui demandes de préciser.\n"
    . "Si l'utilisateur dit un mot de passe, un code ou un numéro de carte, tu appelles l'outil et tu ne le répètes jamais.\n"
    . "Pour une simple politesse (bonjour, merci, au revoir, tu m'entends ?), tu réponds toi-même, en une phrase.\n"
    . "Quand on te demande de dire un texte précis, tu le dis mot pour mot, sans rien ajouter.";

const VOIX_OUTIL = [
    'name'        => 'demander_a_charly',
    'description' => "Transmet à Charly, mot pour mot et en français, ce que l'utilisateur vient de dire. "
        . "Charly agit dans l'agenda avec ses règles habituelles, affiche sa réponse à l'écran et la renvoie avec une consigne : tu en dis l'essentiel.",
    'parameters'  => [
        'type'       => 'OBJECT',
        'properties' => [
            'phrase' => ['type' => 'STRING', 'description' => "La phrase de l'utilisateur, mot pour mot, en français."],
        ],
        'required'   => ['phrase'],
    ],
];

/**
 * La clé de Gemini Live, ou null si la voix n'est pas activée. Lue à chaque appel, jamais gardée, jamais renvoyée.
 * Ordre : la clé « gemini_live » de l'administrateur (Configuration IA, chiffrée en base), sinon config.php
 * (« gemini_live_cle », sur le serveur seulement). Les vérifications locales seules (faux service TC_RELAIS_FAUX)
 * peuvent en donner une fausse par TC_VOIX_CLE_ESSAI : elle ne part jamais ailleurs qu'au faux service.
 */
function voixCle(): ?string
{
    $faux = getenv('TC_RELAIS_FAUX');
    $essai = getenv('TC_VOIX_CLE_ESSAI');
    if (is_string($faux) && $faux !== '' && is_string($essai)) {
        return $essai === '' ? null : $essai;
    }
    $chiffree = cleAdministrateur('gemini_live');
    if ($chiffree !== null) {
        $clair = Coffre::dechiffrer($chiffree);
        if (is_string($clair) && trim($clair) !== '') {
            return trim($clair);
        }
        error_log('voix : cle gemini_live illisible');
    }
    $conf = trim((string) Conf::get('gemini_live_cle', ''));
    return $conf === '' ? null : $conf;
}

/** La ligne du mois de ce compte : [secondes comptées, secondes réservées par l'appel en cours, secondes depuis son début (horloge de la base)]. */
function voixCompteur(int $compteId): array
{
    $l = Db::un(
        "SELECT n_jour, n_minute, TIMESTAMPDIFF(SECOND, minute, NOW()) AS ecoulees FROM relais_compteurs WHERE compte_id = ? AND service = 'voix' AND jour = ?",
        [$compteId, date('Y-m-01')]
    );
    return $l === null ? [0, 0, 0] : [(int) $l['n_jour'], (int) $l['n_minute'], max(0, (int) $l['ecoulees'])];
}

/** Ce que l'appli doit savoir : la voix est-elle activée, combien en reste-t-il ce mois-ci, combien dure au plus un appel. */
function voixEtat(int $compteId, bool $active, bool $admin = false): array
{
    if (!$active) {
        return [
            'active'  => false,
            'raison'  => 'pas_activee',
            'message' => "L'appel vocal avec Charly n'est pas encore activé.",
        ];
    }
    [$comptees] = voixCompteur($compteId);
    [$parAppel, $parMois] = voixLimites($admin);
    if ($admin) {
        // Mission 232 : pas de limite par mois pour l'administrateur (rien à dire sur ce qu'il reste).
        return ['active' => true, 'appel_possible' => true, 'illimite' => true, 'secondes_max_appel' => $parAppel, 'minutes_par_appel' => intdiv($parAppel, 60)];
    }
    $reste = max(0, $parMois - $comptees);
    $possible = $reste >= VOIX_SECONDES_MINIMUM;
    $etat = [
        'active'                  => true,
        'appel_possible'          => $possible,
        'secondes_restantes_mois' => $reste,
        'minutes_restantes_mois'  => intdiv($reste, 60),
        'secondes_max_appel'      => $possible ? min($parAppel, $reste) : 0,
        'minutes_par_mois'        => intdiv($parMois, 60),
        'minutes_par_appel'       => intdiv($parAppel, 60),
    ];
    if (!$possible) {
        $etat['raison'] = 'limite_mois';
        $etat['message'] = voixPhraseMoisEpuise();
    }
    return $etat;
}

function voixPhraseMoisEpuise(): string
{
    $mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    $suivant = (int) date('n') % 12;
    return 'Tu as utilisé tes ' . intdiv(VOIX_SECONDES_MOIS, 60) . " minutes d'appel de ce mois-ci. "
        . "L'écrit reste illimité. Les minutes reviennent le 1er " . $mois[$suivant] . '.';
}

/** Un jeton pour un appel : les secondes sont comptées d'abord, rendues si Google ne donne pas de jeton. */
function voixJeton(array $compte): never
{
    $id = (int) $compte['id'];
    $cle = voixCle();
    if ($cle === null) {
        Rep::erreur(503, 'voix_pas_activee', "L'appel vocal avec Charly n'est pas encore activé.");
    }
    $mois = date('Y-m-01');
    Db::req(
        "INSERT IGNORE INTO relais_compteurs (compte_id, service, jour, minute, n_minute, n_jour) VALUES (?, 'voix', ?, NOW(), 0, 0)",
        [$id, $mois]
    );
    [$comptees] = voixCompteur($id);
    $admin = voixEstAdmin($compte);   // mission 232
    [$parAppel, $parMois] = voixLimites($admin);
    $duree = min($parAppel, $parMois - $comptees);
    // Compté seulement s'il en reste assez, en une seule requête : deux demandes en même temps ne dépassent pas le mois.
    $pris = $duree >= VOIX_SECONDES_MINIMUM ? Db::req(
        "UPDATE relais_compteurs SET n_jour = n_jour + ?, n_minute = ?, minute = NOW()
          WHERE compte_id = ? AND service = 'voix' AND jour = ? AND n_jour + ? <= ?",
        [$duree, $duree, $id, $mois, $duree, $parMois]
    )->rowCount() : 0;
    if ($pris !== 1) {
        Db::req("UPDATE relais_compteurs SET refus = refus + 1 WHERE compte_id = ? AND service = 'voix' AND jour = ?", [$id, $mois]);
        Rep::erreur(429, 'limite_mois', voixPhraseMoisEpuise());
    }

    $maintenant = time();
    $format = static fn (int $t): string => gmdate('Y-m-d\TH:i:s\Z', $t);
    $demande = [
        'uses'                     => 1,
        'expireTime'               => $format($maintenant + VOIX_DEMARRAGE_SECONDES + $duree),
        'newSessionExpireTime'     => $format($maintenant + VOIX_DEMARRAGE_SECONDES),
        'bidiGenerateContentSetup' => [
            'model'                  => VOIX_MODELE,
            'generationConfig'       => ['responseModalities' => ['AUDIO']],
            'systemInstruction'      => ['parts' => [['text' => VOIX_CONSIGNES]]],
            'tools'                  => [['functionDeclarations' => [VOIX_OUTIL]]],
            'inputAudioTranscription' => new stdClass(),
            'outputAudioTranscription' => new stdClass(),   // mission 235 : ce que la voix a dit s'écrit dans une bulle de Charly
        ],
    ];
    [$code, $corps] = relaisAppeler(
        VOIX_URL_JETON,
        ['Content-Type: application/json', 'x-goog-api-key: ' . $cle],
        json_encode($demande, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        15
    );
    $r = json_decode($corps, true);
    $jeton = is_array($r) && is_string($r['name'] ?? null) ? $r['name'] : '';
    if ($code !== 200 || $jeton === '') {
        Db::req(
            "UPDATE relais_compteurs SET n_jour = GREATEST(0, CAST(n_jour AS SIGNED) - ?), n_minute = 0
              WHERE compte_id = ? AND service = 'voix' AND jour = ?",
            [$duree, $id, $mois]
        );
        // Le code seul : la réponse de Google pourrait citer la demande.
        error_log('voix : pas de jeton, HTTP ' . $code . ', compte ' . $id);
        Rep::erreur(502, 'voix_indisponible', "L'appel vocal ne marche pas pour le moment. Réessaie dans un instant, ou écris-moi.");
    }
    [$apres] = voixCompteur($id);
    Rep::ok([
        'active'                  => true,
        'jeton'                   => $jeton,
        'modele'                  => VOIX_MODELE,
        'demarrer_avant'          => $format($maintenant + VOIX_DEMARRAGE_SECONDES),
        'fin_au_plus_tard'        => $format($maintenant + VOIX_DEMARRAGE_SECONDES + $duree),
        'secondes_max_appel'      => $duree,
        'secondes_restantes_mois' => $admin ? null : max(0, $parMois - $apres),
        'minutes_restantes_mois'  => $admin ? null : intdiv(max(0, $parMois - $apres), 60),
        'illimite'                => $admin,
    ]);
}

/** Fin d'appel : la part non utilisée revient. La durée dite par l'appli est bornée par l'heure du serveur et par la réserve. */
function voixFin(array $compte): never
{
    $id = (int) $compte['id'];
    $dites = Entree::corps()['secondes'] ?? null;
    if (!is_int($dites) || $dites < 0) {
        Rep::erreur(400, 'requete_invalide', 'Durée invalide.');
    }
    $echec = Entree::corps()['echec'] ?? null;
    $echec = is_string($echec) && preg_match('/^[MV][0-9]$/', $echec) ? $echec : null;
    [, $reserve, $ecoulees] = voixCompteur($id);
    if ($reserve > 0) {
        // Mission 229 : une panne signalée tout de suite ne coûte rien ; sinon au moins une minute est comptée (contre les abus).
        $gratuit = $echec !== null && $ecoulees <= VOIX_ECHEC_SECONDES;
        $utilisees = $gratuit ? 0 : max(VOIX_SECONDES_MINIMUM, min($dites, $ecoulees, $reserve));
        if ($echec !== null) {
            error_log('voix : panne ' . $echec . ($gratuit ? ', rien compte' : ', comptee') . ', compte ' . $id);
        }
        // Mission 230 : le chemin du son de cet appel (synthèse du téléphone, contexte de son, lecteur de secours).
        $sortie = Entree::corps()['sortie'] ?? null;
        if (is_string($sortie) && in_array($sortie, ['synthese', 'contexte', 'lecteur'], true)) {
            error_log('voix : fin, son ' . $sortie . ', ' . min($dites, $ecoulees) . ' s, compte ' . $id);
        }
        $rendues = max(0, $reserve - $utilisees);
        Db::req(
            "UPDATE relais_compteurs SET n_jour = GREATEST(0, CAST(n_jour AS SIGNED) - ?), n_minute = 0
              WHERE compte_id = ? AND service = 'voix' AND jour = ? AND n_minute = ?",
            [$rendues, $id, date('Y-m-01'), $reserve]
        );
    }
    Rep::ok(voixEtat($id, voixCle() !== null, voixEstAdmin($compte)));
}

// ═══════════════════════════════════════════════════════════
//  MISSION 224 (Charles, 27/12) : CHARLY DANS WHATSAPP, ÉTAPE 1
// ═══════════════════════════════════════════════════════════
// La Cloud API de Meta envoie chaque message reçu à POST /whatsapp/webhook (signé avec le secret de l'application Meta).
// - Sans configuration complète (jeton, secret, jeton de vérification, identifiant du numéro) : la route n'existe pas (404),
//   rien ne répond, rien ne part chez Meta, rien ne se voit dans l'application.
// - Numéro reconnu par comptes.telephone (confirmé par SMS à l'inscription) : Charly répond avec le moteur de l'application
//   (backend/whatsapp/charly-whatsapp.js charge index.html : une seule source de vérité), texte seul, dans la fenêtre de 24 h
//   (on ne répond qu'à un message qui vient d'arriver). Ce qu'il note est écrit dans `elements` : le téléphone le reçoit à la
//   synchro suivante.
// - Numéro inconnu : rien n'est montré, une phrase d'accueil et le lien d'installation.
// - « STOP » : on n'écrit plus à ce numéro (noté dans le dossier privé) ; « REPRENDRE » rouvre.
// - Les secrets restent dans la configuration du serveur ; aucun contenu de message ni numéro dans le journal du serveur.
const WHATSAPP_GRAPH = 'https://graph.facebook.com/';
const WHATSAPP_VERSION = 'v23.0';
const WHATSAPP_INSTALLER = 'https://timecool.fr/installer/';
const WHATSAPP_ACCUEIL = 'Bonjour, je suis Charly, l’assistant de TimeCool. Je ne trouve pas de compte TimeCool avec ce numéro. '
    . 'Pour que je gère ton agenda ici, installe TimeCool avec ce numéro de portable : ' . WHATSAPP_INSTALLER;
const WHATSAPP_STOP = 'C’est noté : je ne t’écris plus ici. Pour reprendre, écris « REPRENDRE ».';
const WHATSAPP_REPRISE = 'C’est reparti : je te réponds de nouveau ici. Pour arrêter, écris « STOP ».';
const WHATSAPP_TEXTE_SEUL = 'Pour l’instant, je ne lis que les messages écrits. Écris-moi ta demande, par exemple « note dentiste demain à 10h ».';
const WHATSAPP_PANNE = 'Je n’arrive pas à répondre pour le moment. Réessaie dans une minute, ou ouvre l’application : https://timecool.fr/app';
const WHATSAPP_TYPES = ['rdv', 'contact', 'anniversaire', 'tache', 'groupe'];   // pas les réglages : rien de privé (configuration pro…) ne quitte la base
const WHATSAPP_ECRITS = ['rdv', 'contact', 'anniversaire', 'tache', 'groupe'];

/** La configuration WhatsApp, ou null si elle n'est pas complète (alors la route n'existe pas). */
function whatsappConf(): ?array
{
    $c = Conf::get('whatsapp', []);
    $c = is_array($c) ? $c : [];
    // Le faux Meta des suites : une configuration d'essai, prise en compte seulement avec le faux service.
    $faux = getenv('TC_RELAIS_FAUX');
    $essai = getenv('TC_WHATSAPP_ESSAI');
    if (is_string($faux) && $faux !== '' && is_string($essai) && $essai !== '') {
        $e = json_decode($essai, true);
        if (is_array($e)) {
            $c = $e + $c;
        }
    }
    foreach (['jeton', 'secret_app', 'jeton_verification', 'numero_id'] as $k) {
        if (!isset($c[$k]) || !is_string($c[$k]) || $c[$k] === '') {
            return null;
        }
    }
    $c['node'] = is_string($c['node'] ?? null) && $c['node'] !== '' ? $c['node'] : 'node';
    $c['moteur'] = is_string($c['moteur'] ?? null) && $c['moteur'] !== '' ? $c['moteur'] : __DIR__ . '/../whatsapp/charly-whatsapp.js';
    $c['page'] = is_string($c['page'] ?? null) && $c['page'] !== '' ? $c['page'] : __DIR__ . '/../../app/src/main/assets/index.html';
    $c['dossier'] = is_string($c['dossier'] ?? null) && $c['dossier'] !== '' ? $c['dossier'] : __DIR__ . '/../private/whatsapp';
    return $c;
}

/** Un petit fichier JSON du dossier privé, lu et réécrit sous verrou ; $f reçoit le contenu et rend le nouveau. */
function whatsappFichier(array $conf, string $nom, callable $f): mixed
{
    if (!is_dir($conf['dossier'])) {
        @mkdir($conf['dossier'], 0700, true);
    }
    $chemin = rtrim($conf['dossier'], '/') . '/' . $nom;
    $h = @fopen($chemin, 'c+');
    if ($h === false) {
        error_log('whatsapp : dossier prive non inscriptible');
        return $f([])[1] ?? null;
    }
    flock($h, LOCK_EX);
    $brut = stream_get_contents($h);
    $donnees = json_decode((string) $brut, true);
    [$nouveau, $rendu] = $f(is_array($donnees) ? $donnees : []);
    if ($nouveau !== null) {
        ftruncate($h, 0);
        rewind($h);
        fwrite($h, json_encode($nouveau, JSON_UNESCAPED_UNICODE));
        fflush($h);
    }
    flock($h, LOCK_UN);
    fclose($h);
    return $rendu;
}

/** Envoie un texte à ce numéro (dans la fenêtre de 24 h : une réponse à son message). Rend vrai si Meta l'a pris. */
function whatsappEnvoyer(array $conf, string $waId, string $texte): bool
{
    $corps = json_encode([
        'messaging_product' => 'whatsapp',
        'recipient_type'    => 'individual',
        'to'                => $waId,
        'type'              => 'text',
        'text'              => ['preview_url' => true, 'body' => mb_substr($texte, 0, 4000)],
    ], JSON_UNESCAPED_UNICODE);
    $ch = curl_init(relaisAdresse(WHATSAPP_GRAPH . WHATSAPP_VERSION . '/' . rawurlencode($conf['numero_id']) . '/messages'));
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $corps,
        CURLOPT_HTTPHEADER     => ['Content-Type: application/json', 'Authorization: Bearer ' . $conf['jeton']],
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_CONNECTTIMEOUT => 5,
    ]);
    curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if ($code < 200 || $code >= 300) {
        error_log('whatsapp : envoi refuse, code ' . $code);   // le code seul : jamais le numéro ni le texte
        return false;
    }
    return true;
}

/** « STOP », « arrêt »… : le numéro ne reçoit plus rien ; « REPRENDRE », « START » : il reçoit de nouveau. */
function whatsappMotCle(string $texte): string
{
    $t = trim(preg_replace('/[^a-z ]+/', ' ', strtolower(iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $texte) ?: '')));
    $t = trim(preg_replace('/\s+/', ' ', $t));
    if (in_array($t, ['stop', 'arret', 'arrete', 'arreter', 'stop stop', 'desabonner', 'desinscription', 'unsubscribe'], true)) {
        return 'stop';
    }
    if (in_array($t, ['reprendre', 'start', 'reprise', 'recommencer'], true)) {
        return 'reprendre';
    }
    return '';
}

/** Le moteur de Charly (Node) pour ce compte et cette phrase : [réponses, changements, état] ou null s'il ne répond pas. */
function whatsappMoteur(array $conf, array $compte, string $texte, array $etat): ?array
{
    $elements = [];
    foreach (WHATSAPP_TYPES as $type) {
        foreach (Db::tous('SELECT uid, contenu FROM elements WHERE compte_id = ? AND type = ? AND supprime = 0', [(int) $compte['id'], $type]) as $l) {
            $c = json_decode((string) $l['contenu'], true);
            if (is_array($c)) {
                $elements[] = ['type' => $type, 'uid' => $l['uid'], 'contenu' => $c];
            }
        }
    }
    $entree = json_encode([
        'page' => $conf['page'], 'texte' => $texte, 'prenom' => (string) ($compte['prenom'] ?? ''), 'nom' => (string) ($compte['nom'] ?? ''),
        'elements' => $elements, 'etat' => $etat,
    ], JSON_UNESCAPED_UNICODE);
    $env = ['TZ' => (string) (($compte['fuseau'] ?? '') ?: 'Europe/Paris'), 'PATH' => (string) (getenv('PATH') ?: '/usr/bin:/bin'), 'HOME' => sys_get_temp_dir()];
    $p = proc_open([$conf['node'], $conf['moteur']], [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $tuyaux, null, $env);
    if (!is_resource($p)) {
        error_log('whatsapp : moteur introuvable');
        return null;
    }
    fwrite($tuyaux[0], (string) $entree);
    fclose($tuyaux[0]);
    stream_set_blocking($tuyaux[1], false);
    stream_set_blocking($tuyaux[2], false);
    $sortie = '';
    $fin = microtime(true) + 25;
    while (microtime(true) < $fin) {
        $lire = [$tuyaux[1]];
        $rien = null;
        if (@stream_select($lire, $rien, $rien, 0, 200000) > 0) {
            $morceau = fread($tuyaux[1], 65536);
            if ($morceau !== false && $morceau !== '') {
                $sortie .= $morceau;
            }
        }
        if (feof($tuyaux[1])) {
            break;
        }
        stream_get_contents($tuyaux[2]);
    }
    $enCours = !feof($tuyaux[1]);
    fclose($tuyaux[1]);
    fclose($tuyaux[2]);
    if ($enCours) {
        proc_terminate($p);
        error_log('whatsapp : moteur trop lent');
        proc_close($p);
        return null;
    }
    proc_close($p);
    $d = json_decode($sortie, true);
    if (!is_array($d) || empty($d['ok'])) {
        error_log('whatsapp : moteur en erreur');
        return null;
    }
    return [
        is_array($d['reponses'] ?? null) ? $d['reponses'] : [],
        is_array($d['changements'] ?? null) ? $d['changements'] : [],
        is_array($d['etat'] ?? null) ? $d['etat'] : [],
    ];
}

/** Écrit dans `elements` ce que Charly a noté, avec l'écriture commune (elementsPoser : un numéro de version par changement). */
function whatsappEcrire(int $compteId, array $changements): void
{
    $ecritures = [];
    foreach ($changements as $c) {
        if (is_array($c) && in_array($c['type'] ?? '', WHATSAPP_ECRITS, true) && is_string($c['uid'] ?? null) && $c['uid'] !== '' && strlen($c['uid']) <= 64
            && (($c['contenu'] ?? null) === null || is_array($c['contenu']))) {
            $ecritures[] = ['compte_id' => $compteId, 'type' => $c['type'], 'uid' => $c['uid'], 'contenu' => $c['contenu'] ?? null];
        }
    }
    if (!$ecritures) {
        return;
    }
    elementsPoser($ecritures);
    if (in_array('rdv', array_column($ecritures, 'type'), true)) {
        googleAgendaRecopierPlusTard($compteId);
    }
}

/** Un message reçu : STOP, numéro inconnu, ou Charly. */
function whatsappTraiterMessage(array $conf, array $m): void
{
    $waId = preg_replace('/\D/', '', (string) ($m['from'] ?? ''));
    $id = (string) ($m['id'] ?? '');
    if ($waId === '' || strlen($waId) > 20 || $id === '') {
        return;
    }
    // Meta renvoie un message tant qu'il n'a pas eu sa réponse : chaque message n'est traité qu'une fois.
    $deja = whatsappFichier($conf, 'vus.json', static function (array $vus) use ($id): array {
        if (in_array($id, $vus, true)) {
            return [null, true];
        }
        $vus[] = $id;
        return [array_slice($vus, -500), false];
    });
    if ($deja) {
        return;
    }
    $texte = ($m['type'] ?? '') === 'text' ? trim((string) ($m['text']['body'] ?? '')) : '';
    $cle = hash('sha256', 'whatsapp|' . $waId);   // le numéro n'est jamais écrit en clair dans le dossier
    $motCle = $texte !== '' ? whatsappMotCle($texte) : '';
    $arrete = whatsappFichier($conf, 'stop.json', static function (array $stop) use ($cle, $motCle): array {
        if ($motCle === 'stop') {
            $stop[$cle] = date('c');
            return [$stop, 'stop'];
        }
        if ($motCle === 'reprendre' && isset($stop[$cle])) {
            unset($stop[$cle]);
            return [$stop, 'reprise'];
        }
        return [null, isset($stop[$cle]) ? 'arrete' : ''];
    });
    if ($arrete === 'stop') {
        whatsappEnvoyer($conf, $waId, WHATSAPP_STOP);   // la seule réponse, puis plus rien
        return;
    }
    if ($arrete === 'arrete') {
        return;   // STOP : on n'écrit plus à ce numéro
    }
    if ($arrete === 'reprise') {
        whatsappEnvoyer($conf, $waId, WHATSAPP_REPRISE);
        return;
    }

    $compte = Db::un('SELECT id, prenom, nom, fuseau, bloque_le FROM comptes WHERE telephone = ? AND cloture_le IS NULL', ['+' . $waId]);
    if ($compte === null) {
        // Numéro inconnu : rien n'est montré ; l'accueil au plus une fois par heure.
        $envoyer = whatsappFichier($conf, 'accueils.json', static function (array $a) use ($cle): array {
            $maintenant = time();
            $a = array_filter($a, static fn ($t) => $maintenant - (int) $t < 3600);
            if (isset($a[$cle])) {
                return [$a, false];
            }
            $a[$cle] = $maintenant;
            return [$a, true];
        });
        if ($envoyer) {
            whatsappEnvoyer($conf, $waId, WHATSAPP_ACCUEIL);
        }
        return;
    }
    if (($compte['bloque_le'] ?? null) !== null) {
        return;   // compte suspendu : comme dans l'application, Charly ne répond pas
    }
    if ($texte === '') {
        whatsappEnvoyer($conf, $waId, WHATSAPP_TEXTE_SEUL);
        return;
    }
    $nomEtat = 'compte-' . (int) $compte['id'] . '.json';
    $etat = whatsappFichier($conf, $nomEtat, static fn (array $e): array => [null, $e]);
    $r = whatsappMoteur($conf, $compte, mb_substr($texte, 0, 2000), is_array($etat) ? $etat : []);
    if ($r === null) {
        whatsappEnvoyer($conf, $waId, WHATSAPP_PANNE);
        return;
    }
    [$reponses, $changements, $nouvelEtat] = $r;
    whatsappEcrire((int) $compte['id'], $changements);
    whatsappFichier($conf, $nomEtat, static fn (array $e): array => [$nouvelEtat ?: new stdClass(), true]);
    foreach (array_slice($reponses, 0, 5) as $t) {
        if (is_string($t) && trim($t) !== '') {
            whatsappEnvoyer($conf, $waId, $t);
        }
    }
}

/** POST /whatsapp/webhook : la signature, puis chaque message reçu (les accusés de lecture sont ignorés). */
function whatsappWebhook(array $conf): never
{
    $brut = file_get_contents('php://input') ?: '';
    $signature = (string) ($_SERVER['HTTP_X_HUB_SIGNATURE_256'] ?? '');
    if (!hash_equals('sha256=' . hash_hmac('sha256', $brut, $conf['secret_app']), $signature)) {
        error_log('whatsapp : signature refusee');
        Rep::erreur(401, 'signature_invalide', 'Signature invalide.');
    }
    $d = json_decode($brut, true);
    $messages = [];
    foreach ((array) ($d['entry'] ?? []) as $entree) {
        foreach ((array) ($entree['changes'] ?? []) as $ch) {
            $v = $ch['value'] ?? [];
            if (($ch['field'] ?? '') !== 'messages' || (string) ($v['metadata']['phone_number_id'] ?? '') !== $conf['numero_id']) {
                continue;
            }
            foreach ((array) ($v['messages'] ?? []) as $m) {
                if (is_array($m)) {
                    $messages[] = $m;
                }
            }
        }
    }
    // Meta attend un 200 rapide : sur le serveur (PHP-FPM), la réponse part d'abord, Charly travaille ensuite.
    if (function_exists('fastcgi_finish_request')) {
        http_response_code(200);
        echo json_encode(['ok' => true]);
        fastcgi_finish_request();
        ignore_user_abort(true);
        @set_time_limit(120);
        foreach ($messages as $m) {
            try { whatsappTraiterMessage($conf, $m); } catch (Throwable $e) { error_log('whatsapp : message non traite'); }
        }
        exit;
    }
    foreach ($messages as $m) {
        try { whatsappTraiterMessage($conf, $m); } catch (Throwable $e) { error_log('whatsapp : message non traite'); }
    }
    Rep::ok();
}

/** Le compte du relais. Bloqué ou clôturé : 403. */
function relaisCompte(): array
{
    $entete = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if ($entete === '' && function_exists('apache_request_headers')) {
        $h = apache_request_headers();
        $entete = $h['Authorization'] ?? $h['authorization'] ?? '';
    }
    if (preg_match('/^Bearer\s+([0-9a-f]{64})$/i', $entete, $m)) {
        $clos = Db::un(
            'SELECT c.id FROM sessions s JOIN comptes c ON c.id = s.compte_id
              WHERE s.jeton_hash = ? AND s.revoque_le IS NULL AND s.expire_le > NOW() AND c.cloture_le IS NOT NULL',
            [Jeton::hacher(strtolower($m[1]))]
        );
        if ($clos !== null) {
            Rep::erreur(403, 'compte_cloture', 'Ce compte a été clôturé.');
        }
    }
    $compte = Auth::compte();
    if (($compte['bloque_le'] ?? null) !== null) {
        Rep::erreur(403, 'compte_suspendu', 'Votre compte a été suspendu. Écrivez à contact@timecool.fr.');
    }
    return $compte;
}

/* ═══════════════════════════════════════════════════════════════
   MISSION 231 (Charles, 28/12) : LE COFFRE-FORT DES ACCÈS (règles de Muse, validées une par une)
   - Un accès (site, identifiant, mot de passe) arrive de la carte sécurisée de la conversation, jamais d'une phrase.
   - Le mot de passe est chiffré (Coffre, AES-256-GCM) dans la table coffre_acces (migration 023). Il n'est jamais renvoyé
     au téléphone ni au modèle d'IA, jamais écrit dans un journal, jamais mis dans une adresse.
   - GET /coffre ne rend que le site, l'identifiant et le choix (« demander » ou « seul ») : Charly sait qu'un accès existe.
   - « Garder cet accès » décochée : rien n'est écrit (aujourd'hui, Charly ne se connecte à aucun site).
   - Supprimer : seulement depuis les réglages de l'utilisateur (POST /coffre/supprimer, avec sa session).
   - Avant la migration 023 : 503 « coffre_indisponible », rien d'autre ne bouge.
   ═══════════════════════════════════════════════════════════════ */
const COFFRE_MODES = ['demander', 'seul'];
const COFFRE_MDP_MAX = 500;

/** La table coffre_acces existe-t-elle (migration 023 jouée) ? Sinon : 503, et une ligne sans détail dans le journal. */
function coffreOuvert(): void
{
    static $ok = null;
    if ($ok === null) {
        $l = Db::un("SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'coffre_acces'");
        $ok = (int) ($l['n'] ?? 0) === 1;
    }
    if (!$ok) {
        error_log('coffre : table coffre_acces absente (migration 023)');
        Rep::erreur(503, 'coffre_indisponible', 'Le coffre-fort ne répond pas pour le moment. Réessaie dans une minute.');
    }
}

/** Le site tel qu'on le range : en minuscules, sans « https:// », sans chemin, sans « www. ». */
function coffreSite(string $s): string
{
    $s = mb_strtolower(trim($s));
    $s = (string) preg_replace('#^[a-z][a-z0-9+.-]*://#', '', $s);
    $s = (string) preg_replace('#[/?\#].*$#', '', $s);
    $s = (string) preg_replace('/^www\./', '', $s);
    return mb_substr(trim($s), 0, 190);
}

/** Ce que le téléphone voit d'un accès : jamais le secret. */
function coffreLigne(array $l): array
{
    return [
        'id'          => (int) $l['id'],
        'site'        => (string) $l['site'],
        'identifiant' => (string) $l['identifiant'],
        'mode'        => in_array($l['mode'], COFFRE_MODES, true) ? $l['mode'] : 'demander',
        'cree_le'     => (string) $l['cree_le'],
    ];
}

function coffreListe(int $compteId): array
{
    return array_map('coffreLigne', Db::tous(
        'SELECT id, site, identifiant, mode, cree_le FROM coffre_acces WHERE compte_id = ? ORDER BY site, identifiant',
        [$compteId]
    ));
}

/** POST /coffre : la carte sécurisée. Le mot de passe est chiffré tout de suite ; « garder » à false : rien n'est écrit. */
function coffreRanger(array $compte): never
{
    $c = Entree::corps();
    $site = coffreSite((string) ($c['site'] ?? ''));
    $identifiant = trim((string) ($c['identifiant'] ?? ''));
    $mdp = $c['mot_de_passe'] ?? null;
    $mode = in_array($c['mode'] ?? null, COFFRE_MODES, true) ? $c['mode'] : 'demander';
    if ($site === '' || $identifiant === '' || mb_strlen($identifiant) > 190 || !is_string($mdp) || $mdp === '' || strlen($mdp) > COFFRE_MDP_MAX) {
        Rep::erreur(400, 'requete_invalide', "Il manque le site, l'identifiant ou le mot de passe.");
    }
    if (($c['garder'] ?? true) === false) {
        unset($mdp, $c);
        Rep::ok(['garde' => false]);
    }
    Db::req(
        'INSERT INTO coffre_acces (compte_id, site, identifiant, secret, mode) VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE secret = VALUES(secret), mode = VALUES(mode)',
        [(int) $compte['id'], $site, $identifiant, Coffre::chiffrer($mdp), $mode]
    );
    unset($mdp, $c);
    $l = Db::un(
        'SELECT id, site, identifiant, mode, cree_le FROM coffre_acces WHERE compte_id = ? AND site = ? AND identifiant = ?',
        [(int) $compte['id'], $site, $identifiant]
    );
    Rep::ok(['garde' => true, 'acces' => $l ? coffreLigne($l) : null]);
}

/** L'identifiant d'un accès de ce compte, ou 404. */
function coffreAccesDuCompte(array $compte): int
{
    $id = Entree::corps()['id'] ?? null;
    if (!is_int($id) || $id <= 0) {
        Rep::erreur(400, 'requete_invalide', 'Accès invalide.');
    }
    $l = Db::un('SELECT id FROM coffre_acces WHERE id = ? AND compte_id = ?', [$id, (int) $compte['id']]);
    if ($l === null) {
        Rep::erreur(404, 'acces_inconnu', "Cet accès n'est plus dans ton coffre-fort.");
    }
    return $id;
}


/** Compte l'appel et refuse (429) au-delà de la limite. Un refus reste dans le cumul et dans le journal du serveur. */
function relaisCompter(array $compte, string $service, string $groupe): void
{
    [$parMinute, $parJour] = RELAIS_LIMITES[$groupe];
    if (relaisEstCompteTest($compte)) {
        $parMinute *= RELAIS_FACTEUR_TEST;
        $parJour *= RELAIS_FACTEUR_TEST;
    }
    $id = (int) $compte['id'];
    $jour = date('Y-m-d');
    $minute = date('Y-m-d H:i:00');
    Db::req(
        'INSERT INTO relais_compteurs (compte_id, service, jour, minute, n_minute, n_jour)
         VALUES (?, ?, ?, ?, 1, 1)
         ON DUPLICATE KEY UPDATE n_minute = IF(minute = VALUES(minute), n_minute + 1, 1),
                                 minute = VALUES(minute),
                                 n_jour = n_jour + 1',
        [$id, $service, $jour, $minute]
    );
    $n = Db::un(
        'SELECT n_minute, n_jour FROM relais_compteurs WHERE compte_id = ? AND service = ? AND jour = ?',
        [$id, $service, $jour]
    );
    $tropMinute = (int) $n['n_minute'] > $parMinute;
    $tropJour = (int) $n['n_jour'] > $parJour;
    if (!$tropMinute && !$tropJour) {
        return;
    }
    Db::req('UPDATE relais_compteurs SET refus = refus + 1 WHERE compte_id = ? AND service = ? AND jour = ?', [$id, $service, $jour]);
    error_log('relais : limite atteinte, compte ' . $id . ', ' . $service . ', ' . $n['n_minute'] . ' par minute, ' . $n['n_jour'] . ' par jour');
    Rep::erreur(429, 'limite_atteinte', $tropJour
        ? 'La limite du jour est atteinte. Réessaie demain.'
        : "Beaucoup de demandes d'un coup. Réessaie dans une minute.");
}

/** L'adresse du service, ou celle d'un faux service pour les essais locaux (variable absente en production). */
function relaisAdresse(string $url): string
{
    $faux = getenv('TC_RELAIS_FAUX');
    return is_string($faux) && $faux !== '' ? rtrim($faux, '/') . '/' . preg_replace('#^https://#', '', $url) : $url;
}

/** Appelle le service. Rend [code HTTP, corps, type] ; s'il ne répond pas, 504 avec une phrase claire. */
function relaisAppeler(string $url, array $entetes, ?string $corps, int $delai): array
{
    $ch = curl_init(relaisAdresse($url));
    $options = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => $entetes,
        CURLOPT_TIMEOUT        => $delai,
        CURLOPT_CONNECTTIMEOUT => 5,
    ];
    if ($corps !== null) {
        $options[CURLOPT_POST] = true;
        $options[CURLOPT_POSTFIELDS] = $corps;
    }
    curl_setopt_array($ch, $options);
    $reponse = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $type = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
    $errno = curl_errno($ch);
    curl_close($ch);
    if ($reponse === false || $code === 0) {
        // Le numéro seul : le message de curl peut citer l'adresse.
        error_log('relais : service sans reponse, curl ' . $errno);
        Rep::erreur(504, 'service_injoignable', 'Le service ne répond pas pour le moment. Réessaie dans un instant.');
    }
    return [$code, (string) $reponse, $type];
}

/** Un relais : la requête du téléphone, la clé du serveur, la réponse du service telle quelle. */
function relais(string $fonction): never
{
    $compte = relaisCompte();
    $def = RELAIS[$fonction];
    $brut = file_get_contents('php://input') ?: '';
    if (strlen($brut) > RELAIS_CORPS_MAX[$def['groupe']]) {
        Rep::erreur(413, 'requete_trop_longue', 'Cette demande est trop longue. Essaie avec un message plus court.');
    }
    $d = json_decode($brut, true);
    if (!is_array($d)) {
        Rep::erreur(400, 'requete_invalide', 'Demande illisible.');
    }
    if ($def['groupe'] === 'charly') {
        if (!in_array($d['model'] ?? null, RELAIS_MODELES[$fonction], true)) {
            Rep::erreur(400, 'modele_refuse', "Ce modèle n'est pas disponible. Choisis-en un autre dans Configuration IA.");
        }
        $jetons = $d['max_tokens'] ?? null;
        if (!is_int($jetons) || $jetons < 1 || $jetons > RELAIS_JETONS_MAX) {
            Rep::erreur(400, 'requete_invalide', 'Demande invalide.');
        }
    }

    $url = $def['url'];
    if ($fonction === 'google/recherche') {
        $q = $d['q'] ?? null;
        if (!is_string($q) || trim($q) === '' || mb_strlen($q) > 500) {
            Rep::erreur(400, 'requete_invalide', 'Demande invalide.');
        }
        $cx = cleDuService((int) $compte['id'], 'google_cse_cx') ?? RELAIS_CSE_CX_DEFAUT;
        $url .= '?' . http_build_query(['cx' => $cx, 'q' => $q, 'num' => 5, 'hl' => 'fr']);
        $brut = null;
    }

    $cle = cleDuService((int) $compte['id'], $def['cle']);
    if ($cle === null) {
        Rep::erreur(503, 'service_indisponible', "Ce service n'est pas disponible pour le moment.");
    }
    relaisCompter($compte, $fonction, $def['groupe']);

    $entetes = ['Content-Type: application/json'];
    if ($fonction === 'anthropic') {
        $entetes[] = 'x-api-key: ' . $cle;
        $entetes[] = 'anthropic-version: 2023-06-01';
    } elseif ($fonction === 'openai') {
        $entetes[] = 'Authorization: Bearer ' . $cle;
    } else {
        $entetes[] = 'X-Goog-Api-Key: ' . $cle;
        if (isset($def['masque'])) {
            $entetes[] = 'X-Goog-FieldMask: ' . $def['masque'];
        }
    }
    [$code, $corps, $type] = relaisAppeler($url, $entetes, $brut, $def['groupe'] === 'charly' ? 55 : 15);
    http_response_code($code);
    if ($type !== '') {
        header('Content-Type: ' . $type);
    }
    echo $corps;
    exit;
}

/** « Tester » de la page Configuration IA : la clé saisie, envoyée au service sans être enregistrée. */
function relaisTester(): never
{
    $compte = relaisCompte();
    $service = Entree::corps()['service'] ?? '';
    $valeur = Entree::corps()['valeur'] ?? null;
    if (!in_array($service, ['anthropic', 'openai'], true)) {
        Rep::erreur(400, 'service_invalide', 'Service invalide.');
    }
    if (!is_string($valeur) || trim($valeur) === '' || strlen($valeur) > 500) {
        Rep::erreur(400, 'valeur_invalide', 'Clé absente ou trop longue.');
    }
    $valeur = trim($valeur);
    if (preg_match('/[\r\n]/', $valeur)) {
        Rep::erreur(400, 'valeur_invalide', 'Clé invalide.');
    }
    relaisCompter($compte, 'tester', 'test');
    if ($service === 'anthropic') {
        [$code, $corps] = relaisAppeler(RELAIS['anthropic']['url'],
            ['Content-Type: application/json', 'x-api-key: ' . $valeur, 'anthropic-version: 2023-06-01'],
            json_encode(['model' => 'claude-haiku-4-5', 'max_tokens' => 10, 'messages' => [['role' => 'user', 'content' => 'Dis juste OK']]]),
            20);
    } else {
        [$code, $corps] = relaisAppeler('https://api.openai.com/v1/models', ['Authorization: Bearer ' . $valeur], null, 20);
    }
    $d = json_decode($corps, true);
    Rep::ok(['statut' => $code, 'detail' => is_array($d) ? ($d['error']['message'] ?? null) : null]);
}

function elementsPoser(array $ecritures): void
{
    $parCompte = [];
    foreach ($ecritures as $e) {
        $parCompte[(int) $e['compte_id']][] = $e;
    }

    $pdo = Db::pdo();
    $transaction = !$pdo->inTransaction();
    if ($transaction) {
        $pdo->beginTransaction();
    }
    try {
        foreach ($parCompte as $compteId => $lot) {
            // Le compteur est verrouillé le temps de l'écriture : deux
            // écritures simultanées obtiennent des numéros distincts.
            $c = Db::un('SELECT compteur_sync FROM comptes WHERE id = ? FOR UPDATE', [$compteId]);
            if ($c === null) {
                continue;
            }
            $version = (int) $c['compteur_sync'];
            foreach ($lot as $e) {
                $version++;
                $supprime = !isset($e['contenu']) || $e['contenu'] === null;
                Db::req(
                    'INSERT INTO elements (compte_id, type, uid, contenu, version, supprime)
                     VALUES (?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                       -- maj_le en PREMIER : une réécriture identique (redémarrage de TimeCool) ne doit pas
                       -- passer pour une modification ; BINARY, sinon la collation ignore casse et accents.
                       maj_le = IF(BINARY contenu <=> BINARY VALUES(contenu) AND supprime = VALUES(supprime), maj_le, NOW()),
                       contenu = VALUES(contenu),
                       version = VALUES(version),
                       supprime = VALUES(supprime)',
                    [
                        $compteId, $e['type'], $e['uid'],
                        $supprime ? null : json_encode($e['contenu'], JSON_UNESCAPED_UNICODE),
                        $version, $supprime ? 1 : 0,
                    ]
                );
            }
            Db::req('UPDATE comptes SET compteur_sync = ? WHERE id = ?', [$version, $compteId]);
        }
        if ($transaction) {
            $pdo->commit();
        }
    } catch (Throwable $err) {
        if ($transaction) {
            $pdo->rollBack();
        }
        throw $err;
    }
}

/** Compte ouvert portant cette référence, ou null. */
function compteParReference(string $reference): ?array
{
    if (!preg_match('/^[0-9A-Z]{12,26}$/', $reference)) {
        return null;
    }
    return Db::un('SELECT * FROM comptes WHERE reference = ? AND cloture_le IS NULL', [$reference]);
}

/**
 * Ce demandeur peut-il prendre rendez-vous SANS attendre la validation du titulaire ?
 *
 * Oui seulement si le titulaire a décoché « Toujours attendre ma validation »
 * ET que le demandeur est dans son carnet (numéro, email ou référence de
 * compte), sans blocage. Un inconnu, un contact bloqué ou une validation
 * exigée n'autorisent rien — et le demandeur ne le saura jamais : la réponse
 * rendue est la même que pour un agenda plein.
 *
 * Seul un booléen sort d'ici. Le reste du carnet du titulaire n'est ni
 * lu ni transmis.
 */
function autorisationPourPrendreRdv(int $titulaireId, array $demandeur): bool
{
    return categoriesPourRdvAutomatique($titulaireId, $demandeur) !== [];
}

/**
 * Les categories d horaires qui s appliquent a ce demandeur.
 *
 * Regle (Charles, 10/10). Une demande n est AUTOMATIQUE que si le titulaire
 * a decoche « Toujours attendre ma validation » ET que le demandeur est
 * dans son carnet, sans blocage. Dans tous les autres cas — validation
 * exigee, inconnu, bloque — la demande passe par sa messagerie, et le
 * demandeur recoit la meme reponse : il ne peut pas les distinguer.
 * Un contact NON CLASSE (aucune categorie travail, sante, famille, amis ou sport
 * cochee sur sa fiche) passe par la messagerie, exactement comme un inconnu : le
 * titulaire n a pas a classer 3 000 contacts pour etre protege. Un contact CLASSE
 * ne reserve que dans les plages de SES categories. La pastille « temps libre »
 * seule ne classe personne : elle ne sert qu avec une categorie ouvrante.
 */
function categoriesToutesPourRdv(): array
{
    // « Mon temps libre » (personnel) n ouvre rien : c est du temps PROTEGE (10/10).
    return ['travail', 'sante', 'famille', 'amis', 'sport'];
}

/**
 * Les fiches du carnet du titulaire qui designent cette personne : meme
 * telephone, meme email ou meme reference de compte. Une personne peut en
 * avoir plusieurs (une creee a la proposition d un creneau, une importee du
 * telephone, une creee par un blocage...).
 */
function fichesDe(int $titulaireId, array $personne): array
{
    $tel = Empreinte::normaliserTelephone((string) ($personne['telephone'] ?? ''));
    $email = Empreinte::normaliserEmail((string) ($personne['email'] ?? ''));
    $lignes = Db::tous(
        'SELECT contenu FROM elements
          WHERE compte_id = ? AND type = "contact" AND supprime = 0',
        [$titulaireId]
    );
    $fiches = [];
    foreach ($lignes as $l) {
        $c = json_decode((string) $l['contenu'], true);
        if (!is_array($c)) {
            continue;
        }
        $memeTel = $tel !== '' && isset($c['phone']) && $c['phone'] !== ''
            && Empreinte::normaliserTelephone((string) $c['phone']) === $tel;
        $memeMail = $email !== '' && isset($c['email']) && $c['email'] !== ''
            && Empreinte::normaliserEmail((string) $c['email']) === $email;
        if ($memeTel || $memeMail || memeReference($c, $personne)) {
            $fiches[] = $c;
        }
    }
    return $fiches;
}

/**
 * La demandeuse a-t-elle deja, dans sa messagerie, l echo recent de cette meme
 * demande vers cette personne ? Pour un compte bloque : au deuxieme clic il doit
 * se passer exactement ce qui se passe pour une demande ordinaire deja en
 * attente (rien de reecrit, reponse de reprise), sinon il devinerait le blocage.
 */
function echoDemandeRecent(array $moi, array $cible, string $texte, int $jours): bool
{
    $l = Db::un(
        'SELECT contenu FROM elements
          WHERE compte_id = ? AND type = "conversation" AND uid = ?',
        [$moi['id'], $cible['reference']]
    );
    $conv = $l ? json_decode((string) $l['contenu'], true) : null;
    if (!is_array($conv) || !is_array($conv['thread'] ?? null) || $conv['thread'] === []) {
        return false;
    }
    // Mission 122 : le texte d'une demande porte le souhait et le type ; une demande se reconnaît à son genre (demande_rdv),
    // ou au même texte pour les échos d'avant : un autre souhait ou un autre type ne la change pas (sinon le blocage se devine).
    $dernier = $conv['thread'][count($conv['thread']) - 1];
    if (!is_array($dernier) || ($dernier['from'] ?? '') !== 'me'
        || (($dernier['genre'] ?? '') !== 'demande_rdv' && ($dernier['texte'] ?? '') !== $texte)) {
        return false;
    }
    $le = strtotime((string) ($dernier['le'] ?? ''));
    return $le !== false && $le >= time() - $jours * 86400;
}

/**
 * Le titulaire a-t-il bloque cette personne ? Bloquee sur l une de ses
 * fiches, bloquee partout. Sa demande de rendez-vous ne laisse alors
 * aucune trace chez lui (Charles, 11/10), et elle ne l apprend jamais.
 */
function demandeurBloque(int $titulaireId, array $demandeur): bool
{
    foreach (fichesDe($titulaireId, $demandeur) as $c) {
        if (!empty($c['blocked'])) {
            return true;
        }
    }
    return false;
}

function categoriesPourPrendreRdv(int $titulaireId, array $demandeur): array
{
    $toutes = [];
    foreach (fichesDe($titulaireId, $demandeur) as $c) {
        // TOUTES les fiches de la personne comptent (voir fichesDe). Bloquee sur l une,
        // bloquee partout ; les categories sont la reunion de toutes.
        if (!empty($c['blocked'])) {
            return [];
        }
        $choisies = is_array($c['categories'] ?? null) ? array_values(array_filter($c['categories'], 'is_string')) : [];
        foreach ($choisies as $cat) {
            $toutes[$cat] = true;
        }
    }
    if ($toutes === []) {
        return [];   // inconnu du carnet, ou aucune fiche classee : la demande passe par la messagerie
    }
    $choisies = array_keys($toutes);
    // Sur une fiche, la pastille « Mon temps libre » ne limite aucune heure : elle veut
    // dire « il peut me deranger meme pendant mon temps libre ». Elle reste dans la liste
    // comme marqueur, et dispoPlagesDuJour ne retire alors plus le temps protege.
    $ouvrantes = array_values(array_intersect($choisies, categoriesToutesPourRdv()));
    if ($ouvrantes === []) {
        return [];   // non classe : la demande passe par la messagerie, comme un inconnu
    }
    if (in_array('personnel', $choisies, true)) {
        $ouvrantes[] = 'personnel';
    }
    return $ouvrantes;
}

/** La fiche porte-t-elle la reference de compte de cette personne ? (reference connue, jamais vide) */
function memeReference(array $fiche, array $personne): bool
{
    $r = $fiche['referenceCompte'] ?? null;
    $p = $personne['reference'] ?? null;
    return is_string($r) && $r !== '' && is_string($p) && $p !== '' && hash_equals($p, $r);
}

/**
 * Le titulaire exige-t-il de valider lui-meme chaque demande de rendez-vous ?
 *
 * Reglage synchronise comme les autres (famille « reglage », cle
 * tc_rdv_validation). COCHE tant qu il n a rien choisi : un compte neuf, ou
 * ancien sans valeur enregistree, attend sa validation. Seul « 0 » ouvre
 * aux demandes automatiques.
 */
function validationRdvExigee(int $titulaireId): bool
{
    $l = Db::un(
        'SELECT contenu FROM elements
          WHERE compte_id = ? AND type = "reglage" AND uid = "tc_rdv_validation" AND supprime = 0',
        [$titulaireId]
    );
    if (!$l) {
        return true;
    }
    $c = json_decode((string) $l['contenu'], true);
    $v = is_array($c) ? ($c['v'] ?? null) : null;
    return !($v === '0' || $v === 0 || $v === false);
}

/**
 * Les categories d horaires ouvertes a ce demandeur pour une prise de
 * rendez-vous AUTOMATIQUE, ou [] quand la demande doit passer par la
 * messagerie du titulaire (validation exigee, inconnu de son carnet, bloque).
 */
function categoriesPourRdvAutomatique(int $titulaireId, array $demandeur): array
{
    if (validationRdvExigee($titulaireId)) {
        return [];
    }
    return categoriesPourPrendreRdv($titulaireId, $demandeur);
}

// ── Documents joints (mission 40a) ─────────────────────────────────────────────────────────────────
/** Le dossier des fichiers, hors racine web (cle de configuration documents_dossier ; par defaut ../private/documents). */
function documentsDossier(): string
{
    return rtrim((string) Conf::get('documents_dossier', __DIR__ . '/../private/documents'), '/');
}
function documentsMaxOctets(): int
{
    return max(1, (int) Conf::get('documents_max_octets', 2 * 1024 * 1024));
}
function documentsMaxCompte(): int
{
    return max(1, (int) Conf::get('documents_max_compte', 20 * 1024 * 1024));
}
/** « 2 Mo », « 1,5 Mo », « 340 Ko ». */
/**
 * Le compte rattache au jeton s il y en a un de valable, sinon null : jamais d erreur (mission 41). Pour les
 * routes ouvertes sans session, ou l utilisateur n est souvent pas connecte.
 */
function compteOptionnel(): ?array
{
    $entete = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if ($entete === '' && function_exists('apache_request_headers')) {
        $h = apache_request_headers();
        $entete = $h['Authorization'] ?? $h['authorization'] ?? '';
    }
    if (!preg_match('/^Bearer\s+([0-9a-f]{64})$/i', $entete, $m)) {
        return null;
    }
    return Db::un(
        'SELECT c.id, c.reference
           FROM sessions s
           JOIN comptes c ON c.id = s.compte_id
          WHERE s.jeton_hash = ? AND s.revoque_le IS NULL AND s.expire_le > NOW() AND c.cloture_le IS NULL',
        [Jeton::hacher(strtolower($m[1]))]
    );
}

function documentsMoLisible(int $octets): string
{
    // Arrondie vers le HAUT au centieme : « 2,01 Mo » pour 2 Mo + 200 octets, jamais « 2 Mo » qui contredirait le plafond.
    if ($octets >= 1024 * 1024) {
        $mo = ceil($octets / (1024 * 1024) * 100) / 100;
        $texte = number_format($mo, 2, ',', '');
        $texte = rtrim(rtrim($texte, '0'), ',');
        return $texte . ' Mo';
    }
    return (string) max(1, (int) ceil($octets / 1024)) . ' Ko';
}
/** Le chemin du fichier d un document ; cree le dossier du compte au besoin (null si impossible). */
function documentsChemin(int $compteId, int $documentId, bool $creer = true): ?string
{
    $dossier = documentsDossier() . '/' . $compteId;
    if (!is_dir($dossier)) {
        if (!$creer || !@mkdir($dossier, 0700, true)) {
            return $creer ? null : $dossier . '/' . $documentId . '.bin';
        }
    }
    return $dossier . '/' . $documentId . '.bin';
}
/** Un nom de fichier sur : sans chemin, sans caractere de controle, 200 caracteres au plus, jamais vide. */
function documentsNomSur(string $nom): string
{
    $nom = basename(str_replace('\\', '/', $nom));
    $nom = preg_replace('/[\x00-\x1f\x7f]/', '', $nom) ?? '';
    $nom = trim($nom);
    if ($nom === '' || $nom === '.' || $nom === '..') {
        $nom = 'document';
    }
    return mb_substr($nom, 0, 200);
}
/**
 * Le type MIME d un fichier accepte, d apres son extension ET son contenu (finfo), ou null : PDF, images, Word, Excel,
 * PowerPoint, texte. Jamais rien d executable ni d archive.
 */
function documentsTypeAutorise(string $nom, string $cheminTemporaire): ?string
{
    $parExtension = [
        'pdf' => ['application/pdf'],
        'jpg' => ['image/jpeg'], 'jpeg' => ['image/jpeg'], 'png' => ['image/png'], 'gif' => ['image/gif'], 'webp' => ['image/webp'], 'heic' => ['image/heic', 'image/heif'],
        'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
        'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip'],
        'pptx' => ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/zip'],
        'txt' => ['text/plain'],
    ];
    $ext = strtolower((string) pathinfo($nom, PATHINFO_EXTENSION));
    if (!isset($parExtension[$ext])) {
        return null;
    }
    $detecte = '';
    if (class_exists('finfo')) {
        $f = new finfo(FILEINFO_MIME_TYPE);
        $detecte = (string) ($f->file($cheminTemporaire) ?: '');
    }
    // Le texte : finfo dit text/plain, text/x-… ou application/x-empty selon le contenu ; tout texte passe.
    if ($ext === 'txt') {
        return ($detecte === '' || str_starts_with($detecte, 'text/') || $detecte === 'application/x-empty') ? 'text/plain' : null;
    }
    if ($detecte !== '' && !in_array($detecte, $parExtension[$ext], true)) {
        return null;
    }
    return $parExtension[$ext][0];
}
/** Les fichiers d un compte et son dossier, effaces (suppression du compte) ; rien n echoue si le dossier manque. */
function documentsEffacerDuCompte(int $compteId): int
{
    $dossier = documentsDossier() . '/' . $compteId;
    if ($compteId <= 0 || !is_dir($dossier)) {
        return 0;
    }
    $n = 0;
    foreach (glob($dossier . '/*.bin') ?: [] as $f) {
        if (@unlink($f)) {
            $n++;
        }
    }
    @rmdir($dossier);
    return $n;
}
/**
 * Efface un compte et tout ce qui le concerne : le « Supprimer » de l administrateur et les comptes de test.
 * La cascade emporte ce qui porte une clé étrangère ; ici, les fichiers joints et les tables qui n en ont pas.
 * Rend le nombre de comptes effacés (0 si inconnu).
 */
function compteEffacer(int $id): int
{
    $c = Db::un('SELECT reference, email, telephone FROM comptes WHERE id = ?', [$id]);
    if ($c === null) {
        return 0;
    }
    documentsEffacerDuCompte($id);
    Db::req('DELETE FROM commentaires WHERE compte_id = ?', [$id]);
    Db::req('DELETE FROM rappels_envoyes WHERE compte_id = ?', [$id]);
    Db::req('DELETE FROM rapports_techniques WHERE compte_id = ? OR compte_ref IN (?, ?)', [$id, $c['email'], $c['reference']]);
    Db::req('DELETE FROM verifications WHERE destination IN (?, ?)', [$c['email'], $c['telephone']]);
    return Db::req('DELETE FROM comptes WHERE id = ?', [$id])->rowCount();
}
/** Ce que la page voit d un document (jamais le chemin). */
function documentsLigne(array $d): array
{
    return [
        'id' => (int) ($d['id'] ?? 0), 'rdv' => (string) ($d['rdv_uid'] ?? ''), 'nom' => (string) ($d['nom'] ?? ''), 'type' => (string) ($d['type_mime'] ?? ''),
        'taille' => (int) ($d['taille'] ?? 0), 'origine' => (string) ($d['origine'] ?? 'appareil'), 'lien_drive' => $d['lien_drive'] ?? null, 'cree_le' => (string) ($d['cree_le'] ?? ''),
    ];
}

/** « lundi 12 octobre », pour un horodatage. */
/** Le statut d une convocation, pour la page : attente (active), refusee (quelqu un a dit absent), confirmee, passee (mission 48). */
function convocationStatutLisible(string $statut): string
{
    return ['active' => 'attente', 'annulee' => 'refusee', 'confirmee' => 'confirmee', 'passee' => 'passee'][$statut] ?? $statut;
}

function rdvLibelleJour(int $ts): string
{
    $jours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    $mois = ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
             'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    return $jours[(int) date('w', $ts)] . ' ' . (int) date('j', $ts) . ' ' . $mois[(int) date('n', $ts)];
}

/**
 * Marque « traitee » la demande de rendez-vous dans la messagerie du
 * titulaire : ses appareils en retirent les boutons.
 */
function demandeRdvTraitee(array $titulaire, array $demandeur, int $rdvId): void
{
    $l = Db::un(
        'SELECT contenu FROM elements WHERE compte_id = ? AND type = "conversation" AND uid = ?',
        [$titulaire['id'], $demandeur['reference']]
    );
    $conv = $l ? json_decode((string) $l['contenu'], true) : null;
    if (!is_array($conv) || !is_array($conv['thread'] ?? null)) {
        return;
    }
    $change = false;
    foreach ($conv['thread'] as $i => $m) {
        if (is_array($m) && (int) ($m['rdv'] ?? 0) === $rdvId && ($m['genre'] ?? '') === 'demande_rdv') {
            $conv['thread'][$i]['traite'] = true;
            $change = true;
        }
    }
    if (!$change) {
        return;
    }
    elementsPoser([[
        'compte_id' => (int) $titulaire['id'], 'type' => 'conversation',
        'uid' => (string) $demandeur['reference'], 'contenu' => $conv,
    ]]);
}

/**
 * Marque la convocation repondue dans la messagerie du membre (statut et « traite ») : ses appareils en
 * retirent les boutons (mission 27b).
 */
function convocationRepondue(array $membre, string $referenceOrganisateur, int $convocationId, string $statut): void
{
    $l = Db::un(
        'SELECT contenu FROM elements WHERE compte_id = ? AND type = "conversation" AND uid = ?',
        [$membre['id'], $referenceOrganisateur]
    );
    $conv = $l ? json_decode((string) $l['contenu'], true) : null;
    if (!is_array($conv) || !is_array($conv['thread'] ?? null)) {
        return;
    }
    $change = false;
    foreach ($conv['thread'] as $i => $m) {
        if (is_array($m) && (int) ($m['convocation'] ?? 0) === $convocationId && ($m['genre'] ?? '') === 'convocation') {
            $conv['thread'][$i]['statut'] = $statut;
            $conv['thread'][$i]['traite'] = true;
            $change = true;
        }
    }
    if (!$change) {
        return;
    }
    elementsPoser([[
        'compte_id' => (int) $membre['id'], 'type' => 'conversation',
        'uid' => $referenceOrganisateur, 'contenu' => $conv,
    ]]);
}

/**
 * Bloque cette personne dans le carnet du titulaire : sa fiche passe a
 * blocked:true, ou une fiche est creee (nom et reference de compte, rien
 * d autre). Elle ne l apprend jamais.
 */
function bloquerContact(array $titulaire, array $personne): void
{
    $tel = Empreinte::normaliserTelephone((string) ($personne['telephone'] ?? ''));
    $email = Empreinte::normaliserEmail((string) ($personne['email'] ?? ''));
    $fiches = Db::tous(
        'SELECT uid, contenu FROM elements
          WHERE compte_id = ? AND type = "contact" AND supprime = 0',
        [$titulaire['id']]
    );
    foreach ($fiches as $f) {
        $c = json_decode((string) $f['contenu'], true);
        if (!is_array($c)) {
            continue;
        }
        $memeTel = $tel !== '' && isset($c['phone']) && $c['phone'] !== ''
            && Empreinte::normaliserTelephone((string) $c['phone']) === $tel;
        $memeMail = $email !== '' && isset($c['email']) && $c['email'] !== ''
            && Empreinte::normaliserEmail((string) $c['email']) === $email;
        if ($memeTel || $memeMail || memeReference($c, $personne)) {
            $c['blocked'] = true;
            elementsPoser([[
                'compte_id' => (int) $titulaire['id'], 'type' => 'contact',
                'uid' => (string) $f['uid'], 'contenu' => $c,
            ]]);
            return;
        }
    }
    $id = 'contact_' . bin2hex(random_bytes(6));
    elementsPoser([[
        'compte_id' => (int) $titulaire['id'], 'type' => 'contact', 'uid' => $id,
        'contenu'   => [
            'id'              => $id,
            'name'            => texteSur(trim($personne['prenom'] . ' ' . $personne['nom'])),
            'phone'           => '',
            'email'           => '',
            'referenceCompte' => (string) $personne['reference'],
            'blocked'         => true,
            'createdAt'       => date('c'),
        ],
    ]]);
}

/**
 * Un texte venu d'une personne, destiné à être affiché dans l'agenda ou la
 * messagerie d'une autre : sans balise. (Campagne de tests du 07/10 : un
 * prénom « <img onerror=…> » arrivait tel quel et s'exécutait.)
 */
function texteSur(string $t): string
{
    return trim(preg_replace('/[<>"\x00-\x1F]+/u', '', $t) ?? '');
}


/**
 * L identifiant de la fiche, dans le carnet de ce titulaire, qui correspond
 * a cette personne (meme telephone ou meme email). Null si aucune : le
 * rendez-vous n aura alors pas de contact rattache.
 */
function ficheContactDe(int $titulaireId, array $personne): ?string
{
    $tel = Empreinte::normaliserTelephone((string) ($personne['telephone'] ?? ''));
    $email = Empreinte::normaliserEmail((string) ($personne['email'] ?? ''));
    $fiches = Db::tous(
        'SELECT contenu FROM elements
          WHERE compte_id = ? AND type = "contact" AND supprime = 0',
        [$titulaireId]
    );
    foreach ($fiches as $f) {
        $c = json_decode((string) $f['contenu'], true);
        if (!is_array($c) || !isset($c['id']) || !is_string($c['id']) || $c['id'] === '') {
            continue;
        }
        $memeTel = $tel !== '' && isset($c['phone']) && $c['phone'] !== ''
            && Empreinte::normaliserTelephone((string) $c['phone']) === $tel;
        $memeMail = $email !== '' && isset($c['email']) && $c['email'] !== ''
            && Empreinte::normaliserEmail((string) $c['email']) === $email;
        if ($memeTel || $memeMail || memeReference($c, $personne)) {
            return $c['id'];
        }
    }
    return null;
}

/**
 * Les plages qu'occupe un rendez-vous, jour par jour, en minutes :
 * [ 'AAAA-MM-JJ' => [[début, fin], …] ]. Une journée entière occupe tout
 * le jour ; un rendez-vous sur plusieurs jours occupe la fin du premier,
 * tout l'intermédiaire, le début du dernier.
 */
function rdvPlagesParJour(array $e): array
{
    $motif = '/^\d{4}-\d{2}-\d{2}$/';
    $debut = $e['date'] ?? null;
    if (!is_string($debut) || !preg_match($motif, $debut)) {
        return [];
    }
    $fin = $e['dateFin'] ?? null;
    if (!is_string($fin) || !preg_match($motif, $fin) || $fin < $debut) {
        $fin = $debut;
    }
    $de = (int) ($e['startH'] ?? 0) * 60 + (int) ($e['startM'] ?? 0);
    $a = (int) ($e['endH'] ?? 0) * 60 + (int) ($e['endM'] ?? 0);
    $entier = !empty($e['allDay']);
    $sortie = [];
    $t = strtotime($debut . ' 12:00:00');   // midi : le changement d'heure ne fait pas sauter un jour
    for ($n = 0; $n < 400; $n++, $t = strtotime('+1 day', $t)) {
        $jour = date('Y-m-d', $t);
        if ($jour > $fin) {
            break;
        }
        if ($entier) {
            $sortie[$jour][] = [0, 1440];
        } elseif ($debut === $fin) {
            $sortie[$jour][] = [$de, $a];
        } elseif ($jour === $debut) {
            $sortie[$jour][] = [$de, 1440];
        } elseif ($jour === $fin) {
            $sortie[$jour][] = [0, $a];
        } else {
            $sortie[$jour][] = [0, 1440];
        }
    }
    return $sortie;
}

/** Ce qu'occupe un compte, jour par jour (ses rendez-vous non supprimés), sauf le rendez-vous $sauf (celui qu'on décale). */
function rdvOccupation(int $compteId, ?string $sauf = null): array
{
    $occupes = [];
    foreach (Db::tous(
        'SELECT contenu FROM elements WHERE compte_id = ? AND type = "rdv" AND supprime = 0' . ($sauf !== null ? ' AND uid <> ?' : ''),
        $sauf !== null ? [$compteId, $sauf] : [$compteId]
    ) as $l) {
        $e = json_decode((string) $l['contenu'], true);
        if (!is_array($e)) {
            continue;
        }
        foreach (rdvPlagesParJour($e) as $jour => $plages) {
            foreach ($plages as $p) {
                $occupes[$jour][] = $p;
            }
        }
    }
    return $occupes;
}

/** Ce créneau [début, fin[ (minutes) est-il libre ce jour-là ? Bord à bord : libre. */
function creneauEstLibre(array $occupes, string $jour, int $debut, int $fin): bool
{
    foreach ($occupes[$jour] ?? [] as $o) {
        if ($debut < $o[1] && $fin > $o[0]) {
            return false;
        }
    }
    return true;
}

/**
 * Le créneau choisi est-il encore libre dans l'agenda du titulaire ? À appeler
 * DANS une transaction, après avoir verrouillé son compte : deux choix
 * simultanés se suivent alors, et le second voit le premier.
 */
function creneauRetenuEstLibre(int $titulaireId, string $debutSql, string $finSql, ?string $sauf = null): bool
{
    $d = strtotime($debutSql);
    $f = strtotime($finSql);
    $jour = date('Y-m-d', $d);
    $min = static fn(int $t): int => (int) date('G', $t) * 60 + (int) date('i', $t);
    return creneauEstLibre(rdvOccupation($titulaireId, $sauf), $jour, $min($d), $min($f));
}

/*
 * PROPOSITIONS DE CHARLY (mission 73). Charly décale un rendez-vous qui concerne un contact : il lui propose
 * 2 ou 3 créneaux à boutons (messagerie s'il a TimeCool, lien de créneaux sinon). Le rendez-vous d'origine
 * reste en place ; le choix du contact attend ici que l'application le place, le laisse ou repropose.
 */
const PROPOSITION_SANS_REPONSE_HEURES = 24;
const PROPOSITION_LIEN_HEURES = 72;

/** Les 1 à 3 créneaux d'une proposition, contrôlés ; null si l'un est incomplet ou à l'envers. */
function propositionCreneaux($creneaux): ?array
{
    if (!is_array($creneaux) || count($creneaux) < 1 || count($creneaux) > 3) {
        return null;
    }
    $sortie = [];
    $motif = '/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/';
    foreach (array_values($creneaux) as $i => $cr) {
        $debut = is_array($cr) ? ($cr['debut'] ?? null) : null;
        $fin   = is_array($cr) ? ($cr['fin'] ?? null) : null;
        if (!is_string($debut) || !is_string($fin) || !preg_match($motif, $debut) || !preg_match($motif, $fin)
            || strtotime($debut) === false || strtotime($fin) === false || strtotime($fin) <= strtotime($debut)) {
            return null;
        }
        $libelle = is_array($cr) && is_string($cr['libelle'] ?? null) ? mb_substr(trim($cr['libelle']), 0, 120) : null;
        $sortie[] = ['rang' => $i + 1, 'debut' => date('Y-m-d H:i:s', strtotime($debut)), 'fin' => date('Y-m-d H:i:s', strtotime($fin)), 'libelle' => $libelle];
    }
    return $sortie;
}

/**
 * Le contact choisit (rang 1 à 3) ou répond « aucun ne me va » (-1). À appeler DANS une transaction.
 * Rend null si c'est enregistré, sinon le code du refus. Rien ne s'écrit dans l'agenda ici : l'application
 * de l'organisateur place ou demande, selon son profil.
 */
function propositionChoisir(array $rdv, int $rang): ?string
{
    // L'organisateur a déjà donné suite (laissé, reproposé) : la proposition n'est plus valable.
    if ($rdv['traite_le'] !== null) {
        return 'plus_valable';
    }
    if ($rdv['statut'] !== 'attente') {
        return 'deja_repondu';
    }
    $organisateurId = (int) $rdv['organisateur_id'];
    if ($rang === -1) {
        Db::req('UPDATE rdv SET statut = "refuse", repondu_le = NOW() WHERE id = ?', [$rdv['id']]);
    } else {
        $cr = Db::un('SELECT * FROM rdv_creneaux WHERE rdv_id = ? AND rang = ?', [$rdv['id'], $rang]);
        if ($cr === null) {
            return 'rang_invalide';
        }
        Db::un('SELECT id FROM comptes WHERE id = ? FOR UPDATE', [$organisateurId]);
        if (!creneauRetenuEstLibre($organisateurId, (string) $cr['debut'], (string) $cr['fin'], $rdv['remplace_uid'] !== null ? (string) $rdv['remplace_uid'] : null)) {
            return 'creneau_pris';
        }
        // Un autre contact a déjà choisi ce moment (chef, 03/11) : le premier garde le créneau. Celui-ci est marqué « pris »
        // (retenu = 2) et n'est plus proposé ; il reste les autres. S'il n'en reste aucun, la réponse vaut « aucun ne va »
        // et Charly reprend la main. La marque reste écrite : l'appelant valide la transaction.
        if (propositionCreneauPrisParUnAutre($organisateurId, (int) $rdv['id'], (string) $cr['debut'], (string) $cr['fin'])) {
            Db::req('UPDATE rdv_creneaux SET retenu = 2 WHERE rdv_id = ? AND rang = ?', [$rdv['id'], $rang]);
            $libres = Db::un('SELECT COUNT(*) AS n FROM rdv_creneaux WHERE rdv_id = ? AND retenu = 0', [$rdv['id']]);
            $tous = (int) $libres['n'] === 0;
            if ($tous) {
                Db::req('UPDATE rdv SET statut = "refuse", repondu_le = NOW() WHERE id = ?', [$rdv['id']]);
            }
            propositionMarquerCarte($rdv, ['pris' => array_map('intval', array_column(
                Db::tous('SELECT rang FROM rdv_creneaux WHERE rdv_id = ? AND retenu = 2', [$rdv['id']]), 'rang'))]);
            return $tous ? 'tous_pris' : 'pris_par_autre';
        }
        Db::req('UPDATE rdv SET statut = "choisi", repondu_le = NOW() WHERE id = ?', [$rdv['id']]);
        Db::req('UPDATE rdv_creneaux SET retenu = 1 WHERE rdv_id = ? AND rang = ?', [$rdv['id'], $rang]);
    }
    // La carte du contact garde son choix : sur un autre appareil, il ne revoit pas les boutons.
    propositionMarquerCarte($rdv, ['choix' => $rang]);
    return null;
}

/**
 * Ce moment est-il déjà choisi par un autre contact, dans une autre proposition de Charly du même organisateur, pas encore
 * placée (ou placée il y a moins de 10 minutes : l'agenda n'est peut-être pas encore synchronisé) ?
 */
function propositionCreneauPrisParUnAutre(int $organisateurId, int $rdvId, string $debut, string $fin): bool
{
    return Db::un(
        'SELECT r.id FROM rdv r JOIN rdv_creneaux k ON k.rdv_id = r.id AND k.retenu = 1
          WHERE r.organisateur_id = ? AND r.origine = "charly" AND r.id <> ? AND r.statut = "choisi"
            AND (r.traite_le IS NULL OR r.traite_le > DATE_SUB(NOW(), INTERVAL 10 MINUTE))
            AND k.debut < ? AND k.fin > ? LIMIT 1',
        [$organisateurId, $rdvId, $fin, $debut]
    ) !== null;
}

/** Les créneaux d'une proposition pris par un autre contact : [{ libelle, par }] (par : son nom, ou null). */
function propositionPris(int $rdvId, int $organisateurId): array
{
    $sortie = [];
    foreach (Db::tous('SELECT libelle, debut, fin FROM rdv_creneaux WHERE rdv_id = ? AND retenu = 2 ORDER BY rang', [$rdvId]) as $cr) {
        $par = Db::un(
            'SELECT c.prenom, c.nom, l.prenom_destinataire FROM rdv r
               JOIN rdv_creneaux k ON k.rdv_id = r.id AND k.retenu = 1
               LEFT JOIN comptes c ON c.id = r.invite_compte_id
               LEFT JOIN rdv_liens l ON l.rdv_id = r.id
              WHERE r.organisateur_id = ? AND r.origine = "charly" AND r.id <> ? AND k.debut < ? AND k.fin > ?
              ORDER BY r.id LIMIT 1',
            [$organisateurId, $rdvId, $cr['fin'], $cr['debut']]
        );
        $sortie[] = ['libelle' => propositionLibelle($cr),
            'par' => $par === null ? null : ($par['prenom'] !== null ? trim($par['prenom'] . ' ' . $par['nom']) : $par['prenom_destinataire'])];
    }
    return $sortie;
}

/** Le message d'erreur d'un refus de propositionChoisir. */
function propositionRefus(string $code): void
{
    if ($code === 'pris_par_autre') {
        Rep::erreur(409, 'creneau_pris', 'Ce créneau vient d’être pris. Choisis-en un autre.');
    }
    if ($code === 'tous_pris') {
        Rep::erreur(409, 'tous_pris', 'Les créneaux proposés viennent d’être pris.');
    }
    if ($code === 'creneau_pris') {
        Rep::erreur(409, 'creneau_pris', 'Ce créneau vient d’être pris. Choisis-en un autre.');
    }
    if ($code === 'rang_invalide') {
        Rep::erreur(400, 'rang_invalide', 'Rang attendu : 1 à 3, ou -1.');
    }
    if ($code === 'plus_valable') {
        Rep::erreur(410, 'plus_valable', 'Cette proposition n’est plus valable.');
    }
    Rep::erreur(410, 'deja_repondu', 'Cette proposition a déjà reçu une réponse.');
}

/**
 * La carte du contact (compte TimeCool) garde ce qui s'est passé : son choix, puis la suite donnée par l'organisateur.
 * Sur un autre appareil, il ne revoit pas les boutons. À appeler DANS une transaction.
 */
function propositionMarquerCarte(array $rdv, array $champs): void
{
    if ($rdv['invite_compte_id'] === null) {
        return;
    }
    $organisateur = Db::un('SELECT reference FROM comptes WHERE id = ?', [(int) $rdv['organisateur_id']]);
    $conv = $organisateur === null ? null : Db::un(
        'SELECT contenu FROM elements WHERE compte_id = ? AND type = "conversation" AND uid = ?',
        [$rdv['invite_compte_id'], $organisateur['reference']]
    );
    $c = $conv === null ? null : json_decode((string) $conv['contenu'], true);
    if (!is_array($c) || !is_array($c['thread'] ?? null)) {
        return;
    }
    foreach ($c['thread'] as $i => $ligne) {
        if (($ligne['genre'] ?? null) === 'proposition_creneaux' && (int) ($ligne['rdv'] ?? 0) === (int) $rdv['id']) {
            $c['thread'][$i] = array_merge($ligne, $champs);
        }
    }
    elementsPoser([['compte_id' => (int) $rdv['invite_compte_id'], 'type' => 'conversation', 'uid' => $organisateur['reference'], 'contenu' => $c]]);
}

/** Le libellé d'un créneau (« mardi 4 novembre à 10h »), sinon sa date et son heure. */
function propositionLibelle(array $cr): string
{
    $l = trim((string) ($cr['libelle'] ?? ''));
    return $l !== '' ? $l : date('d/m/Y à H\hi', strtotime((string) $cr['debut']));
}

/**
 * Le message qui dit au contact la suite donnée par l'organisateur (décision du chef, 03/11), ou null : une nouvelle
 * proposition suit (autres), ou le rendez-vous a disparu de l'agenda (ferme).
 */
function propositionMessageSuite(array $rdv, string $decision): ?string
{
    if ($decision === 'place') {
        $cr = Db::un('SELECT libelle, debut FROM rdv_creneaux WHERE rdv_id = ? AND retenu = 1', [$rdv['id']]);
        return $cr === null ? null : 'Rendez-vous déplacé : ' . propositionLibelle($cr) . '.';
    }
    if ($decision === 'laisse') {
        $avant = trim((string) ($rdv['avant'] ?? ''));
        return $avant !== '' ? 'Finalement, le rendez-vous du ' . $avant . ' reste en place.' : 'Finalement, le rendez-vous reste en place.';
    }
    return null;
}

/**
 * Où en est une proposition de Charly, vue depuis son lien déjà utilisé ou fermé : noté (en attente de l'organisateur),
 * déplacé, refus noté, ou le rendez-vous reste en place. null : rien à dire, le lien n'est plus valable.
 */
function propositionSuiteLien(array $rdv, array $lien): ?array
{
    if ($rdv['statut'] === 'annule') {
        return ['etat' => 'en_place'];
    }
    if ($lien['statut'] === 'choisi') {
        $cr = Db::un('SELECT libelle, debut FROM rdv_creneaux WHERE rdv_id = ? AND retenu = 1', [$rdv['id']]);
        if ($cr === null) {
            return null;
        }
        if ($rdv['traite_le'] === null) {
            return ['etat' => 'note', 'choix' => propositionLibelle($cr)];
        }
        return $rdv['statut'] === 'choisi' ? ['etat' => 'deplace', 'choix' => propositionLibelle($cr)] : null;
    }
    if ($lien['statut'] === 'refuse' && $rdv['traite_le'] === null) {
        $libres = Db::un('SELECT COUNT(*) AS n FROM rdv_creneaux WHERE rdv_id = ? AND retenu <> 2', [$rdv['id']]);
        return ['etat' => (int) $libres['n'] === 0 ? 'tous_pris' : 'refus_note'];
    }
    // Reproposé (une nouvelle proposition de Charly remplace le même rendez-vous) : la page le dit (chef, 03/11).
    if ($rdv['traite_le'] !== null && $rdv['statut'] === 'expire' && $rdv['remplace_uid'] !== null && Db::un(
        'SELECT id FROM rdv WHERE organisateur_id = ? AND origine = "charly" AND remplace_uid = ? AND id > ? LIMIT 1',
        [$rdv['organisateur_id'], $rdv['remplace_uid'], $rdv['id']]
    ) !== null) {
        return ['etat' => 'autres'];
    }
    return null;
}

/**
 * Les heures de debut possibles d une personne un jour donne (0 = dimanche),
 * d apres ses disponibilites pour les categories voulues. Rien de regle :
 * aucune heure. Ce qui est a l ecran est ce qui s applique.
 */
function heuresPermisesDuJour(array $dispo, array $categories, int $jsem): array
{
    $plages = dispoPlagesDuJour($dispo, $categories, $jsem === 0 ? 7 : $jsem);
    $heures = [];
    foreach ($plages as [$pd, $pf]) {
        for ($m = (int) ceil($pd / 60) * 60; $m + 60 <= $pf; $m += 60) {
            $heures[] = (int) ($m / 60);
        }
    }
    $heures = array_values(array_unique($heures));
    sort($heures);
    return $heures;
}

/** Cette personne est-elle libre sur ces heures pleines : permises par ses disponibilites, et rien dans son agenda ? */
function personneDisponible(array $occupes, array $permises, string $jour, int $heure, int $duree): bool
{
    for ($k = 0; $k < $duree; $k++) {
        if (!in_array($heure + $k, $permises, true)) {
            return false;
        }
    }
    return creneauEstLibre($occupes, $jour, $heure * 60, ($heure + $duree) * 60);
}

/**
 * Mission 204 (Charles, 18/12) : les categories de ses invites dans le carnet de l organisateur, pour un rendez-vous a
 * plusieurs. Toutes les fiches de chaque invite comptent (fichesDe). Les categories ouvrantes de tous les invites classes
 * sont reunies ; « personnel » (peut deranger pendant le temps libre) n est garde que si TOUS les invites classes le portent.
 * Aucun invite classe : [].
 */
function categoriesOrganisateurGroupe(int $organisateurId, array $invites): array
{
    $ouvrantes = [];
    $tousAutorises = true;
    foreach ($invites as $inv) {
        $cats = [];
        foreach (fichesDe($organisateurId, is_array($inv['compte'] ?? null) ? $inv['compte'] : []) as $c) {
            foreach (is_array($c['categories'] ?? null) ? $c['categories'] : [] as $cat) {
                if (is_string($cat)) {
                    $cats[$cat] = true;
                }
            }
        }
        $o = array_values(array_intersect(array_keys($cats), categoriesToutesPourRdv()));
        if ($o === []) {
            continue;
        }
        foreach ($o as $cat) {
            $ouvrantes[$cat] = true;
        }
        if (!isset($cats['personnel'])) {
            $tousAutorises = false;
        }
    }
    $liste = array_keys($ouvrantes);
    if ($liste !== [] && $tousAutorises) {
        $liste[] = 'personnel';
    }
    return $liste;
}

/** Mission 204 : l organisateur a-t-il regle au moins une plage, un jour de la semaine, pour l une de ces categories ? */
function organisateurAPlages(array $dispo, array $categories): bool
{
    foreach ($categories as $cat) {
        if ($cat === 'personnel') {
            continue;
        }
        for ($j = 1; $j <= 7; $j++) {
            if (plagesDeCategorie($dispo, (string) $cat, $j) !== []) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Mission 204 : les heures de debut possibles de l organisateur un jour donne (0 = dimanche). Avec des plages pour les
 * categories de ses invites : ces plages, jusqu a leur fin (« Ma famille » 19h-21h donne 19h et 20h), sans son temps
 * libre. Sinon : de 8h a 20h comme avant, sans son temps libre protege (sauf « personnel » dans $categories).
 */
function heuresOrganisateurDuJour(array $dispo, array $categories, bool $avecPlages, int $jsem): array
{
    if ($avecPlages) {
        return heuresPermisesDuJour($dispo, $categories, $jsem);
    }
    $plages = [[8 * 60, 20 * 60]];
    if (!in_array('personnel', $categories, true)) {
        $plages = retirerPlages($plages, plagesDeCategorie($dispo, 'personnel', $jsem === 0 ? 7 : $jsem));
    }
    $heures = [];
    foreach ($plages as [$pd, $pf]) {
        for ($m = (int) ceil($pd / 60) * 60; $m + 60 <= $pf; $m += 60) {
            $heures[] = (int) ($m / 60);
        }
    }
    return array_values(array_unique($heures));
}

/**
 * Les creneaux ou le plus de monde est libre, pour un rendez-vous a plusieurs.
 *
 * Mission 204 : jamais dans le temps libre protege de l organisateur ; ses invites classes, dans les plages de LEUR
 * categorie chez lui (voir heuresOrganisateurDuJour). $mesPlages = false : une heure dite par lui-meme (mission 194).
 *
 * L agenda de l organisateur doit etre libre. Chaque invite est libre ou non :
 * seul ce booleen sort, jamais le contenu de son agenda. Un creneau par jour,
 * sur quatorze jours ; d abord ceux ou tout le monde est libre, puis ceux ou
 * il manque le moins de monde. Un creneau ou personne n est libre est ecarte.
 *
 * $invites : [ [ 'id' => int, 'prenom' => string, 'categories' => string[] ], ... ]
 */
function creneauxCommuns(int $organisateurId, array $invites, int $duree, int $combien = 3, ?string $depuis = null, ?string $jusqua = null, int $parJour = 1, int $des = 8, bool $mesPlages = true): array
{
    // Mission 110 : « après le boulot » : pas avant 18h ($des, de 8 à 19).
    $des = max(8, min(19, $des));
    $occOrg = rdvOccupation($organisateurId);
    // Mission 204 : les heures de l'organisateur (ses plages pour la catégorie de ses invités, jamais son temps libre).
    $dispoOrg = $mesPlages ? dispoDuCompte($organisateurId) : [];
    $catsOrg = $mesPlages ? categoriesOrganisateurGroupe($organisateurId, $invites) : [];
    $avecPlages = $catsOrg !== [] && organisateurAPlages($dispoOrg, $catsOrg);
    // Ses plages font la fenêtre, jusqu'à leur fin (23h au plus) ; sans elles, de 8h à 20h comme avant.
    $debutMin = $avecPlages ? ($des > 8 ? $des : 0) : $des;
    $finMax = $avecPlages ? 23 : 20;
    $occupes = [];
    $dispos = [];
    foreach ($invites as $inv) {
        $occupes[$inv['id']] = rdvOccupation((int) $inv['id']);
        $dispos[$inv['id']] = dispoDuCompte((int) $inv['id']);
    }
    $jours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    $mois = ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
             'août', 'septembre', 'octobre', 'novembre', 'décembre'];

    // Mission 46 : une période (depuis, jusqua) et plusieurs créneaux par jour, à la demande ; sans eux, comme avant
    // (de demain à J+14, le meilleur de chaque jour). Aujourd'hui, jamais une heure déjà passée.
    $listeJours = [];
    if ($depuis === null && $jusqua === null) {
        for ($j = 1; $j <= 14; $j++) {
            $listeJours[] = date('Y-m-d', strtotime("+$j day"));
        }
    } else {
        $d = $depuis ?? date('Y-m-d', strtotime('+1 day'));
        $f = $jusqua ?? date('Y-m-d', strtotime('+13 day', strtotime($d)));
        for ($t = strtotime($d), $n = 0; date('Y-m-d', $t) <= $f && $n < 31; $t = strtotime('+1 day', $t), $n++) {
            $listeJours[] = date('Y-m-d', $t);
        }
    }
    // L'heure de Paris, pas celle du serveur (UTC) : à 10h à Paris, 10h est passé.
    $maintenant = new DateTime('now', new DateTimeZone('Europe/Paris'));
    $aujourdhui = $maintenant->format('Y-m-d');
    $heureActuelle = (int) $maintenant->format('G');
    $candidats = [];
    foreach ($listeJours as $date) {
        $t = strtotime($date);
        $jsem = (int) date('w', $t);
        $permises = [];
        foreach ($invites as $inv) {
            $permises[$inv['id']] = heuresPermisesDuJour($dispos[$inv['id']], $inv['categories'], $jsem);
        }
        $heuresOrg = $mesPlages ? heuresOrganisateurDuJour($dispoOrg, $catsOrg, $avecPlages, $jsem) : null;
        $duJour = [];
        for ($h = $debutMin; $h + $duree <= $finMax; $h++) {
            if ($date === $aujourdhui && $h <= $heureActuelle) {
                continue;
            }
            if ($heuresOrg !== null) {
                for ($k = 0; $k < $duree; $k++) {
                    if (!in_array($h + $k, $heuresOrg, true)) {
                        continue 2;
                    }
                }
            }
            if (!creneauEstLibre($occOrg, $date, $h * 60, ($h + $duree) * 60)) {
                continue;
            }
            $manquants = [];
            foreach ($invites as $inv) {
                if (!personneDisponible($occupes[$inv['id']], $permises[$inv['id']], $date, $h, $duree)) {
                    $manquants[] = $inv['prenom'];
                }
            }
            if (count($manquants) >= count($invites)) {
                continue;
            }
            $duJour[] = [
                'date'      => $date,
                'heure'     => $h,
                'minute'    => 0,
                'duree'     => $duree,
                'libelle'   => $jours[$jsem] . ' ' . (int) date('j', $t) . ' ' . $mois[(int) date('n', $t)],
                'manquants' => $manquants,
            ];
        }
        // Le meilleur du jour d'abord (le moins de personnes manquantes, puis le plus tôt), un seul sauf demande.
        usort($duJour, static fn(array $a, array $b): int => (count($a['manquants']) <=> count($b['manquants'])) ?: ($a['heure'] <=> $b['heure']));
        foreach (array_slice($duJour, 0, max(1, $parJour)) as $c) {
            $candidats[] = $c;
        }
    }
    usort($candidats, static fn(array $a, array $b): int => (count($a['manquants']) <=> count($b['manquants'])) ?: (strcmp($a['date'], $b['date']) ?: ($a['heure'] <=> $b['heure'])));
    return array_slice($candidats, 0, $combien);
}

/**
 * Les invites d un rendez-vous a plusieurs : ceux dont l agenda peut etre
 * consulte sans attendre : le titulaire a decoche « Toujours attendre ma
 * validation », l organisateur est dans son carnet et n est pas bloque. Les
 * autres vont dans $sansAcces, sans dire pourquoi : un contact bloque, un
 * inconnu ou une validation exigee ne doivent pas se distinguer.
 */
function invitesRdvGroupe(array $moi, mixed $references, array &$sansAcces, ?array &$sansAccesRefs = null): array
{
    // Les références des personnes sans accès, dans le même ordre (deux contacts du même prénom ne se confondent plus).
    $sansAccesRefs = [];
    // Mission 165 (Charles, 06/12) : un rendez-vous à plusieurs réunit jusqu'à 30 personnes (comme les convocations), pour
    // /rdv/groupe/proposer comme pour /rdv/groupe/confirmer. Les règles d'accès ne changent pas (invités sans accès : $sansAcces).
    if (!is_array($references) || $references === [] || count($references) > 30) {
        Rep::erreur(400, 'participants_invalides', 'Indiquez de 1 a 30 personnes.');
    }
    $invites = [];
    $vus = [(int) $moi['id'] => true];
    foreach ($references as $ref) {
        if (!is_string($ref)) {
            continue;
        }
        $c = compteParReference($ref);
        if ($c === null || isset($vus[(int) $c['id']])) {
            continue;
        }
        $vus[(int) $c['id']] = true;
        $categories = categoriesPourRdvAutomatique((int) $c['id'], $moi);
        if ($categories === []) {
            $sansAcces[] = texteSur((string) $c['prenom']);
            $sansAccesRefs[] = (string) $c['reference'];
            continue;
        }
        $invites[] = [
            'id'         => (int) $c['id'],
            'compte'     => $c,
            'prenom'     => texteSur((string) $c['prenom']),
            'nom'        => texteSur((string) $c['nom']),
            'categories' => $categories,
        ];
    }
    return $invites;
}

/**
 * Les plages de disponibilite d un titulaire pour un jour (1 = lundi ...
 * 7 = dimanche), en minutes, pour les categories donnees.
 *
 * $dispo : { categorie : [ { jours:[1..7], debut:"HH:MM", fin:"HH:MM" } ] }.
 * Aucune plage reglee = aucune plage : rien n est reservable. Il n y a plus
 * d horaires par defaut caches cote serveur ; l application ouvre elle-meme
 * deux plages quand le titulaire decoche la validation.
 *
 * « Mon temps libre » (personnel) est a l envers : ses plages sont du temps
 * PROTEGE. Elles sont RETIREES des heures permises, meme si elles recouvrent
 * une plage travail, sante, famille... — le temps libre gagne toujours. Seule
 * exception : un contact dont la fiche porte « personnel » (liste $categories)
 * peut deranger pendant ce temps-la.
 */
function dispoPlagesDuJour(array $dispo, array $categories, int $jourIso): array
{
    $plages = [];
    foreach ($categories as $cat) {
        if ($cat === 'personnel') {
            continue;
        }
        foreach (plagesDeCategorie($dispo, (string) $cat, $jourIso) as $p) {
            $plages[] = $p;
        }
    }
    if (!in_array('personnel', $categories, true)) {
        $plages = retirerPlages($plages, plagesDeCategorie($dispo, 'personnel', $jourIso));
    }
    return $plages;
}

/** Les plages d UNE categorie pour un jour ISO, en minutes. Les plages mal formees sont ecartees. */
function plagesDeCategorie(array $dispo, string $cat, int $jourIso): array
{
    $liste = $dispo[$cat] ?? null;
    if (!is_array($liste)) {
        return [];
    }
    $plages = [];
    foreach ($liste as $p) {
        if (!is_array($p) || !is_array($p['jours'] ?? null)
            || !preg_match('/^(\d{1,2}):(\d{2})$/', (string) ($p['debut'] ?? ''), $d)
            || !preg_match('/^(\d{1,2}):(\d{2})$/', (string) ($p['fin'] ?? ''), $f)) {
            continue;
        }
        if (!in_array($jourIso, array_map('intval', $p['jours']), true)) {
            continue;
        }
        $debut = (int) $d[1] * 60 + (int) $d[2];
        $fin = (int) $f[1] * 60 + (int) $f[2];
        if ($fin > $debut) {
            $plages[] = [$debut, $fin];
        }
    }
    return $plages;
}

/** Retire de $plages tout ce que recouvrent les plages $interdites (13h-20h retire de 9h-19h : 9h-13h reste). */
function retirerPlages(array $plages, array $interdites): array
{
    foreach ($interdites as [$ia, $ib]) {
        $reste = [];
        foreach ($plages as [$a, $b]) {
            if ($ib <= $a || $ia >= $b) {
                $reste[] = [$a, $b];
                continue;
            }
            if ($ia > $a) {
                $reste[] = [$a, $ia];
            }
            if ($ib < $b) {
                $reste[] = [$ib, $b];
            }
        }
        $plages = $reste;
    }
    return $plages;
}

/**
 * Le creneau tombe-t-il dans le temps libre PROTEGE du titulaire ?
 * Faux pour un contact autorise (« personnel » dans $categories). A utiliser a
 * la confirmation : un creneau propose, puis temps libre ajoute entre-temps.
 */
function creneauDansTempsProtege(int $titulaireId, array $categories, string $debutSql, string $finSql): bool
{
    if (in_array('personnel', $categories, true)) {
        return false;
    }
    $d = strtotime($debutSql);
    $f = strtotime($finSql);
    $debut = (int) date('G', $d) * 60 + (int) date('i', $d);
    $fin = (int) date('G', $f) * 60 + (int) date('i', $f);
    if ($fin <= $debut) {
        $fin = 1440;
    }
    foreach (plagesDeCategorie(dispoDuCompte($titulaireId), 'personnel', (int) date('N', $d)) as [$a, $b]) {
        if ($debut < $b && $fin > $a) {
            return true;
        }
    }
    return false;
}

/** Les disponibilites du titulaire, telles que son application les a synchronisees. */
function dispoDuCompte(int $compteId): array
{
    $l = Db::un(
        'SELECT contenu FROM elements
          WHERE compte_id = ? AND type = "reglage" AND uid = "timecool_disponibilites" AND supprime = 0',
        [$compteId]
    );
    if (!$l) {
        return [];
    }
    $c = json_decode((string) $l['contenu'], true);
    $v = is_array($c) ? json_decode((string) ($c['v'] ?? ''), true) : null;
    return is_array($v) ? $v : [];
}

/**
 * Créneaux libres dans l'agenda du titulaire — le SIEN, pas celui du
 * demandeur, ce qui était toute l'erreur de la version précédente.
 *
 * Un créneau d'une heure par jour, dans les plages ouvertes du titulaire,
 * sur quinze jours. Aucune plage ouverte, aucun créneau.
 */
function creneauxLibres(int $titulaireId, int $combien = 3, array $categories = []): array
{
    $occupes = rdvOccupation($titulaireId);
    $dispo = $categories === [] ? [] : dispoDuCompte($titulaireId);

    $jours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    $mois = ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
             'août', 'septembre', 'octobre', 'novembre', 'décembre'];

    $sortie = [];
    for ($j = 1; $j <= 15 && count($sortie) < $combien; $j++) {
        $t = strtotime("+$j day");
        $jsem = (int) date('w', $t);
        $plages = dispoPlagesDuJour($dispo, $categories, $jsem === 0 ? 7 : $jsem);
        // Rien de regle : aucune heure, donc aucun creneau ce jour-la.
        $heures = [];
        foreach ($plages as [$pd, $pf]) {
            for ($m = (int) ceil($pd / 60) * 60; $m + 60 <= $pf; $m += 60) {
                $heures[$m / 60] = (int) ($m / 60);
            }
        }
        sort($heures);
        $date = date('Y-m-d', $t);
        foreach ($heures as $h) {
            $debut = $h * 60;
            $fin = $debut + 60;
            if (!creneauEstLibre($occupes, $date, $debut, $fin)) {
                continue;
            }
            $sortie[] = [
                'date'    => $date,
                'heure'   => $h,
                'minute'  => 0,
                'libelle' => $jours[$jsem] . ' ' . (int) date('j', $t) . ' ' . $mois[(int) date('n', $t)],
            ];
            break;   // un seul créneau par jour, plus lisible
        }
    }
    return $sortie;
}

/**
 * Mission 91 (Charles, 15/11) : parmi des créneaux proposés à un contact qui a TimeCool, ceux qui sont libres chez lui aussi.
 * Seul un oui ou un non par créneau sort d'ici, jamais son agenda. Libre : rien dans son agenda à ce moment, et, si sa fiche de
 * l'utilisateur est classée, dans les plages ouvertes à ces catégories ; sinon hors de son temps libre protégé. Un contact
 * qui a bloqué l'utilisateur n'est pas consulté : tous les créneaux reviennent, comme pour quelqu'un de libre, et rien
 * ne trahit le blocage. Un compte clos, ou soi-même : rien n'est consulté non plus.
 * $creneaux : [ ['debut' => 'Y-m-d H:i:s', 'fin' => ...], ... ] ; rend les indices gardés, dans l'ordre.
 */
function creneauxLibresPourContact(array $moi, array $cible, array $creneaux): array
{
    $tous = array_keys($creneaux);
    if ((int) $cible['id'] === (int) $moi['id'] || ($cible['cloture_le'] ?? null) !== null || demandeurBloque((int) $cible['id'], $moi)) {
        return $tous;
    }
    $categories = categoriesPourPrendreRdv((int) $cible['id'], $moi);
    $occupes = rdvOccupation((int) $cible['id']);
    $dispo = $categories === [] ? [] : dispoDuCompte((int) $cible['id']);
    $garde = [];
    foreach ($creneaux as $i => $cr) {
        $d = strtotime((string) ($cr['debut'] ?? ''));
        $f = strtotime((string) ($cr['fin'] ?? ''));
        if ($d === false || $f === false || $f <= $d || date('Y-m-d', $d) !== date('Y-m-d', $f - 1)) {
            continue;
        }
        $jour = date('Y-m-d', $d);
        $debut = (int) date('G', $d) * 60 + (int) date('i', $d);
        $fin = (int) date('G', $f) * 60 + (int) date('i', $f);
        if ($fin <= $debut) {
            $fin = 1440;
        }
        if (!creneauEstLibre($occupes, $jour, $debut, $fin)) {
            continue;
        }
        if ($categories !== []) {
            $dedans = false;
            foreach (dispoPlagesDuJour($dispo, $categories, (int) date('N', $d)) as [$pa, $pb]) {
                if ($debut >= $pa && $fin <= $pb) {
                    $dedans = true;
                    break;
                }
            }
            if (!$dedans) {
                continue;
            }
        } elseif (creneauDansTempsProtege((int) $cible['id'], [], date('Y-m-d H:i:s', $d), date('Y-m-d H:i:s', $f))) {
            continue;
        }
        $garde[] = $i;
    }
    return $garde;
}

/**
 * Le message envoyé quand l'agenda du destinataire ne peut pas être
 * consulté — plein, pas encore configuré, ou accès non accordé.
 *
 * Écrit à la première personne : c'est un message DU demandeur, pas une
 * notification du système. Un ton sec ferait passer une demande banale
 * pour un reproche.
 */
function messageDemandeRdv(array $de, array $vers, ?string $type = null, ?string $souhait = null): string
{
    $mot = motTypeRdv($type);
    // Mission 122 : le moment souhaité, dit dans la phrase (« J'aimerais demain (jeudi 19 novembre). »).
    return "Salut " . $vers['prenom'] . " 👋 Je voudrais prendre rendez-vous avec toi "
        . "sur TimeCool" . ($mot !== '' ? ', ' . $mot : '') . "."
        . ($souhait !== null && $souhait !== '' ? ' ' . $souhait : '')
        . " Tu me proposes un créneau ? Merci !";
}

/**
 * La reponse au demandeur quand sa demande passe par la messagerie : la
 * meme, mot pour mot, que l agenda soit plein, pas configure, que la
 * personne soit inconnue, non classee ou bloquee. Rien n y dit pourquoi.
 */
function reponseDemandeEnMessagerie(array $cible, int $rdvId, bool $reprise): array
{
    return [
    'mode'    => 'messagerie',
    'rdv'     => $rdvId,
    // Mission 122 : la demande attendait déjà ; rien n'est reparti (Charly ne dit pas « J'ai dit à … »).
    'reprise' => $reprise,
    // Au deuxième clic rien n'est reparti : le dire, plutôt
    // que d'annoncer un envoi qui n'a pas eu lieu.
    'message' => $reprise
        ? $cible['prenom'] . " n'a pas encore configuré son agenda TimeCool. "
            . "En attendant tu peux consulter ta messagerie pour confirmer que "
            . "nous lui avons envoyé un message pour le tenir informé."
        : 'Son agenda est complet ou pas encore configuré. Ta demande de '
            . 'rendez-vous est partie dans la messagerie de ' . $cible['prenom']
            . ', et tu peux la retrouver dans ta messagerie.',
    ];
}

/** Le type d'un rendez-vous, ou null s'il n'est pas l'un des trois connus (téléphone, en personne, visio). */
function typeRdvValide(mixed $v): ?string
{
    return is_string($v) && in_array($v, ['telephone', 'physique', 'visio'], true) ? $v : null;
}

/** « par téléphone », « en personne », « en visio » ; vide quand le type est inconnu. */
function motTypeRdv(?string $type): string
{
    return match ($type) {
        'telephone' => 'par téléphone',
        'physique'  => 'en personne',
        'visio'     => 'en visio',
        default     => '',
    };
}

/**
 * Mission 149 (Charles, 30/11) : un lien visio (Meet, Zoom, Teams, WhatsApp…) accepté seulement s'il est une adresse https
 * ordinaire : un nom de site, rien d'exécutable (ni javascript:, ni data:), ni espace, ni guillemet, ni chevron, ni
 * identifiant dans l'adresse. Le lien nettoyé, ou null. La page applique la même règle (tcLienVisioValide).
 */
function lienVisioValide(mixed $v): ?string
{
    if (!is_string($v)) {
        return null;
    }
    // Examen : comme la page. Seuls les blancs ordinaires autour sont retirés (un NUL reste, donc refusé) ; espace insécable et
    // séparateurs de ligne Unicode refusés (/u : un texte qui n'est pas de l'UTF-8 valide est refusé aussi) ; port vide refusé.
    $v = trim($v, " \t\n\r\v");
    if ($v === '' || strlen($v) > 500 || preg_match('/[\s"\'<>`\\\\\x00-\x1F\x7F\x{00A0}\x{2028}\x{2029}]/u', $v) !== 0
        || !preg_match('#^https://[^/?\#]+(?:[/?\#].*)?$#i', $v) || preg_match('#^https://[^/?\#]*:(?:[/?\#]|$)#', $v)) {
        return null;
    }
    $p = parse_url($v);
    if (!is_array($p) || strtolower((string) ($p['scheme'] ?? '')) !== 'https' || isset($p['user']) || isset($p['pass'])
        || !preg_match('/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i', (string) ($p['host'] ?? ''))) {
        return null;
    }
    return $v;
}

/** Mission 149 : le lien visio habituel de ce compte (son réglage tc_lien_visio), s'il est valide ; sinon null. */
function lienVisioDuCompte(int $compteId): ?string
{
    $l = Db::un(
        "SELECT contenu FROM elements WHERE compte_id = ? AND type = 'reglage' AND uid = 'tc_lien_visio' AND supprime = 0",
        [$compteId]
    );
    if ($l === null) {
        return null;
    }
    $c = json_decode((string) $l['contenu'], true);
    return lienVisioValide(is_array($c) ? ($c['v'] ?? null) : null);
}

/**
 * Mission 149 : ce qu'un rendez-vous en visio confirmé porte en plus dans l'agenda de chacun. Le lien du titulaire (celui
 * qui reçoit) chez les deux ; sans lien, chez le titulaire seulement, la marque visioSansLien (la page lui propose une
 * fois d'ajouter le sien). Rien pour un rendez-vous par téléphone ou en personne.
 */
function visioDuRdv(?string $typeRdv, ?string $lien, bool $titulaire): array
{
    if ($typeRdv !== 'visio') {
        return [];
    }
    if ($lien !== null) {
        return ['visio' => $lien];
    }
    return $titulaire ? ['visioSansLien' => true] : [];
}

/** Le mot du type précédé d'une espace, pour « Rendez-vous confirmé par téléphone : … ». */
function motTypeMessage(?string $type): string
{
    $m = motTypeRdv($type);
    return $m === '' ? '' : ' ' . $m;
}

/**
 * Qui demande ? Les coordonnees que le demandeur a donnees a son inscription,
 * jointes a sa demande chez le TITULAIRE seulement (comme un appel entrant :
 * il vient vers lui). Null quand le demandeur est deja dans le carnet du
 * titulaire : la carte n a alors rien a apprendre.
 */
function identiteDemandeur(int $titulaireId, array $demandeur): ?array
{
    if (ficheContactDe($titulaireId, $demandeur) !== null) {
        return null;
    }
    return [
        'prenom'    => texteSur((string) $demandeur['prenom']),
        'nom'       => texteSur((string) $demandeur['nom']),
        'telephone' => (string) $demandeur['telephone'],
        'email'     => (string) $demandeur['email'],
        'cree_le'   => date('c', (int) strtotime((string) ($demandeur['cree_le'] ?? 'now'))),
    ];
}

/**
 * Cree la fiche de cette personne dans le carnet du titulaire : ses
 * coordonnees, sa reference de compte, aucune categorie (elle reste donc en
 * messagerie tant que le titulaire ne l a pas classee). Rend l identifiant.
 */
function creerFicheContact(array $titulaire, array $personne): string
{
    $id = 'contact_' . bin2hex(random_bytes(6));
    elementsPoser([[
        'compte_id' => (int) $titulaire['id'], 'type' => 'contact', 'uid' => $id,
        'contenu'   => [
            'id'              => $id,
            'name'            => texteSur(trim($personne['prenom'] . ' ' . $personne['nom'])),
            'phone'           => (string) $personne['telephone'],
            'email'           => (string) $personne['email'],
            'referenceCompte' => (string) $personne['reference'],
            'isTimeCool'      => true,
            'createdAt'       => date('c'),
        ],
    ]]);
    return $id;
}

/**
 * Dépose un message dans les deux messageries, celle de l'expéditeur et
 * celle du destinataire.
 *
 * Une conversation par correspondant : l'identifiant de l'élément est
 * la référence de l'autre compte. Chacun voit donc le même échange,
 * rangé sous le nom de l'autre.
 */
/**
 * Un message dans la messagerie d'un seul compte.
 *
 * messagePoser() ecrit des deux cotes et reclame deux comptes. Ici
 * l'interlocuteur n'en a pas : il a repondu depuis un lien, sans rien
 * installer. Le fil existe donc chez l'organisateur seulement.
 *
 * @param array  $compte      Le destinataire du message.
 * @param string $uid         Identifiant stable du fil.
 * @param string $nomAutre    Nom affiche en tete du fil.
 */
function conversationPoser(array $compte, string $uid, string $nomAutre, string $texte): void
{
    $maintenant = date('c');
    $existant = Db::un(
        'SELECT contenu FROM elements
          WHERE compte_id = ? AND type = "conversation" AND uid = ?',
        [$compte['id'], $uid]
    );
    $conv = $existant ? json_decode((string) $existant['contenu'], true) : null;
    if (!is_array($conv)) {
        $conv = ['reference' => $uid, 'with' => $nomAutre, 'thread' => []];
    }
    $conv['thread'][] = ['from' => 'them', 'texte' => $texte, 'le' => $maintenant];
    if (count($conv['thread']) > 200) {
        $conv['thread'] = array_slice($conv['thread'], -200);
    }
    $conv['maj'] = $maintenant;

    elementsPoser([[
        'compte_id' => (int) $compte['id'],
        'type'      => 'conversation',
        'uid'       => $uid,
        'contenu'   => $conv,
    ]]);
}


/**
 * Traduit un texte, ou rend null si ce n'est pas possible.
 *
 * Rendre null n'est jamais une erreur : l'appelant envoie alors le
 * texte d'origine. Un message qui arrive dans la mauvaise langue vaut
 * mieux qu'un message qui n'arrive pas.
 *
 * La cle est celle de l'expediteur : c'est lui qui declenche l'envoi,
 * et c'est son compte qui en porte le cout.
 *
 * @param string $deLangue    Langue dans laquelle l'expediteur a ecrit.
 * @param string $versLangue  Langue dans laquelle le destinataire lit.
 * @param int    $compteIdCle Compte dont on emprunte la cle Google.
 */
function traduire(string $texte, string $deLangue, string $versLangue, int $compteIdCle): ?string
{
    $texte = trim($texte);
    // Au-dela, ce n'est plus un message mais un document : on laisse
    // passer sans traduire plutot que de faire attendre l'expediteur.
    if ($texte === '' || mb_strlen($texte) > 5000) {
        return null;
    }

    $ligne = Db::un(
        'SELECT valeur_chiffree FROM cles_api WHERE compte_id = ? AND service = ?',
        [$compteIdCle, 'google_translate']
    );
    if ($ligne === null) {
        return null;
    }

    try {
        $cle = Coffre::dechiffrer($ligne['valeur_chiffree']);
    } catch (Throwable $e) {
        error_log('traduction : cle illisible pour le compte ' . $compteIdCle);
        return null;
    }
    if (!is_string($cle) || $cle === '') {
        return null;
    }

    $ch = curl_init('https://translation.googleapis.com/language/translate/v2');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        // Trois secondes au maximum : passe ce delai, l'expediteur a
        // deja trop attendu pour un confort qui n'est pas vital.
        CURLOPT_TIMEOUT        => 3,
        CURLOPT_CONNECTTIMEOUT => 2,
        // Meme forme que l'appel deja utilise par la page pour son
        // interface : cle dans l'en-tete, langue de depart annoncee.
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'X-Goog-Api-Key: ' . $cle,
        ],
        CURLOPT_POSTFIELDS     => json_encode([
            'q'      => $texte,
            'source' => $deLangue,
            'target' => $versLangue,
            'format' => 'text',
        ]),
    ]);
    $reponse = curl_exec($ch);
    $codeHttp = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $souci = curl_error($ch);
    curl_close($ch);

    if ($reponse === false || $codeHttp !== 200) {
        error_log('traduction refusee (' . $codeHttp . ') ' . $souci);
        return null;
    }

    $d = json_decode((string) $reponse, true);
    $traduit = $d['data']['translations'][0]['translatedText'] ?? null;
    if (!is_string($traduit) || trim($traduit) === '') {
        return null;
    }

    // Google rend des entites HTML meme en mode texte : sans cela, une
    // apostrophe reviendrait ecrite &#39; dans la messagerie.
    return html_entity_decode($traduit, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}


/**
 * Envoie les rappels par email arrives a echeance.
 *
 * Appelee chaque minute par une tache planifiee. Elle ne rend jamais
 * d'erreur a l'appelant : un compte dont l'email rebondit ne doit pas
 * empecher les suivants d'etre servis.
 *
 * @return array Ce qui a ete fait, pour le journal de la tache.
 */
function rappelsEnvoyer(): array
{
    // La trace des envois vit a part. Dans elements, elle redescendrait
    // sur tous les appareils a la synchronisation suivante, pour une
    // information qui ne les concerne pas.
    Db::req(
        'CREATE TABLE IF NOT EXISTS rappels_envoyes (
             compte_id BIGINT UNSIGNED NOT NULL,
             uid       VARCHAR(190)    NOT NULL,
             envoye_le DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
             PRIMARY KEY (compte_id, uid)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );

    $zone = new DateTimeZone('Europe/Paris');
    $maintenant = new DateTime('now', $zone);

    // Deux minutes en arriere : une minute juste laisserait tomber un
    // rappel des que la tache prend une seconde de retard.
    $debutFenetre = (clone $maintenant)->modify('-2 minutes');

    $comptes = Db::tous(
        "SELECT c.id, c.reference, c.email, c.prenom
           FROM elements e
           JOIN comptes c ON c.id = e.compte_id
          WHERE e.type = 'reglage' AND e.uid = 'tc_rappel_email'
            AND e.supprime = 0
            AND JSON_UNQUOTE(JSON_EXTRACT(e.contenu, '$.v')) = '1'
            AND c.cloture_le IS NULL AND c.email <> ''"
    );

    $envoyes = 0;
    $examines = 0;

    foreach ($comptes as $compte) {
        $defaut = rappelDelaiParDefaut((int) $compte['id']);

        // Deux jours suffisent : le plus long rappel propose est « la
        // veille », soit 1440 minutes.
        $rdvs = Db::tous(
            "SELECT uid, contenu FROM elements
              WHERE compte_id = ? AND type = 'rdv' AND supprime = 0
                AND JSON_UNQUOTE(JSON_EXTRACT(contenu, '$.date'))
                    BETWEEN ? AND ?",
            [
                (int) $compte['id'],
                $maintenant->format('Y-m-d'),
                (clone $maintenant)->modify('+2 days')->format('Y-m-d'),
            ]
        );

        foreach ($rdvs as $ligne) {
            $examines++;
            $rdv = json_decode((string) $ligne['contenu'], true);
            if (!is_array($rdv) || empty($rdv['date'])) {
                continue;
            }
            if (!empty($rdv['google']) || strncmp((string) $ligne['uid'], 'gg_', 3) === 0) {
                continue;   // mission 171b : lu dans Google Agenda, Google envoie déjà ses rappels
            }

            $delai = isset($rdv['rappel']) && is_int($rdv['rappel']) ? $rdv['rappel'] : $defaut;
            if ($delai <= 0) {
                continue;   // aucun rappel voulu pour celui-la
            }

            $debut = DateTime::createFromFormat(
                'Y-m-d H:i',
                $rdv['date'] . ' ' . sprintf('%02d:%02d', (int) ($rdv['startH'] ?? 0), (int) ($rdv['startM'] ?? 0)),
                $zone
            );
            if ($debut === false) {
                continue;
            }

            $quand = (clone $debut)->modify('-' . $delai . ' minutes');
            if ($quand < $debutFenetre || $quand > $maintenant) {
                continue;
            }

            // La cle porte le delai : changer d'avis apres un envoi doit
            // pouvoir en declencher un nouveau, a la nouvelle heure.
            $cle = $ligne['uid'] . '@' . $delai;
            try {
                Db::req(
                    'INSERT INTO rappels_envoyes (compte_id, uid) VALUES (?, ?)',
                    [(int) $compte['id'], $cle]
                );
            } catch (PDOException $e) {
                continue;   // deja envoye : la cle primaire a parle
            }

            try {
                rappelEnvoyerUn($compte, $rdv, $debut, $delai);
                $envoyes++;
            } catch (Throwable $e) {
                error_log('rappel non envoye au compte ' . $compte['id'] . ' : ' . $e->getMessage());
            }
        }
    }

    return ['examines' => $examines, 'envoyes' => $envoyes];
}

/** Le delai choisi par ce compte, en minutes. */
function rappelDelaiParDefaut(int $compteId): int
{
    $l = Db::un(
        "SELECT contenu FROM elements
          WHERE compte_id = ? AND type = 'reglage' AND uid = 'tc_rappel_delai'
            AND supprime = 0",
        [$compteId]
    );
    if ($l === null) {
        return 60;
    }
    $d = json_decode((string) $l['contenu'], true);
    $v = is_array($d) ? ($d['v'] ?? null) : null;
    // L'application l'enregistre en texte : « 15 », pas 15.
    $minutes = is_numeric($v) ? (int) $v : 60;
    return in_array($minutes, [0, 5, 10, 30, 60, 120, 1440], true) ? $minutes : 60;
}

/**
 * Mission 85 (Charles, 14/11) : la signature du lien « Ne plus recevoir ces rappels », propre au compte.
 * HMAC avec le poivre du serveur : impossible à deviner, et celle d'un compte ne vaut rien pour un autre.
 * null sans poivre : aucun lien plutôt qu'un lien sans signature.
 */
function rappelStopJeton(string $reference): ?string
{
    $poivre = (string) Conf::get('poivre', '');
    if ($poivre === '' || $reference === '') {
        return null;
    }
    $mac = hash_hmac('sha256', 'rappels-stop|' . $reference, $poivre, true);
    return rtrim(strtr(base64_encode(substr($mac, 0, 18)), '+/', '-_'), '=');
}

/** Mission 85 : l'adresse du lien « Ne plus recevoir ces rappels », ou null. */
function rappelStopLien(string $reference): ?string
{
    $jeton = rappelStopJeton($reference);
    if ($jeton === null) {
        return null;
    }
    $base = rtrim((string) Conf::get('api_publique', 'https://api.timecool.fr'), '/');
    return $base . '/rappels/arreter?c=' . rawurlencode($reference) . '&s=' . $jeton;
}

/**
 * Mission 85 : la page vue après le lien « Ne plus recevoir ces rappels ». Pas du JSON : une personne la lit.
 */
function rappelsStopPage(bool $reussi): never
{
    http_response_code($reussi ? 200 : 400);
    header('Content-Type: text/html; charset=utf-8');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'");
    $titre = $reussi ? 'C’est noté' : 'Ce lien n’est pas valable';
    $message = $reussi
        ? 'Vous ne recevrez plus de rappel par e-mail. Vous pouvez les rallumer dans Paramètres, Notifications, Rappels avant RDV.'
        : 'Pour ne plus recevoir les rappels par e-mail, coupez-les dans Paramètres, Notifications, Rappels avant RDV.';
    echo '<!doctype html><html lang="fr"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<title>TimeCool — ' . $titre . '</title></head>'
        . '<body style="margin:0;font-family:system-ui,sans-serif;background:#f6f7f9;color:#222;'
        . 'display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;box-sizing:border-box">'
        . '<div style="max-width:420px;background:#fff;border-radius:16px;padding:32px 24px;text-align:center;'
        . 'box-shadow:0 2px 12px rgba(0,0,0,.08)">'
        . '<div style="font-size:44px">' . ($reussi ? '✅' : 'ℹ️') . '</div>'
        . '<h1 style="font-size:20px;margin:12px 0">' . $titre . '</h1>'
        . '<p style="font-size:15px;line-height:1.5;color:#555">' . $message . '</p>'
        . '<p style="margin-top:24px"><a href="https://timecool.fr/app/" '
        . 'style="display:inline-block;background:#1a73e8;color:#fff;text-decoration:none;'
        . 'padding:12px 20px;border-radius:10px;font-weight:600">Ouvrir TimeCool</a></p>'
        . '<p style="font-size:13px;color:#888">Vous pouvez aussi simplement fermer cette page.</p>'
        . '</div></body></html>';
    exit;
}

/**
 * Un rappel mis en forme : sujet, texte, HTML et en-têtes. À part de l'envoi pour pouvoir le relire sans serveur
 * d'envoi (mission 85).
 */
function rappelMessage(array $compte, array $rdv, DateTime $debut, int $delai): array
{
    $quand = [
        5 => 'dans 5 minutes', 15 => 'dans 15 minutes', 30 => 'dans 30 minutes',
        60 => 'dans 1 heure', 120 => 'dans 2 heures', 1440 => 'demain',
    ][$delai] ?? 'bientôt';

    $titre = trim((string) ($rdv['title'] ?? 'Rendez-vous'));
    $heure = $debut->format('H\hi');
    $jour = $debut->format('d/m/Y');
    $lieu = trim((string) ($rdv['lieu'] ?? ''));

    $corps = '<p>Bonjour ' . htmlspecialchars((string) $compte['prenom'], ENT_QUOTES, 'UTF-8') . ',</p>'
        . '<p><strong>' . htmlspecialchars($titre, ENT_QUOTES, 'UTF-8') . '</strong>, c\'est ' . $quand . '.</p>'
        . '<p>Le ' . $jour . ' à ' . $heure . '.</p>';
    if ($lieu !== '') {
        $corps .= '<p>📍 ' . htmlspecialchars($lieu, ENT_QUOTES, 'UTF-8') . '</p>';
    }

    $texte = $titre . ', c\'est ' . $quand . '. Le ' . $jour . ' à ' . $heure . '.'
        . ($lieu !== '' ? ' Lieu : ' . $lieu . '.' : '');

    // Mission 149 : un rendez-vous en visio confirmé porte le lien du titulaire ; le rappel le donne, avec un bouton.
    $visio = ($rdv['type'] ?? null) === 'visio' ? lienVisioValide($rdv['visio'] ?? null) : null;
    if ($visio !== null) {
        $corps .= '<p style="margin:18px 0 0;"><a href="' . htmlspecialchars($visio, ENT_QUOTES, 'UTF-8') . '" '
            . 'style="display:inline-block; padding:11px 20px; background:#1a73e8; border-radius:10px; color:#ffffff; '
            . 'font-size:15px; font-weight:600; text-decoration:none;">🎥 Rejoindre la visio</a></p>';
        $texte .= "\n\nRejoindre la visio : " . $visio;
    }

    // Mission 85 : un toucher suffit pour ne plus les recevoir, sans se connecter.
    $entetes = [];
    $lien = rappelStopLien((string) ($compte['reference'] ?? ''));
    if ($lien !== null) {
        $corps .= '<p style="margin:26px 0 0; text-align:center;"><a href="' . htmlspecialchars($lien, ENT_QUOTES, 'UTF-8') . '" '
            . 'style="display:inline-block; padding:10px 18px; border:1px solid #dadce0; border-radius:10px; '
            . 'color:#5f6368; font-size:13px; text-decoration:none;">Ne plus recevoir ces rappels</a></p>';
        $texte .= "\n\nNe plus recevoir ces rappels : " . $lien;
        $entetes[] = 'List-Unsubscribe: <' . $lien . '>';
        $entetes[] = 'List-Unsubscribe-Post: List-Unsubscribe=One-Click';
    }

    return [
        'sujet'   => 'TIMECOOL - RAPPEL : ' . mb_strtoupper($titre, 'UTF-8'),
        'texte'   => $texte,
        'html'    => emailHabille('Rappel de rendez-vous', $corps),
        'entetes' => $entetes,
    ];
}

/** Un rappel, mis en forme et poste. */
function rappelEnvoyerUn(array $compte, array $rdv, DateTime $debut, int $delai): void
{
    $m = rappelMessage($compte, $rdv, $debut, $delai);
    envoyerEmail((string) $compte['email'], $m['sujet'], $m['texte'], $m['html'], $m['entetes']);
}


/**
 * Le message d'absence du titulaire, s'il est en cours aujourd'hui : le reglage tc_absence (synchronise
 * par l'application comme les autres), interrupteur allume, debut <= aujourd'hui <= fin. null sinon.
 */
/*
 * Un INCONNU de l absent (aucune fiche) recoit-il la phrase d urgence (nom et telephone du relais) ?
 * true : comme tout le monde (comportement du 12/10). false : le message part sans la phrase d urgence,
 * reservee aux contacts (recommandation du chef de projet, en attente de Charles). Une seule ligne a changer.
 */
const ABSENCE_RELAIS_AUX_INCONNUS = false;   // Charles, 12/10 : le relais est reserve aux contacts

function absenceDe(int $compteId): ?array
{
    $l = Db::un(
        'SELECT contenu FROM elements
          WHERE compte_id = ? AND type = "reglage" AND uid = "tc_absence" AND supprime = 0',
        [$compteId]
    );
    if (!$l) {
        return null;
    }
    $c = json_decode((string) $l['contenu'], true);
    $v = is_array($c) ? ($c['v'] ?? null) : null;
    $a = is_string($v) ? json_decode($v, true) : (is_array($v) ? $v : null);
    if (!is_array($a) || empty($a['actif']) || !isset($a['debut'], $a['fin'])) {
        return null;
    }
    $debut = (string) $a['debut'];
    $fin = (string) $a['fin'];
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $debut) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $fin)) {
        return null;
    }
    $jour = date('Y-m-d');
    return ($debut <= $jour && $jour <= $fin) ? $a : null;
}

/**
 * Faut-il vouvoyer cette personne ? Meme regle que l'application (tcVouvoiement) : le choix explicite
 * de la fiche, sinon un titre (Dr, Me, M., Mme…), sinon une categorie travail ou sante. Dans le doute, tu.
 */
function vouvoiePour(int $titulaireId, array $personne): bool
{
    foreach (fichesDe($titulaireId, $personne) as $c) {
        if (isset($c['vouvoie']) && is_bool($c['vouvoie'])) {
            return $c['vouvoie'];
        }
        if (preg_match('/^(dr|dr\.|docteur|me|me\.|ma[iî]tre|pr|pr\.|professeur|m\.|mr|monsieur|mme|madame|mlle)\s/iu', trim((string) ($c['name'] ?? '')))) {
            return true;
        }
        $cats = is_array($c['categories'] ?? null) ? $c['categories'] : (is_array($c['cats'] ?? null) ? $c['cats'] : []);
        if (array_intersect($cats, ['travail', 'sante']) !== []) {
            return true;
        }
    }
    return false;
}

/**
 * Le message d'absence tel qu'il part a cette personne : le texte personnalise dans sa forme (tu / vous),
 * sinon celui par defaut ; sans relais (nom ou telephone vide), la phrase « En cas d'urgence… » est omise ;
 * les pastilles sont remplacees. Meme regle que l'apercu de l'application (tcTexteAbsence).
 */
function texteAbsence(array $a, bool $vouvoie, string $prenom, bool $avecRelais = true): string
{
    $defauts = [
        'tu'   => "Bonjour [Prénom], je suis absent(e) du [date début] au [date fin]. En cas d'urgence, contacte [nom du relais] au [téléphone du relais]. Je te recontacte à mon retour.",
        'vous' => "Bonjour [Prénom], je suis absent(e) du [date début] au [date fin]. En cas d'urgence, contactez [nom du relais] au [téléphone du relais]. Je vous recontacte à mon retour.",
    ];
    $forme = $vouvoie ? 'vous' : 'tu';
    $t = (isset($a[$forme]) && is_string($a[$forme]) && trim($a[$forme]) !== '') ? $a[$forme] : $defauts[$forme];
    $nom = $avecRelais ? trim((string) ($a['relaisNom'] ?? '')) : '';
    $tel = $avecRelais ? trim((string) ($a['relaisTel'] ?? '')) : '';
    if ($nom === '' || $tel === '') {
        $t = preg_replace("/\s*En cas d[’']urgence[^.]*\.\s*/u", ' ', $t);
        $t = trim((string) preg_replace('/\s{2,}/u', ' ', (string) $t));
    }
    $prenomSeul = explode(' ', trim($prenom))[0] ?? $prenom;
    return strtr($t, [
        '[Prénom]'              => $prenomSeul,
        '[date début]'          => rdvLibelleJour((int) strtotime($a['debut'])),
        '[date fin]'            => rdvLibelleJour((int) strtotime($a['fin'])),
        '[nom du relais]'       => texteSur($nom),
        '[téléphone du relais]' => texteSur($tel),
    ]);
}

/**
 * Quelqu'un ecrit a l'absent ou lui demande un rendez-vous : le message d'absence part, dans la
 * conversation, une seule fois par expediteur et par periode (la conversation de l'absent garde la
 * trace : une ligne « me » de genre absence datee d'apres le debut). Rien n'est bloque par ailleurs.
 */
function envoyerAbsenceSiBesoin(array $absent, array $expediteur): void
{
    // Une personne bloquee par l absent ne recoit rien : ni le message, ni le nom et le telephone du relais
    // (le silence de la mission 2). Un seul garde pour les trois appels.
    if (demandeurBloque((int) $absent['id'], $expediteur)) {
        return;
    }
    $a = absenceDe((int) $absent['id']);
    if ($a === null) {
        return;
    }
    $l = Db::un(
        'SELECT contenu FROM elements
          WHERE compte_id = ? AND type = "conversation" AND uid = ?',
        [$absent['id'], $expediteur['reference']]
    );
    $conv = $l ? json_decode((string) $l['contenu'], true) : null;
    if (is_array($conv) && is_array($conv['thread'] ?? null)) {
        foreach ($conv['thread'] as $m) {
            if (is_array($m) && ($m['genre'] ?? '') === 'absence' && ($m['from'] ?? '') === 'me'
                && substr((string) ($m['le'] ?? ''), 0, 10) >= (string) $a['debut']) {
                return;
            }
        }
    }
    $connu = fichesDe((int) $absent['id'], $expediteur) !== [];
    $texte = texteAbsence($a, vouvoiePour((int) $absent['id'], $expediteur), texteSur((string) $expediteur['prenom']), $connu || ABSENCE_RELAIS_AUX_INCONNUS);
    messagePoser($absent, $expediteur, $texte, null, null, 'absence');
}

function messagePoser(
    array $de,
    array $vers,
    string $texte,
    ?int $rdvId = null,
    ?string $langueImposee = null,
    ?string $genre = null,
    ?array $demandeur = null,
    ?string $type = null,
    // Vrai : l echo chez l expediteur seulement, rien chez le destinataire
    // (demandeur bloque). Faux : dans les deux messageries, comme toujours.
    bool $chezExpediteurSeulement = false,
    // Champs supplementaires de la ligne (convocation : identifiant, horaire, statut) — mission 27b.
    ?array $complement = null
): void
{
    $maintenant = date('c');
    $ligne = ['texte' => $texte, 'le' => $maintenant];
    if (is_array($complement)) {
        $ligne += $complement;
    }
    if ($rdvId !== null) {
        $ligne['rdv'] = $rdvId;
    }
    // « demande_rdv » : le destinataire peut y repondre par un creneau ou un refus.
    if ($genre !== null) {
        $ligne['genre'] = $genre;
    }
    // Le type demandé (téléphone, en personne, visio) : le titulaire le retrouve pour répondre.
    if ($type !== null) {
        $ligne['type'] = $type;
    }

    // Chacun lit TimeCool dans sa langue, et le serveur les connait
    // toutes les deux. Memes langues : aucun appel, aucun cout, aucun
    // delai -- c'est le cas courant.
    $langueDe   = is_string($de['langue'] ?? null)   && $de['langue']   !== '' ? $de['langue']   : 'fr';
    $langueVers = is_string($vers['langue'] ?? null) && $vers['langue'] !== '' ? $vers['langue'] : 'fr';
    // L'expediteur a tranche : son choix passe devant celui du compte.
    if (is_string($langueImposee) && $langueImposee !== '') {
        $langueVers = $langueImposee;
    }
    $traduit = ($langueVers === $langueDe || $chezExpediteurSeulement)
        ? null
        : traduire($texte, $langueDe, $langueVers, (int) $de['id']);

    $ecritures = [];
    $cotes = $chezExpediteurSeulement ? [[$de, $vers, 'me']] : [[$de, $vers, 'me'], [$vers, $de, 'them']];
    foreach ($cotes as [$proprietaire, $autre, $sens]) {
        $uid = $autre['reference'];
        $existant = Db::un(
            'SELECT contenu FROM elements
              WHERE compte_id = ? AND type = "conversation" AND uid = ?',
            [$proprietaire['id'], $uid]
        );
        $conv = $existant ? json_decode((string) $existant['contenu'], true) : null;
        if (!is_array($conv)) {
            $conv = [
                'reference' => $uid,
                'with'      => trim($autre['prenom'] . ' ' . $autre['nom']),
                'thread'    => [],
            ];
        }
        // Seul l'exemplaire du destinataire est traduit. Celui de
        // l'expediteur garde ses mots : il doit se relire tel qu'il a
        // ecrit, pas retraduit.
        $sienne = $ligne;
        // Les coordonnees du demandeur ne vont que chez le destinataire, jamais dans l autre sens.
        if ($sens === 'them' && $demandeur !== null) {
            $sienne['demandeur'] = $demandeur;
        }
        if ($sens === 'them' && $traduit !== null) {
            $sienne['texte']    = $traduit;
            $sienne['original'] = $texte;
            $sienne['langue']   = $langueVers;
        }
        $conv['thread'][] = ['from' => $sens] + $sienne;
        // Une conversation ne garde pas tout : au-delà, le premier
        // chargement deviendrait lourd pour rien.
        if (count($conv['thread']) > 200) {
            $conv['thread'] = array_slice($conv['thread'], -200);
        }
        $conv['maj'] = $maintenant;
        $ecritures[] = [
            'compte_id' => (int) $proprietaire['id'],
            'type'      => 'conversation',
            'uid'       => $uid,
            'contenu'   => $conv,
        ];
    }
    elementsPoser($ecritures);
}


// ═══════════════════════════════════════════════════════════════
// GOOGLE AGENDA — liaison du compte
//
// La personne autorise TimeCool sur la page de Google ; Google la
// renvoie sur /google/agenda/retour avec un code, que le serveur
// échange contre un jeton de renouvellement. Ce jeton reste ici,
// chiffré, dans la table google_agenda (migration 007).
// ═══════════════════════════════════════════════════════════════

const GOOGLE_AGENDA_PORTEES = 'openid email https://www.googleapis.com/auth/calendar.events';

/** Durée de validité du lien d'autorisation, en secondes. */
const GOOGLE_AGENDA_LIEN_DUREE = 900;

function googleAgendaRetour(): string
{
    return (string) Conf::get('google_redirect_agenda', 'https://api.timecool.fr/google/agenda/retour');
}

/**
 * Identifiant et code secret du client Web Google, ou null.
 * L'identifiant est le premier de google_client_ids : celui du client
 * Web, auquel le code secret et l'adresse de retour sont rattachés.
 */
function googleAgendaClient(): ?array
{
    $secret = Conf::get('google_client_secret');
    $ids = Conf::get('google_client_ids', []);
    $id = is_array($ids) ? ($ids[0] ?? null) : null;
    if (!is_string($secret) || $secret === '' || !is_string($id) || $id === '') {
        return null;
    }
    return ['id' => $id, 'secret' => $secret];
}

/**
 * Appel à une API Google : [code HTTP, réponse décodée].
 * Options : 'jeton' (accès), 'json' (corps JSON), 'formulaire' (corps
 * de formulaire). Code 0 : Google n'a pas été joint du tout.
 */
function googleAppel(string $methode, string $url, array $options = []): array
{
    $entetes = [];
    $opts = [
        CURLOPT_CUSTOMREQUEST  => $methode,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10,
        CURLOPT_CONNECTTIMEOUT => 5,
    ];
    if (isset($options['jeton'])) {
        $entetes[] = 'Authorization: Bearer ' . $options['jeton'];
    }
    if (isset($options['json'])) {
        $entetes[] = 'Content-Type: application/json';
        $opts[CURLOPT_POSTFIELDS] = json_encode($options['json'], JSON_UNESCAPED_UNICODE);
    } elseif (isset($options['formulaire'])) {
        $opts[CURLOPT_POSTFIELDS] = http_build_query($options['formulaire']);
    }
    $opts[CURLOPT_HTTPHEADER] = $entetes;

    $ch = curl_init($url);
    curl_setopt_array($ch, $opts);
    $reponse = curl_exec($ch);
    $codeHttp = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    $d = is_string($reponse) && $reponse !== '' ? json_decode($reponse, true) : null;
    return [$codeHttp, is_array($d) ? $d : []];
}

/** Appel POST de formulaire vers Google ; tableau décodé, ou null. */
function googlePoster(string $url, array $champs): ?array
{
    [$codeHttp, $d] = googleAppel('POST', $url, ['formulaire' => $champs]);
    if ($codeHttp !== 200) {
        // Ni le code ni les jetons dans le journal : seulement l'erreur.
        error_log('google ' . parse_url($url, PHP_URL_PATH) . ' refuse (' . $codeHttp . ') '
            . (string) ($d['error'] ?? ''));
        return null;
    }
    return $d;
}

/** Liaison du compte, ou null. Null aussi tant que la table n'existe pas. */
function googleAgendaLiaison(int $compteId): ?array
{
    try {
        return Db::un('SELECT * FROM google_agenda WHERE compte_id = ?', [$compteId]);
    } catch (PDOException $e) {
        return null;
    }
}

/** Départ de la synchronisation, en secondes Unix (null : anciennes liaisons, ou colonne absente). */
function googleAgendaDepuis(int $compteId): ?int
{
    try {
        $r = Db::un('SELECT UNIX_TIMESTAMP(depuis) AS t FROM google_agenda WHERE compte_id = ?', [$compteId]);
    } catch (PDOException $e) {
        return null;
    }
    return is_array($r) && $r['t'] !== null ? (int) $r['t'] : null;
}

/** Le lien d'autorisation porte, chiffré, le compte qui l'a demandé. */
function googleAgendaEtatCreer(int $compteId): string
{
    $clair = json_encode(['c' => $compteId, 'e' => time() + GOOGLE_AGENDA_LIEN_DUREE]);
    return rtrim(strtr(Coffre::chiffrer($clair), '+/', '-_'), '=');
}

/** Compte désigné par l'état, s'il est authentique et encore valable. */
function googleAgendaEtatLire(string $etat): ?int
{
    $b64 = strtr($etat, '-_', '+/');
    $b64 .= str_repeat('=', (4 - strlen($b64) % 4) % 4);
    $clair = Coffre::dechiffrer($b64);
    $d = is_string($clair) ? json_decode($clair, true) : null;
    if (!is_array($d) || !is_int($d['c'] ?? null) || !is_int($d['e'] ?? null) || $d['e'] < time()) {
        return null;
    }
    return $d['c'];
}

/**
 * Page affichée dans le navigateur au retour de Google.
 * Pas du JSON : c'est une personne qui la lit, pas l'application.
 */
function googleAgendaPage(bool $reussi, string $message): never
{
    http_response_code($reussi ? 200 : 400);
    header('Content-Type: text/html; charset=utf-8');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'");
    $titre = $reussi ? 'Google Agenda est synchronisé' : 'La synchronisation n’a pas abouti';
    $pastille = $reussi ? '✅' : '⚠️';
    $msg = htmlspecialchars($message, ENT_QUOTES, 'UTF-8');
    echo '<!doctype html><html lang="fr"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<title>TimeCool — ' . $titre . '</title></head>'
        . '<body style="margin:0;font-family:system-ui,sans-serif;background:#f6f7f9;color:#222;'
        . 'display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;box-sizing:border-box">'
        . '<div style="max-width:420px;background:#fff;border-radius:16px;padding:32px 24px;text-align:center;'
        . 'box-shadow:0 2px 12px rgba(0,0,0,.08)">'
        . '<div style="font-size:44px">' . $pastille . '</div>'
        . '<h1 style="font-size:20px;margin:12px 0">' . $titre . '</h1>'
        . '<p style="font-size:15px;line-height:1.5;color:#555">' . $msg . '</p>'
        . '<p style="margin-top:24px"><a href="https://timecool.fr/app/" '
        . 'style="display:inline-block;background:#1a73e8;color:#fff;text-decoration:none;'
        . 'padding:12px 20px;border-radius:10px;font-weight:600">Revenir à TimeCool</a></p>'
        . '<p style="font-size:13px;color:#888">Sur téléphone, vous pouvez aussi simplement fermer cette page.</p>'
        . '</div></body></html>';
    exit;
}


// ═══════════════════════════════════════════════════════════════
// GOOGLE AGENDA — recopie des rendez-vous TimeCool vers Google
//
// Elle tourne ici, sur le serveur, et non dans l'application : une
// seule mécanique pour Android, iPhone et le web, qui continue même
// téléphone éteint. Elle part juste après chaque POST /sync qui
// touche un rendez-vous, une fois la réponse rendue à l'appareil :
// personne n'attend Google.
//
// Seuls les rendez-vous créés dans TimeCool partent, et seulement
// ceux à venir : recopier des années d'historique noierait l'agenda
// Google. Chacun porte une marque privée (timecool_uid) qui permettra
// de le reconnaître au retour.
// ═══════════════════════════════════════════════════════════════

/** Au plus autant d'appels à Google par passage ; la suite au suivant. */
const GOOGLE_AGENDA_PAR_PASSAGE = 25;

const GOOGLE_AGENDA_EVENEMENTS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

/**
 * Événement Google correspondant à un rendez-vous TimeCool, ou null
 * s'il n'a pas de date exploitable. Fonction pure : c'est elle que
 * l'empreinte résume, pour ne renvoyer que ce qui a changé.
 */
function googleAgendaEvenement(array $rdv, string $uid, string $fuseau, ?string $avec = null): ?array
{
    $motif = '/^\d{4}-\d{2}-\d{2}$/';
    $debut = $rdv['date'] ?? null;
    if (!is_string($debut) || !preg_match($motif, $debut)) {
        return null;
    }
    $fin = $rdv['dateFin'] ?? null;
    if (!is_string($fin) || !preg_match($motif, $fin) || $fin < $debut) {
        $fin = $debut;
    }

    $titre = trim((string) ($rdv['title'] ?? ''));
    $ev = [
        'summary' => $titre !== '' ? $titre : 'Rendez-vous',
        'extendedProperties' => ['private' => ['timecool_uid' => $uid]],
    ];
    // Google n'a pas de case « contact », seulement des invités — et
    // un invité reçoit un e-mail de Google. Le contact s'écrit donc en
    // tête de la description, décidé par Charles le 30/09.
    $description = [];
    if ($avec !== null && trim($avec) !== '') {
        $description[] = '👤 Avec ' . trim($avec);
    }
    $notes = trim((string) ($rdv['notes'] ?? ''));
    if ($notes !== '') {
        $description[] = $notes;
    }
    if ($description !== []) {
        $ev['description'] = implode("\n\n", $description);
    }
    $lieu = trim((string) ($rdv['lieu'] ?? ''));
    if ($lieu !== '') {
        $ev['location'] = $lieu;
    }

    if (!empty($rdv['allDay'])) {
        // Chez Google, la fin d'une journée entière est exclue : le
        // lendemain du dernier jour.
        $ev['start'] = ['date' => $debut];
        $ev['end'] = ['date' => date('Y-m-d', strtotime($fin . ' +1 day'))];
        return $ev;
    }

    $heure = static fn($h, $m): string =>
        sprintf('%02d:%02d:00', max(0, min(23, (int) $h)), max(0, min(59, (int) $m)));
    $de = $debut . 'T' . $heure($rdv['startH'] ?? 9, $rdv['startM'] ?? 0);
    $a = $fin . 'T' . $heure($rdv['endH'] ?? 10, $rdv['endM'] ?? 0);
    if ($a <= $de) {
        // Fin avant le début : une heure, plutôt qu'un refus de Google.
        $a = date('Y-m-d\TH:i:s', strtotime($de . ' +1 hour'));
    }
    $ev['start'] = ['dateTime' => $de, 'timeZone' => $fuseau];
    $ev['end'] = ['dateTime' => $a, 'timeZone' => $fuseau];
    return $ev;
}

/**
 * Jeton d'accès valable pour ce compte, ou null. Renouvelé auprès de
 * Google quand il a expiré ; si Google refuse le renouvellement, la
 * personne a retiré l'accès : c'est noté, l'écran le dira.
 */
function googleAgendaAcces(int $compteId): ?string
{
    $l = Db::un(
        'SELECT jeton_renouvellement, jeton_acces, acces_expire_le > NOW() AS valide
           FROM google_agenda WHERE compte_id = ?',
        [$compteId]
    );
    if ($l === null) {
        return null;
    }
    if ((int) $l['valide'] === 1 && $l['jeton_acces'] !== null) {
        $acces = Coffre::dechiffrer((string) $l['jeton_acces']);
        if (is_string($acces) && $acces !== '') {
            return $acces;
        }
    }

    $client = googleAgendaClient();
    $renouvellement = Coffre::dechiffrer((string) $l['jeton_renouvellement']);
    if ($client === null || !is_string($renouvellement)) {
        return null;
    }
    [$code, $d] = googleAppel('POST', 'https://oauth2.googleapis.com/token', ['formulaire' => [
        'client_id'     => $client['id'],
        'client_secret' => $client['secret'],
        'refresh_token' => $renouvellement,
        'grant_type'    => 'refresh_token',
    ]]);
    if ($code !== 200 || !is_string($d['access_token'] ?? null)) {
        error_log('google agenda : renouvellement refuse (' . $code . ') ' . (string) ($d['error'] ?? ''));
        if (($d['error'] ?? '') === 'invalid_grant') {
            Db::req("UPDATE google_agenda SET erreur = 'acces_retire' WHERE compte_id = ?", [$compteId]);
        }
        return null;
    }
    Db::req(
        'UPDATE google_agenda
            SET jeton_acces = ?, acces_expire_le = DATE_ADD(NOW(), INTERVAL ? SECOND), erreur = NULL
          WHERE compte_id = ?',
        [Coffre::chiffrer($d['access_token']), max(0, (int) ($d['expires_in'] ?? 0) - 60), $compteId]
    );
    return $d['access_token'];
}

/**
 * Ce rendez-vous doit-il aller chez Google ? (règle de Charles, 07/10)
 *  - déjà recopié (un lien existe) : oui, pour le tenir à jour et le supprimer avec lui ;
 *  - importé d'un fichier (.ics) : non, Google a déjà l'original — l'envoyer ferait un doublon ;
 *  - sinon : seulement s'il a été créé ou modifié APRÈS la mise en route de la
 *    synchronisation. Ce qui existait avant ne regarde pas Google Agenda.
 * Les anciennes liaisons (pas de date de départ) gardent le comportement d'avant.
 *
 * @param array       $rdv      contenu du rendez-vous (JSON décodé)
 * @param string      $uid      identifiant TimeCool
 * @param string|null $googleId identifiant chez Google, s'il est déjà recopié
 * @param string|null $majLe    dernière écriture côté serveur, « AAAA-MM-JJ HH:MM:SS »
 * @param string|null $depuis   départ de la synchronisation, même format
 */
function googleAgendaDoitEnvoyer(array $rdv, string $uid, ?string $googleId, ?string $majLe, ?string $depuis): bool
{
    // Mission 171b : lu dans Google Agenda (gg_…, google: true) : il en vient, il n'y retourne jamais.
    if (strncmp($uid, 'gg_', 3) === 0 || !empty($rdv['google'])) {
        return false;
    }
    if ($googleId !== null) {
        return true;
    }
    if (!empty($rdv['importe']) || strncmp($uid, 'ics_', 4) === 0) {
        return false;
    }
    if ($depuis === null) {
        return true;
    }
    // Deux dates « AAAA-MM-JJ HH:MM:SS » du même serveur se comparent comme du texte.
    return $majLe !== null && $majLe > $depuis;
}

/**
 * Un passage de recopie pour un compte : crée, corrige et supprime
 * chez Google ce qui a changé dans TimeCool depuis le passage
 * précédent. Sans effet si le compte n'est pas relié ou si la case
 * « Envoyer » est décochée.
 */
function googleAgendaRecopier(int $compteId): void
{
    $l = googleAgendaLiaison($compteId);
    if ($l === null || (int) $l['envoyer'] !== 1 || $l['erreur'] !== null) {
        return;
    }
    // Deux passages simultanés pour un même compte créeraient deux fois
    // le même événement : le second attend que le premier ait fini.
    $verrou = 'google_agenda_' . $compteId;
    if ((int) (Db::un('SELECT GET_LOCK(?, 20) AS ok', [$verrou])['ok'] ?? 0) !== 1) {
        return;
    }
    try {
        $compte = Db::un('SELECT fuseau FROM comptes WHERE id = ?', [$compteId]);
        $fuseau = is_string($compte['fuseau'] ?? null) && $compte['fuseau'] !== ''
            ? $compte['fuseau'] : 'Europe/Paris';
        $aujourdhui = (new DateTime('now', new DateTimeZone($fuseau)))->format('Y-m-d');

        // Nom de chaque contact, pour la ligne « Avec … » : le rendez-vous
        // ne porte que l'identifiant du contact.
        $noms = [];
        foreach (Db::tous(
            "SELECT uid, contenu FROM elements WHERE compte_id = ? AND type = 'contact' AND supprime = 0",
            [$compteId]
        ) as $c) {
            $nom = json_decode((string) $c['contenu'], true)['name'] ?? null;
            if (is_string($nom)) {
                $noms[$c['uid']] = $nom;
            }
        }

        $appels = 0;
        $acces = null;
        $jeton = static function () use (&$acces, $compteId): ?string {
            return $acces ??= googleAgendaAcces($compteId);
        };

        // 1. Ce qui existe dans TimeCool : créer ou corriger.
        $lignes = Db::tous(
            "SELECT e.uid, e.contenu, e.maj_le, g.google_id, g.empreinte
               FROM elements e
               LEFT JOIN google_agenda_liens g ON g.compte_id = e.compte_id AND g.uid = e.uid
              WHERE e.compte_id = ? AND e.type = 'rdv' AND e.supprime = 0",
            [$compteId]
        );
        foreach ($lignes as $r) {
            if ($appels >= GOOGLE_AGENDA_PAR_PASSAGE) {
                return;
            }
            $rdv = json_decode((string) $r['contenu'], true);
            if (!is_array($rdv)) {
                continue;
            }
            // Seulement ce qui doit aller chez Google : voir googleAgendaDoitEnvoyer.
            if (!googleAgendaDoitEnvoyer($rdv, (string) $r['uid'], $r['google_id'],
                    is_string($r['maj_le'] ?? null) ? $r['maj_le'] : null,
                    is_string($l['depuis'] ?? null) ? $l['depuis'] : null)) {
                continue;
            }
            $contact = $rdv['contact'] ?? null;
            $ev = googleAgendaEvenement($rdv, (string) $r['uid'], $fuseau,
                is_string($contact) ? ($noms[$contact] ?? null) : null);
            if ($ev === null) {
                continue;
            }
            $finRdv = is_string($rdv['dateFin'] ?? null) && $rdv['dateFin'] > $rdv['date']
                ? $rdv['dateFin'] : $rdv['date'];
            if ($r['google_id'] === null && $finRdv < $aujourdhui) {
                continue;   // passé et jamais recopié : il reste où il est
            }
            $empreinte = sha1(json_encode($ev, JSON_UNESCAPED_UNICODE));
            if ($r['empreinte'] === $empreinte) {
                continue;   // rien de neuf
            }
            if ($jeton() === null) {
                return;
            }

            $appels++;
            $googleId = null;
            if ($r['google_id'] !== null) {
                // PUT et non PATCH : un champ vidé dans TimeCool doit
                // l'être aussi chez Google, pas garder l'ancienne valeur.
                // Mission 171a : empreinte vide = Google à remettre d'accord avec TimeCool (même s'il l'a supprimé).
                $evEnvoi = $r['empreinte'] === '' ? $ev + ['status' => 'confirmed'] : $ev;
                [$code] = googleAppel('PUT',
                    GOOGLE_AGENDA_EVENEMENTS . '/' . rawurlencode($r['google_id']),
                    ['jeton' => $acces, 'json' => $evEnvoi]);
                if ($code === 200) {
                    $googleId = $r['google_id'];
                } elseif ($code !== 404 && $code !== 410) {
                    error_log('google agenda : correction refusee (' . $code . ') compte ' . $compteId);
                    continue;
                }
                // 404 / 410 : supprimé chez Google entre-temps. Modifié
                // depuis dans TimeCool : la dernière modification gagne,
                // il est recréé ci-dessous.
            }
            if ($googleId === null && $r['google_id'] === null) {
                // Jamais relié ici — mais peut-être déjà chez Google : après
                // « Délier » puis « Relier », les événements envoyés la
                // première fois y sont restés. On les retrouve par leur
                // marque privée, plutôt que de les créer une seconde fois.
                [$code, $d] = googleAppel('GET', GOOGLE_AGENDA_EVENEMENTS . '?' . http_build_query([
                    'privateExtendedProperty' => 'timecool_uid=' . $r['uid'],
                    'showDeleted' => 'false',
                    'maxResults' => 1,
                ]), ['jeton' => $acces]);
                $existant = $d['items'][0]['id'] ?? null;
                if ($code === 200 && is_string($existant)) {
                    $appels++;
                    [$code] = googleAppel('PUT',
                        GOOGLE_AGENDA_EVENEMENTS . '/' . rawurlencode($existant),
                        ['jeton' => $acces, 'json' => $ev]);
                    if ($code === 200) {
                        $googleId = $existant;
                    }
                }
            }
            if ($googleId === null) {
                [$code, $d] = googleAppel('POST', GOOGLE_AGENDA_EVENEMENTS,
                    ['jeton' => $acces, 'json' => $ev]);
                if ($code !== 200 || !is_string($d['id'] ?? null)) {
                    error_log('google agenda : creation refusee (' . $code . ') compte ' . $compteId);
                    continue;
                }
                $googleId = $d['id'];
            }
            Db::req(
                'INSERT INTO google_agenda_liens (compte_id, uid, google_id, empreinte)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE google_id = VALUES(google_id), empreinte = VALUES(empreinte)',
                [$compteId, $r['uid'], $googleId, $empreinte]
            );
        }

        // 2. Ce qui a disparu de TimeCool : supprimer chez Google.
        $partis = Db::tous(
            "SELECT g.uid, g.google_id
               FROM google_agenda_liens g
               LEFT JOIN elements e ON e.compte_id = g.compte_id AND e.type = 'rdv' AND e.uid = g.uid
              WHERE g.compte_id = ? AND (e.id IS NULL OR e.supprime = 1)",
            [$compteId]
        );
        foreach ($partis as $p) {
            if ($appels >= GOOGLE_AGENDA_PAR_PASSAGE || $jeton() === null) {
                return;
            }
            $appels++;
            [$code] = googleAppel('DELETE',
                GOOGLE_AGENDA_EVENEMENTS . '/' . rawurlencode($p['google_id']),
                ['jeton' => $acces]);
            if ($code !== 204 && $code !== 200 && $code !== 404 && $code !== 410) {
                error_log('google agenda : suppression refusee (' . $code . ') compte ' . $compteId);
                continue;
            }
            Db::req('DELETE FROM google_agenda_liens WHERE compte_id = ? AND uid = ?',
                [$compteId, $p['uid']]);
        }

        Db::req('UPDATE google_agenda SET recopie_le = NOW() WHERE compte_id = ?', [$compteId]);
    } finally {
        Db::un('SELECT RELEASE_LOCK(?)', [$verrou]);
    }
}

/**
 * Lance un passage de recopie une fois la réponse partie : l'appareil
 * reçoit sa réponse tout de suite, Google est appelé ensuite.
 */
function googleAgendaRecopierPlusTard(int $compteId): void
{
    static $prevu = [];
    if (isset($prevu[$compteId])) {
        return;
    }
    $prevu[$compteId] = true;
    register_shutdown_function(static function () use ($compteId): void {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        }
        ignore_user_abort(true);
        @set_time_limit(90);
        try {
            googleAgendaRecopier($compteId);
        } catch (Throwable $e) {
            error_log('google agenda : recopie interrompue, compte ' . $compteId . ' : ' . $e->getMessage());
        }
    });
}

/* ═══════════════════════════════════════════════════════════════
   MISSION 171a (chef, 08/12) : LE RETOUR DE GOOGLE AGENDA

   Un rendez-vous créé par TimeCool et recopié chez Google (il porte la
   marque privée « timecool_uid » et un lien dans google_agenda_liens),
   puis modifié ou supprimé dans Google, revient dans TimeCool. La
   dernière modification gagne (décision de Charles du 30/09).

   Règles du chef (08/12) :
   - une modification ou une suppression venue de Google ne touche
     JAMAIS un rendez-vous sans la marque ni sans le lien ;
   - en cas de doute sur une suppression, on garde le rendez-vous.

   Google est relu toutes les 10 minutes (tâche du serveur,
   GET /taches/google-relire) et à l'ouverture de l'appli (GET /sync,
   au plus une fois toutes les 2 minutes). Le « jeton de
   synchronisation » de Google ne rend que ce qui a changé.
   Pas de ping-pong : l'empreinte du lien devient celle de ce qui est
   revenu, la recopie ne le renvoie donc pas chez Google.
   ═══════════════════════════════════════════════════════════════ */

/** Relecture à l'ouverture de l'appli : au plus une fois par intervalle (secondes). */
const GOOGLE_AGENDA_RELIRE_INTERVALLE = 120;

/** Pages de Google lues au plus par passage (250 événements par page). */
const GOOGLE_AGENDA_RELIRE_PAGES = 8;

/** Secondes Unix d'une date de Google (« 2026-12-10T14:03:11.000Z »), ou null. */
function googleAgendaInstant($texte): ?int
{
    if (!is_string($texte) || $texte === '') {
        return null;
    }
    $t = strtotime($texte);
    return $t === false ? null : $t;
}

/**
 * Le rendez-vous TimeCool tel que Google le montre maintenant (fonction pure).
 * Part du rendez-vous existant : ce que Google ne porte pas (contact, catégorie,
 * type, rappels…) ne change pas. Null si l'événement n'a pas de date lisible.
 */
function googleAgendaRdvDepuisGoogle(array $rdv, array $item, string $fuseau): ?array
{
    $nouveau = $rdv;

    $titre = trim((string) ($item['summary'] ?? ''));
    // « Rendez-vous » est ce que la recopie écrit pour un titre vide : il le reste.
    if ($titre !== '' && !($titre === 'Rendez-vous' && trim((string) ($rdv['title'] ?? '')) === '')) {
        $nouveau['title'] = $titre;
    }

    $lieu = trim((string) ($item['location'] ?? ''));
    if ($lieu !== '') {
        $nouveau['lieu'] = $lieu;
    } else {
        unset($nouveau['lieu']);
    }

    // La description : « 👤 Avec … » en tête est écrite par la recopie (le contact ne change pas ici), le reste est la note.
    $description = str_replace("\r\n", "\n", (string) ($item['description'] ?? ''));
    $morceaux = $description === '' ? [] : explode("\n\n", $description);
    if ($morceaux !== [] && strncmp($morceaux[0], '👤 Avec ', strlen('👤 Avec ')) === 0) {
        array_shift($morceaux);
    }
    $notes = trim(implode("\n\n", $morceaux));
    if ($notes !== '') {
        $nouveau['notes'] = $notes;
    } else {
        unset($nouveau['notes']);
    }

    $debut = $item['start'] ?? [];
    $fin = $item['end'] ?? [];
    $motif = '/^\d{4}-\d{2}-\d{2}$/';
    if (is_string($debut['date'] ?? null) && preg_match($motif, $debut['date'])) {
        // Journée entière : chez Google, la fin est exclue (le lendemain du dernier jour).
        $d = $debut['date'];
        $f = is_string($fin['date'] ?? null) && preg_match($motif, $fin['date'])
            ? date('Y-m-d', strtotime($fin['date'] . ' -1 day')) : $d;
        $nouveau['date'] = $d;
        $nouveau['allDay'] = true;
        if ($f > $d) {
            $nouveau['dateFin'] = $f;
        } else {
            unset($nouveau['dateFin']);
        }
        return $nouveau;
    }
    if (!is_string($debut['dateTime'] ?? null) || !is_string($fin['dateTime'] ?? null)) {
        return null;
    }
    try {
        $zone = new DateTimeZone($fuseau);
        $de = (new DateTime($debut['dateTime']))->setTimezone($zone);
        $a = (new DateTime($fin['dateTime']))->setTimezone($zone);
    } catch (Throwable $e) {
        return null;
    }
    $nouveau['date'] = $de->format('Y-m-d');
    $nouveau['startH'] = (int) $de->format('G');
    $nouveau['startM'] = (int) $de->format('i');
    $nouveau['endH'] = (int) $a->format('G');
    $nouveau['endM'] = (int) $a->format('i');
    if ($a->format('Y-m-d') > $nouveau['date']) {
        $nouveau['dateFin'] = $a->format('Y-m-d');
    } else {
        unset($nouveau['dateFin']);
    }
    unset($nouveau['allDay']);
    return $nouveau;
}

/**
 * Ce que TimeCool fait des événements relus chez Google (fonction pure, sans base ni réseau).
 *
 * @param array  $items    événements rendus par Google (events.list)
 * @param array  $liens    google_id => ['uid' => …, 'empreinte' => …, 'ts' => secondes Unix de la dernière écriture du lien]
 * @param array  $elements uid => ['rdv' => contenu décodé, 'supprime' => bool, 'ts' => secondes Unix de maj_le]
 * @param string $fuseau   fuseau du compte
 * @param array  $noms     uid de contact => nom (la ligne « 👤 Avec … »)
 * @return array liste de ['uid', 'google_id', 'action' => 'maj' | 'supprimer' | 'remettre', 'rdv' (maj), 'empreinte' (maj)]
 *               (« remettre » : TimeCool ne change pas, Google est remis d'accord par la recopie)
 */
function googleAgendaRetourPlan(array $items, array $liens, array $elements, string $fuseau, array $noms = []): array
{
    $plan = [];
    foreach ($items as $item) {
        $googleId = $item['id'] ?? null;
        // Seulement ce que TimeCool a recopié lui-même : un lien existe pour cet événement.
        if (!is_string($googleId) || !isset($liens[$googleId])) {
            continue;
        }
        // Une occurrence d'un événement répété n'est jamais un rendez-vous TimeCool.
        if (isset($item['recurringEventId']) || isset($item['recurrence'])) {
            continue;
        }
        $lien = $liens[$googleId];
        $uid = (string) $lien['uid'];
        // Un rendez-vous partagé avec un autre compte (tc_rdv_, tc_grp_) ne change jamais d'un seul côté (examen 171a ;
        // dans l'appli, le déplacer ouvre « Je décale ») : TimeCool le garde tel quel, et Google est remis d'accord
        // avec TimeCool (chef) — « remettre » : la recopie le renvoie, même supprimé chez Google.
        $partage = strncmp($uid, 'tc_rdv_', 7) === 0 || strncmp($uid, 'tc_grp_', 7) === 0;
        $el = $elements[$uid] ?? null;
        if ($el === null || !empty($el['supprime']) || !is_array($el['rdv'] ?? null)) {
            continue;   // déjà parti de TimeCool : la recopie s'en occupe
        }
        $tsGoogle = googleAgendaInstant($item['updated'] ?? null);
        $tsTc = isset($el['ts']) ? (int) $el['ts'] : null;
        $tsLien = isset($lien['ts']) ? (int) $lien['ts'] : null;
        // Modifié dans TimeCool depuis la dernière recopie (ou date inconnue) : TimeCool a peut-être le dernier mot.
        $changeTc = $tsTc === null || $tsLien === null || $tsTc > $tsLien;

        if (($item['status'] ?? '') === 'cancelled') {
            if ($partage) {
                $plan[] = ['uid' => $uid, 'google_id' => $googleId, 'action' => 'remettre'];
                continue;
            }
            // Dans le doute, on garde : si TimeCool a changé depuis et que Google ne dit pas clairement qu'il est
            // plus récent, le rendez-vous reste (la recopie le recrée chez Google).
            if ($changeTc && ($tsGoogle === null || $tsTc === null || $tsGoogle <= $tsTc)) {
                continue;
            }
            $plan[] = ['uid' => $uid, 'google_id' => $googleId, 'action' => 'supprimer'];
            continue;
        }

        // Un événement confirmé doit porter la marque de CE rendez-vous.
        if ((string) ($item['extendedProperties']['private']['timecool_uid'] ?? '') !== $uid) {
            continue;
        }
        $rdv = googleAgendaRdvDepuisGoogle($el['rdv'], $item, $fuseau);
        if ($rdv === null) {
            continue;
        }
        $contact = $rdv['contact'] ?? null;
        $ev = googleAgendaEvenement($rdv, $uid, $fuseau, is_string($contact) ? ($noms[$contact] ?? null) : null);
        if ($ev === null) {
            continue;
        }
        $empreinte = sha1(json_encode($ev, JSON_UNESCAPED_UNICODE));
        if ($empreinte === (string) $lien['empreinte']) {
            continue;   // rien de neuf chez Google (ou c'est ce que TimeCool vient d'envoyer)
        }
        if ($partage) {
            $plan[] = ['uid' => $uid, 'google_id' => $googleId, 'action' => 'remettre'];
            continue;
        }
        if ($changeTc && ($tsGoogle === null || $tsTc === null || $tsGoogle <= $tsTc)) {
            continue;   // TimeCool a été modifié après : la dernière modification gagne, la recopie l'enverra
        }
        $plan[] = ['uid' => $uid, 'google_id' => $googleId, 'action' => 'maj', 'rdv' => $rdv, 'empreinte' => $empreinte];
    }
    return $plan;
}

/**
 * Un passage de relecture pour un compte : ce qui a changé chez Google revient dans TimeCool (googleAgendaRetourPlan).
 * Sans effet si le compte n'est pas relié, si « Envoyer » est décoché, ou si l'accès est en erreur.
 */
function googleAgendaRelire(int $compteId): void
{
    $l = googleAgendaLiaison($compteId);
    if ($l === null || (int) $l['envoyer'] !== 1 || $l['erreur'] !== null
        || !array_key_exists('sync_token', $l) || !array_key_exists('page_token', $l)) {
        return;   // (pas de colonnes sync_token / page_token : la migration 021 n'est pas encore jouée)
    }
    // Le même verrou que la recopie : jamais les deux en même temps pour un compte.
    $verrou = 'google_agenda_' . $compteId;
    if ((int) (Db::un('SELECT GET_LOCK(?, 20) AS ok', [$verrou])['ok'] ?? 0) !== 1) {
        return;
    }
    $remettre = false;
    try {
        Db::req('UPDATE google_agenda SET relu_le = NOW() WHERE compte_id = ?', [$compteId]);
        $acces = googleAgendaAcces($compteId);
        if ($acces === null) {
            return;
        }
        $compte = Db::un('SELECT fuseau FROM comptes WHERE id = ?', [$compteId]);
        $fuseau = is_string($compte['fuseau'] ?? null) && $compte['fuseau'] !== ''
            ? $compte['fuseau'] : 'Europe/Paris';

        // 1. Ce qui a changé chez Google depuis le dernier passage (tout, au premier passage). Au-delà de
        //    GOOGLE_AGENDA_RELIRE_PAGES pages, la page où l'on s'arrête est gardée (page_token) : le passage
        //    suivant reprend là, jusqu'au jeton de synchronisation (examen 171a).
        $items = [];
        $jetonSync = is_string($l['sync_token']) && $l['sync_token'] !== '' ? $l['sync_token'] : null;
        $page = is_string($l['page_token']) && $l['page_token'] !== '' ? $l['page_token'] : null;
        $nouveauJeton = null;
        $pageSuivante = null;
        for ($n = 0; $n < GOOGLE_AGENDA_RELIRE_PAGES; $n++) {
            $q = ['maxResults' => 250, 'showDeleted' => 'true'];
            if ($jetonSync !== null) {
                $q['syncToken'] = $jetonSync;
            }
            if ($page !== null) {
                $q['pageToken'] = $page;
            }
            [$code, $d] = googleAppel('GET', GOOGLE_AGENDA_EVENEMENTS . '?' . http_build_query($q), ['jeton' => $acces]);
            if ($code === 410) {
                // Jeton trop ancien pour Google : le prochain passage relit tout, rien n'est perdu.
                Db::req('UPDATE google_agenda SET sync_token = NULL, page_token = NULL WHERE compte_id = ?', [$compteId]);
                return;
            }
            if ($code !== 200) {
                if ($page !== null) {
                    // Une page refusée (400, ou tout autre code que 410) : le jeton de page est effacé, la relecture
                    // suivante repart du début ; c'est écrit dans le journal, aucun compte ne reste bloqué sans bruit (chef).
                    error_log('google agenda : page refusee (' . $code . '), relecture reprise du debut, compte ' . $compteId);
                    Db::req('UPDATE google_agenda SET page_token = NULL WHERE compte_id = ?', [$compteId]);
                    return;
                }
                error_log('google agenda : relecture refusee (' . $code . ') compte ' . $compteId);
                return;
            }
            foreach ((array) ($d['items'] ?? []) as $it) {
                if (is_array($it)) {
                    $items[] = $it;
                }
            }
            if (is_string($d['nextPageToken'] ?? null)) {
                $page = $d['nextPageToken'];
                $pageSuivante = $page;
                continue;
            }
            $pageSuivante = null;
            $nouveauJeton = is_string($d['nextSyncToken'] ?? null) ? $d['nextSyncToken'] : null;
            break;
        }

        // 2. Les liens et les rendez-vous concernés, puis le plan.
        $liens = [];
        foreach (Db::tous(
            'SELECT uid, google_id, empreinte, UNIX_TIMESTAMP(maj_le) AS ts FROM google_agenda_liens WHERE compte_id = ?',
            [$compteId]
        ) as $g) {
            $liens[(string) $g['google_id']] = ['uid' => $g['uid'], 'empreinte' => $g['empreinte'], 'ts' => $g['ts'] !== null ? (int) $g['ts'] : null];
        }
        $vises = [];
        foreach ($items as $it) {
            if (is_string($it['id'] ?? null) && isset($liens[$it['id']])) {
                $vises[] = (string) $liens[$it['id']]['uid'];
            }
        }
        $elements = [];
        $noms = [];
        if ($vises !== []) {
            $marques = implode(',', array_fill(0, count($vises), '?'));
            foreach (Db::tous(
                "SELECT uid, contenu, supprime, UNIX_TIMESTAMP(maj_le) AS ts FROM elements
                  WHERE compte_id = ? AND type = 'rdv' AND uid IN ($marques)",
                array_merge([$compteId], $vises)
            ) as $e) {
                $elements[(string) $e['uid']] = [
                    'rdv' => json_decode((string) $e['contenu'], true),
                    'supprime' => (int) $e['supprime'] === 1,
                    'ts' => $e['ts'] !== null ? (int) $e['ts'] : null,
                ];
            }
            foreach (Db::tous(
                "SELECT uid, contenu FROM elements WHERE compte_id = ? AND type = 'contact' AND supprime = 0",
                [$compteId]
            ) as $c) {
                $nom = json_decode((string) $c['contenu'], true)['name'] ?? null;
                if (is_string($nom)) {
                    $noms[$c['uid']] = $nom;
                }
            }
        }
        $plan = googleAgendaRetourPlan($items, $liens, $elements, $fuseau, $noms);

        // 3. Appliquer : le rendez-vous change (ou part) dans TimeCool, l'appli le reçoit à sa prochaine synchronisation.
        foreach ($plan as $p) {
            if ($p['action'] === 'remettre') {
                // Empreinte vide : la recopie renvoie la version de TimeCool chez Google (status confirmed).
                Db::req("UPDATE google_agenda_liens SET empreinte = '' WHERE compte_id = ? AND uid = ?", [$compteId, $p['uid']]);
                $remettre = true;
            } elseif ($p['action'] === 'maj') {
                elementsPoser([['compte_id' => $compteId, 'type' => 'rdv', 'uid' => $p['uid'], 'contenu' => $p['rdv']]]);
                Db::req('UPDATE google_agenda_liens SET empreinte = ? WHERE compte_id = ? AND uid = ?',
                    [$p['empreinte'], $compteId, $p['uid']]);
            } else {
                elementsPoser([['compte_id' => $compteId, 'type' => 'rdv', 'uid' => $p['uid'], 'contenu' => null]]);
                Db::req('DELETE FROM google_agenda_liens WHERE compte_id = ? AND uid = ?', [$compteId, $p['uid']]);
            }
        }
        if ($nouveauJeton !== null) {
            Db::req('UPDATE google_agenda SET sync_token = ?, page_token = NULL WHERE compte_id = ?', [$nouveauJeton, $compteId]);
        } elseif ($pageSuivante !== null) {
            // Arrêté avant la fin : le passage suivant reprend à cette page (le jeton de synchronisation reste le même).
            Db::req('UPDATE google_agenda SET page_token = ? WHERE compte_id = ?', [$pageSuivante, $compteId]);
        }
    } finally {
        Db::un('SELECT RELEASE_LOCK(?)', [$verrou]);
    }
    // Un rendez-vous partagé changé chez Google : la recopie remet Google d'accord avec TimeCool, tout de suite.
    if ($remettre) {
        googleAgendaRecopier($compteId);
    }
}

/** À l'ouverture de l'appli (GET /sync) : une relecture, au plus une fois par intervalle, une fois la réponse partie. */
function googleAgendaRelireBientot(int $compteId): void
{
    try {
        $r = Db::un(
            'SELECT envoyer, lire_tout, erreur, relu_le IS NULL OR relu_le < DATE_SUB(NOW(), INTERVAL ? SECOND) AS du
               FROM google_agenda WHERE compte_id = ?',
            [GOOGLE_AGENDA_RELIRE_INTERVALLE, $compteId]
        );
    } catch (PDOException $e) {
        return;   // migration 021 pas encore jouée
    }
    if ($r === null || ((int) $r['envoyer'] !== 1 && (int) $r['lire_tout'] !== 1) || $r['erreur'] !== null || (int) $r['du'] !== 1) {
        return;
    }
    static $prevu = [];
    if (isset($prevu[$compteId])) {
        return;
    }
    $prevu[$compteId] = true;
    register_shutdown_function(static function () use ($compteId): void {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        }
        ignore_user_abort(true);
        @set_time_limit(90);
        try {
            googleAgendaRelire($compteId);
            googleAgendaLireTout($compteId);   // mission 171b
        } catch (Throwable $e) {
            error_log('google agenda : relecture interrompue, compte ' . $compteId . ' : ' . $e->getMessage());
        }
    });
}

/* ═══════════════════════════════════════════════════════════════
   MISSION 171b (chef, 08/12) : CHARLY LIT TOUT LE GOOGLE AGENDA

   Seulement si la case « Laisser Charly lire tout mon Google Agenda »
   est cochée (lire_tout, décochée par défaut). L'agenda principal,
   les 30 prochains jours (à partir d'aujourd'hui) : chaque passage
   relit cette fenêtre en entier (occurrences des événements répétés
   comprises) et met TimeCool en miroir. Un rendez-vous lu porte
   l'uid « gg_… » et google: true : il est en lecture seule dans
   TimeCool, ne repart jamais vers Google, et disparaît de TimeCool
   s'il disparaît de Google. Ce que TimeCool a envoyé (la marque
   timecool_uid) n'est jamais relu ici. Décocher la case ou
   désynchroniser retire ces rendez-vous de TimeCool.
   ═══════════════════════════════════════════════════════════════ */

/** Jours lus devant soi. */
const GOOGLE_AGENDA_LIRE_JOURS = 30;

/** Pages lues au plus (250 événements par page) ; au-delà, rien n'est retiré (dans le doute, on garde). */
const GOOGLE_AGENDA_LIRE_PAGES = 4;

/** L'uid TimeCool d'un événement lu dans Google. */
function googleAgendaUidLu(string $googleId): string
{
    return 'gg_' . substr(sha1($googleId), 0, 40);
}

/**
 * Le rendez-vous TimeCool d'un événement lu dans Google (fonction pure), ou null s'il ne doit pas venir :
 * annulé, envoyé par TimeCool (marque), lieu de travail, anniversaire de contact, ou sans date lisible.
 */
function googleAgendaRdvLu(array $item, string $fuseau): ?array
{
    $id = $item['id'] ?? null;
    if (!is_string($id) || $id === '' || ($item['status'] ?? '') === 'cancelled') {
        return null;
    }
    if (isset($item['extendedProperties']['private']['timecool_uid'])) {
        return null;   // envoyé par TimeCool : il y est déjà
    }
    if (in_array($item['eventType'] ?? 'default', ['workingLocation', 'birthday'], true)) {
        return null;
    }
    $uid = googleAgendaUidLu($id);
    $rdv = googleAgendaRdvDepuisGoogle(['id' => $uid, 'title' => '', 'mode' => 'user', 'cat' => 'perso',
        'calendarId' => 'cal_default', 'google' => true, 'googleId' => $id], $item, $fuseau);
    if ($rdv === null) {
        return null;
    }
    if (trim((string) ($rdv['title'] ?? '')) === '') {
        $rdv['title'] = 'Rendez-vous Google';
    }
    return $rdv;
}

/**
 * Le plan du miroir (fonction pure) : ce qui est écrit, ce qui est retiré.
 *
 * @param array  $items     événements de la fenêtre (events.list, singleEvents)
 * @param array  $existants uid gg_… => contenu décodé (non supprimés)
 * @param string $debut     premier jour de la fenêtre (AAAA-MM-JJ)
 * @param string $fin       dernier jour de la fenêtre (AAAA-MM-JJ)
 * @param bool   $complet   toute la fenêtre a été lue : on peut retirer ce qui manque
 * @return array ['ecrire' => [uid => rdv], 'retirer' => [uid, …]]
 */
function googleAgendaLecturePlan(array $items, array $existants, string $fuseau, string $debut, string $fin, bool $complet): array
{
    $vus = [];
    $ecrire = [];
    foreach ($items as $item) {
        $rdv = is_array($item) ? googleAgendaRdvLu($item, $fuseau) : null;
        if ($rdv === null) {
            continue;
        }
        $uid = $rdv['id'];
        $vus[$uid] = true;
        $avant = $existants[$uid] ?? null;
        if ($avant === null || json_encode($avant, JSON_UNESCAPED_UNICODE) !== json_encode($rdv, JSON_UNESCAPED_UNICODE)) {
            $ecrire[$uid] = $rdv;
        }
    }
    $retirer = [];
    if ($complet) {
        foreach ($existants as $uid => $rdv) {
            $date = is_array($rdv) ? (string) ($rdv['date'] ?? '') : '';
            $finRdv = is_array($rdv) && is_string($rdv['dateFin'] ?? null) ? $rdv['dateFin'] : $date;
            // Seulement ce qui touche la fenêtre lue : le passé reste tel qu'il était.
            if (!isset($vus[$uid]) && $finRdv >= $debut && $date <= $fin) {
                $retirer[] = (string) $uid;
            }
        }
    }
    return ['ecrire' => $ecrire, 'retirer' => $retirer];
}

/** Retire de TimeCool tous les rendez-vous lus dans Google (case décochée, ou désynchronisation). */
function googleAgendaRetirerLecture(int $compteId): void
{
    $lus = Db::tous(
        "SELECT uid FROM elements WHERE compte_id = ? AND type = 'rdv' AND supprime = 0 AND uid LIKE 'gg\\_%'",
        [$compteId]
    );
    $ecritures = [];
    foreach ($lus as $r) {
        $ecritures[] = ['compte_id' => $compteId, 'type' => 'rdv', 'uid' => (string) $r['uid'], 'contenu' => null];
    }
    if ($ecritures !== []) {
        elementsPoser($ecritures);
    }
}

/** Un passage de lecture large pour un compte (case cochée), ou le retrait (case décochée). */
function googleAgendaLireTout(int $compteId): void
{
    $l = googleAgendaLiaison($compteId);
    if ($l === null || $l['erreur'] !== null || !array_key_exists('relu_le', $l)) {
        return;
    }
    if ((int) $l['lire_tout'] !== 1) {
        googleAgendaRetirerLecture($compteId);
        return;
    }
    $verrou = 'google_agenda_' . $compteId;
    if ((int) (Db::un('SELECT GET_LOCK(?, 20) AS ok', [$verrou])['ok'] ?? 0) !== 1) {
        return;
    }
    try {
        Db::req('UPDATE google_agenda SET relu_le = NOW() WHERE compte_id = ?', [$compteId]);
        $acces = googleAgendaAcces($compteId);
        if ($acces === null) {
            return;
        }
        $compte = Db::un('SELECT fuseau FROM comptes WHERE id = ?', [$compteId]);
        $fuseau = is_string($compte['fuseau'] ?? null) && $compte['fuseau'] !== '' ? $compte['fuseau'] : 'Europe/Paris';
        $zone = new DateTimeZone($fuseau);
        $jour = new DateTime('today', $zone);
        $debut = $jour->format('Y-m-d');
        $finFenetre = (clone $jour)->modify('+' . GOOGLE_AGENDA_LIRE_JOURS . ' days');
        $fin = (clone $finFenetre)->modify('-1 day')->format('Y-m-d');

        $items = [];
        $page = null;
        $complet = false;
        for ($n = 0; $n < GOOGLE_AGENDA_LIRE_PAGES; $n++) {
            $q = ['timeMin' => $jour->format(DATE_RFC3339), 'timeMax' => $finFenetre->format(DATE_RFC3339),
                'singleEvents' => 'true', 'orderBy' => 'startTime', 'maxResults' => 250];
            if ($page !== null) {
                $q['pageToken'] = $page;
            }
            [$code, $d] = googleAppel('GET', GOOGLE_AGENDA_EVENEMENTS . '?' . http_build_query($q), ['jeton' => $acces]);
            if ($code !== 200) {
                error_log('google agenda : lecture large refusee (' . $code . ') compte ' . $compteId);
                return;   // rien ne change : dans le doute, on garde
            }
            foreach ((array) ($d['items'] ?? []) as $it) {
                if (is_array($it)) {
                    $items[] = $it;
                }
            }
            if (!is_string($d['nextPageToken'] ?? null)) {
                $complet = true;
                break;
            }
            $page = $d['nextPageToken'];
        }

        $existants = [];
        foreach (Db::tous(
            "SELECT uid, contenu FROM elements WHERE compte_id = ? AND type = 'rdv' AND supprime = 0 AND uid LIKE 'gg\\_%'",
            [$compteId]
        ) as $r) {
            $existants[(string) $r['uid']] = json_decode((string) $r['contenu'], true);
        }
        $plan = googleAgendaLecturePlan($items, $existants, $fuseau, $debut, $fin, $complet);
        $ecritures = [];
        foreach ($plan['ecrire'] as $uid => $rdv) {
            $ecritures[] = ['compte_id' => $compteId, 'type' => 'rdv', 'uid' => $uid, 'contenu' => $rdv];
        }
        foreach ($plan['retirer'] as $uid) {
            $ecritures[] = ['compte_id' => $compteId, 'type' => 'rdv', 'uid' => $uid, 'contenu' => null];
        }
        if ($ecritures !== []) {
            elementsPoser($ecritures);
        }
    } finally {
        Db::un('SELECT RELEASE_LOCK(?)', [$verrou]);
    }
}


/* ═══════════════════════════════════════════════════════════════
   MISSION 156 (Charles, 02/12) : un e-mail de bienvenue part tout seul juste après l'inscription (e-mail ou Google, les
   deux finissent par POST /inscription) : une seule fois par compte, puisqu'il part à la création ; jamais d'envoi
   rétroactif. Habillage à part (emailBienvenueHabille) : celui des rappels (emailHabille) ne change pas. Couleurs et
   logo de timecool.fr (TIME rouge, COOL jaune, les quatre points, les étoiles de l'appli, boutons en pilule).
   Pas pour les comptes d'essai (@exemple-timecool.fr, « sonde. », « e2erdv ») ni en mode_test (vérifications).
   L'envoi a lieu une fois la réponse partie : il ne ralentit pas l'inscription, et un échec ne la fait jamais échouer.
   WhatsApp : le numéro vient de config.php (whatsapp_contact, rempli sur le serveur, jamais dans le dépôt) ; vide : pas
   de bouton, et la phrase devient « Réponds à cet e-mail. ». Les réponses vont à email_reponse, sinon à l'expéditeur.
   ═══════════════════════════════════════════════════════════════ */

/** Le lien wa.me du numéro de config.php (chiffres seulement, au format international), ou '' sans numéro. */
function bienvenueLienWhatsapp(): string
{
    $n = preg_replace('/\D+/', '', (string) Conf::get('whatsapp_contact', ''));
    if ($n === null || $n === '') {
        return '';
    }
    if (str_starts_with($n, '00')) {
        $n = substr($n, 2);
    } elseif (strlen($n) === 10 && $n[0] === '0') {
        $n = '33' . substr($n, 1);
    }
    if (strlen($n) < 8 || strlen($n) > 15) {
        return '';
    }
    return 'https://wa.me/' . $n . '?text=' . rawurlencode('Bonjour TimeCool, ');
}

/** Ce compte reçoit-il la bienvenue ? Jamais les comptes d'essai ni pendant les vérifications (mode_test). */
function bienvenueDoitPartir(array $compte): bool
{
    $email = strtolower(trim((string) ($compte['email'] ?? '')));
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return false;
    }
    if (str_ends_with($email, '@exemple-timecool.fr') || str_starts_with($email, 'sonde.') || str_contains($email, 'e2erdv')) {
        return false;
    }
    return Conf::get('mode_test', false) !== true;
}

/** Un bouton « pilule », comme ceux de timecool.fr (tableau : Outlook ne connaît ni border-radius sur <a> ni padding sûr). */
function bienvenueBouton(string $lien, string $texte, string $fond): string
{
    return '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px auto;"><tr>'
        . '<td align="center" bgcolor="' . $fond . '" style="border-radius:999px; background:' . $fond . ';">'
        . '<a href="' . htmlspecialchars($lien, ENT_QUOTES, 'UTF-8') . '" style="display:inline-block; padding:13px 26px; '
        . 'font-family:Arial,Helvetica,sans-serif; font-size:15px; font-weight:bold; color:#ffffff; text-decoration:none; '
        . 'border-radius:999px;">' . htmlspecialchars($texte, ENT_QUOTES, 'UTF-8') . '</a></td></tr></table>';
}

/** L'habillage de la bienvenue : les couleurs et le logo de timecool.fr. */
function emailBienvenueHabille(string $titre, string $corpsHtml): string
{
    $point = static function (string $couleur): string {
        return '<span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:' . $couleur . '; margin:0 2px;"></span>';
    };
    $points = $point('#1a73e8') . $point('#ea4335') . $point('#fbbc04') . $point('#34a853');
    return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<title>' . htmlspecialchars($titre, ENT_QUOTES, 'UTF-8') . '</title></head>'
        . '<body style="margin:0; padding:0; background:#f5f7fb;">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fb; padding:28px 12px;"><tr><td align="center">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px; background:#ffffff; border:1px solid #e6e9f2; '
        .   'border-radius:18px; font-family:Arial,Helvetica,sans-serif; overflow:hidden;">'
        // Les quatre couleurs du logo, en bandeau.
        . '<tr><td style="padding:0; font-size:0; line-height:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
        .   '<td height="5" style="background:#1a73e8;"></td><td height="5" style="background:#ea4335;"></td>'
        .   '<td height="5" style="background:#fbbc04;"></td><td height="5" style="background:#34a853;"></td></tr></table></td></tr>'
        . '<tr><td style="padding:26px 28px 4px; text-align:center;">'
        .   '<img src="https://timecool.fr/app/icone-192.png" width="64" height="64" alt="" style="display:block; margin:0 auto 10px; border:0; border-radius:14px;">'
        .   '<div style="font-size:26px; font-weight:800; letter-spacing:-0.3px;"><span style="color:#ea4335;">TIME</span><span style="color:#fbbc04;">COOL</span></div>'
        .   '<div style="margin-top:6px;">' . $points . '</div>'
        .   '<div style="font-size:12px; color:#4a4f68; margin-top:8px;">Votre agenda intelligent</div>'
        . '</td></tr>'
        . '<tr><td style="padding:22px 28px 6px; text-align:center;"><div style="font-size:22px; font-weight:bold; color:#111529;">'
        .   htmlspecialchars($titre, ENT_QUOTES, 'UTF-8') . '</div></td></tr>'
        . '<tr><td style="padding:6px 28px 26px; font-size:15px; color:#4a4f68; line-height:1.6;">' . $corpsHtml . '</td></tr>'
        . '<tr><td style="padding:16px 28px 24px; border-top:1px solid #e6e9f2; font-size:11.5px; color:#8a8fa3; text-align:center; line-height:1.5;">'
        .   'TimeCool — <a href="https://timecool.fr" style="color:#1a73e8; text-decoration:none;">timecool.fr</a>'
        . '</td></tr>'
        . '</table></td></tr></table></body></html>';
}

/** Le message de bienvenue (texte de Charles du 02/12) : ['sujet', 'texte', 'html']. */
function emailBienvenue(string $prenom): array
{
    $prenom = trim($prenom);
    $wa = bienvenueLienWhatsapp();
    $app = 'https://timecool.fr/app/';
    $bonjour = 'Bonjour' . ($prenom !== '' ? ' ' . $prenom : '') . ',';
    $aide = $wa !== '' ? 'Réponds à cet e-mail, ou écris-nous sur WhatsApp.' : 'Réponds à cet e-mail.';
    $texte = $bonjour . "\n\n"
        . "Merci de ton inscription sur TimeCool.\n\n"
        . "Pour bien commencer, essaie ceci :\n"
        . "1. Ouvre Charly IA et touche « Voir la démonstration ».\n"
        . "2. Dis-lui simplement : « Crée-moi un rendez-vous demain à 15h ».\n\n"
        . 'Ouvrir TimeCool : ' . $app . "\n\n"
        . "Une question, ou quelque chose qui ne marche pas comme tu veux ?\n"
        . $aide . "\n"
        . ($wa !== '' ? 'Écrire à TimeCool sur WhatsApp : ' . $wa . "\n" : '')
        . "\nÀ très vite,\nL'équipe TimeCool\n";
    // Les espaces avant « : », « ? », « » » et après « « » sont insécables : jamais un guillemet seul en début de ligne.
    $nb = static function (string $s): string { return str_replace(['« ', ' »', ' :', ' ?'], ['«&nbsp;', '&nbsp;»', '&nbsp;:', '&nbsp;?'], $s); };
    $e = static function (string $s) use ($nb): string { return $nb(htmlspecialchars($s, ENT_QUOTES, 'UTF-8')); };
    $etape = static function (string $n, string $couleur, string $contenu) use ($nb): string {
        $contenu = $nb($contenu);
        return '<tr><td width="34" valign="top" style="padding:6px 0;"><div style="width:26px; height:26px; border-radius:50%; background:' . $couleur
            . '; color:#ffffff; font-weight:bold; font-size:14px; line-height:26px; text-align:center;">' . $n . '</div></td>'
            . '<td valign="top" style="padding:8px 0 6px; font-size:15px; color:#111529; line-height:1.5;">' . $contenu . '</td></tr>';
    };
    $html = '<p style="margin:0 0 12px; color:#111529;">' . $e($bonjour) . '</p>'
        . '<p style="margin:0 0 16px;">Merci de ton inscription sur TimeCool.</p>'
        . '<p style="margin:0 0 6px; font-weight:bold; color:#111529;">Pour bien commencer, essaie ceci&nbsp;:</p>'
        . '<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 14px; background:#f5f7fb; border-radius:12px; padding:8px 14px;">'
        .   $etape('1', '#1a73e8', 'Ouvre Charly IA et touche « Voir la démonstration ».')
        .   $etape('2', '#34a853', 'Dis-lui simplement : « Crée-moi un rendez-vous demain à 15h ».')
        . '</table>'
        . bienvenueBouton($app, 'Ouvrir TimeCool', '#1a73e8')
        . '<p style="margin:20px 0 6px;">Une question, ou quelque chose qui ne marche pas comme tu veux&nbsp;?<br>' . $e($aide) . '</p>'
        . ($wa !== '' ? bienvenueBouton($wa, 'Écrire à TimeCool sur WhatsApp', '#25a244') : '')
        . '<p style="margin:20px 0 0; color:#111529;">À très vite,<br>L’équipe TimeCool</p>';
    return ['sujet' => 'Bienvenue sur TimeCool', 'texte' => $texte, 'html' => emailBienvenueHabille('Bienvenue sur TimeCool', $html)];
}

/* ═══════════════════════════════════════════════════════════════
   MISSION 217 (Charles, 26/12) : les heures calmes. Réglage tc_heures_calmes du compte (« 21:30-06:30 » ou « aucune »),
   envoyé par l'application ; défaut de 21h30 à 6h30 pour tous, comptes existants compris. De lui-même, le serveur n'envoie
   que la bienvenue : pendant ces heures, elle attend leur fin (table bienvenues_en_attente, servie chaque minute par la
   tâche des rappels). Les rappels de rendez-vous et les alertes de sécurité (mission 213) partent toujours.
   Le serveur ne connaît pas l'heure du téléphone : il compte à l'heure de Paris, comme les rappels par e-mail.
   ═══════════════════════════════════════════════════════════════ */

/** « 21:30-06:30 » → [1290, 390] (minutes) ; « aucune » → null ; rien de lisible → le défaut [1290, 390]. */
function heuresCalmesLire(?string $v): ?array
{
    if ($v === 'aucune') {
        return null;
    }
    if ($v !== null && preg_match('/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/', $v, $m)) {
        $d = (int) $m[1] * 60 + (int) $m[2];
        $f = (int) $m[3] * 60 + (int) $m[4];
        if ((int) $m[1] < 24 && (int) $m[3] < 24 && (int) $m[2] < 60 && (int) $m[4] < 60 && $d !== $f) {
            return [$d, $f];
        }
    }
    return [1290, 390];
}

/** Les heures calmes d'un compte, en minutes [début, fin], ou null (« à toute heure »). */
function heuresCalmesDuCompte(int $compteId): ?array
{
    $l = Db::un(
        "SELECT contenu FROM elements
          WHERE compte_id = ? AND type = 'reglage' AND uid = 'tc_heures_calmes'
            AND supprime = 0",
        [$compteId]
    );
    $d = $l === null ? null : json_decode((string) $l['contenu'], true);
    $v = is_array($d) && isset($d['v']) && is_string($d['v']) ? $d['v'] : null;
    return heuresCalmesLire($v);
}

/** Si $quand tombe dans ces heures calmes : le moment où elles finissent ; sinon null. */
function heuresCalmesFin(?array $hc, DateTime $quand): ?DateTime
{
    if ($hc === null) {
        return null;
    }
    [$d, $f] = $hc;
    $x = (int) $quand->format('G') * 60 + (int) $quand->format('i');
    $dedans = $d < $f ? ($x >= $d && $x < $f) : ($x >= $d || $x < $f);
    if (!$dedans) {
        return null;
    }
    $fin = (clone $quand)->setTime(intdiv($f, 60), $f % 60, 0);
    if ($fin <= $quand) {
        $fin->modify('+1 day');
    }
    return $fin;
}

/** La table des bienvenues qui attendent la fin des heures calmes. */
function bienvenuesEnAttenteTable(): void
{
    Db::req(
        'CREATE TABLE IF NOT EXISTS bienvenues_en_attente (
             compte_id   BIGINT UNSIGNED NOT NULL,
             a_partir_de DATETIME        NOT NULL,
             PRIMARY KEY (compte_id)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
}

/**
 * Pendant les heures calmes du compte, la bienvenue est mise de côté (true) : elle partira à leur fin.
 * Une panne de la base : false, la bienvenue part tout de suite plutôt que d'être perdue.
 */
function bienvenueAttendreHeuresCalmes(array $compte): bool
{
    try {
        $id = (int) ($compte['id'] ?? 0);
        if ($id <= 0) {
            return false;
        }
        $fin = heuresCalmesFin(heuresCalmesDuCompte($id), new DateTime('now', new DateTimeZone('Europe/Paris')));
        if ($fin === null) {
            return false;
        }
        bienvenuesEnAttenteTable();
        Db::req(
            'INSERT INTO bienvenues_en_attente (compte_id, a_partir_de) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE a_partir_de = VALUES(a_partir_de)',
            [$id, $fin->format('Y-m-d H:i:s')]
        );
        return true;
    } catch (Throwable $e) {
        error_log('bienvenue : mise en attente impossible, envoi tout de suite : ' . $e->getMessage());
        return false;
    }
}

/** Appelée chaque minute par la tâche des rappels : les bienvenues dont les heures calmes sont finies partent. */
function bienvenuesEnAttenteEnvoyer(): int
{
    $envoyees = 0;
    try {
        bienvenuesEnAttenteTable();
        $maintenant = (new DateTime('now', new DateTimeZone('Europe/Paris')))->format('Y-m-d H:i:s');
        $lignes = Db::tous(
            'SELECT b.compte_id, c.id, c.email, c.prenom, c.cloture_le
               FROM bienvenues_en_attente b
               LEFT JOIN comptes c ON c.id = b.compte_id
              WHERE b.a_partir_de <= ?
              LIMIT 50',
            [$maintenant]
        );
        foreach ($lignes as $l) {
            // La ligne est retirée d'abord : deux tâches en même temps n'envoient jamais deux fois.
            $pris = Db::req('DELETE FROM bienvenues_en_attente WHERE compte_id = ?', [(int) $l['compte_id']])->rowCount();
            if ($pris < 1 || $l['id'] === null || $l['cloture_le'] !== null || !bienvenueDoitPartir($l)) {
                continue;
            }
            try {
                $m = emailBienvenue((string) ($l['prenom'] ?? ''));
                $reponse = (string) Conf::get('email_reponse', Conf::get('email_expediteur', ''));
                $entetes = ($reponse !== '' && filter_var($reponse, FILTER_VALIDATE_EMAIL)) ? ['Reply-To: <' . $reponse . '>'] : [];
                envoyerEmail((string) $l['email'], $m['sujet'], $m['texte'], $m['html'], $entetes);
                $envoyees++;
            } catch (Throwable $e) {
                error_log('bienvenue : e-mail non envoye, compte ' . (int) $l['compte_id'] . ' : ' . $e->getMessage());
            }
        }
    } catch (Throwable $e) {
        error_log('bienvenues en attente : ' . $e->getMessage());
    }
    return $envoyees;
}

/* ═══════════════════════════════════════════════════════════════
   MISSION 218 (Charles, 26/12) : « 🎁 Inviter un ami ». Chaque compte a un code d'invitation (table invitation_codes,
   créée par l'API) : 10 caractères tirés au sort, qui ne disent ni e-mail ni numéro. Un ami qui s'inscrit avec ce code :
   les deux deviennent contacts l'un de l'autre (fiche avec nom et référence de compte, rien d'autre, champ ami218),
   et l'application l'annonce à chacun. Code inconnu, compte de l'invitant fermé, ou soi-même : rien, sans erreur.
   ═══════════════════════════════════════════════════════════════ */

function invitationCodesTable(): void
{
    Db::req(
        'CREATE TABLE IF NOT EXISTS invitation_codes (
             compte_id BIGINT UNSIGNED NOT NULL,
             code      VARCHAR(16)     NOT NULL,
             cree_le   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
             PRIMARY KEY (compte_id),
             UNIQUE KEY uk_invitation_code (code),
             CONSTRAINT fk_invitation_compte FOREIGN KEY (compte_id) REFERENCES comptes (id) ON DELETE CASCADE
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
}

/** Le code d'invitation du compte, créé à la première demande. */
function invitationCodeDuCompte(int $compteId): string
{
    invitationCodesTable();
    $l = Db::un('SELECT code FROM invitation_codes WHERE compte_id = ?', [$compteId]);
    if ($l !== null) {
        return (string) $l['code'];
    }
    // Sans lettres ni chiffres qui se confondent (l, 1, o, 0, i).
    $alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    for ($essai = 0; $essai < 5; $essai++) {
        $code = '';
        for ($i = 0; $i < 10; $i++) {
            $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }
        try {
            Db::req('INSERT INTO invitation_codes (compte_id, code) VALUES (?, ?)', [$compteId, $code]);
            return $code;
        } catch (PDOException $e) {
            $l = Db::un('SELECT code FROM invitation_codes WHERE compte_id = ?', [$compteId]);
            if ($l !== null) {
                return (string) $l['code'];   // une autre demande l'a créé en même temps
            }
        }
    }
    throw new RuntimeException('code d invitation impossible a creer');
}

/** L'invitant de ce code, ou null (code mal formé, inconnu, compte fermé). */
function invitationInvitant(?string $code): ?array
{
    if ($code === null || !preg_match('/^[a-z0-9]{6,16}$/i', $code)) {
        return null;
    }
    invitationCodesTable();
    return Db::un(
        'SELECT c.* FROM invitation_codes i JOIN comptes c ON c.id = i.compte_id
          WHERE i.code = ? AND c.cloture_le IS NULL LIMIT 1',
        [strtolower($code)]
    );
}

/**
 * Dans le carnet du titulaire : la fiche de cette personne, marquée ami218 (rôle « invitant » chez celui qui a invité,
 * « invite » chez l'ami). Une fiche qui existe déjà (même numéro, même e-mail ou même compte) est complétée ; une fiche
 * bloquée ne change pas.
 */
function invitationContact(array $titulaire, array $personne, string $role): void
{
    $tel = Empreinte::normaliserTelephone((string) ($personne['telephone'] ?? ''));
    $email = Empreinte::normaliserEmail((string) ($personne['email'] ?? ''));
    $ami = ['role' => $role, 'le' => date('c')];
    $fiches = Db::tous(
        'SELECT uid, contenu FROM elements
          WHERE compte_id = ? AND type = "contact" AND supprime = 0',
        [$titulaire['id']]
    );
    foreach ($fiches as $f) {
        $c = json_decode((string) $f['contenu'], true);
        if (!is_array($c)) {
            continue;
        }
        $memeTel = $tel !== '' && isset($c['phone']) && $c['phone'] !== ''
            && Empreinte::normaliserTelephone((string) $c['phone']) === $tel;
        $memeMail = $email !== '' && isset($c['email']) && $c['email'] !== ''
            && Empreinte::normaliserEmail((string) $c['email']) === $email;
        if ($memeTel || $memeMail || memeReference($c, $personne)) {
            if (!empty($c['blocked'])) {
                return;
            }
            if (empty($c['referenceCompte'])) {
                $c['referenceCompte'] = (string) $personne['reference'];
            }
            $c['isTimeCool'] = true;
            $c['ami218'] = $ami;
            elementsPoser([[
                'compte_id' => (int) $titulaire['id'], 'type' => 'contact',
                'uid' => (string) $f['uid'], 'contenu' => $c,
            ]]);
            return;
        }
    }
    $id = 'contact_' . bin2hex(random_bytes(6));
    elementsPoser([[
        'compte_id' => (int) $titulaire['id'], 'type' => 'contact', 'uid' => $id,
        'contenu'   => [
            'id'              => $id,
            'name'            => texteSur(trim(($personne['prenom'] ?? '') . ' ' . ($personne['nom'] ?? ''))),
            'phone'           => '',
            'email'           => '',
            'referenceCompte' => (string) $personne['reference'],
            'isTimeCool'      => true,
            'ami218'          => $ami,
            'createdAt'       => date('c'),
        ],
    ]]);
}

/** Inscription avec un code d'invitation : les deux deviennent contacts. true si c'est fait. */
function invitationAccepter(array $invite, ?string $code): bool
{
    if (empty($invite['id']) || empty($invite['reference'])) {
        return false;
    }
    $invitant = invitationInvitant($code);
    if ($invitant === null || (int) $invitant['id'] === (int) $invite['id']) {
        return false;
    }
    invitationContact($invitant, $invite, 'invitant');
    invitationContact($invite, $invitant, 'invite');
    return true;
}

/** Envoie la bienvenue une fois la réponse partie. Un échec est noté au journal, jamais remonté à l'inscription. */
function bienvenueEnvoyerPlusTard(array $compte): void
{
    if (!bienvenueDoitPartir($compte)) {
        return;
    }
    // Mission 217 : pendant les heures calmes du compte, elle part à leur fin (tâche des rappels).
    if (bienvenueAttendreHeuresCalmes($compte)) {
        return;
    }
    register_shutdown_function(static function () use ($compte): void {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        }
        ignore_user_abort(true);
        @set_time_limit(60);
        try {
            $m = emailBienvenue((string) ($compte['prenom'] ?? ''));
            $reponse = (string) Conf::get('email_reponse', Conf::get('email_expediteur', ''));
            $entetes = ($reponse !== '' && filter_var($reponse, FILTER_VALIDATE_EMAIL)) ? ['Reply-To: <' . $reponse . '>'] : [];
            envoyerEmail((string) $compte['email'], $m['sujet'], $m['texte'], $m['html'], $entetes);
        } catch (Throwable $e) {
            error_log('bienvenue : e-mail non envoye, compte ' . (int) ($compte['id'] ?? 0) . ' : ' . $e->getMessage());
        }
    });
}

/* ═══════════════════════════════════════════════════════════════
   MISSION 213 (Charles, 24/12) : alertes de sécurité du compte, comme Apple et Google.
   A. Un message « ton compte a été modifié » : mot de passe changé (dans l'appli, par « Mot de passe oublié »),
      compte supprimé (adresse lue avant l'effacement), Google Agenda relié ou délié. Il dit quoi, quand, et quoi
      faire si ce n'est pas lui.
   B. Une alerte douce à l'ouverture d'une session depuis un appareil que le compte n'a jamais utilisé : l'appareil en
      mots simples, la date et l'heure. Aucun blocage. Jamais pour la première connexion après l'inscription, ni pour un
      appareil connu, ni deux fois pour le même appareil.
      L'appareil : l'identifiant que la page garde sur l'appareil (TC_USER_ID, gardé à la déconnexion), envoyé à la
      connexion (appareil_id) ; on n'en garde qu'une empreinte, en tête de sessions.appareil (« tcid:<16 hex> »).
      Les sessions d'avant cette mission (sans empreinte) comptent par leur description (« un ordinateur Windows,
      navigateur Chrome ») : pas d'alerte en masse au premier passage après la mise en ligne.
   Canal : e-mail (emailHabille) si le compte a une adresse ; sinon un SMS court, sous le plafond du jour.
   Jamais pour les comptes d'essai (@exemple-timecool.fr, « sonde. », « e2erdv », rangés dans Tests) ni en mode_test.
   L'envoi a lieu une fois la réponse partie : il ne ralentit rien, et un échec ne fait jamais échouer la requête.
   ═══════════════════════════════════════════════════════════════ */

/** Compte d'essai ou contrôle automatique : aucune alerte. */
function alerteCompteEssai(array $c): bool
{
    $email = strtolower(trim((string) ($c['email'] ?? '')));
    if ($email !== '' && (str_ends_with($email, '@exemple-timecool.fr') || str_starts_with($email, 'sonde.') || str_contains($email, 'e2erdv'))) {
        return true;
    }
    if (!empty($c['range_tests_le'])) {
        return true;
    }
    return Conf::get('mode_test', false) === true;
}

/** « le jeudi 24 décembre 2026 à 15h42 (heure de Paris) ». */
function alerteQuand(): string
{
    $d = new DateTime('now', new DateTimeZone('Europe/Paris'));
    $jours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    $mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    $j = (int) $d->format('j');
    return 'le ' . $jours[(int) $d->format('w')] . ' ' . $j . ($j === 1 ? 'er' : '') . ' ' . $mois[(int) $d->format('n') - 1]
        . ' ' . $d->format('Y') . ' à ' . $d->format('G') . 'h' . $d->format('i') . ' (heure de Paris)';
}

/** L'appareil en mots simples, d'après ce que le navigateur dit de lui : « un ordinateur Windows, navigateur Chrome ». */
function alerteAppareilEnMots(string $ua): string
{
    if (stripos($ua, 'iPhone') !== false) { $quoi = 'un iPhone'; }
    elseif (stripos($ua, 'iPad') !== false) { $quoi = 'un iPad'; }
    elseif (stripos($ua, 'Android') !== false) { $quoi = stripos($ua, 'Mobile') !== false ? 'un téléphone Android' : 'une tablette Android'; }
    elseif (stripos($ua, 'CrOS') !== false) { $quoi = 'un Chromebook'; }
    elseif (stripos($ua, 'Windows') !== false) { $quoi = 'un ordinateur Windows'; }
    elseif (stripos($ua, 'Macintosh') !== false || stripos($ua, 'Mac OS X') !== false) { $quoi = 'un Mac'; }
    elseif (stripos($ua, 'Linux') !== false) { $quoi = 'un ordinateur Linux'; }
    else { $quoi = 'un appareil inconnu'; }

    if (preg_match('/; wv\)/', $ua)) { $par = 'application TimeCool'; }
    elseif (preg_match('/Edg(e|A|iOS)?\//', $ua)) { $par = 'navigateur Edge'; }
    elseif (preg_match('/OPR\/|Opera/', $ua)) { $par = 'navigateur Opera'; }
    elseif (stripos($ua, 'SamsungBrowser') !== false) { $par = 'navigateur Samsung Internet'; }
    elseif (preg_match('/Firefox\/|FxiOS\//', $ua)) { $par = 'navigateur Firefox'; }
    elseif (preg_match('/Chrome\/|CriOS\//', $ua)) { $par = 'navigateur Chrome'; }
    elseif (stripos($ua, 'Safari') !== false) { $par = 'navigateur Safari'; }
    else { $par = ''; }
    return $par === '' ? $quoi : $quoi . ', ' . $par;
}

/** L'e-mail : titre, « Bonjour <prénom>, », les paragraphes, « — TimeCool ». */
function alerteMessage(string $titre, string $prenom, array $paragraphes): array
{
    $e = static fn (string $t): string => htmlspecialchars($t, ENT_QUOTES, 'UTF-8');
    $bonjour = 'Bonjour' . (trim($prenom) !== '' ? ' ' . trim($prenom) : '') . ',';
    $html = '<p style="margin:0 0 14px;">' . $e($bonjour) . '</p>';
    foreach ($paragraphes as $p) {
        $html .= '<p style="margin:0 0 14px;">' . $e($p) . '</p>';
    }
    $html .= '<p style="margin:0;">— TimeCool</p>';
    return [
        'sujet' => 'TIMECOOL - ' . mb_strtoupper($titre, 'UTF-8'),
        'texte' => $bonjour . "\n\n" . implode("\n\n", $paragraphes) . "\n\n— TimeCool\n",
        'html'  => emailHabille($titre, $html),
    ];
}

/** Envoie l'alerte une fois la réponse partie : e-mail si le compte a une adresse, sinon SMS court. */
function alerteEnvoyer(array $compte, string $titre, array $paragraphes, string $sms): void
{
    if (alerteCompteEssai($compte)) {
        return;
    }
    $email  = trim((string) ($compte['email'] ?? ''));
    $tel    = trim((string) ($compte['telephone'] ?? ''));
    $prenom = (string) ($compte['prenom'] ?? '');
    $id     = (int) ($compte['id'] ?? 0);
    register_shutdown_function(static function () use ($email, $tel, $prenom, $id, $titre, $paragraphes, $sms): void {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        }
        ignore_user_abort(true);
        @set_time_limit(60);
        try {
            if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $m = alerteMessage($titre, $prenom, $paragraphes);
                envoyerEmail($email, $m['sujet'], $m['texte'], $m['html']);
            } elseif ($tel !== '' && smsEnvoisRecents(24, null, null) < (int) Conf::get('sms_plafond_jour', 300)) {
                smsEnvoyer($tel, $sms);
            }
        } catch (Throwable $e) {
            error_log('alerte compte (mission 213) : non envoyee, compte ' . $id . ' : ' . $e->getMessage());
        }
    });
}

/** Ce que la session garde de l'appareil : l'empreinte de son identifiant (s'il est venu), puis ce que dit le navigateur. */
function sessionAppareilMarque(?string $appareil): ?string
{
    $brut = Entree::corps()['appareil_id'] ?? null;
    $marque = (is_string($brut) && preg_match('/^[A-Za-z0-9_.\-]{6,64}$/', $brut))
        ? 'tcid:' . substr(hash('sha256', 'timecool-appareil|' . $brut), 0, 16) . ' '
        : '';
    $ua = (string) ($appareil ?? '');
    if ($marque === '' && $ua === '') {
        return null;
    }
    return mb_substr($marque . $ua, 0, 160);
}

/** B. Session ouverte par une connexion : un appareil jamais vu sur ce compte ? Alors une alerte douce. */
function alerteNouvelAppareil(int $compteId, int $sessionId, ?string $appareil): void
{
    try {
        $avant = Db::tous('SELECT appareil FROM sessions WHERE compte_id = ? AND id <> ?', [$compteId, $sessionId]);
        // Aucune session avant, ou seulement celle de l'inscription : c'est la première connexion, pas d'alerte.
        if (count($avant) <= 1) {
            return;
        }
        $a = (string) ($appareil ?? '');
        $marque = preg_match('/^(tcid:[0-9a-f]{16}) /', $a, $m) ? $m[1] . ' ' : '';
        $ua = $marque !== '' ? substr($a, strlen($marque)) : $a;
        $mots = alerteAppareilEnMots($ua);
        foreach ($avant as $r) {
            $x = (string) ($r['appareil'] ?? '');
            if ($marque !== '' && str_starts_with($x, $marque)) {
                return;   // cet appareil, déjà vu
            }
            $sansMarque = !str_starts_with($x, 'tcid:');
            // Une session d'avant la mission 213, ou une page sans identifiant : la description fait foi.
            if (($marque === '' || $sansMarque) && alerteAppareilEnMots((string) preg_replace('/^tcid:\S+ /', '', $x)) === $mots) {
                return;
            }
        }
        $c = Db::un('SELECT * FROM comptes WHERE id = ? AND cloture_le IS NULL', [$compteId]);
        if ($c === null) {
            return;
        }
        alerteEnvoyer($c, 'Nouvelle connexion à ton compte', [
            'Ton compte TimeCool vient d\'être ouvert sur un appareil qu\'il n\'avait jamais utilisé.',
            'Appareil : ' . $mots . '.',
            'Date : ' . alerteQuand() . '.',
            'C\'est toi ? Tu n\'as rien à faire.',
            'Ce n\'est pas toi ? Change ton mot de passe tout de suite : dans TimeCool, ouvre le menu, puis « Mon profil », et touche « Modifier mon mot de passe ». Tes autres appareils seront déconnectés.',
        ], 'TimeCool : ton compte vient d\'etre ouvert sur un nouvel appareil (' . $mots . '). Ce n\'est pas toi ? Change ton mot de passe dans Mon profil.');
    } catch (Throwable $e) {
        error_log('alerte nouvel appareil (mission 213) : ' . $e->getMessage());
    }
}

/** A. Les textes des changements du compte (mot de passe, suppression, Google Agenda). */
function alerteCompteModifie(array $compte, string $quoi, array $en = []): void
{
    $quand = alerteQuand();
    $changerMdp = 'Ce n\'est pas toi ? Change ton mot de passe tout de suite : dans TimeCool, ouvre le menu, puis « Mon profil », et touche « Modifier mon mot de passe ».';
    $oubli = 'Ce n\'est pas toi ? Choisis tout de suite un nouveau mot de passe : sur l\'écran de connexion de TimeCool, touche « Mot de passe oublié ? ». Puis écris-nous à contact@timecool.fr.';
    $google = isset($en['google']) && $en['google'] !== '' ? ' (' . $en['google'] . ')' : '';
    switch ($quoi) {
        case 'mot_de_passe':
            alerteEnvoyer($compte, 'Ton mot de passe a été changé', [
                'Le mot de passe de ton compte TimeCool a été changé ' . $quand . ', depuis l\'application.',
                'Tes autres appareils connectés à ce compte ont été déconnectés.',
                'C\'est toi ? Tu n\'as rien à faire.',
                $oubli,
            ], 'TimeCool : le mot de passe de ton compte a ete change. Ce n\'est pas toi ? Touche "Mot de passe oublie ?" sur l\'ecran de connexion.');
            return;
        case 'mot_de_passe_oublie':
            alerteEnvoyer($compte, 'Ton mot de passe a été changé', [
                'Le mot de passe de ton compte TimeCool a été changé ' . $quand . ', avec un code envoyé ' . (($en['canal'] ?? '') === 'email' ? 'par e-mail' : 'par SMS') . ' (« Mot de passe oublié ? »).',
                'Tous les appareils connectés à ce compte ont été déconnectés.',
                'C\'est toi ? Tu n\'as rien à faire.',
                $oubli,
            ], 'TimeCool : le mot de passe de ton compte a ete change. Ce n\'est pas toi ? Touche "Mot de passe oublie ?" sur l\'ecran de connexion.');
            return;
        case 'suppression':
            alerteEnvoyer($compte, 'Ton compte a été supprimé', [
                'Ton compte TimeCool a été supprimé ' . $quand . ', depuis l\'application.',
                'Ton compte et ses données ont été effacés de TimeCool.',
                'C\'est toi ? Tu n\'as rien à faire. Pour revenir un jour, crée un nouveau compte.',
                'Ce n\'est pas toi ? Écris-nous tout de suite à contact@timecool.fr.',
            ], 'TimeCool : ton compte a ete supprime. Ce n\'est pas toi ? Ecris a contact@timecool.fr.');
            return;
        case 'google_relie':
            alerteEnvoyer($compte, 'Google Agenda est synchronisé avec ton compte', [
                'Ton compte TimeCool est synchronisé avec Google Agenda' . $google . ' depuis ' . $quand . '.',
                'C\'est toi ? Tu n\'as rien à faire.',
                'Ce n\'est pas toi ? Dans TimeCool, ouvre le menu, puis « Synchroniser avec mon ancien agenda », et touche « Désynchroniser ». Puis change ton mot de passe : menu, « Mon profil », « Modifier mon mot de passe ».',
            ], 'TimeCool : ton compte est synchronise avec Google Agenda. Ce n\'est pas toi ? Desynchronise-le dans le menu, puis change ton mot de passe.');
            return;
        case 'google_delie':
            alerteEnvoyer($compte, 'Google Agenda n\'est plus synchronisé', [
                'Ton compte TimeCool n\'est plus synchronisé avec Google Agenda' . $google . ', depuis ' . $quand . '.',
                'Les rendez-vous déjà copiés restent dans Google Agenda.',
                'C\'est toi ? Tu n\'as rien à faire. Pour le synchroniser à nouveau : menu, puis « Synchroniser avec mon ancien agenda ».',
                $changerMdp,
            ], 'TimeCool : ton compte n\'est plus synchronise avec Google Agenda. Ce n\'est pas toi ? Change ton mot de passe dans Mon profil.');
            return;
    }
}

// Mission 200 : un passage après au moins 30 minutes sans activité du compte est une connexion (page administrateur).
connexionNoter();

switch ($route) {

    // ═══════════════════════════════════════════════════════════
    // VÉRIFICATION — demande d'un code par SMS ou email
    // ═══════════════════════════════════════════════════════════
    case 'POST /verification/demander':
        $canal = Entree::requis('canal', 10);
        if (!in_array($canal, ['sms', 'email'], true)) {
            Rep::erreur(400, 'canal_invalide', 'Canal attendu : sms ou email.');
        }
        $brut = Entree::requis('destination');

        if ($canal === 'email') {
            if (!filter_var($brut, FILTER_VALIDATE_EMAIL)) {
                Rep::erreur(400, 'email_invalide', 'Adresse email invalide.');
            }
            $destination = Empreinte::normaliserEmail($brut);
        } else {
            $destination = Empreinte::normaliserTelephone($brut);
            if (!preg_match('/^\+[1-9][0-9]{7,14}$/', $destination)) {
                Rep::erreur(400, 'telephone_invalide', 'Numéro de téléphone invalide.');
            }
        }
        $destEmpreinte = Empreinte::stockable($destination);

        // Mission 80 : les vieilles demandes partent (le numéro y est en clair), puis les contrôles du SMS.
        Db::req('DELETE FROM verifications WHERE cree_le < DATE_SUB(NOW(), INTERVAL 1 DAY)');
        $sansEnvoi = false;
        if ($canal === 'sms') {
            if (smsNumeroFictif($destination)) {
                if (!smsIpDeTest() && Conf::get('mode_test', false) !== true) {
                    Rep::erreur(400, 'telephone_invalide', 'Ce numéro ne peut pas recevoir de SMS : vérifie-le.');
                }
                $sansEnvoi = true;
            } elseif (str_starts_with($destination, '+33') && !preg_match('/^\+33[67]/', $destination)) {
                Rep::erreur(400, 'pas_un_portable', 'Il faut un numéro de portable (06 ou 07) : le code arrive par SMS.');
            } elseif (!smsNumeroAccepte($destination)) {
                Rep::erreur(400, 'pays_non_pris', 'Pour l’instant, TimeCool accepte les portables de France et d’Europe.');
            }
            if ((Entree::corps()['but'] ?? '') === 'inscription'
                && Db::un('SELECT id FROM comptes WHERE telephone = ? LIMIT 1', [$destination]) !== null) {
                Rep::erreur(409, 'numero_deja_inscrit',
                    'Ce numéro a déjà un compte TimeCool : connecte-toi, ou utilise « Mot de passe oublié ».');
            }
            if (!$sansEnvoi) {
                $dernier = Db::un(
                    "SELECT TIMESTAMPDIFF(SECOND, MAX(cree_le), NOW()) AS s FROM verifications
                      WHERE canal = 'sms' AND destination_empreinte = ?",
                    [$destEmpreinte]
                );
                $attente = (int) Conf::get('sms_renvoi_secondes', 60);
                if ($dernier !== null && $dernier['s'] !== null && (int) $dernier['s'] < $attente) {
                    Rep::erreur(429, 'renvoi_trop_tot', 'Un code vient de partir : attends une minute avant d’en demander un autre.');
                }
                if (smsEnvoisRecents(1, $destEmpreinte, null) >= (int) Conf::get('sms_max_numero_heure', 3)) {
                    Rep::erreur(429, 'trop_de_demandes', 'Trop de codes demandés pour ce numéro : réessaie dans une heure.');
                }
                if (smsEnvoisRecents(24, $destEmpreinte, null) >= (int) Conf::get('sms_max_numero_jour', 5)) {
                    Rep::erreur(429, 'trop_de_demandes', 'Trop de codes demandés pour ce numéro : réessaie demain.');
                }
                $ipB = isset($_SERVER['REMOTE_ADDR']) ? @inet_pton((string) $_SERVER['REMOTE_ADDR']) : false;
                if ($ipB !== false && $ipB !== null) {
                    if (smsEnvoisRecents(1, null, $ipB) >= (int) Conf::get('sms_max_ip_heure', 5)) {
                        Rep::erreur(429, 'trop_de_demandes', 'Trop de codes demandés depuis cette connexion : réessaie dans une heure.');
                    }
                    if (smsEnvoisRecents(24, null, $ipB) >= (int) Conf::get('sms_max_ip_jour', 15)) {
                        Rep::erreur(429, 'trop_de_demandes', 'Trop de codes demandés depuis cette connexion : réessaie demain.');
                    }
                }
                $plafond = (int) Conf::get('sms_plafond_jour', 300);
                if (smsEnvoisRecents(24, null, null) >= $plafond) {
                    smsAlerterPlafond($plafond);
                    Rep::erreur(429, 'envois_suspendus', 'Beaucoup d’inscriptions en ce moment : réessaie dans quelques heures.');
                }
            }
        }

        // Plafond par destination : empêche d'inonder un numéro de SMS
        // et de balayer les codes en multipliant les demandes.
        $recentes = Db::un(
            'SELECT COUNT(*) AS n FROM verifications
              WHERE destination_empreinte = ? AND cree_le > DATE_SUB(NOW(), INTERVAL 1 HOUR)',
            [$destEmpreinte]
        );
        if ((int) $recentes['n'] >= (int) Conf::get('verification_max_par_heure', 5)) {
            Rep::erreur(429, 'trop_de_demandes', 'Trop de demandes. Réessayez dans une heure.');
        }

        $code    = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $ref     = Jeton::reference();
        // Mission 80 : un code par SMS vaut 10 minutes.
        $minutes = $canal === 'sms' ? (int) Conf::get('verification_sms_minutes', 10) : (int) Conf::get('verification_minutes', 15);
        $ip      = $_SERVER['REMOTE_ADDR'] ?? null;

        Db::req(
            'INSERT INTO verifications (reference, canal, destination, destination_empreinte,
                 code_hash, ip_creation, expire_le)
             VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))',
            [
                $ref, $canal, $destination, $destEmpreinte,
                Jeton::hacher($code),
                $ip !== null ? @inet_pton($ip) : null,
                $minutes,
            ]
        );

        // Envoi réel — SMS via Twilio (voir la classe Sms dans lib.php).
        // TODO distinct, non couvert ici : l'email n'a encore aucun
        // fournisseur branché (SendGrid ou équivalent).
        $reponse = ['reference' => $ref, 'expire_dans_minutes' => $minutes,
                    'renvoi_dans_secondes' => (int) Conf::get('sms_renvoi_secondes', 60)];
        if (Conf::get('mode_test', false) === true || $sansEnvoi) {
            // Mission 80 : un compte de test (numéro fictif, adresse de test) lit son code à l'écran.
            $reponse['code_test'] = $code;
            $reponse['avertissement'] = 'Mode test actif : aucun message envoyé.';
        } elseif ($canal === 'sms') {
            try {
                smsEnvoyer($destination, "TimeCool : ton code est {$code}. Il est valable {$minutes} minutes.");
            } catch (Throwable $e) {
                error_log('TimeCool SMS verification: ' . $e->getMessage());
                // Un envoi raté ne compte pas dans les limites.
                Db::req('DELETE FROM verifications WHERE reference = ?', [$ref]);
                Rep::erreur(502, 'envoi_echoue', 'Le SMS n’a pas pu partir : réessaie dans un instant.');
            }
        } else {
            Rep::erreur(503, 'envoi_indisponible', 'Envoi par email pas encore disponible — utilisez le SMS.');
        }
        Rep::ok($reponse, 201);

    // ═══════════════════════════════════════════════════════════
    // VÉRIFICATION — validation du code, remise d'une preuve
    // ═══════════════════════════════════════════════════════════
    case 'POST /verification/valider':
        $ref  = Entree::requis('reference', 26);
        $code = Entree::requis('code', 6);

        $v = Db::un('SELECT * FROM verifications WHERE reference = ?', [$ref]);
        if ($v === null || $v['consomme_le'] !== null || strtotime($v['expire_le']) < time()) {
            Rep::erreur(410, 'verification_expiree', 'Cette vérification a expiré. Demandez un nouveau code.');
        }
        if ((int) $v['tentatives'] >= 5) {
            Rep::erreur(429, 'trop_de_tentatives', 'Trop d essais. Demandez un nouveau code.');
        }

        // La tentative est comptée avant la comparaison : un abandon en
        // cours de route ne redonne pas d'essai gratuit.
        Db::req('UPDATE verifications SET tentatives = tentatives + 1 WHERE id = ?', [$v['id']]);

        if (!hash_equals($v['code_hash'], Jeton::hacher($code))) {
            Rep::erreur(400, 'code_incorrect', 'Code incorrect.');
        }

        $preuve = Jeton::creer();
        Db::req(
            'UPDATE verifications
                SET valide_le = NOW(), preuve_hash = ?,
                    preuve_expire_le = DATE_ADD(NOW(), INTERVAL 30 MINUTE)
              WHERE id = ?',
            [Jeton::hacher($preuve), $v['id']]
        );
        Rep::ok(['preuve' => $preuve, 'canal' => $v['canal']]);

    // ═══════════════════════════════════════════════════════════
    // ⚠️ TEMPORAIRE — TEST TWILIO, À RETIRER APRÈS VÉRIFICATION ⚠️
    // Point d'entrée volontairement minimal : ni numéro ni message ne
    // sont pris en paramètre (donc pas d'oracle d'envoi vers un numéro
    // arbitraire) — seulement pour confirmer que la config Twilio
    // (twilio_account_sid / twilio_auth_token / twilio_numero_expediteur
    // dans config.php) fonctionne bout en bout. Authentifié malgré tout
    // par prudence (Auth::compte()). À supprimer une fois le SMS de test
    // reçu et confirmé — ou, si conservé plus longtemps que prévu, au
    // minimum restreindre à un compte admin identifié.
    // ═══════════════════════════════════════════════════════════
    // Mission 80 : réservé à l'administrateur, vers le numéro de SON compte, avec les clés de Configuration IA.
    // Mission 86 : même route pour OVHcloud (et son nom neutre /test/sms) ; la réponse dit quel fournisseur a servi.
    case 'POST /test/sms':
    case 'POST /test/sms-twilio':
        $moi = Auth::compte();
        if ((int) ($moi['admin'] ?? 0) !== 1) {
            Rep::erreur(403, 'acces_refuse', "Accès réservé à l'administrateur.");
        }
        $fournisseur = smsFournisseur();
        if ($fournisseur === null) {
            Rep::erreur(503, 'sms_non_configure',
                'Aucun envoi de SMS configuré : poser le compte SMS, l utilisateur API et son mot de passe OVHcloud (ou les clés Twilio) dans Configuration IA.');
        }
        $nomFournisseur = $fournisseur === 'ovh' ? 'OVHcloud' : 'Twilio';
        try {
            $envoi = smsEnvoyer((string) $moi['telephone'], 'Test TimeCool : les SMS fonctionnent.');
        } catch (Throwable $e) {
            error_log('TimeCool SMS test: ' . $e->getMessage());
            Rep::erreur(502, 'envoi_echoue', 'Envoi ' . $nomFournisseur . ' impossible : '
                . preg_replace('/^(OVHcloud|Twilio) : /', '', $e->getMessage()));
        }
        Rep::ok([
            'envoye'          => true,
            'fournisseur'     => $nomFournisseur,
            'expediteur'      => $envoi['expediteur'] ?? null,
            'credits_restants' => $envoi['credits'] ?? null,
            'vers'            => '…' . substr((string) $moi['telephone'], -2),
        ]);

    // ═══════════════════════════════════════════════════════════
    // ⚠️ TEMPORAIRE — TEST D'ENVOI D'E-MAIL, À RETIRER AVANT LE LANCEMENT
    //
    // La route de mot de passe oublié tait les échecs d'envoi pour ne pas
    // révéler si un compte existe : impossible, du dehors, de savoir si
    // le message part. Celle-ci le dit.
    //
    // Elle n'écrit qu'à l'adresse du compte connecté : on ne peut donc
    // s'en servir que pour s'écrire à soi-même.
    // ═══════════════════════════════════════════════════════════
    case 'POST /test/email':
        $moi = Auth::compte();
        try {
            envoyerEmail(
                $moi['email'],
                'TIMECOOL - TEST D ENVOI',
                "Bonjour,\n\nSi tu lis ce message, l'envoi d'e-mails de TimeCool "
                . "fonctionne.\n\n— TimeCool\n",
                emailHabille('Test d envoi',
                    '<p style="margin:0;">Si tu lis ce message, l\'envoi d\'e-mails '
                    . 'de TimeCool fonctionne.</p>')
            );
        } catch (Throwable $e) {
            error_log('TimeCool test email: ' . $e->getMessage());
            Rep::erreur(502, 'envoi_echoue', 'Envoi impossible : ' . $e->getMessage());
        }
        Rep::ok(['envoye' => true, 'vers' => $moi['email']]);

    // ═══════════════════════════════════════════════════════════
    // INSCRIPTION
    // ═══════════════════════════════════════════════════════════
    // ═══════════════════════════════════════════════════════════
    // Mission 89 (Charles, 15/11) : avant tout SMS, ce qui a deja un compte, champ par champ (l adresse e-mail, le
    // numero, ou les deux). Limite par adresse IP : inscription_controle_ip_heure (20 par defaut).
    // ═══════════════════════════════════════════════════════════
    case 'POST /inscription/controler':
        $ipC = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        $maxC = (int) Conf::get('inscription_controle_ip_heure', 20);
        if (PHP_SAPI === 'cli-server') {
            $maxC = max($maxC, 1000);   // API locale : les suites passent souvent ; la limite a sa propre verification
        }
        if ($ipC !== '' && !inscriptionControleCompter(
            rtrim((string) Conf::get('limites_dossier', __DIR__ . '/../private/limites'), '/'), inscriptionControleCle($ipC), $maxC
        )) {
            Rep::erreur(429, 'trop_de_demandes', 'Trop de demandes. Réessayez dans une heure.');
        }
        $corpsC = Entree::corps();
        $emailC = is_string($corpsC['email'] ?? null) ? trim(mb_substr($corpsC['email'], 0, 254)) : '';
        $telC = is_string($corpsC['telephone'] ?? null) ? Empreinte::normaliserTelephone(mb_substr($corpsC['telephone'], 0, 20)) : '';
        $emailPris = $emailC !== '' && filter_var($emailC, FILTER_VALIDATE_EMAIL) !== false
            && Db::un('SELECT id FROM comptes WHERE email = ? LIMIT 1', [Empreinte::normaliserEmail($emailC)]) !== null;
        $telPris = preg_match('/^\+[1-9][0-9]{7,14}$/', $telC) === 1
            && Db::un('SELECT id FROM comptes WHERE telephone = ? LIMIT 1', [$telC]) !== null;
        Rep::ok(['email_deja_inscrit' => $emailPris, 'numero_deja_inscrit' => $telPris]);

    // Mission 218 : mon code d'invitation, pour « 🎁 Inviter un ami ».
    case 'GET /invitation/code':
        $compte = Auth::compte();
        Rep::ok(['code' => invitationCodeDuCompte((int) $compte['id'])]);

    case 'POST /inscription':
        $email = Entree::requis('email');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Rep::erreur(400, 'email_invalide', 'Adresse email invalide.');
        }
        $motDePasse = Entree::corps()['mot_de_passe'] ?? '';
        if (!is_string($motDePasse) || mb_strlen($motDePasse) < 10) {
            Rep::erreur(400, 'mot_de_passe_faible', 'Le mot de passe doit faire au moins 10 caractères.');
        }

        $telephone = Empreinte::normaliserTelephone(Entree::requis('telephone', 20));
        $emailNorm = Empreinte::normaliserEmail($email);

        /*
         * Preuve de vérification. Quand elle est exigée, c'est elle qui
         * empêche de s'inscrire avec un email ou un numéro qui ne vous
         * appartient pas.
         *
         * Le réglage verification_obligatoire permet de la suspendre le
         * temps des tests. Une preuve valide reste honorée dans les deux
         * cas : désactiver la contrainte n'invalide pas ce qui a été
         * réellement vérifié.
         */
        $v = null;
        $verifExigee = Conf::get('verification_obligatoire', true) === true;
        $preuve = Entree::texte('preuve', 64);
        $googleVerifie = false;

        /*
         * Un jeton Google valide vaut preuve de possession de l'adresse :
         * Google l'a deja verifiee, et le controle de concordance
         * ci-dessous garantit qu'il s'agit bien de celle qu'on inscrit.
         */
        $preuveGoogle = Entree::texte('preuve_google', 4096);
        if ($preuveGoogle !== null) {
            $audiences = Conf::get('google_client_ids', []);
            if (!is_array($audiences) || $audiences === []) {
                Rep::erreur(503, 'google_non_configure', 'Connexion Google non configurée.');
            }
            $claimsG = Google::verifier($preuveGoogle, $audiences);
            if (!hash_equals(Empreinte::normaliserEmail((string) $claimsG['email']), $emailNorm)) {
                Rep::erreur(403, 'verification_non_concordante',
                    'Le compte Google ne correspond pas à l email fourni.');
            }
            $googleVerifie = true;
        }

        if ($verifExigee && $preuve === null && !$googleVerifie) {
            Rep::erreur(403, 'verification_requise', 'Vérification préalable obligatoire.');
        }

        if ($preuve !== null) {
            $v = Db::un(
                'SELECT * FROM verifications
                  WHERE preuve_hash = ? AND consomme_le IS NULL
                    AND valide_le IS NOT NULL AND preuve_expire_le > NOW()',
                [Jeton::hacher($preuve)]
            );
            if ($v === null) {
                if ($verifExigee) {
                    Rep::erreur(403, 'verification_requise', 'Vérification absente, expirée ou déjà utilisée.');
                }
            } else {
                // La destination vérifiée doit être celle qu'on inscrit :
                // sinon on pourrait vérifier son propre numéro puis créer
                // un compte avec celui de quelqu'un d'autre.
                $attendue = $v['canal'] === 'email' ? $emailNorm : $telephone;
                if (!hash_equals($v['destination'], $attendue)) {
                    Rep::erreur(403, 'verification_non_concordante',
                        'La vérification ne correspond pas à l identifiant fourni.');
                }
            }
        }

        // Mission 80 : avec verification_sms_inscription, le portable est confirmé par SMS (Google compris).
        if (Conf::get('verification_sms_inscription', false) === true) {
            if (smsNumeroFictif($telephone)
                && (!preg_match('/@exemple-timecool\.fr$/', $emailNorm) || (!smsIpDeTest() && Conf::get('mode_test', false) !== true))) {
                Rep::erreur(400, 'telephone_invalide', 'Ce numéro ne peut pas recevoir de SMS : vérifie-le.');
            }
            if ($v === null || $v['canal'] !== 'sms') {
                Rep::erreur(403, 'verification_sms_requise', 'Confirme d’abord ton numéro de portable avec le code reçu par SMS.');
            }
        }

        $compte = [
            'reference'           => Jeton::reference(),
            'email'               => $emailNorm,
            'email_empreinte'     => Empreinte::stockable($emailNorm),
            'telephone'           => $telephone,
            'telephone_empreinte' => Empreinte::stockable($telephone),
            'mot_de_passe_hash'   => password_hash($motDePasse, algoMotDePasse()),
            'prenom'              => texteSur(Entree::requis('prenom', 100)),
            'nom'                 => texteSur((string) Entree::requis('nom', 100)),
            'ville'               => texteSur(Entree::requis('ville', 120)),
            'code_postal'         => texteSur(Entree::requis('code_postal', 16)),
            'pays'                => Entree::texte('pays', 2) ?? 'FR',
            'langue'              => Entree::texte('langue', 5) ?? 'fr',
            'fuseau'              => Entree::texte('fuseau', 64) ?? 'Europe/Paris',
        ];

        try {
            Db::req(
                'INSERT INTO comptes (reference, email, email_empreinte, telephone,
                     telephone_empreinte, mot_de_passe_hash, prenom, nom, ville,
                     code_postal, pays, langue, fuseau)
                 VALUES (:reference, :email, :email_empreinte, :telephone,
                     :telephone_empreinte, :mot_de_passe_hash, :prenom, :nom, :ville,
                     :code_postal, :pays, :langue, :fuseau)',
                $compte
            );
        } catch (PDOException $e) {
            // 23000 = violation de contrainte d'unicité.
            if ($e->getCode() === '23000') {
                // Mission 89 : dire lequel des deux a deja un compte, jamais « cet email ou ce numero ».
                if (Db::un('SELECT id FROM comptes WHERE email = ? LIMIT 1', [$emailNorm]) !== null) {
                    Rep::erreur(409, 'email_deja_inscrit', 'Cette adresse e-mail a déjà un compte TimeCool.');
                }
                if (Db::un('SELECT id FROM comptes WHERE telephone = ? LIMIT 1', [$telephone]) !== null) {
                    Rep::erreur(409, 'numero_deja_inscrit', 'Ce numéro de portable a déjà un compte TimeCool.');
                }
                Rep::erreur(409, 'compte_existant', 'Un compte existe déjà avec cet email ou ce numéro.');
            }
            throw $e;
        }

        $id = (int) Db::pdo()->lastInsertId();

        // Mission 85 (Charles, 14/11) : le rappel par e-mail est allumé dès l'inscription (délai par défaut : une heure).
        // Écrit comme le réglage de l'appareil (tc_rappel_email) : l'interrupteur des Paramètres le montre sur chaque
        // appareil du compte. Un échec ici n'empêche pas l'inscription.
        try {
            elementsPoser([[
                'compte_id' => $id, 'type' => 'reglage', 'uid' => 'tc_rappel_email',
                'contenu' => ['id' => 'tc_rappel_email', 'v' => '1'],
            ]]);
        } catch (Throwable $e) {
            error_log('rappel e-mail non allume pour le compte ' . $id . ' : ' . $e->getMessage());
        }

        // Utilisable des la premiere seconde : les relais prennent la cle de l administrateur, rien n est copie (mission 71).

        // La preuve est consommée : elle ne peut pas servir à créer un
        // second compte. Absente quand la vérification est suspendue —
        // email_verifie_le reste alors NULL, ce qui laisse une trace des
        // comptes créés sans preuve de possession.
        if ($v !== null) {
            Db::req('UPDATE verifications SET consomme_le = NOW() WHERE id = ?', [$v['id']]);
            if ($v['canal'] === 'email') {
                Db::req('UPDATE comptes SET email_verifie_le = NOW() WHERE id = ?', [$id]);
            }
        }
        if ($googleVerifie) {
            Db::req('UPDATE comptes SET email_verifie_le = NOW() WHERE id = ?', [$id]);
        }

        $ligne = Db::un('SELECT * FROM comptes WHERE id = ?', [$id]);

        // Mission 156 : l'e-mail de bienvenue, une fois la réponse partie (jamais pour un compte d'essai ; un échec n'y change rien).
        try {
            bienvenueEnvoyerPlusTard($ligne ?? []);
        } catch (Throwable $e) {
            error_log('bienvenue : non programmee, compte ' . $id . ' : ' . $e->getMessage());
        }

        // Mission 218 : inscrit avec le lien d'un ami, les deux deviennent contacts. Un code inconnu : rien, sans erreur.
        try {
            $codeInvitation = Entree::corps()['invitation'] ?? null;
            invitationAccepter($ligne ?? [], is_string($codeInvitation) && strlen($codeInvitation) <= 40 ? $codeInvitation : null);
        } catch (Throwable $e) {
            error_log('invitation : non appliquee, compte ' . $id . ' : ' . $e->getMessage());
        }

        Rep::ok([
            'compte'  => vueCompte($ligne),
            'session' => ouvrirSession($id, Entree::texte('appareil', 160)),
        ], 201);

    // ═══════════════════════════════════════════════════════════
    // CONNEXION
    // Accepte indifféremment un email ou un numéro de téléphone.
    // ═══════════════════════════════════════════════════════════
    case 'POST /connexion':
        $identifiant = Entree::requis('identifiant');
        $motDePasse  = Entree::corps()['mot_de_passe'] ?? '';

        $estEmail = str_contains($identifiant, '@');
        $empreinte = $estEmail
            ? Empreinte::email($identifiant)
            : Empreinte::telephone($identifiant);
        $colonne = $estEmail ? 'email_empreinte' : 'telephone_empreinte';

        // Les comptes clos sont chargés eux aussi : le tri se fait plus
        // bas, une fois le mot de passe vérifié.
        $c = Db::un("SELECT * FROM comptes WHERE $colonne = ?", [$empreinte]);

        // Réponse identique que le compte existe ou non, et vérification
        // menée dans les deux cas : ni le message ni le temps de réponse
        // ne révèlent l'existence d'un compte.
        $factice = '$2y$12$' . str_repeat('a', 53);
        $valide = password_verify(
            is_string($motDePasse) ? $motDePasse : '',
            $c['mot_de_passe_hash'] ?? $factice
        );
        if ($c === null || !$valide) {
            Rep::erreur(401, 'identifiants_invalides', 'Identifiant ou mot de passe incorrect.');
        }

        /*
         * Mot de passe correct : c est le propriétaire du compte. On peut
         * donc lui dire pourquoi il n entre pas — un tiers, lui, n a
         * jamais atteint cette ligne.
         *
         * Auparavant un compte clos recevait « identifiant ou mot de
         * passe incorrect », et son propriétaire cherchait une faute de
         * frappe qui n existait pas.
         */
        if ($c['bloque_le'] !== null) {
            Rep::erreur(403, 'compte_suspendu',
                'Votre compte a été suspendu. Écrivez à contact@timecool.fr.');
        }
        if ($c['cloture_le'] !== null) {
            Rep::erreur(403, 'compte_cloture', 'Ce compte a été clôturé.');
        }

        if (password_needs_rehash($c['mot_de_passe_hash'], algoMotDePasse())) {
            Db::req('UPDATE comptes SET mot_de_passe_hash = ? WHERE id = ?', [
                password_hash($motDePasse, algoMotDePasse()),
                $c['id'],
            ]);
        }
        Db::req('UPDATE comptes SET derniere_connexion = NOW() WHERE id = ?', [$c['id']]);

        Rep::ok([
            'compte'  => vueCompte($c),
            'session' => ouvrirSession((int) $c['id'], Entree::texte('appareil', 160)),
        ]);

    // ═══════════════════════════════════════════════════════════
    // CONNEXION AVEC UN COMPTE GOOGLE
    //
    // Le jeton est verifie ici, contre les cles publiques de Google.
    // Un compte existant ouvre une session ; sinon l'application est
    // invitee a completer l'inscription, notre table exigeant un
    // telephone, une ville et un code postal que Google ne fournit pas.
    // ═══════════════════════════════════════════════════════════
    case 'POST /connexion/google':
        $idToken = Entree::requis('id_token', 4096);
        $audiences = Conf::get('google_client_ids', []);
        if (!is_array($audiences) || $audiences === []) {
            Rep::erreur(503, 'google_non_configure', 'Connexion Google non configurée.');
        }
        $claims = Google::verifier($idToken, $audiences);

        $emailNorm = Empreinte::normaliserEmail((string) $claims['email']);
        $c = Db::un(
            'SELECT * FROM comptes WHERE email_empreinte = ? AND cloture_le IS NULL',
            [Empreinte::stockable($emailNorm)]
        );

        if ($c === null) {
            // Pas un echec : l'application enchaine sur le formulaire,
            // pre-rempli avec ce que Google a deja verifie.
            Rep::ok([
                'compte_existant' => false,
                'prefill' => [
                    'email'  => $emailNorm,
                    'prenom' => (string) ($claims['given_name'] ?? ''),
                    'nom'    => (string) ($claims['family_name'] ?? ''),
                ],
            ]);
        }

        Db::req('UPDATE comptes SET derniere_connexion = NOW() WHERE id = ?', [$c['id']]);
        // Google a verifie cette adresse : on l'acte si ce n'etait pas fait.
        if ($c['email_verifie_le'] === null) {
            Db::req('UPDATE comptes SET email_verifie_le = NOW() WHERE id = ?', [$c['id']]);
        }
        Rep::ok([
            'compte_existant' => true,
            'compte'  => vueCompte($c),
            'session' => ouvrirSession((int) $c['id'], Entree::texte('appareil', 160)),
        ]);

    // ═══════════════════════════════════════════════════════════
    case 'POST /deconnexion':
        $c = Auth::compte();
        Db::req('UPDATE sessions SET revoque_le = NOW() WHERE id = ?', [$c['session_id']]);
        Rep::ok();

    // ═══════════════════════════════════════════════════════════
    case 'GET /moi':
        Rep::ok(['compte' => vueCompte(Auth::compte())]);

    // ═══════════════════════════════════════════════════════════
    // SYNCHRONISATION ENTRE UTILISATEURS
    // L'application envoie des empreintes, jamais le carnet en clair.
    // Réponse : les empreintes qui correspondent à un compte inscrit.
    // ═══════════════════════════════════════════════════════════
    case 'POST /contacts/detecter':
        Auth::compte();
        $empreintes = Entree::corps()['empreintes'] ?? null;
        if (!is_array($empreintes) || $empreintes === []) {
            Rep::erreur(400, 'empreintes_manquantes', 'Fournir un tableau « empreintes ».');
        }
        if (count($empreintes) > 500) {
            Rep::erreur(413, 'trop_d_empreintes', 'Maximum 500 empreintes par appel.');
        }
        // Filtrage strict : seules des empreintes SHA-256 sont acceptées.
        $propres = array_values(array_filter(
            $empreintes,
            static fn($e) => is_string($e) && preg_match('/^[0-9a-f]{64}$/', $e) === 1
        ));
        if ($propres === []) {
            Rep::ok(['inscrits' => []]);
        }

        // L'application transmet des empreintes non poivrées : c'est ici,
        // et seulement ici, que le poivre est appliqué. Il ne quitte
        // jamais le serveur.
        $versClient = [];
        foreach ($propres as $publique) {
            $versClient[Empreinte::poivrer($publique)] = $publique;
        }
        $poivrees = array_keys($versClient);

        $trous = implode(',', array_fill(0, count($poivrees), '?'));
        $lignes = Db::tous(
            "SELECT reference, prenom, email_empreinte, telephone_empreinte
               FROM comptes
              WHERE cloture_le IS NULL
                AND (email_empreinte IN ($trous) OR telephone_empreinte IN ($trous))",
            array_merge($poivrees, $poivrees)
        );

        // La réponse renvoie l'empreinte telle que le client l'a envoyée,
        // pour qu'il puisse la rapprocher de son contact, plus le strict
        // nécessaire à l'ouverture du flux applicatif.
        $inscrits = [];
        foreach ($lignes as $l) {
            foreach (['email_empreinte', 'telephone_empreinte'] as $col) {
                if (isset($versClient[$l[$col]])) {
                    $inscrits[] = [
                        'empreinte' => $versClient[$l[$col]],
                        'reference' => $l['reference'],
                        'prenom'    => $l['prenom'],
                    ];
                }
            }
        }
        Rep::ok(['inscrits' => $inscrits]);

    // ═══════════════════════════════════════════════════════════
    // PRISE DE RENDEZ-VOUS ENTRE COMPTES
    // ═══════════════════════════════════════════════════════════

    /*
     * Demande de rendez-vous.
     *
     * Deux issues, et le demandeur ne peut pas les distinguer d'un
     * refus : soit le titulaire a décoché « Toujours attendre ma
     * validation », le connaît et a des créneaux libres, et on les lui
     * propose ; soit non, et la demande part dans les deux messageries,
     * où le titulaire choisit lui-même. Un inconnu, un contact bloqué ou
     * une validation exigée tombent dans le second cas sans jamais
     * l'apprendre.
     */
    case 'POST /rdv/demander':
        $moi = Auth::compte();
        $cible = compteParReference(Entree::requis('reference', 26));
        if ($cible === null) {
            Rep::erreur(404, 'compte_introuvable', 'Ce contact n a pas de compte TimeCool.');
        }
        if ((int) $cible['id'] === (int) $moi['id']) {
            Rep::erreur(400, 'soi_meme', 'Vous ne pouvez pas vous prendre rendez-vous.');
        }

        $titre = texteSur((string) (Entree::texte('titre', 200) ?? trim($moi['prenom'] . ' ' . $moi['nom'])));
        $typeRdv = typeRdvValide(Entree::corps()['type'] ?? null);
        // Mission 122 : facultatif, une phrase courte (« J'aimerais demain (jeudi 19 novembre). »).
        $souhait = Entree::texte('souhait', 120);
        $souhait = $souhait === null || trim($souhait) === '' ? null : texteSur(trim($souhait));

        /*
         * Bloque par le destinataire : rien n est cree chez lui (ni rendez-vous,
         * ni message, ni notification), et la reponse est celle d une premiere
         * demande ordinaire. Le demandeur ne peut pas le deviner (Charles, 11/10).
         * Sa propre messagerie garde l echo de sa demande, comme d habitude :
         * la page l y envoie chercher.
         */
        if (demandeurBloque((int) $cible['id'], $moi)) {
            $texte = messageDemandeRdv($moi, $cible, $typeRdv, $souhait);
            // Le meme identifiant que verrait un compte ordinaire : sa derniere demande vers cette personne.
            $dernier = Db::un(
                'SELECT id FROM rdv WHERE organisateur_id = ? AND invite_compte_id = ? ORDER BY id DESC LIMIT 1',
                [$moi['id'], $cible['id']]
            );
            $rdvId = $dernier === null ? 0 : (int) $dernier['id'];
            // Deuxieme clic : comme une demande ordinaire deja en attente, rien n est
            // reecrit et la reponse est celle de la reprise.
            $reprise = echoDemandeRecent($moi, $cible, $texte, (int) Conf::get('rdv_demande_jours', 7));
            if (!$reprise) {
                messagePoser($moi, $cible, $texte, $rdvId > 0 ? $rdvId : null, null, 'demande_rdv', null, $typeRdv, true);
            }
            Rep::ok(reponseDemandeEnMessagerie($cible, $rdvId, $reprise));
        }

        $categoriesRdv = categoriesPourRdvAutomatique((int) $cible['id'], $moi);
        $creneaux = $categoriesRdv !== [] ? creneauxLibres((int) $cible['id'], 3, $categoriesRdv) : [];

        /*
         * Une seule demande en attente à la fois vers la même personne.
         *
         * Sans cela, chaque clic créait une demande et déposait un
         * message : trois essais, et le destinataire recevait trois fois
         * la même chose. On reprend celle qui attend déjà.
         */
        // Les demandes restées sans réponse au-delà du délai sont
        // abandonnées : sinon la première d'entre elles bloquerait pour
        // toujours toute nouvelle demande vers cette personne.
        $jours = (int) Conf::get('rdv_demande_jours', 7);
        Db::req(
            'UPDATE rdv SET statut = "expire"
              WHERE organisateur_id = ? AND invite_compte_id = ? AND statut = "attente"
                AND cree_le < DATE_SUB(NOW(), INTERVAL ? DAY)',
            [$moi['id'], $cible['id'], $jours]
        );

        $enAttente = Db::un(
            'SELECT id, cree_le FROM rdv
              WHERE organisateur_id = ? AND invite_compte_id = ? AND statut = "attente"
              ORDER BY id DESC LIMIT 1',
            [$moi['id'], $cible['id']]
        );
        $reprise = $enAttente !== null;

        if ($reprise) {
            $rdvId = (int) $enAttente['id'];
            // Les créneaux d'une demande reprise sont recalculés :
            // l'agenda du destinataire a pu changer entre-temps.
            Db::req('DELETE FROM rdv_creneaux WHERE rdv_id = ?', [$rdvId]);
            if ($typeRdv !== null) {
                Db::req('UPDATE rdv SET type = ? WHERE id = ?', [$typeRdv, $rdvId]);
            }
        } else {
            Db::req(
                'INSERT INTO rdv (organisateur_id, invite_compte_id, titre, statut, type)
                 VALUES (?, ?, ?, "attente", ?)',
                [$moi['id'], $cible['id'], $titre, $typeRdv]
            );
            $rdvId = (int) Db::pdo()->lastInsertId();
        }

        if ($creneaux === []) {
            // Agenda plein, pas encore configuré, ou accès bloqué : la
            // même réponse dans les trois cas. Le message n'est déposé
            // qu'à la première demande.
            if (!$reprise) {
                messagePoser($moi, $cible, messageDemandeRdv($moi, $cible, $typeRdv, $souhait), $rdvId, null, 'demande_rdv',
                    identiteDemandeur((int) $cible['id'], $moi), $typeRdv);
            }
            envoyerAbsenceSiBesoin($cible, $moi);
            Rep::ok(reponseDemandeEnMessagerie($cible, $rdvId, $reprise));
        }

        foreach ($creneaux as $rang => $c) {
            $debut = $c['date'] . ' ' . str_pad((string) $c['heure'], 2, '0', STR_PAD_LEFT) . ':00:00';
            Db::req(
                'INSERT INTO rdv_creneaux (rdv_id, rang, debut, fin, libelle)
                 VALUES (?, ?, ?, DATE_ADD(?, INTERVAL 1 HOUR), ?)',
                [$rdvId, $rang + 1, $debut, $debut, $c['libelle']]
            );
        }
        envoyerAbsenceSiBesoin($cible, $moi);
        Rep::ok(['mode' => 'creneaux', 'rdv' => $rdvId, 'creneaux' => $creneaux]);

    /*
     * Le demandeur retient un créneau : le rendez-vous s inscrit dans
     * LES DEUX agendas, en une seule transaction.
     */
    case 'POST /rdv/choisir':
        $moi = Auth::compte();
        $rdvId = Entree::entier('rdv');
        $rang = Entree::entier('rang');
        if ($rdvId === null || $rang === null) {
            Rep::erreur(400, 'champs_manquants', 'Champs rdv et rang requis.');
        }

        $rdv = Db::un(
            'SELECT * FROM rdv WHERE id = ? AND organisateur_id = ? AND statut = "attente"',
            [$rdvId, $moi['id']]
        );
        if ($rdv === null) {
            Rep::erreur(404, 'rdv_introuvable', 'Cette demande n’est plus valable.');
        }
        $creneau = Db::un('SELECT * FROM rdv_creneaux WHERE rdv_id = ? AND rang = ?', [$rdvId, $rang]);
        if ($creneau === null) {
            Rep::erreur(404, 'creneau_introuvable', 'Créneau inconnu.');
        }
        $cible = Db::un('SELECT * FROM comptes WHERE id = ?', [$rdv['invite_compte_id']]);
        if ($cible === null) {
            Rep::erreur(410, 'compte_absent', 'Le compte destinataire n existe plus.');
        }

        /*
         * Un seul choix passe, et seulement si le créneau est encore libre.
         * (Campagne de tests du 07/10 : deux demandeurs obtenaient le même
         * créneau, un créneau rempli entre-temps par le titulaire se
         * réservait quand même, deux choix simultanés répondaient 200 tous
         * les deux.) Tout se joue dans une transaction : à la moindre
         * raison de refuser, la demande reste « en attente ».
         */
        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            $pris = Db::req(
                'UPDATE rdv SET statut = "choisi", repondu_le = NOW()
                  WHERE id = ? AND organisateur_id = ? AND statut = "attente"',
                [$rdvId, $moi['id']]
            );
            if ($pris->rowCount() === 0) {
                $pdo->rollBack();
                Rep::erreur(404, 'rdv_introuvable', 'Cette demande n’est plus valable.');
            }
            // L'agenda du titulaire est verrouillé le temps de la vérification et de l'écriture.
            Db::un('SELECT id FROM comptes WHERE id = ? FOR UPDATE', [$cible['id']]);
            // Temps libre du titulaire (sauf contact autorise) ou contact bloque depuis :
            // meme refus neutre qu un creneau pris.
            $catsRetenues = categoriesPourPrendreRdv((int) $cible['id'], $moi);
            if ($catsRetenues === []
                || creneauDansTempsProtege((int) $cible['id'], $catsRetenues, (string) $creneau['debut'], (string) $creneau['fin'])
                || !creneauRetenuEstLibre((int) $cible['id'], (string) $creneau['debut'], (string) $creneau['fin'])) {
                $pdo->rollBack();
                Rep::erreur(409, 'creneau_pris', 'Ce créneau vient d’être pris. Redemande un rendez-vous pour voir les créneaux libres.');
            }

        $debut = strtotime($creneau['debut']);
        $fin = strtotime($creneau['fin']);
        $typeRdv = typeRdvValide($rdv['type'] ?? null);
        // Mission 149 : en visio, le lien du titulaire (celui qui reçoit la demande), joint chez les deux.
        $lienVisio = $typeRdv === 'visio' ? lienVisioDuCompte((int) $cible['id']) : null;
        $entree = static function (string $titre, ?string $contact = null) use ($debut, $fin, $rdvId, $typeRdv, $lienVisio): array {
            return [
                ...($contact !== null ? ['contact' => $contact] : []),
                ...($typeRdv !== null ? ['type' => $typeRdv] : []),
                ...visioDuRdv($typeRdv, $lienVisio, false),
                'id'     => 'tc_rdv_' . $rdvId,
                'date'   => date('Y-m-d', $debut),
                'startH' => (int) date('G', $debut), 'startM' => (int) date('i', $debut),
                'endH'   => (int) date('G', $fin),   'endM'   => (int) date('i', $fin),
                'title'  => $titre,
                'cat'    => 'travail',
                'mode'   => 'user',
            ];
        };

            Db::req('UPDATE rdv_creneaux SET retenu = 1 WHERE id = ?', [$creneau['id']]);

            // Chacun voit le nom de l'autre dans son agenda (sans balise : texteSur).
            // Mission 149 : sans lien, la marque visioSansLien chez le titulaire (la cible) seulement.
            elementsPoser([
                ['compte_id' => (int) $moi['id'], 'type' => 'rdv', 'uid' => 'tc_rdv_' . $rdvId,
                 'contenu' => $entree('RDV ' . texteSur($cible['prenom'] . ' ' . $cible['nom']), ficheContactDe((int) $moi['id'], $cible))],
                ['compte_id' => (int) $cible['id'], 'type' => 'rdv', 'uid' => 'tc_rdv_' . $rdvId,
                 'contenu' => $entree('RDV ' . texteSur($moi['prenom'] . ' ' . $moi['nom']), ficheContactDe((int) $cible['id'], $moi)) + visioDuRdv($typeRdv, $lienVisio, true)],
            ]);

            messagePoser(
                $moi, $cible,
                'Rendez-vous confirmé' . motTypeMessage($typeRdv) . ' : ' . $creneau['libelle'] . ' à '
                    . date('H\\hi', $debut) . '.',
                $rdvId,
                null, null, null, null, false,
                // Mission 149 : le lien à part du texte (le texte peut être traduit, pas le lien) ; la page en fait un bouton.
                $lienVisio !== null ? ['visio' => $lienVisio] : null
            );
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Rep::ok([
            'date'   => date('Y-m-d', $debut),
            'heure'  => date('H:i', $debut),
            'libelle' => $creneau['libelle'],
        ]);

    /*
     * Rendez-vous a plusieurs : les creneaux ou tout le monde (ou presque)
     * est libre. Rien n est garde cote serveur entre la recherche et la
     * confirmation : tout est reverifie au moment de confirmer.
     */
    case 'POST /rdv/groupe/proposer':
        $moi = Auth::compte();
        $corps = Entree::corps();
        $duree = (int) ($corps['duree'] ?? 1);
        if ($duree < 1 || $duree > 3) {
            $duree = 1;
        }
        $typeRdv = typeRdvValide($corps['type'] ?? null) ?? 'physique';
        $sansAcces = [];
        $sansAccesRefs = [];
        $invites = invitesRdvGroupe($moi, $corps['references'] ?? null, $sansAcces, $sansAccesRefs);
        // Mission 46 : une période (jamais dans le passé, 31 jours au plus), le nombre voulu (1 à 40) et le nombre par
        // jour (1 à 12). Sans ces champs, comme avant : de demain à J+14, le meilleur de chaque jour, trois en tout.
        $jourValide = static fn(?string $d): ?string => ($d !== null && preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) === 1 && strtotime($d) !== false) ? $d : null;
        $depuis = $jourValide(Entree::texte('depuis', 10));
        $jusqua = $jourValide(Entree::texte('jusqua', 10));
        if ($depuis !== null && $depuis < date('Y-m-d')) {
            $depuis = date('Y-m-d');
        }
        if ($jusqua !== null) {
            if ($depuis === null) {
                $depuis = date('Y-m-d', strtotime('+1 day'));
            }
            if ($jusqua < $depuis) {
                $jusqua = $depuis;
            }
            $borne = date('Y-m-d', strtotime('+30 day', strtotime($depuis)));
            if ($jusqua > $borne) {
                $jusqua = $borne;
            }
        }
        $combien = Entree::entier('combien');
        $combien = ($combien !== null && $combien >= 1 && $combien <= 40) ? $combien : 3;
        $parJour = Entree::entier('par_jour');
        $parJour = ($parJour !== null && $parJour >= 1 && $parJour <= 12) ? $parJour : 1;
        $des = Entree::entier('des');
        $des = ($des !== null && $des >= 8 && $des <= 19) ? $des : 8;
        // Mission 204 : mes_plages = false quand l'organisateur a dit lui-même l'heure (mission 194) : son choix, sans ses plages.
        $mesPlages = !(array_key_exists('mes_plages', $corps) && $corps['mes_plages'] === false);
        $creneaux = $invites === [] ? [] : creneauxCommuns((int) $moi['id'], $invites, $duree, $combien, $depuis, $jusqua, $parJour, $des, $mesPlages);
        Rep::ok([
            'creneaux'   => $creneaux,
            'invites'    => array_column($invites, 'prenom'),
            'sans_acces' => $sansAcces,
            'sans_acces_refs' => $sansAccesRefs,
            'duree'      => $duree,
            'type'       => $typeRdv,
        ]);

    case 'POST /rdv/groupe/confirmer':
        $moi = Auth::compte();
        $corps = Entree::corps();
        $jour = (string) ($corps['date'] ?? '');
        $heure = (int) ($corps['heure'] ?? -1);
        $duree = (int) ($corps['duree'] ?? 1);
        // Mission 204 : hors de 8h-20h (jusqu'à 23h), seulement dans les plages de l'organisateur pour ses invités (vérifié plus bas).
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $jour) || $duree < 1 || $duree > 3
            || $heure < 0 || $heure + $duree > 23) {
            Rep::erreur(400, 'creneau_invalide', 'Creneau invalide.');
        }
        $debutTs = strtotime($jour . sprintf(' %02d:00:00', $heure));
        if ($debutTs === false || $debutTs <= time() || $debutTs > strtotime('+30 day')) {
            Rep::erreur(400, 'creneau_invalide', 'Creneau invalide.');
        }
        $typeRdv = typeRdvValide($corps['type'] ?? null) ?? 'physique';
        // Mission 46 : le titre et la catégorie du questionnaire « Créer un nouveau rdv » ; sans eux, comme avant (les prénoms, Travail).
        $titreDonne = Entree::texte('titre', 120);
        $titreDonne = $titreDonne === null ? null : (texteSur($titreDonne) !== '' ? texteSur($titreDonne) : null);
        // Mission 194 (chef, 11/12) : le sujet dit à Charly (« lancement du nouveau projet ») devient le titre entier du rendez-vous
        // chez tout le monde, et le message reçu le cite. Sans titre_seul (questionnaire « Créer un nouveau rdv »), comme avant.
        $titreSeul = $titreDonne !== null && !empty($corps['titre_seul']);
        $titreCap = $titreDonne === null ? '' : mb_strtoupper(mb_substr($titreDonne, 0, 1)) . mb_substr($titreDonne, 1);
        $catDonnee = Entree::texte('cat', 20);
        if ($catDonnee !== null && !in_array($catDonnee, ['travail', 'sante', 'famille', 'amis', 'sport', 'voyages', 'personnel', 'perso'], true)) {
            $catDonnee = null;
        }
        // Mission 118 : le lieu dit dans la phrase (« au 25 avenue de Wagram à Paris »), inscrit chez tout le monde.
        $lieuDonne = Entree::texte('lieu', 255);
        $lieuDonne = $lieuDonne === null || trim($lieuDonne) === '' ? null : texteSur(trim($lieuDonne));
        $sansAcces = [];
        $invites = invitesRdvGroupe($moi, $corps['references'] ?? null, $sansAcces);
        if ($invites === []) {
            Rep::erreur(409, 'creneau_pris', 'Personne n est joignable pour ce rendez-vous.');
        }
        if ($heure < 8 || $heure + $duree > 20) {
            $dispoOrg = dispoDuCompte((int) $moi['id']);
            $catsOrg = categoriesOrganisateurGroupe((int) $moi['id'], $invites);
            $heuresOrg = ($catsOrg !== [] && organisateurAPlages($dispoOrg, $catsOrg))
                ? heuresPermisesDuJour($dispoOrg, $catsOrg, (int) date('w', $debutTs)) : [];
            for ($k = 0; $k < $duree; $k++) {
                if (!in_array($heure + $k, $heuresOrg, true)) {
                    Rep::erreur(400, 'creneau_invalide', 'Creneau invalide.');
                }
            }
        }
        $debutSql = date('Y-m-d H:i:s', $debutTs);
        $finTs = $debutTs + $duree * 3600;
        $finSql = date('Y-m-d H:i:s', $finTs);
        $jsem = (int) date('w', $debutTs);

        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            // Verrous dans l ordre des identifiants : deux confirmations
            // croisees ne peuvent pas s attendre l une l autre.
            $ids = array_merge([(int) $moi['id']], array_column($invites, 'id'));
            sort($ids);
            foreach ($ids as $idCompte) {
                Db::un('SELECT id FROM comptes WHERE id = ? FOR UPDATE', [$idCompte]);
            }
            if (!creneauRetenuEstLibre((int) $moi['id'], $debutSql, $finSql)) {
                $pdo->rollBack();
                Rep::erreur(409, 'creneau_pris', 'Ce creneau vient d etre pris dans ton agenda. Relance la recherche.');
            }
            $inclus = [];
            $exclus = [];
            foreach ($invites as $inv) {
                $permises = heuresPermisesDuJour(dispoDuCompte($inv['id']), $inv['categories'], $jsem);
                if (personneDisponible(rdvOccupation($inv['id']), $permises, $jour, $heure, $duree)) {
                    $inclus[] = $inv;
                } else {
                    $exclus[] = $inv['prenom'];
                }
            }
            if ($inclus === []) {
                $pdo->rollBack();
                Rep::erreur(409, 'creneau_pris', 'Plus personne n est libre sur ce creneau. Relance la recherche.');
            }

            $uid = 'tc_grp_' . bin2hex(random_bytes(8));
            $moiNom = texteSur(trim($moi['prenom'] . ' ' . $moi['nom']));
            // Mission 107d : les invités (référence, prénom) restent dans le rendez-vous de chacun : « Je suis malade » les
            // retrouve pour les prévenir (un rendez-vous à plusieurs n'a pas de fiche contact unique).
            // Mission 149 : en visio, le lien de celui qui organise, joint chez tout le monde.
            $lienVisio = $typeRdv === 'visio' ? lienVisioDuCompte((int) $moi['id']) : null;
            $entree = static function (string $noms, array $avec = []) use ($jour, $heure, $duree, $uid, $typeRdv, $titreDonne, $catDonnee, $lieuDonne, $lienVisio, $titreSeul, $titreCap): array {
                // Mission 111 : « RDV Michel Martin », « RDV Alice, Chloé : boire un verre ».
                $titre = $titreSeul ? $titreCap : 'RDV ' . $noms . ($titreDonne !== null ? ' : ' . $titreDonne : '');
                return [
                    'invites' => $avec,
                    ...visioDuRdv($typeRdv, $lienVisio, false),
                    'id'     => $uid,
                    'type'   => $typeRdv,
                    'date'   => $jour,
                    'startH' => $heure, 'startM' => 0,
                    'endH'   => $heure + $duree, 'endM' => 0,
                    'title'  => mb_substr($titre, 0, 120),
                    'cat'    => $catDonnee ?? 'travail',
                    'mode'   => 'user',
                ] + ($lieuDonne !== null ? ['lieu' => $lieuDonne] : []);
            };
            $prenomsInclus = array_column($inclus, 'prenom');
            $personne = static fn(array $compte, string $prenom): array => ['reference' => (string) $compte['reference'], 'prenom' => $prenom];
            $tous = array_map(static fn(array $inv): array => $personne($inv['compte'], $inv['prenom']), $inclus);
            $ecritures = [[
                'compte_id' => (int) $moi['id'], 'type' => 'rdv', 'uid' => $uid,
                'contenu'   => $entree(implode(', ', $prenomsInclus), $tous),
            ]];
            // Mission 149 : sans lien, la marque visioSansLien chez celui qui organise seulement.
            $ecritures[0]['contenu'] += visioDuRdv($typeRdv, $lienVisio, true);
            foreach ($inclus as $inv) {
                $autres = array_values(array_filter($prenomsInclus, static fn(string $p): bool => $p !== $inv['prenom']));
                $avec = array_merge([$personne($moi, texteSur((string) $moi['prenom']))],
                    array_values(array_filter($tous, static fn(array $t): bool => $t['reference'] !== (string) $inv['compte']['reference'])));
                $ecritures[] = [
                    'compte_id' => $inv['id'], 'type' => 'rdv', 'uid' => $uid,
                    'contenu'   => $entree(implode(', ', array_merge([$moiNom], $autres)), $avec),
                ];
            }
            elementsPoser($ecritures);

            $joursNoms = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
            $moisNoms = ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
                         'août', 'septembre', 'octobre', 'novembre', 'décembre'];
            $libelle = $joursNoms[$jsem] . ' ' . (int) date('j', $debutTs) . ' ' . $moisNoms[(int) date('n', $debutTs)];
            foreach ($inclus as $inv) {
                $autres = array_values(array_filter($prenomsInclus, static fn(string $p): bool => $p !== $inv['prenom']));
                messagePoser(
                    $moi, $inv['compte'],
                    'Rendez-vous confirmé' . motTypeMessage($typeRdv) . ' : ' . ($titreSeul ? '« ' . $titreCap . ' », ' : '') . $libelle . ' à ' . date('H\hi', $debutTs)
                        . ', avec ' . implode(', ', array_merge([$moiNom], $autres)) . '.',
                    null, null, null, null, null, false,
                    $lienVisio !== null ? ['visio' => $lienVisio] : null   // mission 149
                );
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Rep::ok([
            'date'    => $jour,
            'heure'   => date('H:i', $debutTs),
            'libelle' => $libelle,
            'duree'   => $duree,
            'type'    => $typeRdv,
            'inclus'  => $prenomsInclus,
            'exclus'  => $exclus,
        ]);

    /* Message libre d un compte à un autre. */
    /*
     * Convocation de groupe (mission 27b, 12/10), sur les tables du schema initial (convocations : debut / fin DATETIME ;
     * convocation_reponses : compte_id, reponse sans_reponse / present / absent) : un horaire fixe par l organisateur, envoye dans la messagerie de
     * chaque membre qui a TimeCool (genre « convocation », boutons Present / Absent) ; chacun repond (/repondre) ;
     * l organisateur lit les reponses (/etat). Les references sans compte sont rendues telles quelles (sans_compte) :
     * l organisateur note ces membres a la main. Un membre qui a bloque l organisateur ne recoit rien, en silence.
     */
    case 'POST /convocations':
        $moi = Auth::compte();
        $corps = Entree::corps();
        $titre = texteSur(Entree::requis('titre', 120));
        $groupe = Entree::texte('groupe', 120);
        $jour = (string) ($corps['date'] ?? '');
        $debut = (string) ($corps['debut'] ?? '');
        $fin = (string) ($corps['fin'] ?? '');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $jour) || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $debut)
            || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $fin) || $fin <= $debut) {
            Rep::erreur(400, 'horaire_invalide', 'Jour ou horaire invalide.');
        }
        $ts = strtotime($jour . ' ' . $debut . ':00');
        // « hier » tolere : le jour du serveur peut etre en avance sur celui de l organisateur (fuseaux) — examen de la mission 27b.
        if ($ts === false || date('Y-m-d', $ts) !== $jour || $ts < strtotime('yesterday') || $ts > strtotime('+365 day')) {
            Rep::erreur(400, 'horaire_invalide', 'Jour ou horaire invalide.');
        }
        $references = $corps['references'] ?? [];
        if (!is_array($references) || count($references) > 30) {
            Rep::erreur(400, 'participants_invalides', 'Indiquez au plus 30 personnes.');
        }
        $membres = [];
        $sansCompte = [];
        $vus = [(int) $moi['id'] => true];
        foreach ($references as $ref) {
            if (!is_string($ref) || $ref === '') {
                continue;
            }
            $c = compteParReference($ref);
            if ($c === null) {
                $sansCompte[] = $ref;
                continue;
            }
            if (isset($vus[(int) $c['id']])) {
                continue;
            }
            $vus[(int) $c['id']] = true;
            $membres[] = $c;
        }
        // Plafond par compte (examen de la mission 27b) : 20 convocations par jour, chacune pouvant toucher 30 personnes.
        $parJour = Db::un('SELECT COUNT(*) AS n FROM convocations WHERE organisateur_id = ? AND cree_le > DATE_SUB(NOW(), INTERVAL 1 DAY)', [$moi['id']]);
        if ((int) ($parJour['n'] ?? 0) >= 20) {
            Rep::erreur(429, 'trop_de_demandes', 'Trop de convocations envoyées aujourd’hui. Réessaie demain.');
        }
        Db::req(
            // Le nom du groupe n a pas de colonne (groupe_id vise les groupes du serveur, inexistants ici) : il voyage dans le message.
            'INSERT INTO convocations (organisateur_id, titre, debut, fin) VALUES (?, ?, ?, ?)',
            [$moi['id'], $titre, $jour . ' ' . $debut . ':00', $jour . ' ' . $fin . ':00']
        );
        $convocationId = (int) Db::pdo()->lastInsertId();
        $quand = rdvLibelleJour($ts) . ' de ' . $debut . ' à ' . $fin;
        $texte = '📅 Convocation « ' . $titre . ' » — ' . $quand . ($groupe !== null ? ' (' . $groupe . ')' : '') . '. Réponds Présent ou Absent.';
        $envoyes = [];
        foreach ($membres as $c) {
            Db::req('INSERT INTO convocation_reponses (convocation_id, compte_id) VALUES (?, ?)', [$convocationId, $c['id']]);
            $bloque = demandeurBloque((int) $c['id'], $moi);
            messagePoser($moi, $c, $texte, null, null, 'convocation', null, null, $bloque,
                ['convocation' => $convocationId, 'titre' => $titre, 'jour' => $jour, 'debut' => $debut, 'fin' => $fin, 'quand' => $quand, 'statut' => 'attente']);
            $envoyes[] = ['reference' => (string) $c['reference'], 'prenom' => texteSur((string) $c['prenom']), 'nom' => texteSur((string) $c['nom'])];
        }
        Rep::ok(['id' => $convocationId, 'quand' => $quand, 'envoyes' => $envoyes, 'sans_compte' => $sansCompte]);

    case 'POST /convocations/repondre':
        $moi = Auth::compte();
        $convocationId = Entree::entier('convocation');
        $statut = (string) (Entree::corps()['statut'] ?? '');
        if ($convocationId === null || !in_array($statut, ['present', 'absent'], true)) {
            Rep::erreur(400, 'reponse_invalide', 'Réponse invalide.');
        }
        $m = Db::un(
            'SELECT m.id, c.organisateur_id, c.titre, c.debut, c.fin FROM convocation_reponses m
              JOIN convocations c ON c.id = m.convocation_id WHERE m.convocation_id = ? AND m.compte_id = ?',
            [$convocationId, $moi['id']]
        );
        if ($m === null) {
            Rep::erreur(404, 'convocation_introuvable', 'Convocation introuvable.');
        }
        Db::req('UPDATE convocation_reponses SET reponse = ?, repondu_le = NOW() WHERE id = ?', [$statut, $m['id']]);
        if ($statut === 'absent') {
            // Quelqu un ne peut pas : la proposition est close, rien ne s inscrira (mission 48).
            Db::req('UPDATE convocations SET statut = "annulee" WHERE id = ? AND statut = "active"', [$convocationId]);
        }
        $organisateur = Db::un('SELECT * FROM comptes WHERE id = ?', [$m['organisateur_id']]);
        if ($organisateur !== null) {
            convocationRepondue($moi, (string) $organisateur['reference'], $convocationId, $statut);
            $quand = rdvLibelleJour((int) strtotime((string) $m['debut']));
            $texte = ($statut === 'present' ? '✅ ' : '❌ ') . texteSur((string) $moi['prenom'])
                . ($statut === 'present' ? ' sera présent' : ' sera absent') . ' : « ' . $m['titre'] . ' », ' . $quand . '.';
            messagePoser($moi, $organisateur, $texte, null, null, 'convocation_reponse', null, null, false,
                ['convocation' => $convocationId, 'statut' => $statut]);
        }
        Rep::ok(['convocation' => $convocationId, 'statut' => $statut]);

    case 'POST /convocations/etat':
        $moi = Auth::compte();
        $convocationId = Entree::entier('convocation');
        $c = $convocationId === null ? null : Db::un('SELECT * FROM convocations WHERE id = ? AND organisateur_id = ?', [$convocationId, $moi['id']]);
        if ($c === null) {
            Rep::erreur(404, 'convocation_introuvable', 'Convocation introuvable.');
        }
        $lignes = Db::tous(
            'SELECT m.reponse, m.repondu_le, k.reference, k.prenom, k.nom FROM convocation_reponses m
              JOIN comptes k ON k.id = m.compte_id WHERE m.convocation_id = ? AND m.compte_id IS NOT NULL ORDER BY k.prenom, k.nom',
            [$convocationId]
        );
        $membres = [];
        foreach ($lignes as $l) {
            $membres[] = ['reference' => (string) $l['reference'], 'prenom' => texteSur((string) $l['prenom']), 'nom' => texteSur((string) $l['nom']),
                'statut' => $l['reponse'] === 'sans_reponse' ? 'attente' : (string) $l['reponse'], 'repondu_le' => $l['repondu_le']];
        }
        $jour = substr((string) $c['debut'], 0, 10);
        $debut = substr((string) $c['debut'], 11, 5);
        $fin = substr((string) $c['fin'], 11, 5);
        Rep::ok(['id' => (int) $c['id'], 'titre' => (string) $c['titre'], 'jour' => $jour, 'debut' => $debut, 'fin' => $fin,
            'quand' => rdvLibelleJour((int) strtotime((string) $c['debut'])) . ' de ' . $debut . ' à ' . $fin, 'membres' => $membres,
            'statut' => convocationStatutLisible((string) $c['statut']), 'rdv_uid' => (string) ($c['rdv_uid'] ?? '')]);

    /*
     * Mission 48 (Charles, 15/10) : un « Présent » vaut accord. Quand tous les membres ont répondu présent, l organisateur
     * confirme la convocation : le rendez-vous s inscrit chez lui et chez chacun d eux, aux heures et minutes de la
     * convocation, avec le titre et la catégorie, sans exiger leurs plages. Une seule fois : la convocation passe
     * « confirmee » sous verrou ; un second appel (autre onglet, autre appareil) reçoit deja = true et le même rendez-vous.
     * Le créneau doit être encore libre chez l organisateur (409 creneau_pris sinon, rien n est écrit).
     */
    case 'POST /convocations/confirmer':
        $moi = Auth::compte();
        $convocationId = Entree::entier('convocation');
        $c = $convocationId === null ? null : Db::un('SELECT * FROM convocations WHERE id = ? AND organisateur_id = ?', [$convocationId, $moi['id']]);
        if ($c === null) {
            Rep::erreur(404, 'convocation_introuvable', 'Convocation introuvable.');
        }
        $titre = texteSur((string) (Entree::texte('titre', 120) ?? (string) $c['titre']));
        $cat = Entree::texte('cat', 20);
        if ($cat === null || !in_array($cat, ['travail', 'sante', 'famille', 'amis', 'sport', 'voyages', 'personnel', 'perso'], true)) {
            $cat = 'travail';
        }
        $debutTs = (int) strtotime((string) $c['debut']);
        $finTs = (int) strtotime((string) $c['fin']);
        $jour = date('Y-m-d', $debutTs);
        $quand = rdvLibelleJour($debutTs) . ', ' . date('H\hi', $debutTs) . ' à ' . date('H\hi', $finTs);
        $membres = Db::tous(
            'SELECT m.reponse, k.* FROM convocation_reponses m JOIN comptes k ON k.id = m.compte_id
              WHERE m.convocation_id = ? AND m.compte_id IS NOT NULL ORDER BY k.prenom, k.nom',
            [$convocationId]
        );
        $presents = array_values(array_filter($membres, static fn(array $m): bool => $m['reponse'] === 'present'));
        $prenoms = array_map(static fn(array $m): string => texteSur((string) $m['prenom']), $presents);
        $references = array_map(static fn(array $m): string => (string) $m['reference'], $presents);
        $dejaFait = static function () use ($c, $convocationId, $jour, $quand, $prenoms, $references, $titre): void {
            $relu = Db::un('SELECT rdv_uid FROM convocations WHERE id = ?', [$convocationId]);
            Rep::ok(['deja' => true, 'uid' => (string) ($relu['rdv_uid'] ?? ''), 'date' => $jour, 'quand' => $quand, 'titre' => $titre,
                'inclus' => $prenoms, 'references' => $references]);
        };
        if ((string) $c['statut'] === 'confirmee') {
            $dejaFait();
        }
        if ((string) $c['statut'] !== 'active') {
            Rep::erreur(409, 'convocation_close', 'Cette proposition n est plus en attente.');
        }
        if ($membres === []) {
            Rep::erreur(400, 'reponses_incompletes', 'Personne n a de compte TimeCool dans cette proposition.');
        }
        if (count($presents) !== count($membres)) {
            Rep::erreur(400, 'reponses_incompletes', 'Tout le monde n a pas encore répondu présent.');
        }
        $uid = 'tc_grp_' . bin2hex(random_bytes(8));
        $moiNom = texteSur(trim($moi['prenom'] . ' ' . $moi['nom']));
        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            // Verrous dans l ordre des identifiants, comme /rdv/groupe/confirmer.
            $ids = array_merge([(int) $moi['id']], array_map(static fn(array $m): int => (int) $m['id'], $presents));
            sort($ids);
            foreach ($ids as $idCompte) {
                Db::un('SELECT id FROM comptes WHERE id = ? FOR UPDATE', [$idCompte]);
            }
            $maj = Db::req('UPDATE convocations SET statut = "confirmee", rdv_uid = ?, confirme_le = NOW() WHERE id = ? AND statut = "active"', [$uid, $convocationId]);
            if ($maj->rowCount() === 0) {
                // Un autre onglet ou appareil vient de confirmer : la même réponse que lui.
                $pdo->rollBack();
                $dejaFait();
            }
            if (!creneauRetenuEstLibre((int) $moi['id'], (string) $c['debut'], (string) $c['fin'])) {
                $pdo->rollBack();
                Rep::erreur(409, 'creneau_pris', 'Ce créneau vient d’être pris dans ton agenda : rien n’est inscrit.');
            }
            // Mission 107d : les invités, comme /rdv/groupe/confirmer.
            $entree = static function (string $noms, array $avec = []) use ($jour, $debutTs, $finTs, $uid, $titre, $cat): array {
                return [
                    'invites' => $avec,
                    'id'     => $uid,
                    'type'   => 'physique',
                    'date'   => $jour,
                    'startH' => (int) date('G', $debutTs), 'startM' => (int) date('i', $debutTs),
                    'endH'   => (int) date('G', $finTs), 'endM' => (int) date('i', $finTs),
                    'title'  => mb_substr('RDV ' . $noms . ' : ' . $titre, 0, 120),
                    'cat'    => $cat,
                    'mode'   => 'user',
                ];
            };
            $personne = static fn(array $compte): array => ['reference' => (string) $compte['reference'], 'prenom' => texteSur((string) $compte['prenom'])];
            $tous = array_map($personne, $presents);
            $ecritures = [[
                'compte_id' => (int) $moi['id'], 'type' => 'rdv', 'uid' => $uid,
                'contenu'   => $entree(implode(', ', $prenoms), $tous),
            ]];
            foreach ($presents as $m) {
                $autres = array_values(array_filter($prenoms, static fn(string $p): bool => $p !== texteSur((string) $m['prenom'])));
                $avec = array_merge([$personne($moi)], array_values(array_filter($tous, static fn(array $t): bool => $t['reference'] !== (string) $m['reference'])));
                $ecritures[] = [
                    'compte_id' => (int) $m['id'], 'type' => 'rdv', 'uid' => $uid,
                    'contenu'   => $entree(implode(', ', array_merge([$moiNom], $autres)), $avec),
                ];
            }
            elementsPoser($ecritures);
            foreach ($presents as $m) {
                $autres = array_values(array_filter($prenoms, static fn(string $p): bool => $p !== texteSur((string) $m['prenom'])));
                messagePoser($moi, $m, 'Rendez-vous confirmé : « ' . $titre . ' », ' . $quand . ', avec ' . implode(', ', array_merge([$moiNom], $autres)) . '. Il est dans ton agenda.');
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        Rep::ok(['deja' => false, 'uid' => $uid, 'date' => $jour, 'quand' => $quand, 'titre' => $titre, 'inclus' => $prenoms, 'references' => $references]);

    case 'POST /messages/envoyer':
        $moi = Auth::compte();
        $cible = compteParReference(Entree::requis('reference', 26));
        if ($cible === null) {
            Rep::erreur(404, 'compte_introuvable', 'Destinataire inconnu.');
        }
        if ((int) $cible['id'] === (int) $moi['id']) {
            Rep::erreur(400, 'soi_meme', 'Vous ne pouvez pas vous écrire à vous-même.');
        }
        // Langue imposee par l'expediteur, facultative. Absente, le
        // destinataire recoit dans la sienne -- c'est le bon defaut, et
        // c'est celui d'avant.
        $imposee = Entree::corps()['langue'] ?? null;
        if ($imposee !== null) {
            $connues = ['cs', 'da', 'de', 'el', 'en', 'es', 'fr', 'it', 'hu',
                        'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'fi', 'sv'];
            if (!is_string($imposee) || !in_array($imposee, $connues, true)) {
                Rep::erreur(400, 'langue_inconnue', 'Cette langue n’est pas gérée.');
            }
        }

        // Bloque par le destinataire (mission 27b) : rien chez lui, en silence, comme ses demandes de rendez-vous.
        $bloque = demandeurBloque((int) $cible['id'], $moi);
        messagePoser($moi, $cible, Entree::requis('texte', 2000), null, $imposee, null, null, null, $bloque);
        if (!$bloque) {
            envoyerAbsenceSiBesoin($cible, $moi);
        }
        Rep::ok();

    /*
     * Le titulaire repond a une demande recue dans sa messagerie en
     * choisissant LUI-MEME le creneau. Meme mecanique que /rdv/choisir :
     * transaction, comptes verrouilles, creneau reverifie dans les DEUX
     * agendas, rendez-vous ecrit des deux cotes, confirmation en message.
     */
    case 'POST /rdv/proposer-creneau':
        $moi = Auth::compte();
        $rdvId = Entree::entier('rdv');
        $corps = Entree::corps();
        $jour = (string) ($corps['date'] ?? '');
        $minutes = (int) ($corps['duree'] ?? 60);
        if ($rdvId === null || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $jour)
            || !preg_match('/^(\d{1,2}):(\d{2})$/', (string) ($corps['debut'] ?? ''), $hm)
            || (int) $hm[1] > 23 || (int) $hm[2] > 59
            || $minutes < 15 || $minutes > 480 || $minutes % 15 !== 0) {
            Rep::erreur(400, 'creneau_invalide', 'Creneau invalide.');
        }
        $debutTs = strtotime($jour . sprintf(' %02d:%02d:00', (int) $hm[1], (int) $hm[2]));
        if ($debutTs === false || date('Y-m-d', $debutTs) !== $jour
            || $debutTs <= time() || $debutTs > strtotime('+365 day')
            || date('Y-m-d', $debutTs + $minutes * 60) !== $jour) {
            Rep::erreur(400, 'creneau_invalide', 'Creneau invalide.');
        }
        $finTs = $debutTs + $minutes * 60;
        $debutSql = date('Y-m-d H:i:s', $debutTs);
        $finSql = date('Y-m-d H:i:s', $finTs);

        $rdv = Db::un(
            'SELECT * FROM rdv WHERE id = ? AND invite_compte_id = ? AND statut = "attente"',
            [$rdvId, $moi['id']]
        );
        if ($rdv === null) {
            Rep::erreur(404, 'rdv_introuvable', 'Cette demande n’est plus valable.');
        }
        $demandeur = Db::un('SELECT * FROM comptes WHERE id = ? AND cloture_le IS NULL', [$rdv['organisateur_id']]);
        if ($demandeur === null) {
            Rep::erreur(410, 'compte_absent', 'Cette personne n a plus de compte.');
        }

        $typeRdv = typeRdvValide($corps['type'] ?? null) ?? typeRdvValide($rdv['type'] ?? null);

        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            $pris = Db::req(
                'UPDATE rdv SET statut = "choisi", repondu_le = NOW()
                  WHERE id = ? AND invite_compte_id = ? AND statut = "attente"',
                [$rdvId, $moi['id']]
            );
            if ($pris->rowCount() === 0) {
                $pdo->rollBack();
                Rep::erreur(404, 'rdv_introuvable', 'Cette demande n’est plus valable.');
            }
            // Les deux agendas sont verrouillés dans l ordre des identifiants.
            $ids = [(int) $moi['id'], (int) $demandeur['id']];
            sort($ids);
            foreach ($ids as $idCompte) {
                Db::un('SELECT id FROM comptes WHERE id = ? FOR UPDATE', [$idCompte]);
            }
            if (!creneauRetenuEstLibre((int) $moi['id'], $debutSql, $finSql)
                || !creneauRetenuEstLibre((int) $demandeur['id'], $debutSql, $finSql)) {
                $pdo->rollBack();
                Rep::erreur(409, 'creneau_pris', 'Ce créneau n est plus libre. Choisis-en un autre.');
            }

            $libelle = rdvLibelleJour($debutTs);
            Db::req('DELETE FROM rdv_creneaux WHERE rdv_id = ?', [$rdvId]);
            if ($typeRdv !== null) {
                Db::req('UPDATE rdv SET type = ? WHERE id = ?', [$typeRdv, $rdvId]);
            }
            Db::req(
                'INSERT INTO rdv_creneaux (rdv_id, rang, debut, fin, libelle, retenu)
                 VALUES (?, 1, ?, ?, ?, 1)',
                [$rdvId, $debutSql, $finSql, $libelle]
            );

            // Mission 149 : en visio, le lien du titulaire (moi, qui réponds à la demande), joint chez les deux.
            $lienVisio = $typeRdv === 'visio' ? lienVisioDuCompte((int) $moi['id']) : null;
            $entree = static function (string $titre, ?string $contact = null) use ($debutTs, $finTs, $rdvId, $typeRdv, $lienVisio): array {
                return [
                    ...($contact !== null ? ['contact' => $contact] : []),
                    ...($typeRdv !== null ? ['type' => $typeRdv] : []),
                    ...visioDuRdv($typeRdv, $lienVisio, false),
                    'id'     => 'tc_rdv_' . $rdvId,
                    'date'   => date('Y-m-d', $debutTs),
                    'startH' => (int) date('G', $debutTs), 'startM' => (int) date('i', $debutTs),
                    'endH'   => (int) date('G', $finTs), 'endM' => (int) date('i', $finTs),
                    'title'  => $titre,
                    'cat'    => 'travail',
                    'mode'   => 'user',
                ];
            };
            // Un inconnu a qui on propose un creneau entre dans le carnet (sans categorie :
            // il reste en messagerie tant qu on ne l a pas classe). Meme transaction.
            if (ficheContactDe((int) $moi['id'], $demandeur) === null) {
                creerFicheContact($moi, $demandeur);
            }
            // Mission 149 : sans lien, la marque visioSansLien chez le titulaire (moi) seulement.
            elementsPoser([
                ['compte_id' => (int) $moi['id'], 'type' => 'rdv', 'uid' => 'tc_rdv_' . $rdvId,
                 'contenu' => $entree('RDV ' . texteSur($demandeur['prenom'] . ' ' . $demandeur['nom']), ficheContactDe((int) $moi['id'], $demandeur)) + visioDuRdv($typeRdv, $lienVisio, true)],
                ['compte_id' => (int) $demandeur['id'], 'type' => 'rdv', 'uid' => 'tc_rdv_' . $rdvId,
                 'contenu' => $entree('RDV ' . texteSur($moi['prenom'] . ' ' . $moi['nom']), ficheContactDe((int) $demandeur['id'], $moi))],
            ]);

            messagePoser(
                $moi, $demandeur,
                'Rendez-vous confirmé' . motTypeMessage($typeRdv) . ' : ' . $libelle . ' à ' . date('H\\hi', $debutTs) . '.',
                $rdvId,
                null, null, null, null, false,
                $lienVisio !== null ? ['visio' => $lienVisio] : null   // mission 149
            );
            demandeRdvTraitee($moi, $demandeur, $rdvId);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Rep::ok([
            'date'    => date('Y-m-d', $debutTs),
            'heure'   => date('H:i', $debutTs),
            'libelle' => $libelle,
            'duree'   => $minutes,
            'type'    => $typeRdv,
        ]);

    /*
     * Le titulaire refuse et bloque : la demande est close, la fiche du
     * demandeur passe a blocked:true (ou est creee). Rien n est envoye au
     * demandeur : il ne saura pas.
     */
    case 'POST /rdv/refuser':
        $moi = Auth::compte();
        $rdvId = Entree::entier('rdv');
        if ($rdvId === null) {
            Rep::erreur(400, 'champs_manquants', 'Champ rdv requis.');
        }
        $rdv = Db::un(
            'SELECT * FROM rdv WHERE id = ? AND invite_compte_id = ? AND statut = "attente"',
            [$rdvId, $moi['id']]
        );
        if ($rdv === null) {
            Rep::erreur(404, 'rdv_introuvable', 'Cette demande n’est plus valable.');
        }
        $demandeur = Db::un('SELECT * FROM comptes WHERE id = ?', [$rdv['organisateur_id']]);
        if ($demandeur === null) {
            Rep::erreur(410, 'compte_absent', 'Cette personne n a plus de compte.');
        }
        // Refus simple ou « Refuser et bloquer » (mission 24, 12/10). Absent = true : les anciennes
        // applications bloquent, comme avant.
        $bloquer = Entree::corps()['bloquer'] ?? true;
        if (!is_bool($bloquer)) {
            Rep::erreur(400, 'champ_invalide', 'Champ bloquer : true ou false.');
        }
        $prevenir = false;

        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            Db::req(
                'UPDATE rdv SET statut = "refuse", repondu_le = NOW()
                  WHERE organisateur_id = ? AND invite_compte_id = ? AND statut = "attente"',
                [$demandeur['id'], $moi['id']]
            );
            if ($bloquer) {
                bloquerContact($moi, $demandeur);
            } else {
                // Refus simple : pas de blocage, la personne peut redemander, et elle est prevenue calmement
                // (apres la transaction : la traduction du message est un appel externe, jamais sous transaction).
                $prevenir = true;
            }
            demandeRdvTraitee($moi, $demandeur, $rdvId);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        if ($prevenir) {
            try {
                messagePoser($moi, $demandeur, texteSur($moi['prenom']) . ' ne peut pas donner suite à ta demande pour le moment.', $rdvId);
            } catch (Throwable $e) {
                // Le refus est enregistre ; un message non pose (traduction en panne) ne doit pas le faire passer pour un echec.
            }
        }
        Rep::ok();

    // ═══════════════════════════════════════════════════════════
    // SYNCHRONISATION ENTRE APPAREILS
    // ═══════════════════════════════════════════════════════════

    /*
     * Le numero atteint par ce compte, et rien d autre.
     *
     * Interrogee tres souvent, elle doit couter le moins possible : une
     * seule colonne, deja chargee par la verification de session. Aucun
     * acces a la table des elements.
     */
    case 'GET /sync/version':
        $compte = Auth::compte();
        Rep::ok(['version' => (int) $compte['compteur_sync']]);

    /*
     * Ce qui a changé depuis la version que l'appareil connaît.
     *
     * Les suppressions sont rendues elles aussi, marquées : sans cela un
     * rendez-vous effacé sur un téléphone serait ressuscité par le PC
     * qui l'a encore.
     */
    case 'GET /sync':
        $compte = Auth::compte();
        $depuis = isset($_GET['depuis']) && ctype_digit((string) $_GET['depuis'])
            ? (int) $_GET['depuis'] : 0;

        // Une page à la fois : un premier chargement de plusieurs
        // milliers d'objets ne doit pas tenir dans une seule réponse.
        $lot = 500;
        $lignes = Db::tous(
            'SELECT type, uid, contenu, version, supprime
               FROM elements
              WHERE compte_id = ? AND version > ?
              ORDER BY version
              LIMIT ' . ($lot + 1),
            [$compte['id'], $depuis]
        );
        $suite = count($lignes) > $lot;
        if ($suite) {
            array_pop($lignes);
        }

        $elements = [];
        foreach ($lignes as $l) {
            $elements[] = [
                'type'     => $l['type'],
                'uid'      => $l['uid'],
                'contenu'  => $l['contenu'] === null ? null : json_decode($l['contenu'], true),
                'version'  => (int) $l['version'],
                'supprime' => (int) $l['supprime'] === 1,
            ];
        }

        // Mission 171a : ce qui a changé chez Google revient (au plus une fois toutes les 2 minutes, après la réponse).
        googleAgendaRelireBientot((int) $compte['id']);

        Rep::ok([
            'elements' => $elements,
            // Version atteinte par ce lot. L appareil la garde et la
            // renvoie au prochain appel.
            'version'  => $elements === []
                ? (int) $compte['compteur_sync']
                : $elements[count($elements) - 1]['version'],
            'suite'    => $suite,
        ]);

    /*
     * Ce que l'appareil a modifié.
     *
     * Le dernier qui écrit gagne, OBJET PAR OBJET. Deux appareils qui
     * modifient deux rendez-vous différents ne s'écrasent donc jamais —
     * ce qui serait le cas si l'agenda voyageait d'un bloc.
     */
    case 'POST /sync':
        $compte = Auth::compte();
        $corpsSync = Entree::corps();
        $entrants = $corpsSync['elements'] ?? null;
        // Mission 199 : la version que la mémoire de l'appareil a atteinte (son dernier tirage). Un objet supprimé APRÈS elle
        // n'est pas recréé : l'appareil ne savait pas encore qu'il avait été supprimé (onglet en retard, son propre écho…).
        // Absente (page d'avant la mission 199 : APK pas à jour, onglet non rechargé) : le comportement d'avant, rien de refusé.
        // « garder » sur un élément : l'utilisateur a choisi « Le garder » après « supprimé sur un autre appareil ».
        $baseSync = isset($corpsSync['base']) && is_numeric($corpsSync['base']) ? (int) $corpsSync['base'] : null;
        $refuses = [];
        if (!is_array($entrants)) {
            Rep::erreur(400, 'elements_manquants', 'Champ elements attendu.');
        }
        if (count($entrants) > 500) {
            Rep::erreur(413, 'lot_trop_grand', 'Envoyez au plus 500 éléments à la fois.');
        }

        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            // Le compteur est verrouillé le temps de la transaction :
            // deux appareils qui écrivent en même temps obtiennent des
            // numéros distincts, jamais le même.
            $c = Db::un('SELECT compteur_sync FROM comptes WHERE id = ? FOR UPDATE',
                [$compte['id']]);
            $version = (int) $c['compteur_sync'];

            $appliques = [];
            foreach ($entrants as $e) {
                if (!is_array($e)) {
                    continue;
                }
                $type = $e['type'] ?? '';
                $uid  = $e['uid'] ?? '';
                if (!is_string($type) || !preg_match('/^[a-z_]{2,40}$/', $type)
                    || !is_string($uid) || $uid === '' || strlen($uid) > 64) {
                    Rep::erreur(400, 'element_invalide', 'Type ou identifiant invalide.');
                }
                $supprime = array_key_exists('contenu', $e) && $e['contenu'] === null;
                $contenu = $supprime ? null : json_encode($e['contenu'], JSON_UNESCAPED_UNICODE);
                if (!$supprime && strlen((string) $contenu) > 262144) {
                    Rep::erreur(413, 'element_trop_gros', 'Élément trop volumineux.');
                }

                // Mission 199 : supprimé après la version connue de l'appareil : pas de résurrection (la trace est la ligne
                // elle-même, gardée avec supprime = 1 ; aucune table de plus).
                if (!$supprime && $baseSync !== null && empty($e['garder'])) {
                    $avant = Db::un('SELECT version, supprime FROM elements WHERE compte_id = ? AND type = ? AND uid = ?',
                        [$compte['id'], $type, $uid]);
                    if ($avant !== null && (int) $avant['supprime'] === 1 && (int) $avant['version'] > $baseSync) {
                        $refuses[] = ['type' => $type, 'uid' => $uid, 'version' => (int) $avant['version']];
                        continue;
                    }
                }
                $version++;
                Db::req(
                    'INSERT INTO elements (compte_id, type, uid, contenu, version, supprime)
                     VALUES (?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                       -- maj_le en PREMIER : une réécriture identique (redémarrage de TimeCool) ne doit pas
                       -- passer pour une modification ; BINARY, sinon la collation ignore casse et accents.
                       maj_le = IF(BINARY contenu <=> BINARY VALUES(contenu) AND supprime = VALUES(supprime), maj_le, NOW()),
                       contenu = VALUES(contenu),
                       version = VALUES(version),
                       supprime = VALUES(supprime)',
                    [$compte['id'], $type, $uid, $contenu, $version, $supprime ? 1 : 0]
                );
                $appliques[] = ['type' => $type, 'uid' => $uid, 'version' => $version];
            }

            Db::req('UPDATE comptes SET compteur_sync = ? WHERE id = ?',
                [$version, $compte['id']]);
            $pdo->commit();
        } catch (Throwable $err) {
            $pdo->rollBack();
            throw $err;
        }

        // Un rendez-vous a changé : Google Agenda suit, une fois la
        // réponse partie. Sans effet pour un compte non relié.
        if (in_array('rdv', array_column($appliques, 'type'), true)) {
            googleAgendaRecopierPlusTard((int) $compte['id']);
        }

        Rep::ok(['version' => $version, 'appliques' => $appliques, 'refuses' => $refuses]);   // mission 199 : refuses

    // ═══════════════════════════════════════════════════════════
    // ESPACE ADMINISTRATEUR
    // La liste des inscrits vit ici, et nulle part ailleurs.
    // ═══════════════════════════════════════════════════════════
    case 'GET /admin/utilisateurs':
        $moi = Auth::compte();
        if ((int) ($moi['admin'] ?? 0) !== 1) {
            Rep::erreur(403, 'acces_refuse', 'Accès réservé à l administrateur.');
        }
        Rep::ok([
            // Mission 103 : range_tests_le (rangé à la main dans l onglet « Tests ») ; NULL tant que la migration 020 n est pas jouée.
            // Mission 200 : et ses 5 dernières connexions (« connexions », la plus récente d abord).
            'utilisateurs' => connexionsAjouter(Db::tous(
                'SELECT reference, prenom, nom, email, telephone, ville, code_postal,
                        provenance, provenance_detail, cree_le, derniere_connexion,
                        bloque_le, admin, ' . (colonneRangeTests() ? 'range_tests_le' : 'NULL AS range_tests_le') . '
                   FROM comptes
                  ORDER BY cree_le DESC'
            )),
            // Sa propre référence, pour que l écran sache quelle fiche est
            // la sienne : ni le blocage ni la suppression ne doivent lui
            // être proposés dessus.
            'moi' => $moi['reference'],
        ]);

    case 'POST /admin/bloquer':
        $moi = Auth::compte();
        if ((int) ($moi['admin'] ?? 0) !== 1) {
            Rep::erreur(403, 'acces_refuse', 'Accès réservé à l administrateur.');
        }
        $ref = Entree::requis('reference', 26);
        if (!preg_match('/^[0-9A-Z]{12,26}$/', $ref)) {
            Rep::erreur(400, 'reference_invalide', 'Référence de compte invalide.');
        }
        if (hash_equals($moi['reference'], $ref)) {
            Rep::erreur(400, 'auto_blocage', 'Vous ne pouvez pas bloquer votre propre compte.');
        }
        $bloquer = ($corpsB = Entree::corps())['bloquer'] ?? null;
        if (!is_bool($bloquer)) {
            Rep::erreur(400, 'champ_manquant', 'Champ bloquer attendu : true ou false.');
        }

        /*
         * Le blocage passe par cloture_le : c est la colonne que la
         * connexion, la connexion Google, la vérification de session et
         * la recherche de contacts consultent déjà. Rien à ajouter
         * ailleurs, donc rien à oublier.
         *
         * bloque_le note que la fermeture vient de l administrateur, et
         * non de la personne elle-même — sans quoi un déblocage
         * rouvrirait un compte que son propriétaire avait clos.
         */
        $maj = Db::req(
            $bloquer
                ? 'UPDATE comptes SET bloque_le = NOW(), cloture_le = NOW()
                    WHERE reference = ? AND cloture_le IS NULL'
                : 'UPDATE comptes SET bloque_le = NULL, cloture_le = NULL
                    WHERE reference = ? AND bloque_le IS NOT NULL',
            [$ref]
        );
        if ($maj->rowCount() === 0) {
            Rep::erreur(404, 'compte_introuvable', 'Compte inconnu, ou déjà dans cet état.');
        }

        // Les sessions ouvertes tombent tout de suite : sans cela,
        // l appareil déjà connecté continuerait de fonctionner jusqu à
        // l expiration de son jeton.
        if ($bloquer) {
            Db::req(
                'UPDATE sessions
                    SET revoque_le = NOW()
                  WHERE revoque_le IS NULL
                    AND compte_id = (SELECT id FROM comptes WHERE reference = ?)',
                [$ref]
            );
        }
        Rep::ok(['bloque' => $bloquer]);

    case 'POST /admin/supprimer':
        $moi = Auth::compte();
        if ((int) ($moi['admin'] ?? 0) !== 1) {
            Rep::erreur(403, 'acces_refuse', 'Accès réservé à l administrateur.');
        }
        $ref = Entree::requis('reference', 26);
        if (!preg_match('/^[0-9A-Z]{12,26}$/', $ref)) {
            Rep::erreur(400, 'reference_invalide', 'Référence de compte invalide.');
        }
        if (hash_equals($moi['reference'], $ref)) {
            Rep::erreur(400, 'auto_suppression', 'Vous ne pouvez pas supprimer votre propre compte.');
        }

        /*
         * compteEffacer : sessions, contacts, groupes, rendez-vous organisés,
         * appairages et clés partent en cascade, le reste y est effacé.
         *
         * Définitif, et c est le but : l email et le téléphone sont uniques
         * en base, et seule la disparition de la ligne les libère. Une
         * clôture, elle, les garde immobilisés.
         *
         * L agenda de la personne reste sur son téléphone : il n a jamais
         * été stocké ici.
         */
        // L id est lu SANS le filtre « cloture_le IS NULL » de compteParReference : un compte cloture se supprime aussi.
        $cibleSuppression = Db::un('SELECT id FROM comptes WHERE reference = ?', [$ref]);
        if ($cibleSuppression === null || compteEffacer((int) $cibleSuppression['id']) === 0) {
            Rep::erreur(404, 'compte_introuvable', 'Compte inconnu.');
        }
        Rep::ok();

    case 'POST /admin/administrateur':
        $moi = Auth::compte();
        if ((int) ($moi['admin'] ?? 0) !== 1) {
            Rep::erreur(403, 'acces_refuse', 'Accès réservé à l administrateur.');
        }
        $ref = Entree::requis('reference', 26);
        if (!preg_match('/^[0-9A-Z]{12,26}$/', $ref)) {
            Rep::erreur(400, 'reference_invalide', 'Référence de compte invalide.');
        }
        $donner = Entree::corps()['administrateur'] ?? null;
        if (!is_bool($donner)) {
            Rep::erreur(400, 'champ_manquant', 'Champ administrateur attendu : true ou false.');
        }
        // Se retirer le droit à soi-même pourrait ne laisser aucun
        // administrateur, et il faudrait alors repasser par la base pour
        // en désigner un. Il en reste donc toujours au moins un.
        if (hash_equals($moi['reference'], $ref)) {
            Rep::erreur(400, 'auto_retrait',
                'Vous ne pouvez pas modifier votre propre accès administrateur.');
        }
        $maj = Db::req(
            'UPDATE comptes SET admin = ? WHERE reference = ? AND cloture_le IS NULL',
            [$donner ? 1 : 0, $ref]
        );
        if ($maj->rowCount() === 0) {
            Rep::erreur(404, 'compte_introuvable',
                'Compte inconnu, clôturé, ou déjà dans cet état.');
        }
        Rep::ok(['administrateur' => $donner]);

    /*
     * Mission 103 : ranger un compte dans l onglet « Tests » de la page administrateur, ou l en sortir.
     * Un classement d affichage, partagé par tous les administrateurs : aucun droit, aucune donnée du
     * compte ne change, et la purge des comptes de test (qui ne lit que l e-mail) ne le voit pas.
     */
    case 'POST /admin/ranger-tests':
        $moi = Auth::compte();
        if ((int) ($moi['admin'] ?? 0) !== 1) {
            Rep::erreur(403, 'acces_refuse', 'Accès réservé à l administrateur.');
        }
        $ref = Entree::requis('reference', 26);
        if (!preg_match('/^[0-9A-Z]{12,26}$/', $ref)) {
            Rep::erreur(400, 'reference_invalide', 'Référence de compte invalide.');
        }
        $tests = Entree::corps()['tests'] ?? null;
        if (!is_bool($tests)) {
            Rep::erreur(400, 'champ_manquant', 'Champ tests attendu : true ou false.');
        }
        if (!colonneRangeTests()) {
            Rep::erreur(503, 'migration_manquante', 'Le rangement des comptes de test n’est pas encore installé sur le serveur.');
        }
        // Examen de la 103 : déjà dans l état voulu (un autre administrateur l a rangé), c est ok ; seul un compte inconnu est une erreur.
        if (Db::un('SELECT id FROM comptes WHERE reference = ?', [$ref]) === null) {
            Rep::erreur(404, 'compte_introuvable', 'Compte inconnu.');
        }
        Db::req(
            $tests
                ? 'UPDATE comptes SET range_tests_le = NOW() WHERE reference = ? AND range_tests_le IS NULL'
                : 'UPDATE comptes SET range_tests_le = NULL WHERE reference = ? AND range_tests_le IS NOT NULL',
            [$ref]
        );
        Rep::ok(['tests' => $tests]);

    /*
     * Mission 150 : « Petite IA de TimeCool (à venir) ». Rien n est branché : cette route dit seulement
     * à la page administrateur que la petite IA n existe pas encore, avec un compteur à zéro pour le mois.
     * Réservée à l administrateur (403 sinon) : la page ne montre le bloc qu après cette réponse.
     * Aucune clé, aucune adresse, aucune écriture.
     */
    // Mission 236 : onglet « Usage » de la page administrateur. Par écran, les visites sur 7 et 30 jours et le nombre de
    // visites qui s'y sont arrêtées (dernier écran de la visite) ; l'entonnoir du premier jour, sur 30 jours.
    case 'GET /admin/usage':
        $moi = Auth::compte();
        if ((int) ($moi['admin'] ?? 0) !== 1) {
            Rep::erreur(403, 'acces_refuse', 'Accès réservé à l administrateur.');
        }
        if (!tableMesures()) {
            Rep::ok(['pret' => false]);
        }
        try {
            mesuresPurger();
        } catch (Throwable $e) {
            error_log('TimeCool mesures : purge non faite (' . $e->getMessage() . ')');
        }
        $dansEcrans = "'" . implode("', '", MESURE_ECRANS) . "'";   // liste fermée, écrite dans le code
        $vues = Db::tous(
            'SELECT nom,
                    COUNT(DISTINCT CASE WHEN le >= NOW() - INTERVAL 7 DAY THEN visite END) AS visites_7,
                    COUNT(DISTINCT visite) AS visites_30
               FROM mesures_usage
              WHERE le >= NOW() - INTERVAL 30 DAY AND nom IN (' . $dansEcrans . ')
              GROUP BY nom'
        );
        $arrets = Db::tous(
            'SELECT m.nom, COUNT(*) AS n
               FROM mesures_usage m
               JOIN (SELECT visite, MAX(id) AS id FROM mesures_usage
                      WHERE le >= NOW() - INTERVAL 30 DAY AND nom IN (' . $dansEcrans . ')
                      GROUP BY visite) d ON d.id = m.id
              GROUP BY m.nom'
        );
        $parNom = [];
        foreach ($vues as $v) {
            $parNom[$v['nom']] = ['nom' => $v['nom'], 'visites_7' => (int) $v['visites_7'], 'visites_30' => (int) $v['visites_30'], 'arrets_30' => 0];
        }
        foreach ($arrets as $a) {
            if (isset($parNom[$a['nom']])) {
                $parNom[$a['nom']]['arrets_30'] = (int) $a['n'];
            }
        }
        $e = Db::un(
            "SELECT SUM(nom = 'inscription_finie') AS inscriptions,
                    SUM(nom = 'contacts_importes' AND rang_jour = 0) AS contacts,
                    SUM(nom = 'rdv_cree' AND rang_jour = 0) AS rendez_vous,
                    SUM(nom = 'phrase_charly' AND rang_jour = 0) AS charly,
                    SUM(nom = 'ouverture' AND rang_jour = 1) AS jour_1,
                    SUM(nom = 'ouverture' AND rang_jour = 7) AS jour_7
               FROM mesures_usage
              WHERE le >= NOW() - INTERVAL 30 DAY"
        ) ?? [];
        $entonnoir = [];
        foreach (['inscriptions', 'contacts', 'rendez_vous', 'charly', 'jour_1', 'jour_7'] as $k) {
            $entonnoir[$k] = (int) ($e[$k] ?? 0);
        }
        Rep::ok(['pret' => true, 'ecrans' => array_values($parNom), 'entonnoir' => $entonnoir]);

    case 'GET /admin/petite-ia':
        $moi = Auth::compte();
        if ((int) ($moi['admin'] ?? 0) !== 1) {
            Rep::erreur(403, 'acces_refuse', 'Accès réservé à l administrateur.');
        }
        Rep::ok([
            'branchee' => false,
            'mois' => (new DateTime('now', new DateTimeZone('Europe/Paris')))->format('Y-m'),
            'petite_ia' => 0,
            'claude' => 0,
            'cout_centimes' => 0,
        ]);

    // ═══════════════════════════════════════════════════════════
    // APPAIRAGE D'APPAREILS — TC_BACKEND.createPairingSession
    // ═══════════════════════════════════════════════════════════
    case 'POST /appairage/creer':
        $minutes = (int) Conf::get('appairage_minutes', 10);

        // Cle publique du nouvel appareil, facultative : sans elle
        // l appairage fonctionne comme avant, mais sans transfert de
        // donnees. Une version ancienne de l application reste donc
        // compatible.
        $cleNouvelAppareil = Entree::corps()['cle_publique'] ?? null;
        $cleJson = null;
        if ($cleNouvelAppareil !== null) {
            if (!is_array($cleNouvelAppareil)) {
                Rep::erreur(400, 'cle_invalide', 'Champ cle_publique invalide.');
            }
            $cleJson = json_encode($cleNouvelAppareil, JSON_UNESCAPED_UNICODE);
            if (strlen($cleJson) > 2000) {
                Rep::erreur(400, 'cle_invalide', 'Clé publique trop volumineuse.');
            }
        }
        // Un code court est deviné facilement : il expire vite et ne vaut
        // que pour un appairage, jamais pour une connexion.
        for ($essai = 0; $essai < 8; $essai++) {
            $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            try {
                Db::req(
                    'INSERT INTO appairages (code, cle_publique, expire_le)
                     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))',
                    [$code, $cleJson, $minutes]
                );
                Rep::ok([
                    'code'      => $code,
                    'sessionId' => (int) Db::pdo()->lastInsertId(),
                    'expire_dans_minutes' => $minutes,
                ], 201);
            } catch (PDOException $e) {
                if ($e->getCode() !== '23000') {
                    throw $e;
                }
                // Code déjà pris par un appairage en cours : on retente.
            }
        }
        Rep::erreur(503, 'appairage_indisponible', 'Réessayez dans quelques instants.');

    // TC_BACKEND.approvePairing — depuis l'appareil déjà connecté.
    case 'POST /appairage/approuver':
        $compte = Auth::compte();
        $code = Entree::requis('code', 6);

        $maj = Db::req(
            'UPDATE appairages
                SET statut = "approuve", compte_id = ?, approuve_le = NOW()
              WHERE code = ? AND statut = "attente" AND expire_le > NOW()',
            [$compte['id'], $code]
        );
        if ($maj->rowCount() === 0) {
            Rep::erreur(404, 'code_invalide', 'Code inconnu, déjà utilisé ou expiré.');
        }

        // La clé publique du navigateur est rendue ici : c est avec elle
        // que le téléphone chiffrera les données. Nulle si l autre
        // appareil n en a pas déposé — l appairage se fait alors sans
        // transfert.
        $att = Db::un('SELECT cle_publique FROM appairages WHERE code = ?', [$code]);
        Rep::ok([
            'cle_publique' => ($att && $att['cle_publique'] !== null)
                ? json_decode($att['cle_publique'], true)
                : null,
        ]);

    /* Dépôt des données chiffrées, depuis le téléphone qui vient
       d approuver. Le contenu est opaque pour le serveur : il est
       chiffré avec une clé dérivée de la clé publique du navigateur,
       dont la moitié privée n a jamais quitté celui-ci. */
    case 'POST /appairage/donnees':
        $compte = Auth::compte();
        $code = Entree::requis('code', 6);
        $corps = Entree::corps();
        $paquet = $corps['paquet'] ?? null;
        $cleSource = $corps['cle_publique'] ?? null;
        if (!is_string($paquet) || $paquet === '' || !is_array($cleSource)) {
            Rep::erreur(400, 'paquet_invalide', 'Champs paquet et cle_publique requis.');
        }
        // Au-delà de cette taille il ne s agit plus d un agenda.
        $maxPaquet = (int) Conf::get('appairage_paquet_max', 4000000);
        if (strlen($paquet) > $maxPaquet) {
            Rep::erreur(413, 'paquet_trop_gros', 'Données trop volumineuses pour le transfert.');
        }

        $depot = Db::req(
            'UPDATE appairages
                SET paquet = ?, paquet_cle = ?, paquet_le = NOW()
              WHERE code = ? AND statut = "approuve" AND compte_id = ?
                AND expire_le > NOW()',
            [
                $paquet,
                json_encode($cleSource, JSON_UNESCAPED_UNICODE),
                $code,
                $compte['id'],
            ]
        );
        if ($depot->rowCount() === 0) {
            Rep::erreur(404, 'appairage_inconnu', 'Appairage inconnu, expiré ou déjà consommé.');
        }
        Rep::ok();

    // TC_BACKEND.checkPairingStatus — depuis le nouvel appareil.
    case 'GET /appairage/statut':
        $id = isset($_GET['sessionId']) && ctype_digit((string) $_GET['sessionId'])
            ? (int) $_GET['sessionId']
            : null;
        if ($id === null) {
            Rep::erreur(400, 'session_manquante', 'Paramètre sessionId requis.');
        }

        $a = Db::un('SELECT * FROM appairages WHERE id = ?', [$id]);
        if ($a === null) {
            Rep::erreur(404, 'appairage_inconnu', 'Appairage introuvable.');
        }
        if ($a['statut'] !== 'approuve') {
            $expire = strtotime($a['expire_le']) < time();
            Rep::ok(['statut' => $expire ? 'expire' : 'attente']);
        }

        // Approuvé, mais les données n ont pas encore été déposées : on
        // laisse au téléphone le temps de les envoyer. Sans cette
        // attente, le navigateur consommerait la session aussitôt et
        // s ouvrirait sur un agenda vide. Passé ce délai on lie quand
        // même — mieux vaut un appareil lié sans données qu un écran
        // bloqué.
        if ($a['paquet'] === null
            && $a['cle_publique'] !== null
            && (time() - strtotime($a['approuve_le']))
               < (int) Conf::get('appairage_transfert_secondes', 25)) {
            Rep::ok(['statut' => 'transfert']);
        }

        // Approuvé : le code est consommé et échangé contre une session.
        // Il ne peut jamais servir deux fois.
        // Le paquet est effacé en même temps : il est livré une fois, et
        // ne subsiste pas en base une seconde de plus que nécessaire.
        Db::req('UPDATE appairages SET statut = "annule", paquet = NULL WHERE id = ?', [$id]);
        $c = Db::un('SELECT * FROM comptes WHERE id = ?', [$a['compte_id']]);
        if ($c === null) {
            Rep::erreur(410, 'compte_absent', 'Le compte associé n existe plus.');
        }
        Rep::ok([
            'statut'  => 'approuve',
            'compte'  => vueCompte($c),
            'session' => ouvrirSession((int) $c['id'], Entree::texte('appareil', 160)),
            'paquet'  => $a['paquet'],
            'paquet_cle' => $a['paquet_cle'] !== null
                ? json_decode($a['paquet_cle'], true)
                : null,
        ]);

    // ═══════════════════════════════════════════════════════════
    // CLÉS PUBLIQUES — TC_BACKEND.exchangePublicKey
    // Le serveur ne voit jamais de clé privée.
    // ═══════════════════════════════════════════════════════════
    case 'POST /cles/publier':
        $compte = Auth::compte();
        $jwk = Entree::corps()['cle_jwk'] ?? null;
        if (!is_array($jwk) && !is_string($jwk)) {
            Rep::erreur(400, 'cle_invalide', 'Champ cle_jwk requis.');
        }
        Db::req(
            'INSERT INTO cles_publiques (compte_id, appareil, cle_jwk) VALUES (?, ?, ?)',
            [
                $compte['id'],
                Entree::texte('appareil', 160) ?? 'inconnu',
                is_string($jwk) ? $jwk : json_encode($jwk, JSON_UNESCAPED_UNICODE),
            ]
        );
        Rep::ok([], 201);

    case 'GET /cles/recuperer':
        Auth::compte();
        $ref = $_GET['reference'] ?? '';
        if (!is_string($ref) || !preg_match('/^[0-9A-Z]{12}$/', $ref)) {
            Rep::erreur(400, 'reference_invalide', 'Référence de compte invalide.');
        }
        $cles = Db::tous(
            'SELECT k.appareil, k.cle_jwk, k.cree_le
               FROM cles_publiques k
               JOIN comptes c ON c.id = k.compte_id
              WHERE c.reference = ? AND k.revoque_le IS NULL
              ORDER BY k.cree_le DESC',
            [$ref]
        );
        Rep::ok(['cles' => $cles]);

    // ═══════════════════════════════════════════════════════════
    // LIEN DE RÉPONSE RDV — contact sans application
    // TC_BACKEND.createRdvLink
    // ═══════════════════════════════════════════════════════════
    case 'POST /rdv/lien/creer':
        $compte   = Auth::compte();
        $creneaux = Entree::corps()['creneaux'] ?? null;
        if (!is_array($creneaux) || count($creneaux) < 1 || count($creneaux) > 3) {
            Rep::erreur(400, 'creneaux_invalides', 'Fournir 1 à 3 créneaux.');
        }
        $canal = Entree::texte('canal', 10) ?? 'sms';
        if (!in_array($canal, ['sms', 'email', 'whatsapp'], true)) {
            Rep::erreur(400, 'canal_invalide', 'Canal attendu : sms, email ou whatsapp.');
        }

        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            Db::req(
                'INSERT INTO rdv (organisateur_id, contact_id, titre, lieu) VALUES (?, ?, ?, ?)',
                [
                    $compte['id'],
                    Entree::entier('contact_id'),
                    Entree::texte('titre', 200) === null ? null : texteSur(Entree::texte('titre', 200)),
                    Entree::texte('lieu', 255) === null ? null : texteSur(Entree::texte('lieu', 255)),
                ]
            );
            $rdvId = (int) $pdo->lastInsertId();

            $rang = 0;
            foreach ($creneaux as $cr) {
                $rang++;
                $debut = is_array($cr) ? ($cr['debut'] ?? null) : null;
                $fin   = is_array($cr) ? ($cr['fin'] ?? null) : null;
                if (!is_string($debut) || !is_string($fin)) {
                    throw new RuntimeException('creneau_incomplet');
                }
                // La base refuse une fin qui ne suit pas le début
                // (ck_creneaux_ordre) : sans ce contrôle, l'appelant
                // recevait une erreur 500 au lieu d'une réponse claire.
                $tDebut = strtotime($debut);
                $tFin = strtotime($fin);
                $motif = '/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/';
                if (!preg_match($motif, $debut) || !preg_match($motif, $fin)
                    || $tDebut === false || $tFin === false || $tFin <= $tDebut) {
                    throw new RuntimeException('creneau_desordre');
                }
                Db::req(
                    'INSERT INTO rdv_creneaux (rdv_id, rang, debut, fin, libelle)
                     VALUES (?, ?, ?, ?, ?)',
                    [$rdvId, $rang, $debut, $fin, is_array($cr) ? ($cr['libelle'] ?? null) : null]
                );
            }

            // Court : ce jeton s'affiche dans un message que quelqu'un
            // doit lire. Voir Jeton::creerCourt().
            $jeton  = jetonCourt();
            $heures = (int) Conf::get('lien_rdv_heures', 48);
            Db::req(
                'INSERT INTO rdv_liens (rdv_id, jeton_hash, prenom_organisateur,
                     prenom_destinataire, canal, expire_le)
                 VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))',
                [
                    $rdvId,
                    Jeton::hacher($jeton),
                    // Prénom seul : la colonne du nom de famille n'existe pas.
                    $compte['prenom'],
                    Entree::texte('prenom_destinataire', 100),
                    $canal,
                    $heures,
                ]
            );
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            if ($e instanceof RuntimeException && $e->getMessage() === 'creneau_incomplet') {
                Rep::erreur(400, 'creneau_incomplet', 'Chaque créneau doit porter un début et une fin.');
            }
            if ($e instanceof RuntimeException && $e->getMessage() === 'creneau_desordre') {
                Rep::erreur(400, 'creneau_invalide', 'Chaque créneau doit finir après son début.');
            }
            throw $e;
        }

        Rep::ok([
            'token'   => $jeton,
            'url'     => rtrim((string) Conf::get('url_publique'), '/') . '/rdv/' . $jeton,
            'expire_dans_heures' => $heures,
        ], 201);

    // Mission 73 : Charly propose 1 à 3 créneaux à un contact pour remplacer un rendez-vous.
    // reference : le contact a TimeCool, la proposition arrive dans sa messagerie (boutons) ; sinon un lien (url).
    // Mission 91 : avant de proposer, lesquels de ces créneaux (30 au plus) sont libres chez ce contact aussi ? Lecture seule.
    case 'POST /rdv/proposition/libres':
        $moi = Auth::compte();
        // Examen de la 91 : une limite par compte et par heure (creneaux_libres_compte_heure, 120 par défaut) ; au-delà, 429,
        // et l'application envoie ses créneaux tels quels (le serveur refiltre à la création).
        if (!inscriptionControleCompter(rtrim((string) Conf::get('limites_dossier', __DIR__ . '/../private/limites'), '/'),
            'compte|' . (int) $moi['id'], (int) Conf::get('creneaux_libres_compte_heure', 120), 'libres')) {
            Rep::erreur(429, 'trop_de_demandes', 'Trop de demandes. Réessayez dans une heure.');
        }
        $refL = Entree::requis('reference', 26);
        $listeL = Entree::corps()['creneaux'] ?? null;
        if (!is_array($listeL) || count($listeL) < 1 || count($listeL) > 30) {
            Rep::erreur(400, 'creneaux_invalides', 'Fournir de 1 à 30 créneaux, chacun avec un début et une fin.');
        }
        $propres = [];
        foreach (array_values($listeL) as $cr) {
            $propres[] = ['debut' => is_array($cr) ? (string) ($cr['debut'] ?? '') : '', 'fin' => is_array($cr) ? (string) ($cr['fin'] ?? '') : ''];
        }
        $cibleL = compteParReference($refL);
        Rep::ok(['libres' => $cibleL === null ? array_keys($propres) : creneauxLibresPourContact($moi, $cibleL, $propres)]);

    case 'POST /rdv/proposition/creer':
        $moi = Auth::compte();
        $creneaux = propositionCreneaux(Entree::corps()['creneaux'] ?? null);
        if ($creneaux === null) {
            Rep::erreur(400, 'creneaux_invalides', 'Fournir 1 à 3 créneaux, chacun avec un début et une fin.');
        }
        $texte = Entree::requis('texte', 2000);
        $reference = Entree::texte('reference', 26);
        // Le rendez-vous qu'on décale (« mardi 4 novembre à 10h ») : le contact lit qu'il reste en place tant que rien n'est validé.
        $avant = Entree::texte('avant', 120);
        $cible = null;
        if ($reference !== null && $reference !== '') {
            $cible = compteParReference($reference);
            if ($cible === null) {
                Rep::erreur(404, 'compte_introuvable', 'Ce contact n a pas de compte TimeCool.');
            }
            if ((int) $cible['id'] === (int) $moi['id']) {
                Rep::erreur(400, 'soi_meme', 'Vous ne pouvez pas vous proposer un rendez-vous.');
            }
            // Mission 91 : la même vérification qu'avant l'envoi (un créneau a pu se remplir chez le contact entre-temps).
            $gardes = creneauxLibresPourContact($moi, $cible, $creneaux);
            if ($gardes === []) {
                Rep::erreur(409, 'aucun_creneau_libre', 'Aucun de ces moments n’est libre pour vous deux.');
            }
            $creneaux = array_values(array_map(static fn($i) => $creneaux[$i], $gardes));
            foreach ($creneaux as $k => $cr) {
                $creneaux[$k]['rang'] = $k + 1;
            }
        }
        $canal = Entree::texte('canal', 10) ?? 'sms';
        if (!in_array($canal, ['sms', 'email', 'whatsapp'], true)) {
            Rep::erreur(400, 'canal_invalide', 'Canal attendu : sms, email ou whatsapp.');
        }
        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            Db::req(
                'INSERT INTO rdv (organisateur_id, invite_compte_id, titre, lieu, origine, remplace_uid, avant, expire_le)
                 VALUES (?, ?, ?, ?, "charly", ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))',
                [$moi['id'], $cible === null ? null : $cible['id'], Entree::texte('titre', 200) === null ? null : texteSur(Entree::texte('titre', 200)), Entree::texte('lieu', 255) === null ? null : texteSur(Entree::texte('lieu', 255)),
                 Entree::texte('remplace', 100), $avant, PROPOSITION_SANS_REPONSE_HEURES]
            );
            $rdvId = (int) $pdo->lastInsertId();
            foreach ($creneaux as $cr) {
                Db::req('INSERT INTO rdv_creneaux (rdv_id, rang, debut, fin, libelle) VALUES (?, ?, ?, ?, ?)',
                    [$rdvId, $cr['rang'], $cr['debut'], $cr['fin'], $cr['libelle']]);
            }
            $url = null;
            if ($cible === null) {
                $jeton = jetonCourt();
                Db::req(
                    'INSERT INTO rdv_liens (rdv_id, jeton_hash, prenom_organisateur, prenom_destinataire, canal, expire_le)
                     VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))',
                    [$rdvId, Jeton::hacher($jeton), $moi['prenom'], Entree::texte('prenom_destinataire', 100), $canal, PROPOSITION_LIEN_HEURES]
                );
                $url = rtrim((string) Conf::get('url_publique'), '/') . '/rdv/' . $jeton;
            } else {
                // Bloqué par le contact : l'écho chez l'expéditeur seulement, comme une demande ordinaire.
                messagePoser($moi, $cible, $texte, $rdvId, null, 'proposition_creneaux', null, null,
                    demandeurBloque((int) $cible['id'], $moi),
                    ['creneaux' => array_map(static fn($c) => ['rang' => $c['rang'], 'debut' => $c['debut'], 'fin' => $c['fin'], 'libelle' => $c['libelle']], $creneaux), 'avant' => $avant]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        // Mission 91 (examen) : les créneaux vraiment partis (un créneau occupé chez le contact a pu tomber).
        Rep::ok(['rdv_id' => $rdvId, 'url' => $url, 'creneaux' => array_map(static fn($c) => ['rang' => $c['rang'], 'libelle' => $c['libelle']], $creneaux)], 201);

    // Le contact (compte TimeCool) touche un créneau de la carte, ou « Aucun ne me va » (rang -1).
    case 'POST /rdv/proposition/choisir':
        $moi = Auth::compte();
        $rang = Entree::corps()['rang'] ?? null;
        if (!is_int($rang) || ($rang !== -1 && ($rang < 1 || $rang > 3))) {
            Rep::erreur(400, 'rang_invalide', 'Rang attendu : 1 à 3, ou -1.');
        }
        $pdo = Db::pdo();
        $pdo->beginTransaction();
        $rdv = Db::un('SELECT * FROM rdv WHERE id = ? AND invite_compte_id = ? AND origine = "charly" FOR UPDATE',
            [Entree::entier('rdv_id') ?? 0, $moi['id']]);
        if ($rdv === null) {
            $pdo->rollBack();
            Rep::erreur(404, 'proposition_inconnue', 'Proposition introuvable.');
        }
        $refus = propositionChoisir($rdv, $rang);
        if ($refus === 'pris_par_autre' || $refus === 'tous_pris') {
            // Pris par un autre contact : la marque « pris » reste (sa carte et Charly le disent).
            $pdo->commit();
            propositionRefus($refus);
        }
        if ($refus !== null) {
            $pdo->rollBack();
            propositionRefus($refus);
        }
        $pdo->commit();
        Rep::ok(['enregistre' => true]);

    // Les réponses qui attendent l'organisateur : choisi, refusé (aucun ne va), ou sans réponse passé le délai.
    case 'GET /rdv/propositions':
        $moi = Auth::compte();
        $lignes = Db::tous(
            'SELECT r.id, r.titre, r.remplace_uid, r.avant, r.statut,
                    (SELECT COUNT(*) FROM rdv r2 WHERE r2.organisateur_id = r.organisateur_id AND r2.origine = "charly"
                        AND r2.remplace_uid = r.remplace_uid AND r2.id <= r.id
                        AND r2.id > COALESCE((SELECT MAX(r3.id) FROM rdv r3 WHERE r3.organisateur_id = r.organisateur_id
                            AND r3.origine = "charly" AND r3.remplace_uid = r.remplace_uid AND r3.id < r.id
                            AND r3.traite_le IS NOT NULL AND r3.statut IN ("choisi", "annule")), 0)) AS tours, r.cree_le, r.repondu_le, r.expire_le,
                    l.prenom_destinataire, c.prenom AS invite_prenom, c.nom AS invite_nom, c.reference AS invite_reference,
                    cr.debut, cr.fin, cr.libelle
               FROM rdv r
               LEFT JOIN rdv_liens l ON l.rdv_id = r.id
               LEFT JOIN comptes c ON c.id = r.invite_compte_id
               LEFT JOIN rdv_creneaux cr ON cr.rdv_id = r.id AND cr.retenu = 1
              WHERE r.organisateur_id = ? AND r.origine = "charly" AND r.traite_le IS NULL
                AND (r.statut IN ("choisi", "refuse") OR (r.statut = "attente" AND r.expire_le < NOW()))
              ORDER BY r.id',
            [$moi['id']]
        );
        Rep::ok(['propositions' => array_map(static function ($l) use ($moi) {
            $pris = propositionPris((int) $l['id'], (int) $moi['id']);
            $nb = Db::un('SELECT COUNT(*) AS n FROM rdv_creneaux WHERE rdv_id = ?', [$l['id']]);
            return [
                'rdv_id'   => (int) $l['id'],
                'titre'    => $l['titre'],
                'remplace' => $l['remplace_uid'],
                'etat'     => $l['statut'] === 'attente' ? 'sans_reponse' : $l['statut'],
                'qui'      => $l['invite_prenom'] !== null ? trim($l['invite_prenom'] . ' ' . $l['invite_nom']) : $l['prenom_destinataire'],
                'reference' => $l['invite_reference'],
                'debut'    => $l['debut'],
                'fin'      => $l['fin'],
                'libelle'  => $l['libelle'],
                'avant'    => $l['avant'],
                // La combientième proposition de la série en cours pour ce rendez-vous (profil 2 : Charly ne repropose seul
                // qu'une fois) ; un rendez-vous placé ou laissé termine la série.
                'tours'    => (int) $l['tours'],
                // Les créneaux pris par un autre contact (chef, 03/11) ; tous pris : la réponse vaut « aucun ne va ».
                'pris'     => $pris,
                'tous_pris' => count($pris) > 0 && count($pris) === (int) $nb['n'],
            ];
        }, $lignes)]);

    // L'organisateur a donné suite : placé (place), laissé en place (laisse), reproposé (autres), ou rendez-vous disparu
    // (ferme). La réponse ne revient plus et le lien pas encore utilisé se ferme (examen 73a, défaut 3). Le contact TimeCool
    // lit la suite dans sa messagerie ; pour un contact au lien, le message revient à l'application, qui le prépare.
    case 'POST /rdv/proposition/traiter':
        $moi = Auth::compte();
        $decision = Entree::texte('decision', 10) ?? '';
        if (!in_array($decision, ['place', 'laisse', 'autres', 'ferme'], true)) {
            Rep::erreur(400, 'decision_invalide', 'Décision attendue : place, laisse, autres ou ferme.');
        }
        $message = null;
        $cible = null;
        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            $rdv = Db::un('SELECT * FROM rdv WHERE id = ? AND organisateur_id = ? AND origine = "charly" AND traite_le IS NULL FOR UPDATE',
                [Entree::entier('rdv_id') ?? 0, $moi['id']]);
            if ($rdv === null) {
                $pdo->rollBack();
                Rep::ok(['traite' => false, 'message' => null, 'messagerie' => false]);
            }
            if ($decision === 'place' && $rdv['statut'] !== 'choisi') {
                $pdo->rollBack();
                Rep::erreur(409, 'pas_de_choix', 'Le contact n a choisi aucun créneau.');
            }
            $statut = ['place' => 'choisi', 'laisse' => 'annule', 'autres' => 'expire', 'ferme' => 'expire'][$decision];
            Db::req('UPDATE rdv SET traite_le = NOW(), statut = ? WHERE id = ?', [$statut, $rdv['id']]);
            Db::req('UPDATE rdv_liens SET statut = "expire" WHERE rdv_id = ? AND statut = "attente"', [$rdv['id']]);
            $message = propositionMessageSuite($rdv, $decision);
            $cible = $rdv['invite_compte_id'] === null ? null : Db::un('SELECT * FROM comptes WHERE id = ?', [$rdv['invite_compte_id']]);
            if ($cible !== null) {
                // La carte d'abord (plus de boutons), puis le message : messagePoser relit la conversation à jour.
                propositionMarquerCarte($rdv, ['suite' => $decision]);
                if ($message !== null) {
                    messagePoser($moi, $cible, $message, (int) $rdv['id'], null, null, null, null, demandeurBloque((int) $cible['id'], $moi));
                }
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        Rep::ok(['traite' => true, 'message' => $message, 'messagerie' => $cible !== null]);

    // « Remets-les » après un créneau placé (chef, 03/11) : le rendez-vous d'avant est maintenu, le contact le lit
    // (messagerie TimeCool ; pour un lien, le message revient à l'application et la page du lien dit « en place »).
    case 'POST /rdv/proposition/maintenir':
        $moi = Auth::compte();
        $message = null;
        $cible = null;
        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            $rdv = Db::un('SELECT * FROM rdv WHERE id = ? AND organisateur_id = ? AND origine = "charly" AND statut = "choisi" AND traite_le IS NOT NULL FOR UPDATE',
                [Entree::entier('rdv_id') ?? 0, $moi['id']]);
            if ($rdv === null) {
                $pdo->rollBack();
                Rep::ok(['maintenu' => false, 'message' => null, 'messagerie' => false]);
            }
            Db::req('UPDATE rdv SET statut = "annule" WHERE id = ?', [$rdv['id']]);
            $avant = trim((string) ($rdv['avant'] ?? ''));
            $message = $avant !== '' ? 'Finalement, le rendez-vous du ' . $avant . ' est maintenu.' : 'Finalement, le rendez-vous est maintenu.';
            $cible = $rdv['invite_compte_id'] === null ? null : Db::un('SELECT * FROM comptes WHERE id = ?', [$rdv['invite_compte_id']]);
            if ($cible !== null) {
                propositionMarquerCarte($rdv, ['suite' => 'laisse']);
                messagePoser($moi, $cible, $message, (int) $rdv['id'], null, null, null, null, demandeurBloque((int) $cible['id'], $moi));
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        Rep::ok(['maintenu' => true, 'message' => $message, 'messagerie' => $cible !== null]);

    // TC_BACKEND.fetchRdvLink — public, sans authentification.
    case 'GET /rdv/lien':
        $jeton = $_GET['jeton'] ?? '';
        // Les deux formes : la courte d'aujourd'hui, et l'ancienne en 64
        // hexadécimaux, pour que les liens déjà envoyés restent valables.
        if (!is_string($jeton) || !preg_match('/^([0-9a-f]{64}|[A-Z2-9]{8,16})$/', $jeton)) {
            Rep::erreur(404, 'lien_inconnu', 'Lien invalide.');
        }
        $lien = Db::un(
            'SELECT * FROM rdv_liens WHERE jeton_hash = ?',
            [Jeton::hacher($jeton)]
        );
        // Proposition de Charly (mission 73a) : le contact qui rouvre son lien lit où en est sa réponse
        // (noté, déplacé, ou le rendez-vous reste en place). Rien à dire : le lien n'est plus valable, comme les autres.
        $rdvCharly = $lien === null ? null : Db::un('SELECT * FROM rdv WHERE id = ? AND origine = "charly"', [$lien['rdv_id']]);
        if ($rdvCharly !== null && $lien['statut'] !== 'attente') {
            $suite = propositionSuiteLien($rdvCharly, $lien);
            if ($suite !== null) {
                Rep::ok(['organisateur' => $lien['prenom_organisateur'], 'destinataire' => $lien['prenom_destinataire'],
                    'charly' => true, 'avant' => $rdvCharly['avant'], 'suite' => $suite, 'creneaux' => []]);
            }
        }
        // Lien absent, déjà utilisé ou expiré : réponse indifférenciée.
        if ($lien === null
            || $lien['statut'] !== 'attente'
            || strtotime($lien['expire_le']) < time()) {
            Rep::erreur(410, 'lien_expire', 'Ce lien n est plus valable.');
        }

        Rep::ok([
            'organisateur' => $lien['prenom_organisateur'],
            'destinataire' => $lien['prenom_destinataire'],
            'charly'       => $rdvCharly !== null,
            'avant'        => $rdvCharly === null ? null : $rdvCharly['avant'],
            'creneaux'     => Db::tous(
                'SELECT rang, debut, fin, libelle FROM rdv_creneaux WHERE rdv_id = ? AND retenu <> 2 ORDER BY rang',
                [$lien['rdv_id']]
            ),
        ]);

    // TC_BACKEND.submitRdvChoice — public, à usage unique.
    case 'POST /rdv/lien/choix':
        $jeton = Entree::requis('jeton', 64);
        if (!preg_match('/^([0-9a-f]{64}|[A-Z2-9]{8,16})$/', $jeton)) {
            Rep::erreur(404, 'lien_inconnu', 'Lien invalide.');
        }
        $rang = Entree::corps()['rang'] ?? null;
        // -1 signifie « aucun créneau ne convient ».
        if (!is_int($rang) || ($rang !== -1 && ($rang < 1 || $rang > 3))) {
            Rep::erreur(400, 'rang_invalide', 'Rang attendu : 1 à 3, ou -1.');
        }

        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            // La condition statut = "attente" dans l'UPDATE garantit
            // l'usage unique même si deux clics arrivent en même temps.
            $maj = Db::req(
                'UPDATE rdv_liens
                    SET statut = ?, choix_rang = ?, utilise_le = NOW()
                  WHERE jeton_hash = ? AND statut = "attente" AND expire_le > NOW()',
                [$rang === -1 ? 'refuse' : 'choisi', $rang, Jeton::hacher($jeton)]
            );
            if ($maj->rowCount() === 0) {
                $pdo->rollBack();
                Rep::erreur(410, 'lien_expire', 'Ce lien a déjà été utilisé ou a expiré.');
            }

            $lien = Db::un('SELECT * FROM rdv_liens WHERE jeton_hash = ?', [Jeton::hacher($jeton)]);

            // Proposition de Charly (mission 73) : le choix attend l'application de l'organisateur, rien ne s'écrit ici.
            $rdvCharly = Db::un('SELECT * FROM rdv WHERE id = ? AND origine = "charly"', [$lien['rdv_id']]);
            if ($rdvCharly !== null) {
                $refus = propositionChoisir($rdvCharly, $rang);
                if ($refus === 'pris_par_autre' || $refus === 'tous_pris') {
                    Db::req($refus === 'tous_pris'
                        ? 'UPDATE rdv_liens SET statut = "refuse", choix_rang = -1 WHERE jeton_hash = ?'
                        : 'UPDATE rdv_liens SET statut = "attente", choix_rang = NULL, utilise_le = NULL WHERE jeton_hash = ?',
                        [Jeton::hacher($jeton)]);
                    $pdo->commit();
                    propositionRefus($refus);
                }
                if ($refus !== null) {
                    $pdo->rollBack();
                    propositionRefus($refus);
                }
                $pdo->commit();
                Rep::ok(['enregistre' => true]);
            }

            /*
             * Le message envoye au contact promet que le rendez-vous
             * sera confirme dans l'agenda de l'organisateur. Rien ne
             * l'y mettait : le choix restait dans les tables du serveur,
             * l'agenda l'ignorait, et l'organisateur n'etait meme pas
             * prevenu. Il aurait attendu un contact qui avait repondu.
             *
             * Ecrit dans la meme transaction que le choix : soit tout
             * est enregistre, soit rien ne l'est.
             */
            $rdvBase = Db::un('SELECT * FROM rdv WHERE id = ?', [$lien['rdv_id']]);
            $organisateur = $rdvBase === null ? null : Db::un(
                'SELECT * FROM comptes WHERE id = ?',
                [$rdvBase['organisateur_id']]
            );
            $qui = texteSur((string) ($lien['prenom_destinataire'] ?? '')) ?: 'Ton contact';
            $filUid = 'lien_rdv_' . $lien['rdv_id'];

            if ($rang === -1) {
                Db::req(
                    'UPDATE rdv SET statut = "refuse", repondu_le = NOW() WHERE id = ?',
                    [$lien['rdv_id']]
                );
                if ($organisateur !== null) {
                    conversationPoser(
                        $organisateur, $filUid, $qui,
                        $qui . ' n’est disponible sur aucun des trois créneaux proposés.'
                    );
                }
            } else {
                // Le créneau est-il encore libre chez l'organisateur ? Son compte est verrouillé le
                // temps de la vérification : deux liens sur le même créneau se suivent, et le second
                // voit le premier. Sinon 409, le lien n'est pas consommé (rollback).
                $creneauRetenu = Db::un(
                    'SELECT * FROM rdv_creneaux WHERE rdv_id = ? AND rang = ?',
                    [$lien['rdv_id'], $rang]
                );
                if ($organisateur !== null && $creneauRetenu !== null) {
                    Db::un('SELECT id FROM comptes WHERE id = ? FOR UPDATE', [$organisateur['id']]);
                    if (!creneauRetenuEstLibre((int) $organisateur['id'], (string) $creneauRetenu['debut'], (string) $creneauRetenu['fin'])) {
                        $pdo->rollBack();
                        Rep::erreur(409, 'creneau_pris', 'Ce créneau vient d’être pris. Choisis-en un autre.');
                    }
                }
                Db::req(
                    'UPDATE rdv SET statut = "choisi", repondu_le = NOW() WHERE id = ?',
                    [$lien['rdv_id']]
                );
                Db::req(
                    'UPDATE rdv_creneaux SET retenu = 1 WHERE rdv_id = ? AND rang = ?',
                    [$lien['rdv_id'], $rang]
                );

                $creneau = Db::un(
                    'SELECT * FROM rdv_creneaux WHERE rdv_id = ? AND rang = ?',
                    [$lien['rdv_id'], $rang]
                );
                if ($creneau !== null && $organisateur !== null) {
                    $debut = strtotime($creneau['debut']);
                    $fin   = strtotime($creneau['fin']);
                    elementsPoser([[
                        'compte_id' => (int) $organisateur['id'],
                        'type'      => 'rdv',
                        'uid'       => 'tc_rdv_' . $lien['rdv_id'],
                        'contenu'   => [
                            'id'     => 'tc_rdv_' . $lien['rdv_id'],
                            'date'   => date('Y-m-d', $debut),
                            'startH' => (int) date('G', $debut),
                            'startM' => (int) date('i', $debut),
                            'endH'   => (int) date('G', $fin),
                            'endM'   => (int) date('i', $fin),
                            'title'  => 'RDV ' . $qui,
                            'cat'    => 'travail',
                            'mode'   => 'user',
                        ],
                    ]]);
                    conversationPoser(
                        $organisateur, $filUid, $qui,
                        $qui . ' a choisi : '
                            . (trim((string) ($creneau['libelle'] ?? '')) ?: date('d/m/Y', $debut))
                            . ' à ' . date('H\\hi', $debut)
                            . '. Le rendez-vous est dans ton agenda.'
                    );
                }
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Rep::ok(['enregistre' => true]);

    // ═══════════════════════════════════════════════════════════
    // COMPTE COURANT
    // Restitue le compte à partir du seul jeton de session — utilisé
    // notamment après un déverrouillage biométrique, où l'appareil n'a
    // que le jeton (déchiffré localement) et doit reconstituer le
    // compte affiché sans redemander identifiant ni mot de passe.
    // ═══════════════════════════════════════════════════════════
    case 'GET /compte':
        $compte = Auth::compte();
        Rep::ok(['compte' => vueCompte($compte)]);

    // ═══════════════════════════════════════════════════════════
    // PROVENANCE ("Comment as-tu connu TimeCool ?")
    // Réponse facultative proposée une seule fois après l'inscription,
    // à but statistique (analyse des canaux d'acquisition côté admin).
    // Enregistrable une seule fois : un appel ultérieur écrase la
    // réponse précédente plutôt que d'empiler un historique, ce champ
    // ne représentant qu'un instantané, pas un journal.
    // ═══════════════════════════════════════════════════════════
    // ═══════════════════════════════════════════════════════════
    // LANGUE DU COMPTE
    // Le telephone la connait depuis toujours, le serveur non : elle
    // n'etait ecrite qu'a l'inscription. Or c'est lui qui traduira les
    // messages, et il doit savoir dans quelle langue les rendre.
    //
    // La liste est recopiee de SUPPORTED_LANGUAGES, cote page. Une
    // langue inconnue est refusee plutot qu'enregistree : une valeur
    // fantaisiste en base ferait echouer la traduction sans laisser de
    // trace comprehensible.
    // ═══════════════════════════════════════════════════════════
    // ═══════════════════════════════════════════════════════════
    // RAPPELS PAR EMAIL
    // Appelee chaque minute par une tache planifiee de la machine.
    //
    // Aucun jeton : la route n'est joignable que depuis le serveur
    // lui-meme. Un secret aurait du vivre dans ce fichier, qui est
    // public.
    // ═══════════════════════════════════════════════════════════
    // Mission 171a : la relecture de Google Agenda pour tous les comptes reliés (tâche du serveur, toutes les 10 minutes).
    case 'GET /taches/google-relire':
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        if (!in_array($ip, ['127.0.0.1', '::1', '82.165.253.73'], true)) {
            Rep::erreur(404, 'route_inconnue', 'Route inconnue.');
        }
        @set_time_limit(300);
        $relus = 0;
        $debut = time();
        try {
            $comptes = Db::tous('SELECT compte_id FROM google_agenda WHERE (envoyer = 1 OR lire_tout = 1) AND erreur IS NULL ORDER BY relu_le IS NOT NULL, relu_le');
        } catch (PDOException $e) {
            $comptes = [];   // migration 021 pas encore jouée
        }
        foreach ($comptes as $c) {
            if (time() - $debut > 240) {
                break;   // le reste au prochain passage (les plus anciens d'abord)
            }
            try {
                googleAgendaRelire((int) $c['compte_id']);
                googleAgendaLireTout((int) $c['compte_id']);   // mission 171b
                $relus++;
            } catch (Throwable $e) {
                error_log('google agenda : relecture interrompue, compte ' . (int) $c['compte_id'] . ' : ' . $e->getMessage());
            }
        }
        Rep::ok(['relus' => $relus, 'comptes' => count($comptes)]);

    case 'GET /taches/rappels':
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        if (!in_array($ip, ['127.0.0.1', '::1', '82.165.253.73'], true)) {
            // Repondre « inconnue » plutot que « interdite » : inutile
            // d'annoncer au reste du monde que cette route existe.
            Rep::erreur(404, 'route_inconnue', 'Route inconnue.');
        }
        // Mission 217 : les bienvenues gardées pendant les heures calmes partent ici.
        Rep::ok(rappelsEnvoyer() + ['bienvenues' => bienvenuesEnAttenteEnvoyer()]);

    /*
     * Un commentaire envoye depuis « Aide et commentaires » (mission 33, 12/10). Il est garde en base
     * (table commentaires, migration 011) puis transmis par e-mail a l equipe ; si l e-mail echoue (envoi
     * non configure, serveur injoignable), la ligne reste et la reponse le dit : jamais une erreur pour
     * l utilisateur a cause de l e-mail.
     */
    /*
     * Documents joints a un rendez-vous (mission 40a, 12/10). Le fichier est chiffre au repos (Coffre, cle de
     * configuration) et range hors racine web : <documents_dossier>/<compte_id>/<id>.bin ; la base garde le nom,
     * le type, la taille, le rendez-vous (uid de synchronisation). Plafonds : documents_max_octets par fichier
     * (2 Mo par defaut, sous upload_max_filesize de PHP), documents_max_compte par compte (20 Mo). Types : pdf, images,
     * docx / xlsx / pptx, txt — rien d executable. Servi au compte seul, avec sa session.
     */
    case 'POST /documents':
        $compte = Auth::compte();
        $rdvUid = Entree::texte('rdv', 64) ?? trim((string) ($_POST['rdv'] ?? ''));
        if ($rdvUid === '' || !preg_match('/^[A-Za-z0-9_.:-]{1,64}$/', $rdvUid)) {
            Rep::erreur(400, 'rdv_invalide', 'Rendez-vous manquant.');
        }
        $fichier = $_FILES['fichier'] ?? null;
        $maxOctets = documentsMaxOctets();
        if (!is_array($fichier) || (int) ($fichier['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
            Rep::erreur(400, 'fichier_manquant', 'Aucun fichier reçu.');
        }
        if ((int) $fichier['error'] === UPLOAD_ERR_INI_SIZE || (int) $fichier['error'] === UPLOAD_ERR_FORM_SIZE) {
            // PHP a refuse avant nous (upload_max_filesize) : la taille du fichier n est pas connue, l envoi entier
            // (Content-Length, a quelques centaines d octets pres) en donne l ordre ; jamais un chiffre qui contredise le plafond.
            $recu = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
            $debut = $recu > $maxOctets ? 'Ce fichier fait environ ' . documentsMoLisible($recu) : 'Ce fichier est trop gros';
            Rep::erreur(413, 'fichier_trop_gros', $debut . ' : ' . documentsMoLisible($maxOctets) . ' au plus par document.');
        }
        if ((int) $fichier['error'] !== UPLOAD_ERR_OK || !is_uploaded_file((string) $fichier['tmp_name'])) {
            Rep::erreur(400, 'fichier_invalide', 'Fichier illisible.');
        }
        $taille = (int) ($fichier['size'] ?? 0);
        if ($taille <= 0) {
            Rep::erreur(400, 'fichier_vide', 'Ce fichier est vide.');
        }
        if ($taille > $maxOctets) {
            Rep::erreur(413, 'fichier_trop_gros', 'Ce fichier fait ' . documentsMoLisible($taille) . ' : ' . documentsMoLisible($maxOctets) . ' au plus par document.');
        }
        $nom = documentsNomSur((string) ($fichier['name'] ?? ''));
        $type = documentsTypeAutorise($nom, (string) $fichier['tmp_name']);
        if ($type === null) {
            Rep::erreur(415, 'type_refuse', 'Ce type de fichier n’est pas accepté : PDF, image, Word, Excel, PowerPoint ou texte.');
        }
        $occupe = Db::un('SELECT COALESCE(SUM(taille), 0) AS n FROM documents WHERE compte_id = ? AND supprime_le IS NULL', [$compte['id']]);
        $maxCompte = documentsMaxCompte();
        if ((int) ($occupe['n'] ?? 0) + $taille > $maxCompte) {
            Rep::erreur(413, 'espace_plein', 'Tes documents occupent déjà ' . documentsMoLisible((int) $occupe['n']) . ' sur ' . documentsMoLisible($maxCompte) . ' : retire-en avant d’en joindre un autre.');
        }
        $contenu = file_get_contents((string) $fichier['tmp_name']);
        if ($contenu === false) {
            Rep::erreur(400, 'fichier_invalide', 'Fichier illisible.');
        }
        Db::req(
            'INSERT INTO documents (compte_id, rdv_uid, nom, type_mime, taille, origine) VALUES (?, ?, ?, ?, ?, ?)',
            [$compte['id'], $rdvUid, $nom, $type, $taille, 'appareil']
        );
        $documentId = (int) Db::pdo()->lastInsertId();
        $chemin = documentsChemin((int) $compte['id'], $documentId);
        if ($chemin === null || file_put_contents($chemin, Coffre::chiffrer($contenu), LOCK_EX) === false) {
            Db::req('DELETE FROM documents WHERE id = ?', [$documentId]);
            error_log('Documents : écriture impossible pour le compte ' . $compte['id'] . ' (' . documentsDossier() . ')');
            Rep::erreur(500, 'stockage_indisponible', 'Impossible d’enregistrer le document pour le moment.');
        }
        Rep::ok(['document' => documentsLigne(Db::un('SELECT * FROM documents WHERE id = ?', [$documentId]) ?? [])]);

    case 'GET /documents':
        $compte = Auth::compte();
        $documentId = (int) ($_GET['id'] ?? 0);
        $d = $documentId > 0 ? Db::un('SELECT * FROM documents WHERE id = ? AND compte_id = ? AND supprime_le IS NULL', [$documentId, $compte['id']]) : null;
        if ($d === null) {
            Rep::erreur(404, 'document_introuvable', 'Document introuvable.');
        }
        $chemin = documentsChemin((int) $compte['id'], $documentId, false);
        $brut = ($chemin !== null && is_file($chemin)) ? file_get_contents($chemin) : false;
        $clair = $brut === false ? null : Coffre::dechiffrer($brut);
        if ($clair === null) {
            Rep::erreur(404, 'document_introuvable', 'Document introuvable.');
        }
        header('Content-Type: ' . $d['type_mime']);
        header('Content-Length: ' . strlen($clair));
        header('Content-Disposition: inline; filename="' . preg_replace('/[^A-Za-z0-9._-]/', '_', $d['nom']) . '"; filename*=UTF-8\'\'' . rawurlencode($d['nom']));
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store');
        echo $clair;
        exit;

    case 'POST /documents/liste':
        $compte = Auth::compte();
        $rdvUid = Entree::texte('rdv', 64);
        $lignes = $rdvUid !== null
            ? Db::tous('SELECT * FROM documents WHERE compte_id = ? AND rdv_uid = ? AND supprime_le IS NULL ORDER BY cree_le', [$compte['id'], $rdvUid])
            : Db::tous('SELECT * FROM documents WHERE compte_id = ? AND supprime_le IS NULL ORDER BY cree_le', [$compte['id']]);
        $occupe = Db::un('SELECT COALESCE(SUM(taille), 0) AS n FROM documents WHERE compte_id = ? AND supprime_le IS NULL', [$compte['id']]);
        Rep::ok(['documents' => array_map('documentsLigne', $lignes), 'occupe' => (int) ($occupe['n'] ?? 0), 'max_fichier' => documentsMaxOctets(), 'max_compte' => documentsMaxCompte()]);

    case 'POST /documents/supprimer':
        $compte = Auth::compte();
        $documentId = Entree::entier('document');
        $d = $documentId === null ? null : Db::un('SELECT * FROM documents WHERE id = ? AND compte_id = ? AND supprime_le IS NULL', [$documentId, $compte['id']]);
        if ($d === null) {
            Rep::erreur(404, 'document_introuvable', 'Document introuvable.');
        }
        Db::req('UPDATE documents SET supprime_le = NOW() WHERE id = ?', [$documentId]);
        $chemin = documentsChemin((int) $compte['id'], (int) $documentId, false);
        if ($chemin !== null && is_file($chemin)) {
            @unlink($chemin);
        }
        Rep::ok(['document' => (int) $documentId]);

    case 'POST /commentaires':
        $compte = Auth::compte();
        $entree = Entree::corps();
        $texte = trim((string) ($entree['texte'] ?? ''));
        if ($texte === '') {
            Rep::erreur(400, 'champs_manquants', 'Champ texte requis.');
        }
        if (mb_strlen($texte) > 2000) {
            Rep::erreur(400, 'texte_trop_long', '2000 caractères au plus.');
        }
        // Plafond par compte (examen de la mission 33) : 5 par heure, 20 par jour ; chaque envoi coute un e-mail.
        $parHeure = Db::un('SELECT COUNT(*) AS n FROM commentaires WHERE compte_id = ? AND cree_le > DATE_SUB(NOW(), INTERVAL 1 HOUR)', [$compte['id']]);
        $parJour = Db::un('SELECT COUNT(*) AS n FROM commentaires WHERE compte_id = ? AND cree_le > DATE_SUB(NOW(), INTERVAL 1 DAY)', [$compte['id']]);
        if ((int) ($parHeure['n'] ?? 0) >= 5 || (int) ($parJour['n'] ?? 0) >= 20) {
            Rep::erreur(429, 'trop_de_demandes', 'Trop de commentaires envoyés. Réessaie plus tard.');
        }
        $version = mb_substr(trim((string) ($entree['version'] ?? '')), 0, 40);
        $appareil = mb_substr(trim((string) ($entree['appareil'] ?? '')), 0, 120);
        Db::req(
            'INSERT INTO commentaires (compte_id, texte, version, appareil) VALUES (?, ?, ?, ?)',
            [$compte['id'], $texte, $version !== '' ? $version : null, $appareil !== '' ? $appareil : null]
        );
        $commentaireId = (int) Db::pdo()->lastInsertId();
        $emailEnvoye = false;
        // Un compte de test (…@exemple-timecool.fr, sondes e2e) : garde en base, mais aucun e-mail a l equipe.
        $compteDeTest = str_ends_with(strtolower((string) ($compte['email'] ?? '')), '@exemple-timecool.fr');
        if (!$compteDeTest) try {
            $qui = trim((string) ($compte['prenom'] ?? '') . ' ' . (string) ($compte['nom'] ?? ''));
            $corps = "Commentaire TimeCool\n\n" . $texte . "\n\n— Compte : " . $qui . ' (' . (string) ($compte['reference'] ?? '') . ', ' . (string) ($compte['email'] ?? '') . ")\n"
                . '— Version : ' . ($version !== '' ? $version : '?') . "\n" . '— Appareil : ' . ($appareil !== '' ? $appareil : '?') . "\n" . '— Le : ' . date('d/m/Y H:i') . "\n" . '— N° ' . $commentaireId;
            envoyerEmail('social@timecool.fr', 'Commentaire TimeCool — ' . ($qui !== '' ? $qui : 'un utilisateur'), $corps);
            $emailEnvoye = true;
            Db::req('UPDATE commentaires SET email_envoye = 1 WHERE id = ?', [$commentaireId]);
        } catch (Throwable $e) {
            error_log('Commentaire ' . $commentaireId . ' : e-mail non envoyé : ' . $e->getMessage());
        }
        Rep::ok(['id' => $commentaireId, 'email_envoye' => $emailEnvoye, 'compte_de_test' => $compteDeTest]);

    /*
     * Un rapport technique envoye par l application quand elle n arrive pas a se charger ou a joindre le serveur
     * (mission 41, 14/10 : « Envoyer le rapport »). Garde en base (table rapports_techniques, migration 014), jamais
     * d e-mail. Sans session obligatoire : l utilisateur n est souvent pas connecte ; si un jeton valable est la,
     * le compte est rattache. Plafond : 10 par heure et par adresse ; 32 Ko au plus. Pour l utilisateur, juste
     * « Merci, rapport envoyé ».
     */
    case 'POST /rapports-techniques':
        if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 32768) {
            Rep::erreur(413, 'rapport_trop_gros', 'Rapport trop gros.');
        }
        $entree = Entree::corps();
        if ($entree === []) {
            Rep::erreur(400, 'rapport_vide', 'Rapport vide.');
        }
        $ipRapport = $_SERVER['REMOTE_ADDR'] ?? '';
        $ipBin = $ipRapport !== '' ? (@inet_pton($ipRapport) ?: null) : null;
        // Pas de plafond pour le serveur lui-meme (les suites de verification tournent de la) ; les utilisateurs le gardent.
        $depuisLeServeur = in_array($ipRapport, ['127.0.0.1', '::1', '82.165.253.73'], true);
        if ($ipBin !== null && !$depuisLeServeur) {
            $parHeure = Db::un('SELECT COUNT(*) AS n FROM rapports_techniques WHERE ip = ? AND cree_le > DATE_SUB(NOW(), INTERVAL 1 HOUR)', [$ipBin]);
            if ((int) ($parHeure['n'] ?? 0) >= 10) {
                Rep::erreur(429, 'trop_de_demandes', 'Trop de rapports envoyés. Réessaie plus tard.');
            }
        }
        $compteRapport = compteOptionnel();
        $contexte = mb_substr(preg_replace('/[^a-z0-9_]/', '', strtolower((string) ($entree['contexte'] ?? ''))), 0, 40);
        $versionRapport = mb_substr(trim((string) ($entree['version'] ?? '')), 0, 60);
        $navigateur = mb_substr(trim((string) ($entree['navigateur'] ?? '')), 0, 255);
        $compteRef = mb_substr(trim((string) ($entree['compte'] ?? '')), 0, 120);
        $contenu = json_encode($entree, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if (!is_string($contenu) || strlen($contenu) > 65535) {
            Rep::erreur(413, 'rapport_trop_gros', 'Rapport trop gros.');
        }
        Db::req(
            'INSERT INTO rapports_techniques (compte_id, compte_ref, contexte, version, navigateur, ip, contenu) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                $compteRapport !== null ? (int) $compteRapport['id'] : null,
                $compteRef !== '' ? $compteRef : null,
                $contexte !== '' ? $contexte : 'inconnu',
                $versionRapport !== '' ? $versionRapport : null,
                $navigateur !== '' ? $navigateur : null,
                $ipBin,
                $contenu,
            ]
        );
        Rep::ok(['id' => (int) Db::pdo()->lastInsertId(), 'compte' => $compteRapport !== null]);

    case 'POST /compte/langue':
        $compte = Auth::compte();

        $langues = ['cs', 'da', 'de', 'el', 'en', 'es', 'fr', 'it', 'hu',
                    'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'fi', 'sv'];

        $langue = Entree::corps()['langue'] ?? '';
        if (!is_string($langue) || !in_array($langue, $langues, true)) {
            Rep::erreur(400, 'langue_inconnue', 'Cette langue n’est pas gérée.');
        }

        Db::req('UPDATE comptes SET langue = ? WHERE id = ?', [$langue, $compte['id']]);

        Rep::ok(['langue' => $langue]);

    // Mission 70 : un compte de test (…@exemple-timecool.fr) s efface lui-même à la fin d une suite. Aucun autre compte.
    // Mission 81 (Charles, 12/11 ; Google Play) : l'utilisateur supprime son compte. Même effacement que la suppression
    // par l'administrateur (compteEffacer), immédiat et définitif. Confirmation : le mot « supprimer » (un compte Google
    // n'a pas de mot de passe). Un administrateur ne se supprime pas d'ici. L'accès à Google Agenda est rendu chez
    // Google ; si Google ne répond pas, la suppression se fait quand même.
    case 'POST /compte/supprimer':
        $moi = Auth::compte();
        $mot = mb_strtolower(trim((string) (Entree::corps()['confirmation'] ?? '')));
        if ($mot !== 'supprimer') {
            Rep::erreur(400, 'confirmation_requise', 'Écris « supprimer » pour confirmer.');
        }
        if ((int) ($moi['admin'] ?? 0) === 1) {
            Rep::erreur(403, 'administrateur', 'Ce compte est administrateur : il ne peut pas être supprimé d’ici.');
        }
        try {
            $liaison = googleAgendaLiaison((int) $moi['id']);
            if ($liaison !== null) {
                $jetonG = Coffre::dechiffrer((string) $liaison['jeton_renouvellement']);
                if (is_string($jetonG) && $jetonG !== '') {
                    googlePoster('https://oauth2.googleapis.com/revoke', ['token' => $jetonG]);
                }
            }
        } catch (Throwable $e) {
            error_log('TimeCool suppression de compte : acces Google non rendu (' . $e->getMessage() . ')');
        }
        alerteCompteModifie($moi, 'suppression');   // mission 213 : adresse et prénom gardés avant l'effacement
        compteEffacer((int) $moi['id']);
        Rep::ok(['supprime' => true]);

    case 'POST /compte/effacer-test':
        $compte = Auth::compte();
        if (!str_ends_with(strtolower((string) ($compte['email'] ?? '')), '@exemple-timecool.fr')) {
            Rep::erreur(403, 'acces_refuse', 'Réservé aux comptes de test.');
        }
        compteEffacer((int) $compte['id']);
        Rep::ok();

    // Mission 236 : un paquet de noms d'écrans et de gestes, sans nom. Jamais d'erreur pour un paquet refusé ou une base
    // sans la table : la page n'attend rien et ne montre rien.
    case 'POST /mesures':
        $compte = Auth::compte();
        $gardes = 0;
        try {
            $lignes = mesureLignes(Entree::corps(), $compte, time());
            if ($lignes && tableMesures()) {
                $valeurs = [];
                $params = [];
                foreach ($lignes as $l) {
                    $valeurs[] = "(?, DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:00'), ?, ?, ?, ?)";
                    array_push($params, ...$l);
                }
                Db::req('INSERT INTO mesures_usage (nom, le, visite, rang_jour, provenance, appareil) VALUES ' . implode(', ', $valeurs), $params);
                $gardes = count($lignes);
                if (random_int(1, 50) === 1) {
                    mesuresPurger();
                }
            }
        } catch (Throwable $e) {
            error_log('TimeCool mesures : paquet non gardé (' . $e->getMessage() . ')');
        }
        Rep::ok(['gardes' => $gardes]);

    case 'POST /compte/provenance':
        $compte = Auth::compte();

        $provenances = [
            'ami_famille', 'collegue',
            'facebook', 'instagram', 'linkedin', 'snapchat', 'tiktok', 'twitter_x', 'youtube',
            'presse_blog', 'google_recherche', 'google_ia', 'publicite_ligne',
            'app_store', 'google_play',
            'salon_evenement', 'autre',
        ];

        $provenance = Entree::corps()['provenance'] ?? '';
        if (!is_string($provenance) || !in_array($provenance, $provenances, true)) {
            Rep::erreur(400, 'provenance_invalide', 'Provenance inconnue.');
        }

        $detail = Entree::corps()['provenance_detail'] ?? null;
        if ($provenance !== 'autre') {
            $detail = null;
        } elseif ($detail !== null) {
            if (!is_string($detail)) {
                Rep::erreur(400, 'detail_invalide', 'Précision invalide.');
            }
            $detail = mb_substr(texteSur($detail), 0, 200);
            if ($detail === '') {
                $detail = null;
            }
        }

        Db::req(
            'UPDATE comptes SET provenance = ?, provenance_detail = ? WHERE id = ?',
            [$provenance, $detail, $compte['id']]
        );

        Rep::ok(['enregistre' => true]);

    // ═══════════════════════════════════════════════════════════
    // CHANGEMENT DE MOT DE PASSE
    // Décision produit explicite : pas de redemande de l'ancien mot de
    // passe, la session authentifiée (jeton Bearer vérifié par
    // Auth::compte() ci-dessous) fait foi comme seule vérification.
    // Compromis assumé : contrairement à une re-authentification par
    // l'ancien mot de passe, une session volée ou un appareil laissé
    // déverrouillé suffit désormais à changer le mot de passe. Les
    // autres sessions sont révoquées immédiatement après (voir plus
    // bas), ce qui limite la fenêtre d'exploitation à la session
    // compromise elle-même plutôt qu'à un accès permanent.
    // ═══════════════════════════════════════════════════════════
    case 'POST /compte/mot-de-passe':
        $compte = Auth::compte();

        $nouveau = Entree::corps()['nouveau_mot_de_passe'] ?? '';
        // Mission 213 : l'ancien mot de passe est demandé (un téléphone resté ouvert ne suffit plus).
        // Tout compte en a un (Google compris : l'inscription l'exige) ; oublié : « Mot de passe oublié ? ».
        $ancien = Entree::corps()['ancien_mot_de_passe'] ?? '';
        if (!is_string($ancien) || $ancien === '') {
            Rep::erreur(400, 'ancien_requis', 'Écris ton mot de passe actuel.');
        }

        if (!is_string($nouveau) || mb_strlen($nouveau) < 10) {
            Rep::erreur(400, 'mot_de_passe_faible', 'Le nouveau mot de passe doit faire au moins 10 caractères.');
        }
        if (!password_verify($ancien, (string) ($compte['mot_de_passe_hash'] ?? ''))) {
            Rep::erreur(403, 'mot_de_passe_incorrect', 'Mot de passe actuel incorrect : rien n’a changé.');
        }

        Db::req(
            'UPDATE comptes SET mot_de_passe_hash = ? WHERE id = ?',
            [password_hash($nouveau, algoMotDePasse()), $compte['id']]
        );

        // Les autres sessions ouvertes (autres appareils) sont révoquées :
        // un mot de passe qui change doit fermer tout accès obtenu avec
        // l'ancien, la session courante exceptée.
        Db::req(
            'UPDATE sessions SET revoque_le = NOW()
              WHERE compte_id = ? AND id != ? AND revoque_le IS NULL',
            [$compte['id'], $compte['session_id']]
        );

        alerteCompteModifie($compte, 'mot_de_passe');   // mission 213
        Rep::ok(['change' => true]);

    // ═══════════════════════════════════════════════════════════
    // MOT DE PASSE OUBLIÉ — demande d'un code, par SMS
    //
    // Ni session ni mot de passe : c'est justement ce qui manque à qui
    // arrive ici.
    // ═══════════════════════════════════════════════════════════
    case 'POST /mot-de-passe/oublie':
        /*
         * E-mail ou téléphone, au choix. L'écran de connexion demande une
         * adresse : réclamer un numéro pour retrouver son mot de passe
         * n'aurait pas de sens.
         */
        $identifiant = Entree::requis('identifiant', 190);
        $parEmail = filter_var($identifiant, FILTER_VALIDATE_EMAIL) !== false;

        if ($parEmail) {
            $destination = Empreinte::normaliserEmail($identifiant);
            $colonne = 'email_empreinte';
        } else {
            $destination = Empreinte::normaliserTelephone($identifiant);
            if (!preg_match('/^\+[1-9][0-9]{7,14}$/', $destination)) {
                Rep::erreur(400, 'identifiant_invalide',
                    'Donne une adresse e-mail ou un numéro de téléphone.');
            }
            $colonne = 'telephone_empreinte';
        }
        $destEmpreinte = Empreinte::stockable($destination);

        /*
         * Le canal demandé est-il seulement en place ?
         *
         * Cette question ne concerne aucun compte en particulier : y
         * répondre ne révèle rien, et la taire ferait annoncer « code
         * envoyé » alors que rien ne part. C'est arrivé le 07/09.
         */
        if ($parEmail) {
            if ((string) Conf::get('email_expediteur', '') === ''
                || (string) Conf::get('email_mot_de_passe', '') === '') {
                Rep::erreur(503, 'email_indisponible',
                    'L envoi d e-mails n est pas encore en place sur ce serveur.');
            }
        } elseif ((string) Conf::get('twilio_account_sid', '') === ''
            || (string) Conf::get('twilio_auth_token', '') === ''
            || (string) Conf::get('twilio_numero_expediteur', '') === '') {
            Rep::erreur(503, 'sms_indisponible',
                'L envoi de SMS n est pas encore en place sur ce serveur.');
        }

        /*
         * Réponse identique que le compte existe ou non. La révéler
         * dirait qui est inscrit chez TimeCool à quiconque saurait
         * taper des numéros.
         */
        $memeReponse = ['envoye' => true];

        // Le plafond s'applique avant toute chose : sans lui, cette route
        // permettrait d'inonder un numéro de SMS.
        $recentes = Db::un(
            'SELECT COUNT(*) AS n FROM verifications
              WHERE destination_empreinte = ? AND cree_le > DATE_SUB(NOW(), INTERVAL 1 HOUR)',
            [$destEmpreinte]
        );
        if ((int) $recentes['n'] >= (int) Conf::get('verification_max_par_heure', 5)) {
            Rep::erreur(429, 'trop_de_demandes', 'Trop de demandes. Réessayez dans une heure.');
        }

        $compteVise = Db::un(
            'SELECT id FROM comptes
              WHERE ' . $colonne . ' = ? AND cloture_le IS NULL AND bloque_le IS NULL',
            [$destEmpreinte]
        );

        /*
         * La vérification est créée dans les deux cas, et la référence
         * rendue dans les deux cas. Sans cela, une réponse plus courte
         * pour un numéro inconnu suffirait à savoir qui est inscrit —
         * c'est le défaut qu'avait la première version de cette route.
         *
         * Le SMS ne part que si le compte existe. Sinon le code attendu
         * ne correspond à rien, et l'écran suivant échoue comme sur un
         * code faux.
         */
        $code    = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $ref     = Jeton::reference();
        $minutes = (int) Conf::get('verification_minutes', 15);
        $ip      = $_SERVER['REMOTE_ADDR'] ?? null;

        Db::req(
            'INSERT INTO verifications (reference, canal, destination, destination_empreinte,
                 code_hash, ip_creation, expire_le)
             VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))',
            [
                $ref, $parEmail ? 'email' : 'sms', $destination, $destEmpreinte,
                Jeton::hacher($code),
                $ip !== null ? @inet_pton($ip) : null,
                $minutes,
            ]
        );

        /*
         * Envoi réel même en mode test, et le code n'est JAMAIS renvoyé
         * dans la réponse. Le mode test rend le code à qui le demande :
         * utile pour l'inscription, mais ici cela donnerait le compte de
         * n'importe qui à n'importe qui.
         */
        if ($compteVise !== null) {
            try {
                if ($parEmail) {
                    $html = '<p style="margin:0 0 14px;">Bonjour,</p>'
                        . '<p style="margin:0 0 18px;">Voici ton code pour choisir un '
                        . 'nouveau mot de passe :</p>'
                        . '<div style="margin:0 0 18px; padding:18px; text-align:center; '
                        . 'background:#f2f6fc; border:1px solid #d6e2f5; border-radius:12px; '
                        . 'font-size:34px; font-weight:bold; letter-spacing:10px; '
                        . 'color:#1a73e8;">' . $code . '</div>'
                        . '<p style="margin:0 0 14px; font-size:13.5px; color:#5f6368;">'
                        . 'Il est valable ' . $minutes . ' minutes.</p>'
                        . '<p style="margin:0; font-size:13.5px; color:#5f6368;">'
                        . 'Si tu n\'as rien demandé, ignore ce message : ton mot de passe '
                        . 'reste inchangé.</p>';

                    envoyerEmail(
                        $destination,
                        'TIMECOOL - MOT DE PASSE OUBLIE',
                        "Bonjour,\n\n"
                        . "Voici ton code pour choisir un nouveau mot de passe TimeCool :\n\n"
                        . "    {$code}\n\n"
                        . "Il est valable {$minutes} minutes.\n\n"
                        . "Si tu n'as rien demandé, ignore ce message : ton mot de passe "
                        . "reste inchangé.\n\n"
                        . "— TimeCool\n",
                        emailHabille('Ton code de vérification', $html)
                    );
                } else {
                    Sms::envoyer(
                        $destination,
                        "Votre code TimeCool pour changer de mot de passe : {$code} "
                        . "(valable {$minutes} minutes). Si vous n avez rien demande, ignorez ce message."
                    );
                }
            } catch (Throwable $e) {
                // Journalisé, mais pas annoncé : un échec d'envoi distinct
                // d'un succès redirait ce que la réponse tait.
                error_log('TimeCool code mot de passe oublie: ' . $e->getMessage());
            }
        }

        Rep::ok($memeReponse + ['reference' => $ref, 'expire_dans_minutes' => $minutes], 201);

    // ═══════════════════════════════════════════════════════════
    // MOT DE PASSE OUBLIÉ — le changer, preuve du code à l'appui
    // ═══════════════════════════════════════════════════════════
    case 'POST /mot-de-passe/reinitialiser':
        $identifiant = Entree::requis('identifiant', 190);
        $preuve      = Entree::requis('preuve', 64);
        $nouveau     = Entree::corps()['nouveau_mot_de_passe'] ?? '';

        $parEmail = filter_var($identifiant, FILTER_VALIDATE_EMAIL) !== false;
        $destination = $parEmail
            ? Empreinte::normaliserEmail($identifiant)
            : Empreinte::normaliserTelephone($identifiant);
        $colonne = $parEmail ? 'email_empreinte' : 'telephone_empreinte';

        if (!is_string($nouveau) || mb_strlen($nouveau) < 10) {
            Rep::erreur(400, 'mot_de_passe_faible',
                'Le nouveau mot de passe doit faire au moins 10 caractères.');
        }

        $v = Db::un(
            'SELECT * FROM verifications
              WHERE preuve_hash = ? AND consomme_le IS NULL
                AND valide_le IS NOT NULL AND preuve_expire_le > NOW()',
            [Jeton::hacher($preuve)]
        );
        if ($v === null) {
            Rep::erreur(403, 'verification_requise',
                'Vérification absente, expirée ou déjà utilisée.');
        }
        /*
         * Le numéro vérifié doit être celui dont on change le mot de
         * passe. Sans ce contrôle, on vérifierait son propre numéro puis
         * on changerait le mot de passe de quelqu'un d'autre.
         */
        if ($v['canal'] !== ($parEmail ? 'email' : 'sms')
            || !hash_equals($v['destination'], $destination)) {
            Rep::erreur(403, 'verification_non_concordante',
                'La vérification ne correspond pas à cet identifiant.');
        }

        $compteVise = Db::un(
            'SELECT id FROM comptes
              WHERE ' . $colonne . ' = ? AND cloture_le IS NULL AND bloque_le IS NULL',
            [Empreinte::stockable($destination)]
        );
        if ($compteVise === null) {
            Rep::erreur(404, 'compte_absent', 'Aucun compte pour cet identifiant.');
        }

        $pdo = Db::pdo();
        $pdo->beginTransaction();
        try {
            // La preuve est consommée : un même code ne change qu'un mot
            // de passe, une fois.
            Db::req('UPDATE verifications SET consomme_le = NOW() WHERE id = ?', [$v['id']]);
            Db::req(
                'UPDATE comptes SET mot_de_passe_hash = ? WHERE id = ?',
                [password_hash($nouveau, algoMotDePasse()), $compteVise['id']]
            );
            /*
             * TOUTES les sessions tombent, sans exception : celui qui
             * arrive ici n'en a aucune, et si quelqu'un s'était introduit
             * avec l'ancien mot de passe, il doit sortir.
             */
            Db::req(
                'UPDATE sessions SET revoque_le = NOW()
                  WHERE compte_id = ? AND revoque_le IS NULL',
                [$compteVise['id']]
            );
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $compteChange = Db::un('SELECT * FROM comptes WHERE id = ?', [$compteVise['id']]);   // mission 213
        if ($compteChange !== null) {
            alerteCompteModifie($compteChange, 'mot_de_passe_oublie', ['canal' => $parEmail ? 'email' : 'sms']);
        }
        Rep::ok(['change' => true]);

    // ═══════════════════════════════════════════════════════════
    // CLÉS API DE L'UTILISATEUR
    // Conservées chiffrées, restituées uniquement au titulaire du
    // compte, authentifié par sa session.
    // ═══════════════════════════════════════════════════════════

    // Liste sans les valeurs : de quoi afficher l'écran de configuration
    // sans jamais déchiffrer ni transmettre les clés inutilement.
    case 'GET /cles-api':
        $compte = Auth::compte();
        $siennes = Db::tous(
            'SELECT service, indice, maj_le FROM cles_api WHERE compte_id = ? ORDER BY service',
            [$compte['id']]
        );
        $connus = array_column($siennes, 'service');

        // Les clés héritées de l'administrateur figurent dans la liste,
        // signalées comme telles : sans cela l'écran laisserait croire
        // qu'aucune clé n'est disponible, alors que tout fonctionne.
        foreach (Db::tous(
            'SELECT k.service, k.indice, k.maj_le
               FROM cles_api k
               JOIN comptes c ON c.id = k.compte_id
              WHERE c.admin = 1 AND c.cloture_le IS NULL
              ORDER BY k.service',
            []
        ) as $d) {
            if (!in_array($d['service'], $connus, true)) {
                $d['herite'] = true;
                $siennes[] = $d;
            }
        }
        usort($siennes, static fn($a, $b) => strcmp($a['service'], $b['service']));

        Rep::ok(['cles' => $siennes]);

    // La clé PROPRE du compte, et elle seule (mission 71). Celle de l'administrateur ne sort jamais :
    // les services passent par les relais. Un service hérité se dit « herite », sans valeur.
    case 'GET /cles-api/valeur':
        $compte = Auth::compte();
        $service = $_GET['service'] ?? '';
        if (!is_string($service) || !preg_match('/^[a-z0-9_]{2,40}$/', $service)) {
            Rep::erreur(400, 'service_invalide', 'Service invalide.');
        }
        $ligne = Db::un(
            'SELECT valeur_chiffree FROM cles_api WHERE compte_id = ? AND service = ?',
            [$compte['id'], $service]
        );
        if ($ligne === null) {
            if (cleAdministrateur($service) !== null) {
                Rep::ok(['service' => $service, 'herite' => true]);
            }
            Rep::erreur(404, 'cle_absente', 'Aucune clé enregistrée pour ce service.');
        }
        $clair = Coffre::dechiffrer($ligne['valeur_chiffree']);
        if ($clair === null) {
            // Valeur illisible : clé de chiffrement changée, ou donnée
            // altérée. Le dire franchement plutôt que renvoyer du vide.
            Rep::erreur(500, 'cle_illisible',
                'Clé enregistrée illisible. Ressaisissez-la.');
        }
        Rep::ok(['service' => $service, 'valeur' => $clair, 'herite' => false]);

    case 'POST /relais/anthropic':
    case 'POST /relais/openai':
    case 'POST /relais/google/suggestions':
    case 'POST /relais/google/lieux':
    case 'POST /relais/google/itineraire':
    case 'POST /relais/google/recherche':
    case 'POST /relais/google/traduction':
        relais(substr($chemin, strlen('/relais/')));

    // Mission 220 : l'appel vocal avec Charly (jeton éphémère de Gemini Live, minutes par compte).
    case 'GET /voix/etat':
        $compteVoix = relaisCompte();
        Rep::ok(voixEtat((int) $compteVoix['id'], voixCle() !== null, voixEstAdmin($compteVoix)));

    case 'POST /voix/jeton':
        voixJeton(relaisCompte());

    case 'POST /voix/fin':
        voixFin(relaisCompte());

    // Mission 224 : Charly dans WhatsApp (étape 1). Sans configuration complète, ces routes n'existent pas.
    case 'GET /whatsapp/webhook':
        $confWa = whatsappConf();
        if ($confWa === null) {
            Rep::erreur(404, 'route_inconnue', 'Endpoint inexistant.');
        }
        // La vérification de Meta à l'abonnement : hub.mode, hub.verify_token, hub.challenge (PHP change les points en « _ »).
        if (($_GET['hub_mode'] ?? '') === 'subscribe' && hash_equals($confWa['jeton_verification'], (string) ($_GET['hub_verify_token'] ?? ''))) {
            header('Content-Type: text/plain; charset=utf-8');
            echo preg_replace('/[^A-Za-z0-9_-]/', '', (string) ($_GET['hub_challenge'] ?? ''));
            exit;
        }
        Rep::erreur(403, 'verification_refusee', 'Vérification refusée.');

    case 'POST /whatsapp/webhook':
        $confWa = whatsappConf();
        if ($confWa === null) {
            Rep::erreur(404, 'route_inconnue', 'Endpoint inexistant.');
        }
        whatsappWebhook($confWa);

    // Mission 231 : le coffre-fort des accès (table coffre_acces, migration 023). Le secret ne ressort jamais.
    case 'GET /coffre':
        $compteCf = Auth::compte();
        coffreOuvert();
        Rep::ok(['acces' => coffreListe((int) $compteCf['id'])]);

    case 'POST /coffre':
        $compteCf = Auth::compte();
        coffreOuvert();
        coffreRanger($compteCf);

    case 'POST /coffre/mode':
        $compteCf = Auth::compte();
        coffreOuvert();
        $idCf = coffreAccesDuCompte($compteCf);
        $modeCf = Entree::corps()['mode'] ?? null;
        if (!in_array($modeCf, COFFRE_MODES, true)) {
            Rep::erreur(400, 'requete_invalide', 'Choix invalide.');
        }
        Db::req('UPDATE coffre_acces SET mode = ? WHERE id = ? AND compte_id = ?', [$modeCf, $idCf, (int) $compteCf['id']]);
        Rep::ok(['acces' => coffreListe((int) $compteCf['id'])]);

    case 'POST /coffre/supprimer':
        $compteCf = Auth::compte();
        coffreOuvert();
        $idCf = coffreAccesDuCompte($compteCf);
        Db::req('DELETE FROM coffre_acces WHERE id = ? AND compte_id = ?', [$idCf, (int) $compteCf['id']]);
        Rep::ok(['acces' => coffreListe((int) $compteCf['id'])]);

    case 'POST /relais/tester':
        relaisTester();

    // Le cumul des relais : aujourd'hui par compte, et les 7 derniers jours par service.
    case 'GET /admin/relais':
        $moi = Auth::compte();
        if ((int) ($moi['admin'] ?? 0) !== 1) {
            Rep::erreur(403, 'acces_refuse', "Accès réservé à l'administrateur.");
        }
        Rep::ok([
            'aujourdhui' => Db::tous(
                'SELECT c.reference, c.email, r.service, r.n_jour, r.refus
                   FROM relais_compteurs r JOIN comptes c ON c.id = r.compte_id
                  WHERE r.jour = CURDATE()
                  ORDER BY r.n_jour DESC
                  LIMIT 200',
                []
            ),
            'semaine' => Db::tous(
                'SELECT jour, service, SUM(n_jour) AS appels, SUM(refus) AS refus, COUNT(*) AS comptes
                   FROM relais_compteurs
                  WHERE jour >= CURDATE() - INTERVAL 7 DAY
                  GROUP BY jour, service
                  ORDER BY jour DESC, appels DESC',
                []
            ),
        ]);

    case 'POST /cles-api':
        $compte = Auth::compte();
        $service = Entree::requis('service', 40);
        if (!preg_match('/^[a-z0-9_]{2,40}$/', $service)) {
            Rep::erreur(400, 'service_invalide', 'Service invalide.');
        }
        $valeur = Entree::corps()['valeur'] ?? null;
        if (!is_string($valeur) || trim($valeur) === '' || strlen($valeur) > 500) {
            Rep::erreur(400, 'valeur_invalide', 'Clé absente ou trop longue.');
        }
        $valeur = trim($valeur);

        // Une ancienne application renvoie la clé héritée qu'elle a gardée : elle ne devient pas une clé du compte (mission 71).
        if ((int) ($compte['admin'] ?? 0) !== 1) {
            $delAdmin = cleAdministrateur($service);
            if ($delAdmin !== null) {
                $clairAdmin = Coffre::dechiffrer($delAdmin);
                if ($clairAdmin !== null && hash_equals($clairAdmin, $valeur)) {
                    Rep::ok(['service' => $service, 'indice' => substr($valeur, -4)], 201);
                }
            }
        }

        Db::req(
            'INSERT INTO cles_api (compte_id, service, valeur_chiffree, indice)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE valeur_chiffree = VALUES(valeur_chiffree),
                                     indice = VALUES(indice)',
            [
                $compte['id'],
                $service,
                Coffre::chiffrer($valeur),
                substr($valeur, -4),
            ]
        );
        Rep::ok(['service' => $service, 'indice' => substr($valeur, -4)], 201);

    case 'POST /cles-api/supprimer':
        $compte = Auth::compte();
        $service = Entree::requis('service', 40);
        Db::req('DELETE FROM cles_api WHERE compte_id = ? AND service = ?',
            [$compte['id'], $service]);
        Rep::ok();

    // ═══════════════════════════════════════════════════════════
    // GOOGLE AGENDA — liaison du compte (fonctions plus haut)
    // ═══════════════════════════════════════════════════════════

    // Ce que l'écran Paramètres doit afficher. Jamais de jeton.
    case 'GET /google/agenda/etat':
        $compte = Auth::compte();
        $l = googleAgendaLiaison((int) $compte['id']);
        // Ouvrir l'écran relance aussi la recopie : ce qu'un passage
        // précédent n'a pas pu finir est rattrapé.
        if ($l !== null) {
            googleAgendaRecopierPlusTard((int) $compte['id']);
        }
        Rep::ok([
            'disponible' => googleAgendaClient() !== null,
            'relie'      => $l !== null,
            'email'      => $l['email_google'] ?? null,
            'envoyer'    => $l !== null && (int) $l['envoyer'] === 1,
            'lire_tout'  => $l !== null && (int) $l['lire_tout'] === 1,
            'depuis'     => $l !== null ? googleAgendaDepuis((int) $compte['id']) : null,
            // 'acces_retire' : la personne a retiré l'accès chez Google.
            'erreur'     => $l['erreur'] ?? null,
        ]);

    // Adresse de la page Google où la personne donne son accord.
    case 'POST /google/agenda/lien':
        $compte = Auth::compte();
        $client = googleAgendaClient();
        if ($client === null) {
            Rep::erreur(503, 'google_non_configure', 'Google Agenda n’est pas encore configuré sur le serveur.');
        }
        Rep::ok(['url' => 'https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
            'client_id'     => $client['id'],
            'redirect_uri'  => googleAgendaRetour(),
            'response_type' => 'code',
            'scope'         => GOOGLE_AGENDA_PORTEES,
            // offline + consent : sans eux Google ne redonne pas de jeton
            // de renouvellement à une personne qui a déjà autorisé une fois.
            'access_type'   => 'offline',
            'prompt'        => 'consent',
            'include_granted_scopes' => 'true',
            'state'         => googleAgendaEtatCreer((int) $compte['id']),
        ])]);

    // ═══════════════════════════════════════════════════════════
    // Mission 85 : « Ne plus recevoir ces rappels », sans connexion. GET : le bouton de l'e-mail (page lisible).
    // POST : le désabonnement en un clic des messageries (List-Unsubscribe-Post). Deux fois : rien ne change.
    // ═══════════════════════════════════════════════════════════
    case 'GET /rappels/arreter':
    case 'POST /rappels/arreter':
        $ref = (string) ($_GET['c'] ?? '');
        $sig = (string) ($_GET['s'] ?? '');
        $cible = preg_match('/^[0-9A-Z]{12,26}$/', $ref) ? compteParReference($ref) : null;
        $attendu = $cible !== null ? rappelStopJeton($ref) : null;
        $valide = $attendu !== null && hash_equals($attendu, $sig);
        if ($valide) {
            $l = Db::un(
                "SELECT contenu FROM elements
                  WHERE compte_id = ? AND type = 'reglage' AND uid = 'tc_rappel_email' AND supprime = 0",
                [(int) $cible['id']]
            );
            $d = $l !== null ? json_decode((string) $l['contenu'], true) : null;
            // Déjà éteint : aucune écriture, aucun tour de synchronisation de plus.
            if (!is_array($d) || ($d['v'] ?? null) !== '0') {
                elementsPoser([[
                    'compte_id' => (int) $cible['id'], 'type' => 'reglage', 'uid' => 'tc_rappel_email',
                    'contenu' => ['id' => 'tc_rappel_email', 'v' => '0'],
                ]]);
            }
        }
        if ($methode === 'POST') {
            http_response_code($valide ? 200 : 400);
            header('Content-Type: text/plain; charset=utf-8');
            echo $valide ? 'ok' : 'lien non valable';
            exit;
        }
        rappelsStopPage($valide);

    // Google renvoie ici le navigateur de la personne. Pas de session :
    // le compte est celui que porte l'état chiffré.
    case 'GET /google/agenda/retour':
        if (isset($_GET['error'])) {
            googleAgendaPage(false, $_GET['error'] === 'access_denied'
                ? 'Vous avez refusé l’accès. Rien n’a été synchronisé. Vous pouvez recommencer depuis « Synchroniser avec Google Agenda », dans le menu de TimeCool.'
                : 'Google a répondu par une erreur. Recommencez depuis « Synchroniser avec Google Agenda », dans le menu de TimeCool.');
        }
        $compteId = googleAgendaEtatLire((string) ($_GET['state'] ?? ''));
        $code = (string) ($_GET['code'] ?? '');
        $client = googleAgendaClient();
        if ($compteId === null || $code === '' || $client === null) {
            googleAgendaPage(false, 'Ce lien a expiré ou n’est pas valable. Recommencez depuis « Synchroniser avec Google Agenda », dans le menu de TimeCool.');
        }

        // Toutes les permissions demandées doivent avoir été cochées :
        // Google laisse la personne décocher l'accès à l'agenda.
        $accordees = explode(' ', (string) ($_GET['scope'] ?? ''));
        if (!in_array('https://www.googleapis.com/auth/calendar.events', $accordees, true)) {
            googleAgendaPage(false, 'La case d’accès à l’agenda n’a pas été cochée sur la page de Google. Recommencez, et cochez-la.');
        }

        $jetons = googlePoster('https://oauth2.googleapis.com/token', [
            'code'          => $code,
            'client_id'     => $client['id'],
            'client_secret' => $client['secret'],
            'redirect_uri'  => googleAgendaRetour(),
            'grant_type'    => 'authorization_code',
        ]);
        if ($jetons === null || !is_string($jetons['refresh_token'] ?? null)) {
            googleAgendaPage(false, 'Google n’a pas confirmé l’accès. Recommencez depuis « Synchroniser avec Google Agenda », dans le menu de TimeCool.');
        }

        // L'adresse vient du jeton d'identité, reçu à l'instant de Google
        // lui-même par une connexion chiffrée : pas besoin d'en vérifier
        // la signature (règle donnée par Google pour ce cas précis).
        $email = null;
        $morceaux = explode('.', (string) ($jetons['id_token'] ?? ''));
        if (count($morceaux) === 3) {
            $charge = json_decode((string) base64_decode(strtr($morceaux[1], '-_', '+/')), true);
            $email = is_string($charge['email'] ?? null) ? substr($charge['email'], 0, 255) : null;
        }

        try {
            Db::req(
                'INSERT INTO google_agenda
                   (compte_id, email_google, jeton_renouvellement, jeton_acces, acces_expire_le, depuis)
                 VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND), NOW())
                 ON DUPLICATE KEY UPDATE email_google = VALUES(email_google),
                   jeton_renouvellement = VALUES(jeton_renouvellement),
                   jeton_acces = VALUES(jeton_acces),
                   acces_expire_le = VALUES(acces_expire_le),
                   erreur = NULL,
                   relie_le = NOW(),
                   depuis = COALESCE(depuis, NOW())',
                [
                    $compteId,
                    $email,
                    Coffre::chiffrer($jetons['refresh_token']),
                    Coffre::chiffrer((string) ($jetons['access_token'] ?? '')),
                    max(0, (int) ($jetons['expires_in'] ?? 0) - 60),
                ]
            );
        } catch (PDOException $e) {
            error_log('google agenda : enregistrement impossible (' . $e->getMessage() . ')');
            googleAgendaPage(false, 'Google a donné son accord, mais TimeCool n’a pas pu l’enregistrer. Le serveur n’est pas encore prêt ; réessayez plus tard.');
        }
        googleAgendaRecopierPlusTard($compteId);
        $compteRelie = Db::un('SELECT * FROM comptes WHERE id = ? AND cloture_le IS NULL', [$compteId]);   // mission 213
        if ($compteRelie !== null) {
            alerteCompteModifie($compteRelie, 'google_relie', ['google' => (string) ($email ?? '')]);
        }
        googleAgendaPage(true, 'Votre Google Agenda'
            . ($email !== null ? ' (' . $email . ')' : '')
            . ' est maintenant synchronisé avec TimeCool. Revenez dans l’application.');

    case 'POST /google/agenda/reglages':
        $compte = Auth::compte();
        $corps = Entree::corps();
        $champs = [];
        $valeurs = [];
        foreach (['envoyer', 'lire_tout'] as $c) {
            if (array_key_exists($c, $corps)) {
                $champs[] = $c . ' = ?';
                $valeurs[] = $corps[$c] ? 1 : 0;
            }
        }
        $liaison = googleAgendaLiaison((int) $compte['id']);
        if ($champs === [] || $liaison === null) {
            Rep::erreur(400, 'non_relie', 'Google Agenda n’est pas synchronisé.');
        }
        // « Envoyer » remis en marche : la synchronisation repart d'ici ; ce qui s'est passé
        // pendant la pause ne regarde pas Google Agenda.
        if (!empty($corps['envoyer']) && (int) $liaison['envoyer'] !== 1) {
            $champs[] = 'depuis = NOW()';
        }
        $valeurs[] = $compte['id'];
        Db::req('UPDATE google_agenda SET ' . implode(', ', $champs) . ' WHERE compte_id = ?', $valeurs);
        googleAgendaRecopierPlusTard((int) $compte['id']);
        // Mission 171b : « Laisser Charly lire tout mon Google Agenda ».
        if (array_key_exists('lire_tout', $corps)) {
            if ($corps['lire_tout']) {
                try {
                    Db::req('UPDATE google_agenda SET relu_le = NULL WHERE compte_id = ?', [$compte['id']]);
                } catch (PDOException $e) {
                    // migration 021 pas encore jouée : la lecture attendra
                }
                googleAgendaRelireBientot((int) $compte['id']);
            } else {
                googleAgendaRetirerLecture((int) $compte['id']);
            }
        }
        Rep::ok();

    // Délier : on prévient Google, puis on oublie. Même si Google ne
    // répond pas, la ligne est effacée — l'accès ne sert alors plus.
    case 'POST /google/agenda/deconnecter':
        $compte = Auth::compte();
        $l = googleAgendaLiaison((int) $compte['id']);
        if ($l !== null) {
            $jeton = Coffre::dechiffrer((string) $l['jeton_renouvellement']);
            if (is_string($jeton) && $jeton !== '') {
                googlePoster('https://oauth2.googleapis.com/revoke', ['token' => $jeton]);
            }
            // Les rendez-vous déjà recopiés restent dans Google Agenda : désynchroniser
            // arrête la recopie, n'efface rien chez Google. Leurs liens sont GARDÉS : si l'on
            // resynchronise, ils restent suivis (modifiés ou supprimés chez Google avec
            // TimeCool) au lieu de rester orphelins — ou d'être recréés en double.
            googleAgendaRetirerLecture((int) $compte['id']);   // mission 171b
            Db::req('DELETE FROM google_agenda WHERE compte_id = ?', [$compte['id']]);
            alerteCompteModifie($compte, 'google_delie', ['google' => (string) ($l['email_google'] ?? '')]);   // mission 213
        }
        Rep::ok();

    // ═══════════════════════════════════════════════════════════
    // PARAMÈTRES PUBLICS
    // Ce que l'application doit savoir avant d'afficher un écran.
    // N'expose aucun secret : uniquement des drapeaux de parcours.
    // ═══════════════════════════════════════════════════════════
    case 'GET /parametres':
        Rep::ok([
            'verification_obligatoire' => Conf::get('verification_obligatoire', true) === true,
            'mode_test'                => Conf::get('mode_test', false) === true,
            // Mission 80
            'verification_sms_inscription' => Conf::get('verification_sms_inscription', false) === true,
            'sms_renvoi_secondes'          => (int) Conf::get('sms_renvoi_secondes', 60),
        ]);

    // ═══════════════════════════════════════════════════════════
    case 'GET /sante':
        Db::un('SELECT 1');
        Rep::ok(['service' => 'timecool-api']);

    default:
        Rep::erreur(404, 'route_inconnue', 'Endpoint inexistant.');
}
