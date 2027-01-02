#!/bin/bash
#
# Lance toutes les suites de verification, et echoue si l'une echoue.
#
# La boucle precedente enchainait « node ... | tail -1 » : le code de
# sortie etait celui de tail, jamais celui du test. Deux livraisons
# sont ainsi parties avec une suite rouge. PIPESTATUS rend le vrai
# resultat.
#
# Usage :  bash verifier.sh                 (depuis la racine du depot)
set -u

PAGE=app/src/main/assets/index.html
API=backend/api/index.php
D=${TC_SUITES:-$(cd "$(dirname "$0")" && pwd)}
# Mission 117 : le Chrome du serveur (installer-chrome-serveur.sh, dans ~/outils-tc) ; les suites qui ouvrent la page le prennent.
if [ -z "${TC_CHROME:-}" ] && [ -x "$HOME/outils-tc/chrome" ]; then export TC_CHROME="$HOME/outils-tc/chrome"; fi

rouge=0

# Mission 117 (chef, 17/11 : le même vert pour tous) : sans TC_API, l API du dépôt est servie en local par api-locale.sh
# (php -S 127.0.0.1:8099, mode_test : aucun SMS ; pas de mot de passe e-mail : aucun e-mail ; relais vers le faux service).
# Les e2e y créent leurs comptes jetables (effacés en fin de passage) au lieu de passer par l API de production.
if [ -z "${TC_API:-}" ] && [ -f "$D/api-locale.sh" ]; then
  # Mission 187 : plus de port fixe 8099 partagé ; chaque passage prend deux ports libres (API locale, faux relais)
  # et arrête son API en fin de passage. Deux verifier.sh peuvent ainsi tourner en même temps.
  # Ports pris entre 20000 et 29999 : hors de la plage où les suites tirent les leurs (listen(0), 32768 et plus),
  # pour qu'aucune ne prenne le port du faux relais avant que verif-relais-e2e l'ouvre.
  port_libre() { node -e "const net=require('net');(function essai(){const p=20000+Math.floor(Math.random()*10000);const s=net.createServer();s.once('error',essai);s.listen(p,'127.0.0.1',()=>{console.log(p);s.close()})})()"; }
  TC_API_PORT=$(port_libre); TC_RELAIS_PORT=$(port_libre)
  while [ "$TC_RELAIS_PORT" = "$TC_API_PORT" ]; do TC_RELAIS_PORT=$(port_libre); done
  export TC_API_PORT TC_RELAIS_PORT
  API_A_ARRETER=1
  bash "$D/api-locale.sh" demarrer > "$HOME/api-locale-verifier.log" 2>&1
  if curl -s -o /dev/null -m 5 -X POST -H 'Content-Type: application/json' http://127.0.0.1:$TC_API_PORT/connexion -d '{}'; then
    export TC_API=http://127.0.0.1:$TC_API_PORT
  else
    rouge=1; echo "API locale : ne démarre pas (voir ~/api-locale-verifier.log) : les e2e ne joueront pas"
  fi
fi

# Mission 70 : les comptes de test qu une suite n a pas pu effacer sont notes ici.
export TC_COMPTES_RESTES=$(mktemp)
TRAV=$(mktemp -d)
trap 'for j in $(jobs -p); do pkill -P $j; kill $j; done 2>/dev/null; [ -n "${API_A_ARRETER:-}" ] && bash "$D/api-locale.sh" arreter > /dev/null 2>&1; rm -f "$TC_COMPTES_RESTES"; rm -rf "$TRAV"' EXIT

# Mission 187 (chef, 10/12) : « lancer » inscrit la suite ; toutes jouent plus bas, plusieurs à la fois,
# et leurs résultats s'affichent dans l'ordre de cette liste, comme avant.
NOMS=(); ARGS=()
lancer() {
  NOMS+=("$1"); shift
  ARGS+=("$(printf '%q ' "$@")")
}

