'use strict';
/* Réglages propres à cette version de l'app. Le reste du code est commun avec come/ : tout ce qui est
   personnel (course, lieux, montre) se règle ici, jamais dans les autres fichiers.
   Aucune clé ici : elles sont saisies dans l'app et restent sur le téléphone. */
const PROFIL = {
  prefixe: '',          // devant chaque donnée gardée sur l'appareil, pour que deux versions ne se mélangent pas
  cache: 'coach-v',     // début du nom du cache de sw.js
  base: '',             // chemin vers les fichiers communs
  course: {name: 'Trail des Glanum', date: '2027-02-28', info: '35 km · 1300 D+'}, // si aucune course n'est dans Intervals.icu
  courseCourt: [/glanum/i, 'Glanum'],
  debutPlan: '2026-11-30',
  montre: 'Garmin',
  fit: true,            // valeurs exactes lues dans le fichier .fit de la montre (vérifié avec Garmin seulement)
  coachDuSoir: true,    // une tâche relit les retours chaque soir et adapte le plan
  reperes: {allure: [300, 275, 258], fc: [145, 160, 170]}, // couleurs du profil de séance : s/km et bpm
  lieuDefaut: 'lyon',
  lieux: {
    lyon: {nom: 'Lyon', lat: 45.76, lng: 4.84, spots: {
      cote: 'Montées de Fourvière ou de la Croix-Rousse (rampes et escaliers).',
      sl: "Monts d'Or : boucles Mont Cindre / Mont Verdun pour le D+.",
      ef: "Berges du Rhône ou parc de la Tête d'Or, terrain souple.",
      qual: 'Berges du Rhône ou de la Saône : plat et sans arrêt.'}},
    alpilles: {nom: 'Alpilles / Montagnette', lat: 43.83, lng: 4.80, spots: {
      cote: 'Montagnette : chemins roulants à 6-10 %.',
      sl: 'Alpilles : sentiers autour de Saint-Rémy, le terrain de la course.',
      ef: 'Chemins plats de la plaine, terrain souple.',
      qual: 'Route ou chemin plat et roulant.'}},
  },
};
