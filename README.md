# Coach trail

App web installable (PWA) qui affiche le plan d'entraînement, la forme et les retours de séance, en lisant directement Intervals.icu.

- Aucune clé ni donnée personnelle dans ce dépôt : la clé API Intervals.icu est saisie dans l'app et reste dans le téléphone.
- Installation iPhone : ouvrir le site dans Safari → Partager → « Sur l'écran d'accueil ».
- Tchat coach (`chat.js`) : appelle l'API Claude depuis le téléphone, avec une clé saisie dans l'app et gardée dans le téléphone. Les changements de plan sont proposés, vérifiés par l'app, puis écrits dans Intervals.icu seulement après validation.
- Parcours GPX (`gpx.js`) : le fichier est lu et gardé sur le téléphone. L'app calcule distance, D+ et montées, adapte la séance dans Intervals.icu, puis guide l'envoi du tracé vers Garmin par Openrunner ou par le site Garmin Connect (Garmin réserve l'envoi direct aux entreprises agréées).
- Valeurs Garmin (`garmin.js`) : après chaque séance, l'app lit le résumé écrit par la montre dans le fichier .fit d'origine reçu par Intervals.icu (durée, distance, D+, calories, charge, effet d'entraînement). Le fichier n'est pas gardé.

## Deux versions, un seul code

- `/` : la version d'origine (Garmin). `/ami/` : une version neutre pour une autre personne (Coros), avec sa propre clé Intervals.icu et sa propre clé Claude.
- Ce qui change d'une version à l'autre est dans `profil.js` et `ami/profil.js` (course, lieux, montre, consignes du coach). Tout le reste est commun : une correction profite aux deux.
- Chaque version a son stockage (`prefixe`), son cache et son service worker : elles ne se mélangent pas, même sur le même téléphone.
- À chaque mise à jour : `APP_VERSION` (`app.js`), `version.json`, et le numéro `?v=` dans `index.html`, `ami/index.html`, `sw.js` et `ami/sw.js`.
- Dans `ami/`, les valeurs viennent d'Intervals.icu et pas du fichier .fit : la lecture directe n'a été vérifiée qu'avec Garmin.

## Crédit

Logo : le Cervin, d'après « mountain-lake » de William Beckwith (collection Ubuntu Budgie 20.04), licence CC BY-SA 4.0. Photo recadrée et recolorée ; les icônes de l'app sont sous la même licence.
