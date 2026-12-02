# Contrôle de nuit des dates de Charly (mission 155)

Charles, 02/12/2026 : « organise ça pour que ce genre de problème n'arrive plus jamais ».

## Ce que fait le contrôle

Chaque nuit, sur le serveur, `controle-dates-nuit.sh` pose une trentaine de phrases de dates au VRAI Charly.

- Il ouvre la vraie appli, https://timecool.fr/app/, dans Chrome sans tête.
- Il emprunte le même chemin que l'appli : la page lit la date, le modèle est appelé par le relais, puis les garde-fous jouent.
- La date du jour est la vraie.

Pour chaque phrase, le jour retenu par Charly est comparé au jour attendu. Le jour retenu, c'est la carte proposée, ou la question posée quand la date n'est pas sûre. Le jour attendu est calculé par la table de référence de Charles (`scripts/verifications/reference-dates.js`, la même que la batterie de la 154 bis). Cette table est écrite à part de la page.

Les 29 phrases :

- 19 longues (plus de 12 mots), qui partent au modèle :
  - demain, après-demain, dans 3 et 5 jours, dans 1 semaine, dans 8 et 15 jours, dans 1 mois, dans 1 an ;
  - lundi prochain, vendredi en huit, le 1er ;
  - « vendredi 4 decembre » du moment (le surlendemain, sans accents) ;
  - une date écrite en entier avec l'année, le jj/mm, « le N » ;
  - et trois phrases où Charly doit demander : jour et numéro qui se contredisent, année passée, « la semaine prochaine ».
- 9 courtes, lues par la page.
- 1 demande sans heure : Charly demande l'heure, sans jamais dire « déjà passé » ni citer un autre jour.

## Ce qui reste propre

- Le compte d'essai est jetable : une adresse en `@exemple-timecool.fr` et un numéro fictif (06 39 98 …), donc aucun SMS.
- Il est créé au début et effacé à la fin, avec tout ce qu'il contient, même en cas d'échec (`comptes-jetables.js`).
- Aucune carte n'est validée : rien n'entre dans un agenda, et aucun e-mail, SMS ni notification ne part vers qui que ce soit.
- Un compte qui n'a pas pu être effacé est signalé par une alerte.

## Résultat

- **Tout juste** : une ligne dans `~/.timecool-sentinelle/controle-dates.log`, rien d'autre.
- **Un écart** : une ligne dans le journal, plus une alerte `[SENTINELLE]` qui donne la phrase, le jour attendu et le jour obtenu.
- **Non joué** (modèle en panne, quota, appli qui ne s'ouvre pas, Chrome absent) : une alerte `[SENTINELLE] … NON JOUÉ`. Ce n'est jamais « tout va bien ».
- Le détail du dernier passage, une ligne par phrase, est dans `~/.timecool-sentinelle/controle-dates-dernier.txt`.

Les alertes passent par le même chemin que la sentinelle (`scripts/sentinelle.sh`). Le message est tapé dans la session Claude du serveur (tmux `timecool`). Si cette session ne tourne pas, un e-mail part.

## Installer (chef de projet)

Ligne à ajouter au crontab de `claudecode` (`crontab -e`). Le serveur est à l’heure UTC : 2h17 UTC = 3h17 à Paris l’hiver (4h17 l’été) :

```
17 2 * * * /bin/bash /home/claudecode/repos/timecool-android/scripts/controle-dates-nuit/controle-dates-nuit.sh > /dev/null 2>&1
```

## Essayer à la main

Sans alerte, avec un journal à part :

```
CONTROLE_ESSAI=1 SENTINELLE_ETAT=/tmp/essai-dates bash scripts/controle-dates-nuit/controle-dates-nuit.sh
```

Avant une publication, sur la page de la copie de travail :

```
TC_PAGE_LOCALE=app/src/main/assets/index.html CONTROLE_ESSAI=1 SENTINELLE_ETAT=/tmp/essai-dates bash scripts/controle-dates-nuit/controle-dates-nuit.sh
```

`TC_PAGE_LOCALE` sert ce fichier à la place de la page en ligne, à la même adresse. L'API ne répond qu'à timecool.fr.

## Coût

Mesuré le 02/12/2026 :

- 17 appels au modèle (gpt-4o-mini, par le relais), environ 156 000 jetons envoyés et quelques milliers reçus ;
- soit environ 0,03 $ par nuit, moins d'un euro par mois ;
- environ 1 minute de travail.
