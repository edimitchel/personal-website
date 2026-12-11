# Mode diff — deux langues dont la forme ne coincide pas

Spec. Pas d’implémentation dans ce document.

## Problème

Le mode « Deux langues » aligne deux écrans identiques : titre, métadonnées, éditeur. Ça suffit quand les deux fichiers ont la même forme.

Ça ne suffit plus dans trois cas, qui se mélangent souvent :

1. **Fichier absent.** L’article n’existe qu’en français. La colonne anglaise est un éditeur vide. Une flèche sur tout le document traduirait d’un bloc, sans endroit où relire.
2. **Bloc absent.** Les deux fichiers existent, mais une section n’est que d’un côté (un titre, un paragraphe, une carte, un `skill-group`).
3. **Type différent.** À la même place, les deux côtés ne sont pas le même genre de contenu : un paragraphe en face d’une liste, de la prose en face d’un `::About`, cinq puces en face de trois, un `{{ $doc.description }}` en face d’un texte déjà développé.

Aujourd’hui la flèche entre les colonnes envoie tout le markdown français au modèle et le dépose dans l’éditeur anglais. Sur un écart de forme, ça écrase ou invente une structure. Le mode diff ne remplace pas la traduction : il décide *quoi* traduire, et *où* le poser.

## Décision

Le mode diff est un état du mode « Deux langues », pas un quatrième bouton.

- Les deux fichiers ont la même forme : on garde les deux éditeurs actuels.
- Il y a au moins un bloc manquant ou un type différent : les deux éditeurs restent. La proposition est une pastille posée sur le passage source, pas un bandeau sous les colonnes.
- Le fichier cible n’existe pas, ou son corps est vide : on ne déplie pas la liste. Les deux éditeurs restent. Une pastille, en bas de la colonne vide, propose de traduire l’ensemble. Elle ne couvre pas l’écran.

La flèche va du français vers l’anglais, comme aujourd’hui. Pas l’inverse dans cette spec.

Rien n’est enregistré tant que l’on n’enregistre pas le brouillon de la langue cible. Appliquer une suggestion ne publie pas.

## Unité comparée

On ne compare pas les fichiers entiers. On compare un arbre de blocs, plus les champs de métadonnées.

### Métadonnées

Déjà le même formulaire des deux côtés, une clé = une ligne. Le diff d’un champ est l’un de ces trois états :

- absent d’un côté ;
- présent des deux côtés avec le même texte (souvent non traduit : `Vue.js`, une URL) ;
- présent des deux côtés avec un texte différent.

Les clés techniques (`translated_from`, hash, slug d’origine) ne s’affichent pas. Elles restent dans le fichier.

`{{ $doc.description }}` dans le corps n’est pas une phrase à traduire. La phrase est le champ `description`. Le diff du corps laisse le jeton tel quel.

### Corps

Un bloc est un nœud de premier niveau, ou un enfant d’un conteneur.

| Genre | Exemples | Traitement |
| --- | --- | --- |
| Simple | titre, paragraphe, filet, citation d’une ligne | une flèche, une suggestion |
| Structuré | liste, tableau, citation de plusieurs paragraphes, code | modale, une ligne par fragment |
| Composant feuille | `skill-group`, `passion-card`, `tech-item`, `service-item` | modale |
| Conteneur | `::About` et ses slots `#identity`, `#skills`, `#stack` | on n’aligne pas le conteneur ; on aligne ses enfants |

Le code clôturé est proposé dans la modale, décoché. Les noms de composants, les icônes (`icon`, `iconName`, `i-logos-*`), les classes et les URL ne sont pas des fragments.

## Alignement

Dans un même parent, dans cet ordre :

1. **Même slot** (`#skills` avec `#skills`).
2. **Même composant et même ancre non traduite** : nom d’icône, URL. `tech-item` `i-logos-vue` des deux côtés est une paire, même si le niveau dit « Expert » d’un côté et « Advanced » de l’autre.
3. **Même genre, même rang** parmi les blocs encore libres (le deuxième paragraphe avec le deuxième paragraphe).
4. **Sinon, pas de paire.** Un paragraphe en face d’une liste n’est pas « le même bloc mal traduit ». C’est un conflit de type.

