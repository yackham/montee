// 4.168.0 (Yann, 16/12, piste 6 du benchmark) : Ace comprend ce que tu écris, avec l'IA d'Apple SUR l'iPhone (Foundation Models).
// L'IA ne fait que deux choses : LIRE ta phrase (qui, quand, quel côté, quel moment du match, ce que tu ressens) et RÉDIGER la réponse.
// Les chiffres viennent toujours du moteur de Montée (app.js, mêmes fonctions qu'ailleurs : un seul calcul), les solutions de la
// base de coach ci-dessous. Avant d'afficher, Montée vérifie que chaque chiffre écrit existe dans les faits donnés : sinon, Ace
// répond comme avant. Aucun serveur, rien n'est envoyé. Ce fichier est pur (aucun accès à l'écran) : il est testé dans tests/ace-ia.test.js.
(function (root) {
  "use strict";

  // Le ton du coach (règle de Yann, 30/11) : constat chiffré, une action précise, une ligne pour la tête. Jamais de généralité.
  var TON = [
    "Tu es Ace, une balle de tennis qui coache un joueur de club français en tournoi et en championnat (jeu en simple).",
    "Tu le tutoies. Tu es analytique sans être pompeux, rassurant, toujours de son côté. Phrases courtes, français simple.",
    "Tu n'utilises QUE les faits et les règles de coach fournis. Tu n'inventes jamais un chiffre, un score, un nom ou un coup.",
    "Tout chiffre que tu écris doit apparaître tel quel dans les faits. Écris les nombres en chiffres.",
    "Si une info manque pour répondre (par exemple l'heure des matchs), dis-le simplement en une phrase.",
    "Si les faits contredisent l'impression du joueur, dis-le gentiment, chiffres à l'appui.",
    "Pas de formule bateau (« reste concentré », « crois en toi »), pas d'emoji, pas de titre, pas de liste à puces."
  ].join("\n");

  var FORMAT = [
    "Réponds en exactement 3 lignes, sans rien d'autre :",
    "CONSTAT: le constat, 2 phrases au plus, avec 1 ou 2 chiffres des faits.",
    "ACTION: ce qu'il fait la prochaine fois, concret, tiré des règles de coach.",
    "TETE: une consigne mentale courte, tirée des règles de coach."
  ].join("\n");

  // ===== La base de coach (jeu en simple, fondamentaux et théorie des angles ; aucun vrai coach cité).
  // k : les mots qui l'appellent (texte normalisé, sans accents) ; c : côté / sujet lu par l'IA.
  var REGLES = [
    { id: "revers", c: ["revers"], k: /\brevers\b/, t: "Attaqué sur ton revers : rejoue revers croisé long, haut au-dessus du filet. La diagonale est la zone la plus longue du court et te laisse le temps de revenir au centre. Une balle de plus, pas un coup de plus." },
    { id: "cd", c: ["coup droit"], k: /\bcoup droit\b/, t: "Coup droit qui part à la faute : vise 1 mètre à l'intérieur des lignes et passe 1 mètre au-dessus du filet, en croisé, là où le filet est le plus bas." },
    { id: "srv", c: ["service"], k: /\b(service|servir|sers|double faute|doubles fautes|2e balle|deuxieme balle)\b/, t: "Au service sous pression : 1re balle à 80 % de ta vitesse, au corps ou au T. Décide ta zone avant de lancer la balle. Sur la 2e : de l'effet et de la marge, au centre." },
    { id: "ret", c: ["retour"], k: /\bretour\b/, t: "En retour : recule d'un pas sur sa 1re balle, bloque long et au centre ; avance d'un pas sur sa 2e." },
    { id: "filet", c: ["filet"], k: /\b(filet|volee|monte au filet)\b/, t: "S'il monte au filet : passing croisé bas ou lob côté revers. Ne cherche pas le gagnant direct : fais-le volleyer bas." },
    { id: "mene", c: [], k: /\b(menais|mene|mener|servais pour|balle de set|balle de match|conclure|finir|5 ?- ?[0-4]|4 ?- ?[0-3])\b/, t: "Quand tu mènes ou que tu sers pour le set : choisis ta cible avant de lancer la balle et joue le point, pas le score. Garde ta routine, pas plus lente." },
    { id: "crispe", e: ["crispe", "stresse", "tendu", "peur"], k: /\b(crispe|crispee|stress|stresse|tendu|peur|bras raccourci|serre)\b/, t: "Dans la tête : une expiration longue, deux fois plus longue que l'inspiration, puis ta routine habituelle. Une seule question : où je mets la prochaine ?" },
    { id: "cuit", e: ["fatigue", "cuit"], k: /\b(cuit|fatigue|creve|epuise|plus de jambes|crampe)\b/, t: "Fatigué : allonge l'échange au lieu de l'abréger, balles hautes au centre. Entre les points, deux longues expirations avant de servir ou de retourner." },
    { id: "colere", e: ["enerve", "colere"], k: /\b(enerve|colere|rage|frustre|j ai craque)\b/, t: "Après un point raté : tourne le dos au filet, une respiration, regarde tes cordes, puis choisis ta prochaine cible. 15 secondes au plus." },
    { id: "tb", c: [], k: /\b(tie ?break|jeu decisif)\b/, t: "Au tie-break : 1re balle au corps et un seul objectif par point, mettre une balle de plus que lui." },
    { id: "fin", c: [], k: /\b(3e set|troisieme set|set decisif|fin de match)\b/, t: "Au 3e set : rejoue tes 2 premiers jeux de service comme au début du match, avec ta routine complète." },
    { id: "abreger", c: [], k: /\b(abreger|abrege|precipite|force|trop vite)\b/, t: "Quand tu veux abréger : compte 3 balles dans l'échange avant de chercher à finir. C'est souvent dans l'échange long que tu gagnes." }
  ];
  var DEF = { id: "base", t: "Un seul objectif par match, vérifiable à la fin : par exemple aucune double faute sur un point clé." };

  function norm(s) { return " " + String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, " ").replace(/[^a-z0-9\-\/ ]+/g, " ").replace(/\s+/g, " ") + " "; }

  // Les règles qui collent à la phrase (et à ce que l'IA y a lu) : 3 au plus, toujours une pour la tête.
  function regles(text, lu) {
    var n = norm(text), L = lu || {}, out = [];
    var cote = norm(L.cote || "").trim(), emo = norm(L.emotion || "").trim();
    REGLES.forEach(function (r) {
      var hit = r.k.test(n) || (cote && (r.c || []).some(function (x) { return cote.indexOf(x) >= 0; })) || (emo && (r.e || []).some(function (x) { return emo.indexOf(x) >= 0; }));
      if (hit && out.length < 3) out.push(r);
    });
    if (!out.some(function (r) { return r.e; })) { var head = REGLES.filter(function (r) { return r.id === "crispe"; })[0]; if (out.length >= 3) out.pop(); out.push(head); }
    if (out.length === 1) out.unshift(DEF);
    return out;
  }

  // La 1re lecture : ce que dit la phrase (l'iPhone remplit une fiche fixe, voir AceLecture dans AppDelegate.swift)
  function lirePrompt(text) { return "Phrase d'un joueur de tennis à son coach :\n« " + String(text || "").slice(0, 400) + " »"; }

  // La rédaction : la question, les faits du moteur, les règles de coach
  function redigerPrompt(question, faits, R) {
    return "Ce que le joueur t'écrit :\n« " + String(question || "").slice(0, 400) + " »\n\nLes faits (calculés par l'app, les seuls chiffres autorisés) :\n" +
      faits.map(function (f) { return "- " + f; }).join("\n") + "\n\nTes règles de coach (choisis celle qui colle) :\n" +
      R.map(function (r) { return "- " + r.t; }).join("\n") + "\n\n" + FORMAT;
  }

  // Les chiffres d'un texte : « 35 % » → 35, « 4-6 » → 4 et 6, « 15/1 » → 15 et 1, « 1,25 » → 1,25. Les ordinaux courts (1er, 3e set) passent.
  function nums(s) {
    var t = String(s || "").replace(/\b(\d)(?:er|re|e|ème|eme)\b/g, " ");
    return (t.match(/\d+(?:[.,]\d+)?/g) || []).map(function (x) { return x.replace(".", ","); });
  }
  // Chaque chiffre écrit par l'IA doit exister dans les faits, la question ou les règles. Sinon on n'affiche pas.
  function verifie(text, sources) {
    var ok = {}; (sources || []).forEach(function (s) { nums(s).forEach(function (x) { ok[x] = 1; }); });
    var bad = nums(text).filter(function (x) { return !ok[x]; });
    var t = String(text || "");
    if (t.length < 40 || t.length > 1200) bad.push("longueur");
    return { ok: bad.length === 0, bad: bad };
  }

  // La réponse en 3 parties ; si l'IA n'a pas suivi le format, on garde ses phrases telles quelles
  function parts(text) {
    var t = String(text || "").replace(/\*\*/g, "").replace(/\r/g, "").trim(), o = { constat: "", action: "", tete: "" };
    var m = t.match(/CONSTAT\s*:\s*([\s\S]*?)(?=\n\s*ACTION\s*:|$)/i), a = t.match(/ACTION\s*:\s*([\s\S]*?)(?=\n\s*T[EÊ]TE\s*:|$)/i), h = t.match(/T[EÊ]TE\s*:\s*([\s\S]*)$/i);
    if (m) o.constat = m[1].trim(); if (a) o.action = a[1].trim(); if (h) o.tete = h[1].trim();
    if (!o.constat && !o.action) o.constat = t.replace(/\n+/g, " ");
    ["constat", "action", "tete"].forEach(function (k) { o[k] = o[k].charAt(0).toUpperCase() + o[k].slice(1); }); // 4.178.1 : jamais une réponse qui commence en minuscule
    return o;
  }

  // 4.178.1 (Yann, 17/12 : « Tu peux me dire ce que tu penses de moi » → « J'ai compris : ton rêvers ») : le petit modèle remplit parfois
  // un champ que la phrase ne contient pas. On ne garde que ce que la phrase dit vraiment, avec les mots de l'app.
  var COTES = [["revers", /\brevers\b/], ["coup droit", /\bcoup droit\b/], ["service", /\b(service|servir|sers|double faute|doubles fautes|2e balle|deuxieme balle)\b/], ["retour", /\bretour\b/], ["filet", /\b(filet|volee|volees)\b/]];
  var JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  function nettoie(text, lu) {
    var n = norm(text), L = lu || {}, o = { ok: L.ok, sujet: L.sujet || "", veut: L.veut || "" };
    var c = norm(L.cote).trim(), k = COTES.filter(function (x) { return x[1].test(n) && (!c || norm(x[0]).trim() === c || x[1].test(" " + c + " ")); })[0] || COTES.filter(function (x) { return x[1].test(n); })[0];
    o.cote = c && k ? k[0] : "";
    var j = norm(L.jour).trim(); o.jour = j && JOURS.indexOf(j) >= 0 && n.indexOf(" " + j + " ") >= 0 ? j : "";
    var m = norm(L.moment).trim(); o.moment = m && n.indexOf(" " + m + " ") >= 0 ? m : "";
    var a = norm(L.adversaire).trim(), al = a.split(" ").pop(); o.adversaire = al && al.length >= 3 && n.indexOf(" " + al + " ") >= 0 ? String(L.adversaire).trim() : "";
    var sc = String(L.score || "").trim(), sd = sc.match(/\d+/g); o.score = sc && (sd ? sd.every(function (d) { return n.indexOf(d) >= 0; }) : n.indexOf(norm(sc).trim()) >= 0) ? sc : "";
    var e = norm(L.emotion).trim(), es = e.slice(0, 5); o.emotion = es.length >= 4 && n.indexOf(" " + es) >= 0 ? String(L.emotion).trim().toLowerCase() : "";
    o.dernier = /\b(dernier|derniere) (match|rencontre)\b/.test(n); // « Parle-moi de mon dernier match »
    return o;
  }
  // La phrase dit-elle quelque chose de précis (un coup, un jour, un score, un adversaire, une émotion) ? Sinon l'IA n'apporte rien :
  // Ace répond comme avant (« Ce que je pense de toi » a sa vraie réponse, le carnet).
  function precis(lu) { var L = lu || {}; return !!(L.dernier || L.cote || L.jour || L.moment || L.adversaire || L.score || L.emotion); }

  // 4.178.1 (Yann, 17/12 : « Fais un coup droit qui part à la faute ? Mais what the… ») : le petit modèle déforme les consignes en les
  // réécrivant. L'IA n'écrit plus que le constat ; « La prochaine fois » et « Dans la tête » sont les règles de coach, mot pour mot.
  function sansTitre(t) { var i = String(t).indexOf(" : "); return i > 0 && i < 60 ? String(t).slice(i + 3) : String(t); }
  function consignes(o, R) {
    var act = (R || []).filter(function (r) { return !r.e; })[0] || DEF, tete = (R || []).filter(function (r) { return r.e; })[0];
    var x = sansTitre(act.t); o.action = x.charAt(0).toUpperCase() + x.slice(1);
    if (tete) { var y = sansTitre(tete.t); o.tete = y.charAt(0).toUpperCase() + y.slice(1); }
    return o;
  }

  // Les chips « J'ai compris » : ce que l'IA a lu, dit avec les mots de l'app
  function compris(lu) {
    var L = lu || {}, out = [];
    if (L.dernier) out.push({ l: "ton dernier match" });
    if (L.adversaire) out.push({ l: "contre " + L.adversaire });
    if (L.jour) out.push({ l: "le " + String(L.jour).toLowerCase() });
    if (L.cote) out.push({ l: "ton " + String(L.cote).toLowerCase().replace(/^ton /, "") });
    if (L.score) out.push({ l: "à " + L.score.replace(/^à /, "") });
    if (L.emotion) out.push({ l: String(L.emotion).toLowerCase() });
    return out.slice(0, 4);
  }

  var API = { TON: TON, FORMAT: FORMAT, REGLES: REGLES, norm: norm, regles: regles, nettoie: nettoie, precis: precis, consignes: consignes, lirePrompt: lirePrompt, redigerPrompt: redigerPrompt, nums: nums, verifie: verifie, parts: parts, compris: compris };
  root.MonteeAceIA = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : this);