lancer verif-syntaxe          "$PAGE"
lancer verif-cle-appareil     "$PAGE"
lancer verif-charly-suppression "$PAGE"
lancer verif-charly-deplacement "$PAGE"
lancer verif-attente-contact  "$PAGE"
lancer verif-suppression-plage "$PAGE"
lancer verif-valider-par-texte "$PAGE"
lancer verif-contacts-mots-utiles "$PAGE"
lancer verif-memoire-agenda "$PAGE"
lancer verif-historique-charly "$PAGE"
lancer verif-temps-libre "$PAGE"
lancer verif-categories-titre "$PAGE"
lancer verif-couleur-temps-libre "$PAGE"
lancer verif-palette-pastel "$PAGE"
lancer verif-formules-charly "$PAGE"
lancer verif-horaires "$PAGE"
lancer verif-doublons "$PAGE"
lancer verif-iphone           "$PAGE"
lancer verif-hauteurs         "$PAGE"
lancer verif-periode          "$PAGE"
lancer verif-voyage-contrainte  "$PAGE"
lancer verif-contrainte         "$PAGE"
lancer verif-non-compris         "$PAGE"
lancer verif-classement-charly   "$PAGE"
lancer verif-prenom-charly       "$PAGE"
lancer verif-phrases-boutons "$PAGE"
lancer verif-confiance-charly    "$PAGE"
lancer verif-titre-messagerie    "$PAGE"
lancer verif-messagerie-texte "$PAGE" "$API"
lancer verif-messagerie-recherche "$PAGE"
lancer verif-aide-charly "$PAGE"
lancer verif-charly-nom-seul "$PAGE"
lancer verif-charly-conversation "$PAGE"
lancer verif-hotline-manuel "$PAGE"
lancer verif-accueil-charly "$PAGE"
lancer verif-demo-charly "$PAGE"
lancer verif-demo-valerie "$PAGE"
lancer verif-demo-entete173 "$PAGE"
lancer verif-demo-videos "$PAGE"
lancer verif-invites-groupe "$PAGE"
lancer verif-bulle-attente "$PAGE"
lancer verif-phrases-tiktok "$PAGE"
lancer verif-voir-agenda "$PAGE"
lancer verif-colonne-conversation "$PAGE"
lancer verif-bulle-choix "$PAGE"
lancer verif-phrases-charles "$PAGE"
lancer verif-parcours-boutons "$PAGE"
lancer verif-lieu-avec "$PAGE" "$API"
lancer verif-maya "$PAGE"
lancer verif-bulle-tiers "$PAGE"
lancer verif-config-pro "$PAGE"
lancer verif-config-coiffeur136 "$PAGE"
lancer verif-config-salon136 "$PAGE"
lancer verif-config-avocat137 "$PAGE"
lancer verif-config-metiers139 "$PAGE"
lancer verif-installable140 "$PAGE"
lancer verif-rappel-metier141 "$PAGE"
lancer verif-rappel-metier142 "$PAGE"
lancer verif-titres-etapes143 "$PAGE"
lancer verif-config-metiers147 "$PAGE"
lancer verif-config-regles148 "$PAGE"
lancer verif-devise "$PAGE"
lancer verif-remets-les "$PAGE"
lancer verif-installer144 "$PAGE"
# Mission 152 : la ligne « Installer » du menu ouvre d'abord une carte rassurante, puis la fenêtre du navigateur.
lancer verif-carte-installer152 "$PAGE"
lancer verif-import-test145 "$PAGE"
lancer verif-charly-pro "$PAGE"
lancer verif-periode130 "$PAGE"
lancer verif-retard130 "$PAGE"
lancer verif-demo-pro131 "$PAGE"
lancer verif-demo-pro131b "$PAGE"
lancer verif-demo-pro133 "$PAGE"
lancer verif-pliage134 "$PAGE"
lancer verif-lot135 "$PAGE"
lancer verif-menu-charly-pro138 "$PAGE"
lancer verif-config-pro-prive-e2e "$PAGE" "$API"
lancer verif-demande-souhait-e2e "$PAGE" "$API"
lancer verif-version-aide "$PAGE"
lancer verif-sans-acces-refs "$PAGE"
lancer verif-invitation-sans-compte "$PAGE"
lancer verif-onglets-charly      "$PAGE"
lancer verif-charly-periode   "$PAGE"
lancer verif-nouveau-rdv      "$PAGE"
lancer verif-rdv-plusieurs    "$PAGE"
lancer verif-quand-libre      "$PAGE"
lancer verif-confirmation-ajout "$PAGE"
lancer verif-consulter-agenda   "$PAGE"
lancer verif-zones-rayees       "$PAGE"
lancer verif-fiche-lieu-avec    "$PAGE"
lancer verif-imprevu            "$PAGE"
lancer banc-charly              "$PAGE"
lancer verif-deplacer-periode   "$PAGE"
lancer verif-autocompletion-lieu "$PAGE"
lancer verif-marche-arriere     "$PAGE"
lancer verif-bulles-charly      "$PAGE"
lancer verif-panneau-mois       "$PAGE"
lancer verif-premier-jour-semaine "$PAGE"
lancer verif-deplacer-au-doigt "$PAGE"
lancer verif-retour-conversation "$PAGE"
lancer verif-retour-partout "$PAGE"
lancer verif-bloc-demi-case "$PAGE"
lancer verif-google-agenda-depart "$PAGE" "$API"
lancer verif-page-google        "$PAGE" "$API"
lancer verif-menu-ancien-agenda "$PAGE"
lancer verif-google-revue       "$PAGE" "$API"
lancer verif-campagne1          "$PAGE" "$API"
lancer verif-dispos-serveur      "$PAGE" "$API"
lancer verif-prevenir-fiche      "$PAGE" "$API"
lancer verif-deux-onglets        "$PAGE"
# Mission 153 : deux fenêtres du même compte se suivent seules (rafale d'enregistrements, conversation de Charly).
lancer verif-deux-fenetres153 "$PAGE"
lancer verif-rdv-groupe          "$PAGE" "$API"
lancer verif-acces-agenda        "$PAGE" "$API"
lancer verif-google-web          "$PAGE" "$API"
lancer verif-dispo            "$PAGE"
lancer verif-type-rdv         "$PAGE" "$API"
lancer verif-qui-ecrit        "$PAGE" "$API"
lancer verif-contacts-classes "$PAGE" "$API"
lancer verif-crayons-fiche    "$PAGE"
lancer verif-panneaux-centres "$PAGE"
lancer verif-validation-rdv   "$PAGE" "$API"
lancer verif-blocage-silence  "$PAGE" "$API"
lancer verif-absence          "$PAGE" "$API"
lancer verif-refus-simple     "$PAGE" "$API"
lancer verif-temps-protege    "$PAGE" "$API"
lancer verif-contacts-reglette "$PAGE"
lancer verif-passerelle       "$PAGE"
lancer verif-filtre-timecool  "$PAGE"
lancer verif-contacts-recents "$PAGE" "$API"
lancer verif-tri-contacts     "$PAGE"
lancer verif-conversation-fiche "$PAGE"
lancer verif-toast-et-accueil "$PAGE"
lancer verif-arrivee-visiteur "$PAGE"
lancer verif-charly-dates "$PAGE"
# Mission 154 : « vendredi 4 decembre » jamais lu « demain » ; jour et numéro qui se contredisent : Charly demande.
lancer verif-dates-charly154 "$PAGE"
# Mission 154 bis : batterie de dates (table de Charles du 02/12), plusieurs « aujourd'hui » ; un seul écart = ÉCHEC.
lancer verif-batterie-dates154bis "$PAGE"
# Mission 182 (chef, 08/12) : batterie de dates, « Prendre RDV » de Mes Professionnels (les 7 jours qui suivent).
lancer verif-batterie-dates182-pros "$PAGE"
# Mission 159 (Charles, 06/12) : « quand suis-je libre cette semaine ? » (question le dimanche, tous les créneaux, heures de l agenda,
# week-end pour soi seulement, plages d exemple gardées sur l appareil).
lancer verif-libre-semaine159 "$PAGE"
# Mission 161 (Charles, 06/12) : l adresse du contact devient le lieu du rendez-vous (à la création, jamais un lieu donné).
lancer verif-lieu-contact161 "$PAGE"
# Mission 162 (Charles, 06/12) : l aperçu du fichier importé dans Charly IA (sur l appareil seulement).
lancer verif-apercu162 "$PAGE"
# Mission 164 (Charles, 06/12) : le petit calendrier (Fermer, fermeture au choix d un jour, jour mis en évidence).
lancer verif-minical164 "$PAGE"
# Mission 165 (Charles, 06/12) : un rendez-vous à plusieurs jusqu à 30 personnes (API, « Avec qui ? », attente résumée).
lancer verif-groupe165 "$PAGE" "$API"
# Mission 163 (Charles, 06/12, revue le 07/12) : Charly lit la carte de visite ou la convocation.
lancer verif-lecture163 "$PAGE"
# Mission 174 (Charles, 07/12) : « Mon adresse de départ » (Y aller, temps de trajet).
lancer verif-depart174 "$PAGE"
# Mission 175 (Charles, 07/12) : la démonstration de Charly IA relue avec les 8 règles d’or.
lancer verif-demo175 "$PAGE"
# Mission 166 (Charles, 06/12) : « Imprimer ma semaine » et « Imprimer ma journée ».
lancer verif-imprimer166 "$PAGE"
# Mission 190 (chef, 10/12) : le PDF d'impression reste la feuille, même quand le téléphone relit la page après afterprint.
lancer verif-imprimer190 "$PAGE"
# Mission 172 (Charles, 06/12) : « Créer mes équipes de travail ».
lancer verif-equipes172 "$PAGE"
# Mission 167 (Charles, 06/12) : une tâche en retard reste visible aujourd’hui.
lancer verif-retard167 "$PAGE"
# Mission 168 (Charles, 06/12) : « En faire un rendez-vous » sur une tâche.
lancer verif-rdv168 "$PAGE"
# Mission 169 (Charles, 06/12) : l’anniversaire sur la fiche du contact.
lancer verif-anniv169 "$PAGE"
# Mission 170 (Charles, 06/12) : Charly gère les tâches.
lancer verif-taches170 "$PAGE"
# Mission 170 bis (chef, 08/12) : les dates des tâches.
lancer verif-taches170bis "$PAGE"
# Mission 171a (chef, 08/12) : le retour de Google Agenda (faux Google, fausse base, sous PHP).
lancer verif-google-retour171 "$PAGE" "$API"
# Mission 171b (chef, 08/12) : Charly lit tout le Google Agenda (case décochée par défaut), en lecture seule.
lancer verif-google-lecture171b "$PAGE" "$API"
# Mission 177 (chef, 08/12) : un seul « Fermer » dans la fenêtre d’un rendez-vous.
lancer verif-fermer177 "$PAGE"
# Mission 178 (chef, 08/12) : pas de « Réponds « oui » ou « non » » quand les boutons sont là.
lancer verif-reponds178 "$PAGE"
# Mission 179 (chef, 08/12) : « pourquoi samedi ? » sur une proposition.
lancer verif-pourquoi179 "$PAGE"
# Mission 180 (chef, 08/12) : « décale à 11h » sur une proposition qui attend : la carte recalée, son type gardé.
lancer verif-decaler-carte180 "$PAGE"
# Mission 183 (chef, 08/12) : rendez-vous chez un professionnel de « Mes Professionnels » en parlant à Charly ; trois créneaux vraiment libres.
lancer verif-pro-charly183 "$PAGE"
# Mission 181 (chef, 08/12) : « Julien et Morel » quand un contact s’appelle Julien Morel ; #444 : un rappel n’est jamais une annulation.
lancer verif-noms-contact181 "$PAGE"
# Mission 184 (chef, 09/12) : les textes de la fenêtre « Plus » de Charly IA (onze lignes, six anciens gestes, cinq phrases).
# Mission 185 (chef, 09/12) : « Voir la démonstration » ouvre une petite fenêtre ; l'invitation quitte l'accueil de Charly IA.
lancer verif-demo-fenetre185 "$PAGE"
# Mission 186 (chef, 09/12 ; règle d'or 9) : l'écran montre le début de ce qui vient d'arriver (téléphone et grand écran).
lancer verif-debut-reponse186 "$PAGE"
# Mission 163 bis (Charles, 07/12) : règles d'or sur le parcours de la carte de visite.
lancer verif-regles163 "$PAGE"
# Mission 155 : une création dont la page connaît le jour : sa proposition quand le modèle répond sans carte (« déjà passée »…).
lancer verif-proposition-page155 "$PAGE"
lancer verif-charly-conflits "$PAGE"
lancer verif-menu-agendas "$PAGE"
lancer verif-charly-citations "$PAGE"
lancer verif-charly-campagne7 "$PAGE"
lancer verif-charly-campagne8 "$PAGE"
lancer verif-charly-campagne9 "$PAGE"
lancer verif-charly-campagne10 "$PAGE"
lancer verif-charly-relance "$PAGE"
lancer verif-charly-notes-internes "$PAGE"
lancer verif-charly-jamais-inventer "$PAGE"
lancer verif-deconnexion "$PAGE"
lancer verif-accents-accueil "$PAGE"
lancer verif-boutons-charly "$PAGE"
# Mission 237 : la ligne de boutons de Charly IA n existe plus ; verif-rubriques237 reprend les contrôles de verif-plus184,
# verif-pastilles-une-ligne et verif-ordre-boutons158 (retirées : elles ne lisaient que cette ligne).
lancer verif-rubriques237 "$PAGE"
# Mission 151 : page Charly IA, une seule ligne de pastilles, le reste derrière « ⋯ Plus ».
# Mission 158 : les boutons en haut de Charly IA dans l'ordre de Charles, rien d'autre ne change.
# Mission 160 (Charles, 06/12) : menu de gauche en deux positions sur PC et tablette (colonne d icônes / menu développé).
lancer verif-menu-deux-positions160 "$PAGE"
lancer verif-questionnaire-malade "$PAGE"
lancer verif-malade-jour146 "$PAGE"
lancer verif-saisie-charly "$PAGE"
lancer verif-toucher-plage "$PAGE"
lancer verif-journal-periode "$PAGE"
lancer verif-fiche-libre "$PAGE"
lancer verif-contacts-bloques "$PAGE"
lancer verif-types-rdv "$PAGE"
lancer verif-sync-local-gagne "$PAGE"
lancer verif-boucle-compte "$PAGE" "$API" backend/sql/014_rapports_techniques.sql
lancer verif-demonstration-locale "$PAGE"
lancer verif-bande-semaine "$PAGE"
lancer verif-ligne-semaine "$PAGE"
lancer verif-compte-langue-theme "$PAGE" "$API"
lancer verif-parametres-ordre "$PAGE"
# Mission 149 : « Mon lien visio » (Paramètres, fiche, confirmation, Charly).
lancer verif-lien-visio "$PAGE" "$API"
lancer verif-titres-case "$PAGE"
lancer verif-commentaires "$PAGE" "$API" backend/sql/011_commentaires.sql
lancer verif-convocations "$PAGE" "$API" backend/sql/012_convocations.sql
lancer verif-import-ics "$PAGE"
lancer verif-groupes-sync "$PAGE"
lancer verif-lien-rdv backend/web/rdv.html
lancer verif-agendas-interrupteur "$PAGE"
lancer verif-journal-manuel "$PAGE"
lancer verif-documents "$PAGE" "$API" backend/sql/013_documents.sql app/src/main/java/com/timecool/app/MainActivity.java app/src/main/res/xml/file_paths.xml
lancer verif-contraste-sombre "$PAGE"
lancer verif-reglages-compte-simule "$PAGE"
lancer verif-titre-agenda "$PAGE"
lancer verif-agendas-visibles "$PAGE"
lancer verif-agendas-recharges "$PAGE"
lancer verif-mon-agenda "$PAGE"
lancer verif-presentation-charly "$PAGE"
lancer verif-vocabulaire-formulaire "$PAGE" "$API"
lancer verif-messagerie       "$PAGE"
lancer verif-groupe           "$PAGE"
lancer verif-coordonnees      "$PAGE"
lancer verif-tirer            "$PAGE"
lancer verif-canal-play       "$PAGE"
lancer verif-lieu-rappel      "$PAGE"
lancer verif-rappels          "$PAGE"
lancer verif-itineraire       "$PAGE"
# Mission 188 (chef, 10/12) : le temps de trajet, un seul chiffre, celui de Google Maps au moment où on appuie.
lancer verif-trajet188 "$PAGE"
# Mission 189 (chef, 10/12) : « dentiste à 2h » = 14h ; « 2h du matin », « 2h de la nuit », « 02h00 » restent la nuit.
lancer verif-heure-apres-midi189 "$PAGE"
# Mission 194 (chef, 11/12) : la réunion à plusieurs (réponse à « Aide-moi à créer une réunion. », la semaine prochaine, l heure dite, le sujet en titre).
lancer verif-reunion194 "$PAGE" "$API"
# Mission 195 (chef, 11/12) : un prénom dit n est jamais abandonné (exemples de la démonstration, « Quel contact « Julien » ? », introuvables dits).
lancer verif-prenoms195 "$PAGE"
# Mission 197 (chef, 11/12) : « préviens mon prochain rendez-vous » : un vrai rendez-vous, des personnes (jamais un lieu), le jour redit, un bilan nom par nom.
lancer verif-retard197 "$PAGE"
# Mission 204 (atelier vidéo, 18/12) : créneaux communs dans les plages de l organisateur pour la catégorie de ses invités, jamais dans son temps libre.
lancer verif-creneaux-plages204 "$PAGE" "$API"
# Mission 205 (atelier vidéo, 18/12) : Charly dit ce qu il fait quand il cherche un créneau commun (préférences vues, agendas lus, vrai nombre).
lancer verif-charly-dit205 "$PAGE"
# Mission 198 (Charles, 11/12) : photo → rendez-vous : titre lu, adresse recopiée, doublon reconnu, date passée jamais ajoutée en silence.
lancer verif-photo198 "$PAGE"
lancer verif-langue-contact   "$PAGE"
lancer verif-noms-langues     "$PAGE"
lancer verif-original         "$PAGE"
lancer verif-rappel-email     "$PAGE" "$API"
# Mission 156 : l'e-mail de bienvenue (texte de Charles, habillage du site, jamais pour un compte d'essai, une fois par compte).
lancer verif-bienvenue156     "$PAGE" "$API"
lancer verif-langue           "$PAGE" "$API"
lancer verif-langue-accueil   "$PAGE" "$API"
lancer verif-langue-imposee   "$PAGE" "$API"
lancer verif-attente-charly   "$PAGE"
lancer verif-contact-rdv      "$PAGE"
lancer verif-creneaux-proposes "$PAGE"
lancer verif-cache-prompt      "$PAGE"
lancer verif-initiales         "$PAGE"
lancer verif-profil-cartes    "$PAGE"
lancer verif-messages          "$PAGE"


