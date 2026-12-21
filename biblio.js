// Banque de séances du coach : contenu de référence et sources.
// Données génériques (aucune donnée personnelle).
window.BIBLIO = [
 {code:"cote-sprint",type:"Côtes",seance:"Sprints en côte 10×10-15\"",contenu:"15' EF + 10 × 10-15\" sprint en côte raide (8-12 %), récup complète 2' marche + 10' EF",objectif:"Puissance neuromusculaire, foulée, sans fatigue",phase:"Base",source:"Uphill Athlete (hill sprints)"},
 {code:"cote-1min",type:"Côtes",seance:"Côtes 8-10×1'",contenu:"15-20' EF + 8 à 10 × 1' montée RPE 8 (≈ VMA), récup descente trot + 10' EF",objectif:"Puissance aérobie en montée",phase:"Base / Spécifique",source:"École VMA française"},
 {code:"cote-longue",type:"Côtes",seance:"Côtes longues 5-6×3'",contenu:"15' EF + 5-6 × 3' montée RPE 7-8 (zone 4), récup 2' descente + 10' EF",objectif:"Seuil en montée, régularité",phase:"Spécifique",source:"Jason Koop (uphill intervals)"},
 {code:"seuil-montee",type:"Côtes",seance:"Seuil en montée 3×10'",contenu:"15' EF + 3 × 10' faux-plat montant à effort seuil, récup 3' + 10' EF",objectif:"Tenir un effort long en montée",phase:"Spécifique",source:"Jason Koop (tempo en montée)"},
 {code:"me-lestee",type:"Côtes",seance:"Endurance musculaire 4×8' forte pente",contenu:"15' EF + 4 × 8' en forte pente (15-25 %), marche rapide/course lente, sac lesté 5-10 kg possible, récup descente",objectif:"Force-endurance des jambes pour le D+",phase:"Spécifique",source:"Uphill Athlete (muscular endurance)"},
 {code:"circuit-lydiard",type:"Côtes",seance:"Circuit de côtes 30'",contenu:"20' EF + 30' de boucles : montée en bondissements, plat rapide 200 m, descente relâchée + 10' EF",objectif:"Force, élasticité, technique",phase:"Base",source:"Arthur Lydiard (hill circuits)"},
 {code:"tapis-incline",type:"Côtes",seance:"Tapis incliné 6×4' à 10-12 %",contenu:"10' EF + 6 × 4' à 10-12 % d'inclinaison RPE 7-8, récup 2' à plat + 10' EF",objectif:"Du D+ quand il n'y a pas de côte (ville, météo)",phase:"Spécifique",source:"Uphill Athlete"},
 {code:"escaliers",type:"Côtes",seance:"Escaliers 10×1'",contenu:"15' EF + 10 × 1' de montée d'escaliers dynamique, redescente en marchant + 10' EF",objectif:"Puissance et appuis courts en ville",phase:"Spécifique",source:"Pratique trail urbain"},
 {code:"30-30",type:"VMA",seance:"30/30 en 2 séries",contenu:"20' EF + 2 × (10 × 30\" à 100 % VMA / 30\" trot), 3' entre séries + 10' EF",objectif:"Développer la VMA sans trop de fatigue",phase:"Base",source:"Véronique Billat (30/30)"},
 {code:"45-15",type:"VMA",seance:"45/15 ×12",contenu:"20' EF + 12 × 45\" à 100-105 % VMA / 15\" récup + 10' EF",objectif:"VMA et tolérance à l'effort",phase:"Base",source:"Georges Cazorla (intermittent)"},
 {code:"daniels-i",type:"VMA",seance:"Fractionné 5×3' allure I",contenu:"20' EF + 5 × 3' à 95 % VMA, récup 2'30 trot + 10' EF",objectif:"Consommation d'oxygène max",phase:"Base",source:"Jack Daniels (allure I)"},
 {code:"daniels-cruise",type:"Seuil",seance:"Cruise intervals 4×1600 m",contenu:"20' EF + 4 × 1600 m à allure seuil, 1' récup + 10' EF",objectif:"Repousser le seuil avec peu de récup",phase:"Spécifique",source:"Jack Daniels (allure T)"},
 {code:"seuil-continu",type:"Seuil",seance:"Seuil continu 20'",contenu:"20' EF + 20' à allure seuil (85-90 % VMA) + 10' EF",objectif:"Tenir le seuil d'une traite",phase:"Spécifique",source:"Jack Daniels (tempo run)"},
 {code:"sous-seuil",type:"Seuil",seance:"Sous-seuil 10×3'",contenu:"20' EF + 10 × 3' juste sous le seuil (RPE 6-7, FC < seuil), 1' récup + 10' EF",objectif:"Beaucoup de temps près du seuil, fatigue contrôlée",phase:"Base / Spécifique",source:"Méthode norvégienne (sous-seuil)"},
 {code:"progressif",type:"Seuil",seance:"Progressif 45'",contenu:"15' EF + 15' EA + 15' seuil, sans pause",objectif:"Finir fort, gestion d'allure",phase:"Spécifique",source:"Renato Canova (progressif)"},
 {code:"fartlek-nature",type:"Fartlek",seance:"Fartlek nature 40'",contenu:"40' sur sentier : accélérations libres de 20\" à 3' au relief et aux sensations, RPE 6-8",objectif:"Varier les rythmes sans montre",phase:"Toutes",source:"Fartlek suédois (Gösta Holmér)"},
 {code:"sl-dplus",type:"Sortie longue",seance:"Sortie longue D+ marche active",contenu:"Durée et D+ selon le plan, effort conversationnel (FC < 155), marche active dès que la pente monte, test de la nutrition",objectif:"Endurance spécifique trail",phase:"Toutes",source:"Jason Koop"},
 {code:"sl-blocs",type:"Sortie longue",seance:"Sortie longue avec blocs EA",contenu:"Sortie longue + 3 × 10' en EA dans le dernier tiers",objectif:"Courir vite fatigué",phase:"Spécifique",source:"Vollmer / Canova"},
 {code:"back-to-back",type:"Sortie longue",seance:"Enchaînement samedi + dimanche",contenu:"Samedi : sortie longue D+ ; dimanche : 1h-1h30 EF sur sentier, jambes fatiguées",objectif:"Endurance de fond pour les longs trails, sans sortie énorme",phase:"Spécifique (longues distances)",source:"Jason Koop (back-to-back)"},
 {code:"descente-tech",type:"Descente",seance:"Descentes techniques 6×2'",contenu:"20' EF + 6 × 2' de descente technique rapide mais relâchée, remontée en marchant + 10' EF",objectif:"Technique et confiance en descente",phase:"Spécifique",source:"Uphill Athlete / trail"},
 {code:"descente-exc",type:"Descente",seance:"Descente roulante 3×5'",contenu:"20' EF + 3 × 5' de descente roulante à allure course, remontée en marchant",objectif:"Préparer les quadris à l'excentrique (dosage prudent)",phase:"Spécifique",source:"Préparation trail"},
 {code:"ef-z2",type:"Endurance",seance:"Footing EF 45-60'",contenu:"45-60' en zone 1-2 (65-75 % VMA), terrain souple si possible",objectif:"Base aérobie, récupération active",phase:"Toutes",source:"Uphill Athlete (base aérobie) / MAF"},
 {code:"lignes",type:"Endurance",seance:"Footing + lignes droites",contenu:"40' EF + 6 × 20\" progressives, récup 40\" marche",objectif:"Vélocité sans fatigue",phase:"Toutes",source:"Jack Daniels (strides)"},
 {code:"rappel-allure",type:"Affûtage",seance:"Rappel allure 5×1'",contenu:"15' EF + 5 × 1' à allure seuil, récup 1' + 10' EF",objectif:"Garder du tonus en réduisant le volume",phase:"Affûtage",source:"Méthode classique d'affûtage"}
];
window.SALLE = [
 {code:"salle-a",type:"Salle",seance:"Séance A : jambes coureur + tirage",contenu:"Squat ou presse, soulevé de terre roumain (3-4 × 5-8, RIR 2) · fentes bulgares ou step-up (3 × 8-10/jambe) · step-down lent ou leg curl excentrique · mollets jambes tendues + genoux fléchis (3 × 12-15) · tirage/rowing (3 × 8-12) · gainage anti-rotation",objectif:"Force et solidité du coureur, prévention tibias/mollets, descentes",phase:"Base → Spécifique (volume jambes réduit en affûtage)",source:"Renfo coureur (force lourde + excentrique)"},
 {code:"salle-b",type:"Salle",seance:"Séance B : haut du corps hypertrophie",contenu:"5-7 exercices pecs, dos, épaules, bras · 3-4 × 8-12 (isolation 12-15) · RIR 1-2 · gainage court en fin de séance",objectif:"Prendre du muscle sur le haut du corps sans gêner la course",phase:"Toutes",source:"Hypertrophie : 10-14 séries/sem par muscle, double progression"}
];
window.PRINCIPES = [
 ["Périodisation", "Base (aérobie + renfo) → spécifique trail (côtes, seuil en montée, sorties longues avec D+) → affûtage (–40 à –50 % de volume la dernière semaine)."],
 ["80/20", "Environ 80 % du temps en endurance facile, 1 à 2 séances de qualité par semaine."],
 ["Progression", "Volume et D+ : +10 % max par semaine, semaine allégée toutes les 3-4 semaines."],
 ["Sortie longue", "Comptée en temps et en D+, pas en km. Marche active dans les pentes raides, nutrition testée."],
 ["Pilotage", "Sur plat : allures issues de ton test 30'. En montée : effort (RPE) et cardio, la vitesse ne veut plus rien dire."],
 ["Salle", "Jamais de séance jambes la veille d'une qualité ou d'une sortie longue. Idéal : le soir d'une séance de qualité."],
 ["Douleur", "Gêne ≤ 3/10 qui disparaît à l'échauffement : on surveille. Douleur qui augmente, qui fait boiter ou sur l'os : on arrête et on consulte."]
];
