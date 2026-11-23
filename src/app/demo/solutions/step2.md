# Démo 2: les cartes (on part de la solution de l'étape 1)

**Avant**: l'étape 1 est réparée (`barks` est un signal). On a ajouté trois `DogCard` en `Eager`: chaque aboiement fait monter le compteur de rendus de chaque carte, alors que les chiens n'ont pas changé.

**Live**: supprimer `changeDetection: ChangeDetectionStrategy.Eager` dans `DogCard` (et l'import devenu inutile).

**Après**: aboyer ne redessine plus aucune carte. Le compteur d'aboiements, lui, continue de bouger.

**Dire**: OnPush est le défaut depuis Angular 22, `Eager` est l'ancien comportement, à écrire explicitement. Un signal lu dans un template marque le composant, une entrée qui change aussi. Le reste, on n'y touche pas.