# Retrouvees hors du lanceur, et vertes : elles y reviennent.
lancer verif-agenda-feries    "$PAGE" "$API"
lancer verif-anniversaires    "$PAGE" "$API"
lancer verif-appairage-e2e    "$PAGE" "$API"
lancer verif-bandeau-live     "$PAGE" "$API"
lancer verif-couleurs         "$PAGE" "$API"
lancer verif-faux-boutons     "$PAGE" "$API"
lancer verif-fenetre          "$PAGE" "$API"
lancer verif-feries           "$PAGE" "$API"
lancer verif-formulaires      "$PAGE" "$API"
lancer verif-import           "$PAGE" "$API"
lancer verif-interrupteurs    "$PAGE" "$API"
lancer verif-islam-repli      "$PAGE" "$API"
lancer verif-maj              "$PAGE" "$API"
lancer verif-messages-config  "$PAGE" "$API"
lancer verif-navigate         "$PAGE" "$API"
lancer verif-prompt           "$PAGE" "$API"
lancer verif-rdv-e2e          "$PAGE" "$API"
lancer verif-validation-rdv-e2e "$PAGE" "$API"
lancer verif-blocage-silence-e2e "$PAGE" "$API"
lancer verif-absence-e2e "$PAGE" "$API"
lancer verif-refus-simple-e2e "$PAGE" "$API"
lancer verif-commentaires-e2e "$PAGE" "$API"
lancer verif-convocations-e2e "$PAGE" "$API"
lancer verif-documents-e2e "$PAGE" "$API"
lancer verif-rapports-techniques-e2e "$PAGE" "$API"
lancer verif-temps-protege-e2e "$PAGE" "$API"
lancer verif-contacts-classes-e2e "$PAGE" "$API"
lancer verif-qui-ecrit-e2e    "$PAGE" "$API"
lancer verif-type-rdv-e2e     "$PAGE" "$API"
lancer verif-lien-visio-e2e "$PAGE" "$API"
lancer verif-retour           "$PAGE" "$API"
lancer verif-statistiques     "$PAGE" "$API"
lancer verif-sync             "$PAGE" "$API"
lancer verif-sync-e2e         "$PAGE" "$API"
# Mission 199 (chef, 12/12) : une suppression faite sur un appareil n est plus ressuscitée par un autre resté ouvert (deux navigateurs, un 2e onglet).
lancer verif-sync-deux-appareils199 "$PAGE" "$API"
lancer verif-comptes-jetables "$PAGE" "$API"
lancer verif-comptes-jetables-e2e "$PAGE" "$API"
lancer verif-sms-inscription "$PAGE" "$API"
lancer verif-sms-ovh "$PAGE"
lancer verif-suppression-compte "$PAGE" "$API"
lancer verif-heure-paris-admin "$PAGE"
lancer verif-admin-tests "$PAGE"
lancer verif-admin-champs "$PAGE" "$API"
lancer verif-admin-ranger-tests "$PAGE" "$API"
# Mission 200 : page administrateur, les 5 dernières connexions à droite, « Inscrit le … » à gauche ; table connexions (022).
lancer verif-connexions200 "$PAGE" "$API"
# Mission 201 : atelier « Exporter la clé pour Google Play » (PEPK), à la main seulement.
lancer verif-cle-play201
# Mission 207 : position approximative seulement sur Android (ACCESS_FINE_LOCATION retirée).
lancer verif-position207 "$PAGE"
# Mission 208 : fenêtre d avertissement avant l import du carnet de contacts (Google Play).
lancer verif-contacts208 "$PAGE"
# Mission 209 : réunion de famille, chaque prénom prend sa fiche de « Ma famille » ; envois vers une fiche d exemple.
lancer verif-famille209 "$PAGE"
# Mission 210 : une réunion faite seulement de fiches d exemple se calcule sur le téléphone, rien ne part.
lancer verif-exemple210 "$PAGE"
# Mission 212 : la ligne d accord aux messages (WhatsApp, SMS, e-mail, courrier) avant la creation du compte.
lancer verif-accord212 "$PAGE"
# Mission 213 : alertes de securite du compte (compte modifie, nouvel appareil, ancien mot de passe demande).
lancer verif-alertes213 "$PAGE" "$API"
# Mission 214 : un retard dit en heures (« 2 heures », « 1h30 », « une heure et demie ») ; le message le dit en mots.
lancer verif-retard214 "$PAGE"
# Mission 215 : l'aide dit ce que Charly fait aujourd'hui avec une photo.
lancer verif-photo215 "$PAGE"
# Mission 216 : l'article 8 des conditions d'utilisation (ce qui est gratuit, ce qui est payant).
lancer verif-cgu216 "$PAGE"
# Mission 217 : les heures calmes (Charly, Paramètres, notifications gardées, bienvenue du serveur).
lancer verif-calmes217 "$PAGE" "$API"
# Mission 218 : « 🎁 Inviter un ami » (panneau du compte, partage, lien avec code, l’ami annoncé par Charly ; contre l’API : les deux contacts).
lancer verif-inviter218 "$PAGE"
lancer verif-inviter218-e2e "$PAGE" "$API"
# Missions 225 et 226 : « Fichiers de Charly » (Paramètres, Mon Charly), l’arbre de Muse en lecture seule, encadrés, « Les règles de Charly ».
lancer verif-fichiers225 "$PAGE"
# Mission 157 : page administrateur, comptes bloqués en bleu ciel et bouton « Comptes bloqués (N) ».
lancer verif-comptes-bloques157 "$PAGE"
# Mission 150 : « Petite IA de TimeCool (à venir) », page administrateur seulement.
lancer verif-petite-ia "$PAGE" "$API"
lancer verif-rappels-stop-e2e "$PAGE" "$API"
lancer verif-deja-inscrit-e2e "$PAGE" "$API"
lancer verif-creneaux-communs-e2e "$PAGE" "$API"
lancer verif-relais "$PAGE" "$API"
lancer verif-relais-e2e "$PAGE" "$API"
lancer verif-voix220 "$PAGE" "$API"
lancer verif-voix221 "$PAGE"
lancer verif-entete238 "$PAGE"
lancer verif-voix230 "$PAGE"
lancer verif-coffre231 "$PAGE" "$API"
lancer verif-mesures236 "$PAGE" "$API"
lancer verif-ecrans234 "$PAGE"
lancer verif-periode222 "$PAGE"
lancer verif-correction223 "$PAGE"
lancer verif-whatsapp224 "$PAGE" "$API"
lancer verif-propositions-e2e "$PAGE" "$API"
lancer e2e-rdv-groupe "$PAGE" "$API"
lancer verif-taches           "$PAGE" "$API"
lancer verif-texte-invitation "$PAGE" "$API"
lancer verif-transfert        "$PAGE" "$API"
lancer verif-tri              "$PAGE" "$API"