On n’aligne pas par le texte du titre. « Objectifs » et « Objectives » ne se retrouvent pas tout seuls. Les apparier par ressemblance viendrait après, et seulement comme suggestion dans la modale, jamais comme vérité.

## Les quatre écarts

| Écart | Ce que l’on montre | Flèche |
| --- | --- | --- |
| Insertion | le bloc français, rien en anglais | traduit ce bloc et l’insère au même endroit |
| Suppression côté français | rien à gauche, le bloc anglais reste | pas de flèche |
| Même genre | les deux textes | suggestion du fragment, ou modale si plusieurs fragments |
| Type différent | les deux blocs, marqués comme conflit | ouvre la modale, n’écrit rien tant que le choix n’est pas fait |

Un fichier anglais absent reste une suite d’insertions pour l’alignement, mais l’écran ne les affiche pas. La pastille « Tout traduire » écrit la suggestion dans l’éditeur vide. Rien n’est enregistré tant que ce brouillon n’est pas sauvé.

## Modale

Elle s’ouvre pour un bloc structuré, un composant, ou un conflit de type.

Chaque fragment humain est une ligne :

- le français, en lecture seule ;
- l’anglais actuel, ou « absent » ;
- la suggestion, éditable ;
- le choix : utiliser la suggestion, garder l’actuel, ou passer.

Défaut du choix :

- une phrase (espace, ou plus de quelques mots) : suggestion, une fois qu’elle existe ;
- un jeton court sans espace (`Vue.js`, `Git`, `HTML5`) : garder, la ligne reste visible ;
- le code : passer.

« Suggérer » appelle la traduction de fragments déjà en place. Ça remplit les cases, ça n’écrit pas dans l’éditeur.

« Appliquer » écrit seulement les lignes choisies :

- paire de même genre : on remplace ces fragments dans le bloc anglais ;
- insertion : on ajoute un bloc anglais du même genre ;
- conflit de type : le choix explicite est « remplacer le bloc anglais par une traduction du bloc français » ou « garder les deux ». Le défaut est garder les deux.

Le bouton « Suggérer tout le document » n’existe pas dans ce mode. Il reviendrait au problème de départ.

## Hors sujet

- Pas de flèche de l’anglais vers le français.
- Pas d’enregistrement automatique du brouillon cible.
- Pas de traduction des icônes, des URL, des noms de composants, ni des jetons `$doc.*`.
- Le mode Simple (éditeur + aperçu) ne change pas.
- On ne réécrit pas `content/` pour forcer le même nom de fichier. Les articles dont le stem français diffère restent deux documents dans la liste, comme aujourd’hui. Le diff ne s’ouvre qu’entre les deux locales d’un même stem.

## Découpage

Chaque étape est livrable seule. On ne commence pas la suivante tant que la précédente n’aligne pas les trois fichiers réels : `content/pages/fr/about.md`, un article seulement français, `content/projects/fr/colibri.md` (jeton `$doc.description`).

1. **Arbre de blocs.** Découper et recombiner le markdown sans le changer. Tests de round-trip, y compris les slots `::About`.
2. **Alignement.** Pour deux arbres, produire paires, insertions et conflits de type. Pas d’interface.
3. **Liste d’écarts.** Dans « Deux langues », remplacer le corps par cette liste quand il y a un écart. Les métadonnées restent le formulaire.
4. **Flèche simple.** Un paragraphe ou un titre manquant reçoit une suggestion et peut l’insérer.
5. **Modale.** Listes, composants, conflits de type.

## Vérification

- About : chaque `skill-group` est une ligne, pas la page entière. Les icônes ne partent pas au modèle.
- Article seulement français : la colonne anglaise est une liste d’insertions, pas un éditeur vide.
- Colibri : `{{ $doc.description }}` reste un jeton ; la description se compare dans le champ du formulaire.
- Deux paragraphes de même rang : une suggestion, pas de modale.
- Un paragraphe en face d’une liste : conflit, rien n’est écrasé sans choix.
- Appliquer ne crée pas de commit et ne marque pas le brouillon tant qu’on n’enregistre pas.
