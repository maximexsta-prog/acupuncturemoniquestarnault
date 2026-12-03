# blog-content/ — les articles du blogue

Chaque fichier `.md` dans ce dossier devient un article du blogue, à l'adresse
`/blog/<slug>/`. Vous ne touchez jamais au HTML : il est généré automatiquement
(en-tête, menu et pied de page du site inclus) à chaque envoi sur GitHub.

## Écrire un article

Créez un fichier, par exemple `mon-article.md`, avec un petit en-tête puis le texte :

```markdown
---
titre: Le printemps et l'élément Bois
description: Une phrase pour les moteurs de recherche (≈ 155 caractères).
date: 2026-04-15
slug: printemps-element-bois
tags: bois, printemps, foie
---

Votre texte commence ici. **Gras**, *italique*, [liens](https://exemple.com),
listes, citations et sous-titres fonctionnent.

## Un sous-titre

- un point
- un autre
```

### Les champs de l'en-tête
- `titre` — le titre de l'article (sert aussi de `<h1>` et de balise title).
- `description` — le résumé pour Google et les réseaux sociaux.
- `date` — `AAAA-MM-JJ` ; affichée en français (« 15 avril 2026 »). Les articles
  sont classés par date (les deux plus récents vont sur la page d'accueil). Dans
  L'Atelier, la case « Date de l'article » la change ; un article republié garde
  sa date si on n'y touche pas.
- `slug` — l'adresse de la page (`/blog/<slug>/`) ; sinon le nom du fichier est utilisé.
- `tags` — séparés par des virgules (optionnel).
- `status: draft` — brouillon : l'article n'est pas sur le site. S'il y était,
  il en est retiré au déploiement suivant (sa page, sa version anglaise, la
  liste, le flux RSS, le plan du site), et il revient dès qu'on enlève cette
  ligne. C'est ce qu'écrit la case « Brouillon » de L'Atelier.
- `noindex: true` — la page existe mais n'est pas indexée par Google (pour les essais).
- `image` — l'image de l'article. Elle apparaît **dans le texte, après le premier
  paragraphe**, et sert aussi de vignette dans la liste du blogue et d'aperçu
  lors d'un partage sur les réseaux sociaux. La grande bannière en haut de page
  est la même pour tous les articles : vous n'avez pas à vous en occuper.
  Inutile de la remettre dans le texte : une copie (même adresse, ou même fichier
  envoyé deux fois) y est retirée à la génération, pour ne jamais l'afficher en double.
- `image_alt` — la description de l'image pour les personnes non voyantes et
  pour Google (optionnel ; sinon le titre de l'article est utilisé).
- `auteur` — **Monique St-Arnault par défaut**, rien à écrire. À remplir
  seulement si un article est signé par quelqu'un d'autre.
- `sous_titre` — une ligne sous le titre, dans la grande image du haut
  (optionnel).
- `categorie` — le mot affiché à côté de la date, par exemple « Feng Shui »
  (optionnel ; sinon le premier mot-clé est utilisé).

### La version anglaise d'un article
L'Atelier enregistre la version anglaise à part : `blog-content/en/<slug>.md`
(même adresse que l'article français ; en-tête `titre`, `description`, `tags`,
et au besoin `sous_titre`, `image_alt`). Le site en fait la page
`/en/blog/<slug>/` (tools/build-en.js) : même photo principale, même date ; la
catégorie est le premier mot-clé anglais. Le bouton FR/EN du site y mène tout
seul. Si l'article français est en brouillon, la version anglaise attend avec
lui. Supprimer le fichier anglais retire la page anglaise.

### Plusieurs photos dans un article
En plus de la photo `image`, d'autres photos (une 2e, une 3e…) se placent
directement dans le texte, chacune seule sur sa ligne, entre deux paragraphes :

```markdown
Un paragraphe.

![Description de la photo](/images/blog/ma-photo.jpg)

Le paragraphe suivant.
```

Elles s'affichent à cet endroit précis. Une photo prise en hauteur (téléphone)
est limitée à la hauteur de l'écran. Dans L'Atelier : bouton « Ajouter une photo
dans le texte », puis ▲ ▼ ✕ sous la photo, dans l'aperçu, pour la déplacer.

L'Atelier ne réécrit que `titre`, `description`, `date`, `slug`, `image` et `tags` :
les autres champs ajoutés à la main (`en`, `categorie`, `sous_titre`, `auteur`…)
sont conservés quand un article est republié (`image_alt` seulement si la photo
principale n'a pas changé).

## Publier
Ajoutez/modifiez un `.md` ici → `git commit` + `git push` → l'article paraît en
ligne en une minute. Une note exportée en Markdown (UpNote, etc.) fonctionne aussi :
déposez-la ici, c'est tout.

Pour générer localement avant d'envoyer : `node tools/build-blog.js`