# Mission 187 (chef, 10/12) : les suites jouent TC_PARALLELE à la fois (7 par défaut ; 1 = à la file, comme avant).
# Chacune a déjà son port (portLibre) et son profil Chrome (dossier mkdtemp) : rien de partagé entre elles.
# Restent à la file, une seule à la fois, celles qui parlent à l'API locale (php -S sur 8099, faux relais sur 8097),
# à PHP ou à la base : un seul serveur, une seule base. Cette file joue en même temps que les autres.
P=${TC_PARALLELE:-7}
DUREES=$HOME/.cache/tc-verifier-durees.txt
debut=$(date +%s)

a_la_file() { grep -qE 'TC_API|8099|8097|php|mysql' "$D/$1.js"; }
# Jouées seules, à la fin, quand plus rien d'autre ne tourne : elles attendent un vrai travail du navigateur
# (lecture d'une image) avec une horloge que Chrome accélère ; sous la charge, elles le manqueraient.
SEULES=' verif-config-pro '

jouer() {
  local i=$1 nom=${NOMS[$1]} t0
  eval "set -- ${ARGS[$1]}"
  t0=$(date +%s)
  node "$D/$nom.js" "$@" > "$TRAV/$i.out" 2>&1
  echo $? > "$TRAV/$i.code"
  echo "$nom $(( $(date +%s) - t0 ))" > "$TRAV/$i.duree"
}

