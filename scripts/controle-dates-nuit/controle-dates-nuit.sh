#!/bin/bash
#
# Mission 155 : le contrôle de nuit des dates de Charly (voir NOTICE.md, à côté).
# Tout est juste : une ligne dans ~/.timecool-sentinelle/controle-dates.log, rien d'autre.
# Un écart, ou « non joué » (modèle en panne, quota, appli qui ne s'ouvre pas) : une ligne dans le journal ET une alerte
# [SENTINELLE] par le même chemin que la sentinelle (la session Claude du serveur, tmux « timecool » ; sinon un e-mail).
#
# Essai sans alerte :  CONTROLE_ESSAI=1 bash scripts/controle-dates-nuit/controle-dates-nuit.sh

set -u
ICI=$(cd "$(dirname "$0")" && pwd)
ETAT=${SENTINELLE_ETAT:-$HOME/.timecool-sentinelle}
SESSION=${SENTINELLE_SESSION:-timecool}
# L'adresse des alertes n'est pas dans le dépôt (public) : la variable, sinon le fichier ~/.timecool-alertes-email
# (hors dépôt, une ligne). Ni l'une ni l'autre : le courrier local du compte, pour qu'aucune alerte ne se perde.
EMAIL=${SENTINELLE_EMAIL:-$(head -n1 "$HOME/.timecool-alertes-email" 2>/dev/null)}
EMAIL=${EMAIL:-$(whoami)}
ESSAI=${CONTROLE_ESSAI:-0}
JOURNAL=$ETAT/controle-dates.log
export TC_CHROME=${TC_CHROME:-$HOME/outils-tc/chrome}
export CONTROLE_DETAIL=$ETAT/controle-dates-dernier.txt
# Le compte d'essai qui n'a pas pu être effacé (comptes-jetables.js l'écrit ici) : signalé, jamais oublié.
export TC_COMPTES_RESTES=$ETAT/controle-dates-restes.txt
rm -f "$TC_COMPTES_RESTES"

mkdir -p "$ETAT"
exec 8>"$ETAT/controle-dates.verrou"
flock -n 8 || exit 0     # un contrôle tourne encore : on le laisse finir

heure() { TZ=Europe/Paris date '+%d/%m %Hh%M'; }

# Le même chemin que la sentinelle (scripts/sentinelle.sh, prevenir) : la session Claude du serveur, sinon un e-mail.
prevenir() {
  local message="[SENTINELLE $(heure)] $1"
  printf '%s %s\n' "$(date -u '+%F %T')" "$message" >> "$ETAT/historique.log"
  if [ "$ESSAI" = 1 ]; then echo "ESSAI — préviendrait : $message"; return; fi
  if tmux has-session -t "$SESSION" 2>/dev/null; then
    tmux send-keys -t "$SESSION" -l "$message"
    tmux send-keys -t "$SESSION" Enter
  else
    printf '%s\n\nLa session Claude du serveur ne tourne pas : personne n a pu intervenir.\n' "$message" \
      | mail -s "TIMECOOL : CONTROLE DES DATES DE CHARLY" "$EMAIL"
  fi
}

sortie=$(timeout 2400 node "$ICI/controle-dates-nuit.js" 2>/dev/null | tail -1)
# Une seule ligne lisible, faite du résumé JSON (rien d'illisible ne passe pour « tout va bien »).
ligne=$(printf '%s' "$sortie" | node -e '
let s = ""; process.stdin.on("data", (c) => s += c).on("end", () => {
  let r = null; try { r = JSON.parse(s); } catch (e) {}
  if (!r || !r.etat) { console.log("non_joue|résultat illisible (le contrôle s’est arrêté avant la fin)"); return; }
  const cout = r.caracteres_envoyes ? ", ~" + Math.round(r.caracteres_envoyes / 3.5 / 1000) + " k jetons envoyés" : "";
  if (r.etat === "juste") { console.log("juste|" + r.justes + "/" + r.phrases + " phrases justes" + (r.questions ? " (dont " + r.questions + " question(s) du modèle sans erreur de date)" : "") + ", " + (r.appels_modele || 0) + " appels au modèle" + cout); return; }
  if (r.etat === "ecart") { console.log("ecart|" + r.ecarts.length + " écart(s) sur " + r.phrases + " : " + r.ecarts.slice(0, 4).map((x) => "« " + x.phrase + " » attendu " + x.attendu + ", obtenu " + x.obtenu).join(" ; ")); return; }
  console.log("non_joue|" + (r.raison || "raison inconnue") + " (" + (r.phrases || 0) + " phrases avant l’arrêt)");
});')
etat=${ligne%%|*}
texte=${ligne#*|}
printf '%s %s %s\n' "$(heure)" "$etat" "$texte" >> "$JOURNAL"
case "$etat" in
  juste) ;;
  ecart) prevenir "Contrôle des dates de Charly : $texte. Détail : $CONTROLE_DETAIL" ;;
  *)     prevenir "Contrôle des dates de Charly NON JOUÉ cette nuit : $texte. Ce n'est pas « tout va bien ». Détail : $CONTROLE_DETAIL" ;;
esac
if [ -s "$TC_COMPTES_RESTES" ]; then
  restes=$(tr '\n' ' ' < "$TC_COMPTES_RESTES")
  printf '%s restes compte d’essai non effacé : %s\n' "$(heure)" "$restes" >> "$JOURNAL"
  prevenir "Contrôle des dates de Charly : le compte d'essai n'a pas pu être effacé ($restes). À supprimer depuis la page administrateur, onglet Tests."
fi
[ "$ESSAI" = 1 ] && echo "$etat : $texte"
exit 0
