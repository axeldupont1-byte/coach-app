'use strict';
/* Stockage de l'appareil, propre à chaque version : les deux adresses partagent le même localStorage. */
const STORE = {
  getItem: k => localStorage.getItem(PROFIL.prefixe + k),
  setItem: (k, v) => localStorage.setItem(PROFIL.prefixe + k, v),
  removeItem: k => localStorage.removeItem(PROFIL.prefixe + k),
};