file=(); par=(); seules=()
for i in "${!NOMS[@]}"; do
  [ -f "$D/${NOMS[$i]}.js" ] || continue
  if [ "$P" -gt 1 ] && [[ "$SEULES" == *" ${NOMS[$i]} "* ]]; then seules+=("$i")
  elif [ "$P" -gt 1 ] && a_la_file "${NOMS[$i]}"; then file+=("$i"); else par+=("$i"); fi
done
# Les plus longues d'abord, d'après le passage précédent ; une suite nouvelle part en tête.
if [ "$P" -gt 1 ] && [ -f "$DUREES" ]; then
  mapfile -t par < <(for i in "${par[@]}"; do
    d=$(awk -v n="${NOMS[$i]}" '$1==n{print $2; exit}' "$DUREES"); echo "${d:-9999} $i"
  done | sort -k1,1rn -k2,2n | awk '{print $2}')
fi

( for i in "${file[@]}"; do jouer "$i"; done ) &
PFILE=$!
for i in "${par[@]}"; do
  while [ "$(jobs -rp | grep -vcx "$PFILE")" -ge "$P" ]; do wait -n; done
  jouer "$i" &
done
wait
for i in "${seules[@]}"; do jouer "$i"; done

mkdir -p "$(dirname "$DUREES")" && cat "$TRAV"/*.duree > "$DUREES" 2>/dev/null

# Le bilan, suite par suite, dans l'ordre de la liste : mêmes règles qu'avant.
for i in "${!NOMS[@]}"; do
  nom=${NOMS[$i]}
  [ -f "$D/$nom.js" ] || { printf '%-26s absente\n' "$nom"; continue; }
  sortie=$(cat "$TRAV/$i.out" 2>/dev/null)
  code=$(cat "$TRAV/$i.code" 2>/dev/null); code=${code:-99}
  # Mission 117 : une suite qui n'a rien rejoué (pas de Chrome, 0 vérification) n'est jamais verte.
  if [ "$code" -eq 0 ] && printf '%s\n' "$sortie" | grep -qiE 'non jou|(^|[^0-9])0 v.rifications?\b'; then
    rouge=1
    printf '%-26s ECHEC (NON JOUÉ)\n' "$nom"
    printf '%s\n' "$sortie" | grep -iE 'non jou|(^|[^0-9])0 v.rifications?\b' | head -3
  elif [ "$code" -eq 0 ]; then
    printf '%-26s %s\n' "$nom" "$(printf '%s\n' "$sortie" | tail -1)"
  else
    rouge=1
    printf '%-26s ECHEC\n' "$nom"
    printf '%s\n' "$sortie" | grep -E '^\s+KO |Error|error' | head -6
  fi
done
echo
echo "Durée : $(( $(date +%s) - debut )) s ($P suites à la fois ; ${#file[@]} à la file : API locale, PHP ou base ; ${#seules[@]} seule(s) à la fin)."

echo
if [ -s "$TC_COMPTES_RESTES" ]; then
  echo "ATTENTION : $(wc -l < "$TC_COMPTES_RESTES") compte(s) de test non efface(s) (l API en ligne a-t-elle la route /compte/effacer-test ?)."
  head -3 "$TC_COMPTES_RESTES"
fi
if [ "$rouge" -eq 0 ]; then
  echo "Tout est vert."
else
  echo "Au moins une suite est rouge : ne pas livrer."
fi
exit "$rouge"
