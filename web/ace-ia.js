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

  // ===== 4.179.0 (Yann, 17/12 : « Droit » donnait « fais un coup droit qui part à la faute ») : les questions sur un COUP, sans IA.
  // Un mot seul ou une plainte vague (« Droit », « mon revers est nul ») : Ace demande ce qui se passe (choix). Coup + problème :
  // la consigne de coach qui va avec, écrite ici mot pour mot (fondamentaux du simple, théorie des angles). Aucun chiffre du joueur inventé.
  var COUPS = [
    { id: "retour", l: "ton retour", m: "Mon retour", k: /\bretours?\b/, non: /(depuis (mon|ma|le) retour|retour (de blessure|a la competition|au tennis|de pause|apres|sur les courts|au classement|en forme))/ },
    { id: "srv", l: "ton service", m: "Mon service", k: /\b(services?|servir|double faute|doubles fautes|1re balle|2e balle|premiere balle|deuxieme balle|mise en jeu)\b/ },
    { id: "cd", l: "ton coup droit", m: "Mon coup droit", k: /\bcoups? droits?\b/, seul: /\bdroit\b/ },
    { id: "revers", l: "ton revers", m: "Mon revers", k: /\brevers\b/ },
    { id: "volee", l: "ta volée", m: "Ma volée", k: /\bvolees?\b/ },
    { id: "smash", l: "ton smash", m: "Mon smash", k: /\bsmash(s|es)?\b/ }
  ];
  var PBS = [
    ["double", /\b(double faute|doubles fautes|doubles? fautes?)\b/],
    ["pression", /\b(30-30|30 30|40-30|30-40|egalite|balles? de break|break|breake|perds mon service|perdre mon service|jeu de service|pression|points? (importants?|cles?|chauds?)|moments? (importants?|cles?|chauds?)|balles? de (break|set|match)|serre|tremble|crispe|lache|craque|stress\w*|petit bras|peur)\b/],
    ["train", /\b(travaill\w*|entrainement|exercices?|ameliorer|progresser|bosser|corriger|muscler)\b/],
    ["filet", /\b(filet|trop bas)\b/],
    ["dehors", /\b(dehors|out|sort|sortent|trop long|long|large|deborde|rate|rates|loupe|loupes)\b/]
  ];
  var VAGUE = /\b(nul|nulle|pourri|naze|faible|bof|galere|probleme|problemes|marche pas|mauvais|catastrophe|aide|souci|soucis|faute|fautes)\b/;
  var COUP_MOTS = /^(mon|ma|mes|le|la|les|un|une|et|en|du|de|des|sur|au|a|ace|alors|bon|bah|euh|hmm|coup|coups|parle|moi|dis|stp|svp|question|aide)$/;
  // c = constat, a = action, t = la tête (même découpe que les réponses d'Ace)
  var COUP_TXT = {
    cd: {
      dehors: ["Un coup droit qui sort, c'est souvent une balle frappée trop à plat ou prise en retard : le tamis s'ouvre et la balle file.", "Brosse la balle de bas en haut et finis ton geste au-dessus de l'épaule opposée. Vise croisé, 1 mètre à l'intérieur des lignes : la diagonale est la zone la plus longue du court.", "Sur un point important : plus haut au-dessus du filet, pas plus fort."],
      filet: ["Un coup droit dans le filet, c'est souvent une balle prise trop bas ou trop tard, sans plier les jambes.", "Plie les jambes pour frapper devant toi, à hauteur de hanche, et vise 1 mètre au-dessus du filet. Joue croisé : le filet est plus bas au centre qu'aux poteaux.", "Une balle longue oblige l'autre à jouer ; une balle dans le filet lui donne le point."],
      pression: ["Un coup droit qui tient à l'entraînement et lâche sur les points chauds, c'est le bras qui se raccourcit sous la tension.", "Sur les points importants : croisé, haut au-dessus du filet, aux trois quarts de ta puissance, et finis ton geste en entier.", "Expire au moment de la frappe : un bras relâché ne se raccourcit pas."],
      train: ["Le coup droit se règle d'abord par la régularité, la puissance vient après.", "À l'entraînement : 50 coups droits croisés aux trois quarts de ta puissance en comptant tes fautes, puis 20 en changeant de direction sur la balle courte (long de ligne).", "Compte tes balles d'affilée : c'est ton chiffre à battre à la séance suivante."]
    },
    revers: {
      dehors: ["Un revers qui sort, c'est souvent l'épaule qui s'ouvre trop tôt : la balle part sur le côté ou trop long.", "Garde l'épaule tournée jusqu'à l'impact et vise croisé, 1 mètre à l'intérieur des lignes. Sur une balle difficile, le slice croisé long te donne de la marge.", "Sur un point important : ton revers croisé haut, ou le slice. Le coup sûr d'abord."],
      filet: ["Un revers dans le filet, c'est souvent une préparation tardive : la balle te surprend et tu la frappes à côté de toi au lieu de devant.", "Tourne les épaules dès que la balle part vers ton revers, frappe devant toi et vise 1 mètre au-dessus du filet.", "Une balle de plus, haute et longue : c'est à lui de faire le point."],
      pression: ["Un revers qui lâche sur les points chauds, c'est souvent qu'on veut le forcer au moment où il faut le jouer simple.", "Sur les points importants : slice croisé long, ou revers croisé haut au-dessus du filet. Tu attaques en revers seulement sur une balle courte.", "Expire à la frappe et joue la zone, pas le coup gagnant."],
      train: ["Un revers se construit par la préparation : les épaules tournées tôt.", "À l'entraînement : 50 revers croisés en visant 2 mètres au-dessus du filet et la profondeur, puis 20 slices croisés longs.", "Compte tes revers d'affilée sans faute : c'est ton chiffre à battre."]
    },
    srv: {
      double: ["Les doubles fautes viennent presque toujours d'une 2e balle jouée comme une 1re, sans assez d'effet.", "Sur la 2e balle : de l'effet (lift ou slice), de la marge au-dessus du filet, et vise le centre du carré. Décide ta zone avant de lancer la balle.", "Même routine sur la 2e que sur la 1re : même nombre de rebonds, même respiration."],
      filet: ["Un service dans le filet, c'est souvent un lancer trop bas ou trop devant, et une frappe sans extension.", "Lance la balle un peu plus haut, devant ton épaule, et frappe bras tendu, en extension complète. Vise plus haut au-dessus du filet.", "Décide ta zone avant de lancer la balle, puis ne pense plus qu'à ton lancer."],
      dehors: ["Un service qui sort long, c'est souvent un lancer trop en arrière ou une frappe trop à plat.", "Lance un peu plus devant toi et donne de l'effet : la balle redescend dans le carré. Sur la 1re, joue à 80 % de ta vitesse.", "Décide ta zone avant de lancer la balle, puis ne pense plus qu'à ton lancer."],
      pression: ["Sous pression, le service est le seul coup que tu joues sans adversaire : c'est ta routine qui le tient.", "1re balle à 80 % de ta vitesse, au corps ou au T. Sur la 2e : de l'effet et de la marge, au centre.", "Toujours la même routine : même nombre de rebonds, une expiration, ta zone, puis tu sers."],
      train: ["Le service se travaille seul, avec un panier de balles.", "Sers 20 deuxièmes balles en annonçant un score chaud (30-40, égalité) : de l'effet, de la marge, au centre. Compte celles qui passent.", "La même routine à l'entraînement qu'en match : c'est elle qui te suivra sous pression."]
    },
    retour: {
      dehors: ["Un retour raté, c'est souvent une préparation trop ample : la balle arrive plus vite que ton geste.", "Petit sursaut au moment où il frappe, préparation courte, et bloque la balle long au centre. Sur sa 2e balle, avance d'un pas.", "Un retour long au centre, c'est déjà un point joué : c'est à lui de faire le reste."],
      filet: ["Un retour dans le filet, c'est souvent un geste trop ample ou une balle prise trop tard.", "Petit sursaut au moment où il frappe, préparation courte, frappe devant toi, et vise haut et long au centre. Sur sa 1re balle, recule d'un pas.", "Un retour long au centre, c'est déjà un point joué : c'est à lui de faire le reste."],
      pression: ["Sur une balle de break, on veut souvent le retour gagnant : c'est là qu'on rate.", "Sur les points importants : mets en jeu, long au centre. Sur sa 2e balle, avance d'un pas et attaque.", "Le serveur a la pression aussi : un retour dans le court, et c'est lui qui doit trouver la solution."],
      train: ["Le retour se travaille à deux, en réduisant le temps de réaction.", "Ton partenaire sert depuis la ligne de service, tu bloques long au centre : 30 retours. Puis il recule derrière la ligne de fond et tu allonges un peu ton geste.", "Compte les retours qui passent la ligne de service adverse : c'est ton chiffre à battre."]
    },
    volee: {
      filet: ["Une volée dans le filet, c'est souvent une balle basse prise sans plier les jambes.", "Descends avec les jambes, pas avec la raquette : tamis un peu ouvert, geste court, poignet ferme, et la balle devant toi.", "Au filet, tu bloques, tu ne frappes pas."],
      dehors: ["Une volée qui sort, c'est souvent un geste trop ample, comme un coup de fond de court.", "Pas d'élan : bloque la balle devant toi, geste court, et vise profond au centre ou dans l'angle ouvert.", "Au filet, tu bloques, tu ne frappes pas."],
      pression: ["Au filet sur un point important, on veut souvent l'angle parfait.", "Joue la volée profonde au centre : tu lui enlèves l'angle de passing et tu gardes le filet pour la suivante.", "Une volée de plus, pas la volée gagnante."],
      train: ["La volée se gagne à l'entraînement, à deux.", "10 minutes à chaque séance : volées basses puis hautes en mini-tennis, puis du milieu du court en visant la profondeur.", "Geste court, jambes qui travaillent : compte tes volées d'affilée."]
    },
    smash: {
      dehors: ["Un smash raté, c'est presque toujours une mauvaise place sous la balle.", "Recule en pas chassés, de profil, la main libre pointée vers la balle, et frappe devant toi, bras tendu. Sur un lob très haut, laisse rebondir.", "Un smash placé suffit : vise un côté, aux trois quarts de ta puissance."],
      filet: ["Un smash dans le filet, c'est souvent une balle laissée trop descendre ou frappée derrière la tête.", "Place-toi plus tôt, de profil, la main libre vers la balle, et frappe au plus haut, devant toi.", "Un smash placé suffit : vise un côté, aux trois quarts de ta puissance."],
      pression: ["Sur une balle de set, le smash qui se rate, c'est souvent le smash qu'on veut trop fort.", "Smash placé, pas smash fort : vise un côté, aux trois quarts de ta puissance, et reste au filet après.", "Le point est déjà à toi : il suffit de le poser."],
      train: ["Le smash se règle avec le placement sous la balle.", "En fin de séance : 20 smashs sur des lobs faciles, en reculant en pas chassés, puis en revenant au filet après chacun.", "Compte ceux que tu places du côté choisi."]
    }
  };
  // Les choix de relance (ce qui coince), dans les mots du joueur ; chacun repasse par coupLu et tombe sur sa consigne
  var COUP_CH = {
    cd: [["Il part dehors", "part dehors"], ["Il finit dans le filet", "finit dans le filet"], ["Il lâche sous la pression", "lâche sous la pression"], ["Je veux le travailler", "je le travaille comment à l'entraînement ?"]],
    revers: [["Il part dehors", "part dehors"], ["Il finit dans le filet", "finit dans le filet"], ["Il lâche sous la pression", "lâche sous la pression"], ["Je veux le travailler", "je le travaille comment à l'entraînement ?"]],
    srv: [["Je fais des doubles fautes", "je fais des doubles fautes"], ["Ma 1re balle va dans le filet", "ma 1re balle va dans le filet"], ["Il lâche sous la pression", "il lâche sous la pression"], ["Je veux le travailler", "je le travaille comment à l'entraînement ?"]],
    retour: [["Je le rate souvent", "je le rate souvent"], ["Il finit dans le filet", "il finit dans le filet"], ["Il lâche sur les points importants", "il lâche sur les points importants"], ["Je veux le travailler", "je le travaille comment à l'entraînement ?"]],
    volee: [["Elle finit dans le filet", "elle finit dans le filet"], ["Elle sort", "elle sort"], ["Elle lâche sous la pression", "elle lâche sous la pression"], ["Je veux la travailler", "je la travaille comment à l'entraînement ?"]],
    smash: [["Je le rate souvent", "je le rate souvent"], ["Il finit dans le filet", "il finit dans le filet"], ["Il lâche sur une balle de set", "il lâche sur une balle de set"], ["Je veux le travailler", "je le travaille comment à l'entraînement ?"]]
  };
  // Ce que la phrase dit d'un coup : { id, l, pb } ; pb null = relance (mot seul ou plainte vague) ; null = pas une question de coup
  function coupLu(text) {
    var n = norm(text), mots = n.trim().split(" ").filter(function (w) { return w && !COUP_MOTS.test(w); });
    var court = mots.length <= 2, C = null;
    COUPS.some(function (x) { if ((x.k.test(n) || (x.seul && court && x.seul.test(n))) && !(x.non && x.non.test(n))) { C = x; return true; } return false; });
    if (!C) return null;
    var pb = null; PBS.some(function (p) { if (p[1].test(n) && (p[0] !== "double" || C.id === "srv")) { pb = p[0]; return true; } return false; });
    if (pb === "double" && C.id !== "srv") pb = null;
    if (!pb && !court && !VAGUE.test(n)) return null;
    if (pb && !COUP_TXT[C.id][pb]) pb = "dehors";
    return { id: C.id, l: C.l, m: C.m, pb: pb };
  }
  function coupRep(o) { var t = o && o.pb && COUP_TXT[o.id] && COUP_TXT[o.id][o.pb]; return t ? { c: t[0], a: t[1], t: t[2] } : null; }
  function coupChoix(o) { return (COUP_CH[o.id] || []).map(function (x) { return { l: x[0], q: o.m + " : " + x[1] }; }); }

  var API = { TON: TON, FORMAT: FORMAT, REGLES: REGLES, norm: norm, regles: regles, nettoie: nettoie, precis: precis, consignes: consignes, lirePrompt: lirePrompt, redigerPrompt: redigerPrompt, nums: nums, verifie: verifie, parts: parts, compris: compris, COUPS: COUPS, COUP_TXT: COUP_TXT, coupLu: coupLu, coupRep: coupRep, coupChoix: coupChoix };
  root.MonteeAceIA = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : this);
