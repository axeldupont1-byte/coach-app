# Coach trail

App web installable (PWA) qui affiche le plan d'entraînement, la forme et les retours de séance, en lisant directement Intervals.icu.

- Aucune clé ni donnée personnelle dans ce dépôt : la clé API Intervals.icu est saisie dans l'app et reste dans le téléphone.
- Installation iPhone : ouvrir le site dans Safari → Partager → « Sur l'écran d'accueil ».
- Tchat coach (`chat.js`) : appelle l'API Claude depuis le téléphone, avec une clé saisie dans l'app et gardée dans le téléphone. Les changements de plan sont proposés, vérifiés par l'app, puis écrits dans Intervals.icu seulement après validation.
- Parcours GPX (`gpx.js`) : le fichier est lu et gardé sur le téléphone. L'app calcule distance, D+ et montées, adapte la séance dans Intervals.icu, puis partage le tracé vers Garmin Connect par le menu de partage de l'iPhone (Intervals.icu n'envoie que les séances à Garmin, pas les tracés).
