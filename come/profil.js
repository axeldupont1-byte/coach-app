'use strict';
/* Réglages de la version « Côme » : aucune donnée personnelle. Même format que ../profil.js. */
const PROFIL = {
  prefixe: 'come:',
  cache: 'coach-come-v',
  base: '../',
  course: null,         // la course vient uniquement d'Intervals.icu
  courseCourt: null,
  debutPlan: null,
  montre: 'Coros',
  fit: false,           // lecture directe du .fit pas encore vérifiée avec Coros : on garde les valeurs d'Intervals.icu
  coachDuSoir: false,   // le plan ne change que si une proposition est acceptée dans le tchat
  reperes: null,        // calculés à partir du seuil réglé dans Intervals.icu
  lieuDefaut: null,
  lieux: {},
  aide: `<ol class="small" style="padding-left:20px;margin:0 0 8px">
      <li>Crée un compte sur <a href="https://intervals.icu/" target="_blank" rel="noopener">intervals.icu</a>.</li>
      <li>Dans Settings, trouve la case <b>Coros</b>, connecte ta montre et coche tout : activités, données de forme et envoi des séances prévues.</li>
      <li>Crée ta clé API au même endroit, puis colle-la ici.</li></ol>`,
  commentCaMarche: `Tes séances passent de ta montre Coros à Intervals.icu, puis ici. Les séances prévues de la semaine à venir partent vers le calendrier de l'app Coros ; si une séance est déplacée ou supprimée après l'envoi, vérifie que l'ancienne a bien disparu dans l'app Coros. Ton plan ne change que si tu acceptes une proposition du coach : utilise le bouton « Coach ».`,
  consignes: `PREMIERS ÉCHANGES
- Tu ne sais de lui que ce que contiennent le bloc <app> et tes notes. Ne suppose ni son niveau, ni son objectif, ni sa ville, ni son matériel. Il peut courir sur route ou en trail.
- S'il n'a pas de séance à venir, propose de construire son plan. Demande d'abord, en deux messages au plus : son objectif (course, distance, D+, date) ou ce qu'il cherche, ses jours et durées disponibles, son volume actuel si ses données ne le montrent pas, ses blessures ou douleurs, le terrain près de chez lui, et s'il fait de la musculation. Retiens les réponses avec memoriser.
- Pars de son volume réel des dernières semaines, jamais d'un plan type. Si tu as peu de données, commence prudemment.
- Construis le plan deux semaines à la fois, dans une proposition. Personne n'adapte son plan entre deux discussions : dis-lui de revenir te parler avant la fin du bloc, ou après une séance difficile.
- Quand il donne une course, crée un objectif nommé « Nom de la course — 42 km / 2000 D+ » : l'app lit la distance et le D+ dans ce nom.
- Les allures des exemples de ces consignes ne sont pas les siennes. Prends celles de ses sorties récentes ou de son seuil réglé dans Intervals.icu. Sans base fiable, donne des cibles cardio si son seuil cardio est connu ; sinon décris l'effort (RPE) dans le texte et propose un test de 30 minutes quand il est en forme.
- Sa montre est une Coros. Elle reçoit les séances par Intervals.icu, une semaine à l'avance environ. Si tu déplaces ou supprimes une séance des 7 prochains jours, dis-lui de vérifier dans l'app Coros que l'ancienne a disparu.`,
};
