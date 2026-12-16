#!/bin/bash
# Mission 201 (Charles, 16/12) : exporte la clé de signature de TimeCool, chiffrée pour Google Play, avec l'outil
# officiel PEPK. Appelé par l'atelier .github/workflows/exporter-cle-play.yml (lancé à la main seulement).
# Le keystore et les mots de passe viennent des secrets GitHub, par l'environnement :
#   KEYSTORE_BASE64, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD (vide : celui du keystore).
# Rien n'est affiché de ces valeurs ; le keystore est écrit dans le dossier temporaire et effacé à la fin, même en cas
# d'échec. Sortie : un zip (clé privée chiffrée pour Google avec sa clé publique, et le certificat public).
# Usage : bash exporter-cle-play.sh <pepk.jar> <zip de sortie> [clé publique de Google, .pem]
set -euo pipefail
PEPK=${1:?pepk.jar}
SORTIE=${2:?zip de sortie}
DOSSIER=$(cd "$(dirname "$0")" && pwd)
PEM=${3:-$DOSSIER/encryption_public_key.pem}
TMP=${RUNNER_TEMP:-$(mktemp -d)}
KS="$TMP/timecool-export.jks"
JOURNAL="$TMP/pepk-export.log"
nettoyer() { rm -f "$KS" "$JOURNAL" "$TMP/certificat-keystore.pem"; }
trap nettoyer EXIT
umask 077

for v in KEYSTORE_BASE64 KEYSTORE_PASSWORD KEY_ALIAS; do
  [ -n "${!v:-}" ] || { echo "::error::Secret $v absent : export impossible."; exit 1; }
done
[ -f "$PEM" ] || { echo "::error::Clé publique de Google introuvable : $PEM"; exit 1; }
[ -f "$PEPK" ] || { echo "::error::pepk.jar introuvable : $PEPK"; exit 1; }
rm -f "$SORTIE"
mkdir -p "$(dirname "$SORTIE")"

printf '%s' "$KEYSTORE_BASE64" | base64 -d > "$KS"
KEY_PASS=${KEY_PASSWORD:-$KEYSTORE_PASSWORD}

# PEPK ne lit pas l'entrée standard sans console : les mots de passe passent en option. Ils ne sont jamais affichés
# (pas de set -x) et GitHub masque les secrets dans le journal. Seule la ligne « Error: » de PEPK est montrée.
if ! java -jar "$PEPK" --keystore="$KS" --alias="$KEY_ALIAS" --output="$SORTIE" --include-cert \
    --rsa-aes-encryption --encryption-key-path="$PEM" \
    --keystore-pass="$KEYSTORE_PASSWORD" --key-pass="$KEY_PASS" > "$JOURNAL" 2>&1; then
  echo "::error::PEPK a échoué : $(grep -m1 -E '^(Error|Exception|Caused by)' "$JOURNAL" | cut -c1-200 || true)"
  exit 1
fi

# Le zip ne doit contenir que la clé chiffrée et le certificat public.
CONTENU=$(unzip -Z1 "$SORTIE" | sort | tr '\n' ' ')
[ "$CONTENU" = "certificate.pem encryptedPrivateKey " ] || { echo "::error::Contenu inattendu du zip : $CONTENU"; exit 1; }

# Le certificat exporté est bien celui du keystore (empreintes SHA-256 comparées ; un certificat est public).
EXPORTE=$(unzip -p "$SORTIE" certificate.pem | openssl x509 -noout -fingerprint -sha256 | cut -d= -f2)
keytool -exportcert -rfc -keystore "$KS" -alias "$KEY_ALIAS" -storepass:env KEYSTORE_PASSWORD > "$TMP/certificat-keystore.pem" 2>/dev/null \
  || { echo "::error::Le certificat du keystore ne se lit pas."; exit 1; }
ATTENDU=$(openssl x509 -noout -fingerprint -sha256 -in "$TMP/certificat-keystore.pem" | cut -d= -f2)
[ -n "$EXPORTE" ] && [ "$EXPORTE" = "$ATTENDU" ] || { echo "::error::Le certificat exporté n'est pas celui du keystore."; exit 1; }

echo "Clé exportée et chiffrée pour Google Play : $(basename "$SORTIE") ($(stat -c %s "$SORTIE") octets)."
echo "Certificat (empreinte SHA-256, publique) : $EXPORTE"
