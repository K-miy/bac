# Petit bac, des lettres et des chiffres

Trois jeux à faire autour d'une table, au restaurant ou ailleurs, avec un seul téléphone :
https://www.cbesse.net/bac/

- **Petit bac** : on choisit les catégories, on tire une lettre, et chacun écrit ses réponses sur papier.
- **Des lettres** : neuf lettres, voyelles et consonnes au choix des joueurs. Qui trouve le mot le plus long ?
- **Des chiffres** : cinq chiffres de 1 à 9, un nombre parmi 10, 25, 50 et 100, et un objectif entre 200 et 1000.

Le jeu garde le temps (le bord du bol se vide), compte les points et donne la meilleure solution.
Il marche sans réseau après une première visite. Les prénoms et les points restent sur l'appareil.

Site statique, sans dépendance ni étape de construction. Pour l'essayer en local :

    python3 -m http.server
    npm test        # vérifie les moteurs de résolution

## Fichiers

- `solveur.js` : les deux moteurs. Celui des chiffres essaie toutes les opérations possibles ;
  les tests le comparent à une force brute écrite autrement.
- `donnees/lexique.txt` : 159 000 mots de 3 à 9 lettres, conjugaisons et pluriels compris.
  Les plus courants sont en premier : ce sont eux que la solution montre d'abord, avec des mots plus courts en dessous. Les mots grossiers sont retirés.
- `donnees/idees.json` : des exemples de réponses au petit bac, par catégorie et par lettre.
  Ce ne sont que des idées : une bonne réponse peut ne pas y être, c'est la table qui juge.

## Publier une modification

Augmenter `VERSION` dans `sw.js` et les `?v=` dans `index.html` et `jeu.js` (le même numéro).
Sans ça, les appareils qui ont déjà le jeu gardent l'ancienne version.

## Crédits

- Lexique : formes dépliées du dictionnaire Hunspell français de [Grammalecte](https://grammalecte.net) (MPL 2.0),
  classées par fréquence avec [Lexique 3.83](http://www.lexique.org) (CC BY-SA 4.0)
- Police [Baloo 2](https://fonts.google.com/specimen/Baloo+2) (SIL OFL, voir `polices/OFL.txt`)
