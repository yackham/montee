// Socle commun Montée et Vitre (E7, lot 3) : les petits outils d'écran, écrits une seule fois (même fichier dans les deux apps).
// Chargé avant le code de l'écran ; l'écran garde ses noms habituels (esc, plural/pl…) qui appellent ces fonctions.
(function (g) {
  var O = {};
  // Texte sûr dans du HTML (vide pour null / undefined)
  O.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  // « 1 match », « 3 matchs » ; p = pluriel irrégulier
  O.pluriel = function (n, s, p) { return n + " " + (n > 1 ? (p || s + "s") : s); };
  // Heure à la française depuis « HH:MM » : « 18:30 » → « 18 h 30 », « 08:00 » → « 8 h » (règle de Yann : jamais « 18:00 »)
  O.heure = function (t) { return String(t || "").replace(/^0/, "").replace(":", " h ").replace(" h 00", " h"); };
  // Heure à la française depuis une date : 18 h 30, 8 h (même règle que heure)
  O.heureDe = function (d) { return O.heure(String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")); };
  g.Outils = O;
  if (typeof module !== "undefined" && module.exports) module.exports = O;
})(typeof window !== "undefined" ? window : globalThis);
