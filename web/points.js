/* Montée : « Le point se joue » (4.191.0, Yann 22/12/2026, maquette jouable validée : « ça c'est bien »).
   Pour chaque situation de coups.js qui a un court (cv = service, sc = scène), et pour CHAQUE réponse, juste ou fausse : la suite du point.
   Pur (testé dans tests/coup-du-jour-point.test.js) ; le dessin est dans app.js (cqvDraw).
   Même court que coups.js : x de 0 (gauche) à 1 (droite) vu de ta place, y de 0 (sa ligne de fond) à 1 (la tienne), filet à 0,5.
   Rappel (théorie des angles) : un droitier en face a son coup droit à GAUCHE de l'écran et son revers à DROITE ; un gaucher, l'inverse.
   P[id].c[réponse] = { p : l'explication, s : les coups [qui, rebond, frappe suivante, type, où va le frappeur], t : le verdict }
     qui : "m" toi, "h" lui ; rebond : [x, y], 0 (volée, pas de rebond) ou "net" ; frappe suivante : où l'autre joue la balle (3e valeur : 1 = balle à sa droite de l'écran, s'il se décale), 0 = le point est fini
     type : srv service, v fort, n normal, h haut, s slice, d amorti, g volée ; où va le frappeur : [x, y], sinon il se replace
   c : d'où tu frappes, si ce n'est pas la position de la scène ; re : [x, y] ou "bis", on rejoue sa frappe avec toi placé là
   z : la zone du service (ext, corps, t) ; pz : le score affiché qui se retourne [avant, gagné, perdu] ; G : la variante si TU es gaucher */
(function (root) {
  "use strict";
  var ACE = "Service gagnant", NET = "Dans le filet", OUT = "Dehors";
  var P = {
    // ---------- Service ----------
    s1: { pz: ["30-40", "Égalité", "Break"], c: [
      { z: "ext", p: "À l'extérieur, sur son revers : il sort du court et tu finis dans le trou.", s: [["m", [.07, .37], [-.13, 0], "srv"], ["h", [.5, .67], [.62, .82], "h"], ["m", [.92, .13], 0, "v"]] },
      { z: "corps", t: "Break pour lui", p: "Sur le corps, il s'écarte d'un pas et joue son coup droit.", s: [["m", [.25, .35], [.2, -.01], "srv"], ["h", [.95, .86], 0, "v"]] },
      { z: "t", t: "Break pour lui", p: "Au T, tu sers sur son coup droit de gaucher. Il n'attendait que ça.", s: [["m", [.43, .31], [.4, -.01], "srv"], ["h", [.05, .88], 0, "v"]] }] },
    s2: { c: [
      { z: "ext", p: "Côté avantage, l'extérieur tombe sur son coup droit de gaucher : il te prend de vitesse.", s: [["m", [.93, .37], [1.07, 0], "srv"], ["h", [.94, .86], 0, "v"]] },
      { z: "corps", p: "Sur le corps, il se décale et joue son coup droit dans le court ouvert.", s: [["m", [.73, .35], [.79, -.01, 1], "srv"], ["h", [.93, .86], 0, "v"]] },
      { z: "t", p: "Au T, sur son revers : il remet court et tu attaques le côté qu'il a laissé.", s: [["m", [.56, .31], [.6, -.01], "srv"], ["h", [.45, .67], [.42, .82], "s"], ["m", [.93, .14], 0, "v"]] }] },
    s3: { pz: ["30-30", "40-30", "30-40"], c: [
      { z: "corps", t: "Double faute", p: "À plat et forte, une 2e balle passe trop près du filet. Tu lui offres une balle de break.", s: [["m", "net", 0, "srv", [.3]]] },
      { z: "t", p: "Le lift passe haut et rebondit haut sur son revers : il remet court, à toi de jouer.", s: [["m", [.42, .33], [.47, -.05], "kick"], ["h", [.55, .68], [.6, .84], "s"], ["m", [.08, .15], 0, "v"]] },
      { z: "ext", p: "Une 2e slicée à l'extérieur arrive sans vitesse sur son coup droit : il attaque.", s: [["m", [.09, .38], [-.04, .02], "slc"], ["h", [.06, .86], 0, "v"]] }] },
    s4: { c: [
      { z: "ext", p: "Il avance, prend la balle tôt en coup droit et joue le long de la ligne.", s: [["m", [.07, .37], [-.04, .06], "srv"], ["h", [.06, .85], 0, "v"]] },
      { z: "corps", p: "Sur le corps, il n'a pas la place d'armer : son retour est court, tu attaques.", s: [["m", [.2, .35], [.16, .03], "srv"], ["h", [.5, .68], [.56, .83], "s"], ["m", [.92, .14], 0, "v"]] },
      { z: "t", p: "Au T, il est déjà dans le court et prend ton service en montée, dans l'angle.", s: [["m", [.44, .31], [.44, .05], "srv"], ["h", [.95, .8], 0, "v"]] }] },
    s5: { hi: [.16, -.12], c: [
      { z: "corps", p: "Long et lifté, c'est la balle qu'il attend derrière sa ligne. Il a tout son temps.", s: [["m", [.24, .29], [.22, -.12], "kick"], ["h", [.5, .84], [.5, 1.02], "h"], ["m", [.5, .12], [.5, -.05], "n"], ["h", [.07, .86], 0, "v"]] },
      { z: "ext", p: "Court et slicé, la balle fuit : il court vers l'avant, hors du court, et tout s'ouvre.", s: [["m", [.05, .42], [-.14, .2], "slc"], ["h", [.5, .68], [.58, .83], "s"], ["m", [.92, .14], 0, "v"]] },
      { z: "t", p: "À plat au T, il a le temps : il est loin, et la balle lui arrive à la bonne hauteur.", s: [["m", [.44, .31], [.42, -.12], "srv"], ["h", [.5, .85], [.5, 1.02], "h"], ["m", [.5, .12], [.5, -.05], "n"], ["h", [.93, .86], 0, "v"]] }] },
    s9: { c: [
      { z: "ext", p: "Le kick lui saute au-dessus de l'épaule : à une main, il ne peut que remettre court.", s: [["m", [.93, .35], [1.08, -.04], "kick"], ["h", [.5, .68], [.44, .83], "s"], ["m", [.07, .14], 0, "v"]] },
      { z: "t", p: "Côté avantage, le T est sur son coup droit : il est bien placé et il frappe.", s: [["m", [.56, .31], [.58, -.01], "srv"], ["h", [.93, .86], 0, "v"]] },
      { z: "corps", p: "Un slice reste bas : son revers à une main aime cette hauteur, et il t'attaque.", s: [["m", [.76, .36], [.82, -.01, 1], "slc"], ["h", [.93, .85], 0, "v"]] }] },
    // ---------- Retour ----------
    r1: { c: [
      { p: "Un pas de plus derrière, tu as le temps : ton retour est profond, son service ne lui a rien rapporté.", s: [["m", [.5, .11], [.5, -.04], "n"], ["h", [.58, .79], [.62, .98], "n"], ["m", [.07, .14], 0, "v"]] },
      { t: OUT, p: "Dans le court, face à une grosse 1re, tu n'as pas le temps de préparer ta frappe.", s: [["m", [1.04, -.07], 0, "v"]] },
      { p: "Un retour court lui donne l'angle : il entre dans le court et finit le long de la ligne.", s: [["m", [.13, .35], [.05, .2], "n"], ["h", [.06, .84], 0, "v"]] }] },
    r2: { pz: ["30-30", "30-40", "40-30"], c: [
      { p: "Bloqué au centre, sa 2e molle devient un échange normal. Et c'est lui qui prend la main.", s: [["m", [.5, .14], [.5, -.02], "n"], ["h", [.93, .86], 0, "v"]] },
      { p: "Ton coup droit part sur son revers : il remet court et le côté libre est grand ouvert.", s: [["m", [.88, .1], [.98, -.04], "v"], ["h", [.5, .67], [.45, .78], "s"], ["m", [.08, .16], 0, "v"]] },
      { p: "Le chip le long de la ligne arrive sur son coup droit : il a le temps de te passer.", s: [["m", [.12, .12], [.1, -.02], "s", [.36, .62]], ["h", [.95, .8], 0, "v"]] }] },
    r3: { c: [
      { p: "Fort au centre, la balle arrive à hauteur de sa volée : il n'a plus qu'à la poser.", s: [["m", 0, [.5, .33], "v"], ["h", [.08, .68], 0, "g"]] },
      { p: "Dans ses pieds, il relève la balle : elle monte, elle est courte, et tu passes.", s: [["m", [.49, .42], [.48, .35], "s"], ["h", [.55, .67], [.6, .82], "h"], ["m", [.95, .17], 0, "v"]] },
      { p: "Lober une 1re balle est très dur : ton lob est trop court et il smashe.", s: [["m", 0, [.5, .28], "h"], ["h", [.1, .74], 0, "v"]] }] },
    r4: { c: [
      { re: "bis", p: "Un pas de plus vers l'extérieur et son slice ne te sort plus : tu joues sur son revers et tu prends la main.", s: [["h", [.06, .66], [-.08, .87], "srv"], ["m", [.12, .11], [.05, -.03], "n"], ["h", [.45, .68], [.42, .83], "s"], ["m", [.93, .14], 0, "v"]] },
      { re: [.25, 1.01], t: ACE, p: "Au milieu de ton carré, son slice de gaucher est déjà hors de portée.", s: [["h", [.05, .66], 0, "srv"]] },
      { re: [.38, 1.01], t: ACE, p: "Vers le T, tu lui laisses tout le côté qu'il préfère.", s: [["h", [.05, .66], 0, "srv"]] }] },
    r5: { pz: ["Balle de break pour toi", "Break", 0], c: [
      { t: OUT, p: "Sur une balle au corps, tu n'as pas l'espace pour viser la ligne. L'occasion est passée.", s: [["m", [1.07, .08], 0, "v"]] },
      { t: "Break pour toi !", p: "Ta balle est profonde, au centre. C'est lui qui doit prendre un risque, et il craque.", s: [["m", [.5, .11], [.5, -.03], "n"], ["h", "net", 0, "v", [.44]]] },
      { t: NET, p: "Croiser fort une balle dans le corps, c'est le coup le plus dur. Tu lui rends l'occasion.", s: [["m", "net", 0, "v", [.42]]] }] },
    r7: { c: [
      { re: [.71, 1], p: "Un pas vers le T et tu es déjà dessus : ton retour part profond sur son revers.", s: [["h", [.53, .67], [.57, .97], "srv"], ["m", [.86, .12], [.92, -.03], "n"], ["h", [.5, .68], [.5, .83], "s"], ["m", [.07, .15], 0, "v"]] },
      { re: [.8, 1], p: "Au milieu, tu arrives en bout de raquette : ton retour est court et il finit.", s: [["h", [.52, .67], [.53, .99], "srv"], ["m", [.5, .37], [.5, .24], "s"], ["h", [.94, .78], 0, "v"]] },
      { re: [.8, 1.1], t: ACE, p: "Plus tu recules, plus la balle s'éloigne vers le centre avant de t'arriver.", s: [["h", [.52, .67], 0, "srv"]] }] },
    r8: { c: [
      { p: "Tu lui donnes son coup droit : même un service moyen lui permet alors d'attaquer.", s: [["m", [.12, .1], [.08, -.03], "n"], ["h", [.94, .82], 0, "v"]] },
      { p: "Profond sur son revers, il ne peut pas attaquer : il remet, et tu construis.", s: [["m", [.86, .09], [.93, -.05], "n"], ["h", [.5, .69], [.52, .85], "h"], ["m", [.08, .15], 0, "v"]] },
      { p: "Le court croisé le fait entrer dans le terrain, sur son coup droit.", s: [["m", [.15, .37], [.1, .25], "n"], ["h", [.06, .84], 0, "v"]] }] },
    // ---------- Fond de court ----------
    f1: { c: [
      { t: OUT, p: "Il la remet encore. Tu forces un peu plus, et c'est toi qui fais la faute.", s: [["m", [.93, .1], [.98, -.06], "v"], ["h", [.5, .84], [.5, 1.02], "h"], ["m", [1.06, .09], 0, "v"]] },
      { p: "Une balle courte et il quitte sa ligne : il remet sans appui, le court est ouvert.", s: [["m", [.18, .37], [.16, .26], "d"], ["h", [.5, .69], [.5, .84], "h"], ["m", [.92, .13], 0, "v"]] },
      { p: "Monter à chaque fois, il s'y habitue : il est loin, il a le temps de te lober.", s: [["m", [.5, .13], [.5, -.08], "n", [.5, .62]], ["h", [.5, .87], 0, "h"]] }] },
    f3: { c: [
      { me: [.5, 1], p: "Resté au fond, tu lui laisses le temps de revenir. L'échange repart, et c'est lui qui l'emporte.", s: [["h", [.42, .85], [.4, 1], "h"], ["m", [.5, .12], [.5, -.03], "n"], ["h", [.94, .86], 0, "v"]] },
      { p: "Tu as suivi ta balle : son passing arrive à une enjambée, et ta volée part dans le court vide.", s: [["h", 0, [.8, .61], "n"], ["m", [.12, .27], 0, "g"]] },
      { me: [.5, .62], p: "Au centre du filet, tu laisses ouvert le long de la ligne. C'est là qu'il passe.", s: [["h", [.96, .78], 0, "v"]] }] },
    f4: { c: [
      { t: NET, p: "Si loin et en retard, un coup gagnant ne passe presque jamais.", s: [["m", "net", 0, "v", [.96]]] },
      { p: "Haute et longue, ta balle le repousse et tu reviens au centre. L'échange est relancé, à toi de le finir.", s: [["m", [.5, .1], [.5, -.09], "h"], ["h", [.55, .8], [.58, .99], "n"], ["m", [.07, .13], 0, "v"]] },
      { p: "De si loin, ton amorti flotte : il arrive dessus et tu es encore hors du court.", s: [["m", [.7, .38], [.68, .3], "d"], ["h", [.1, .74], 0, "v"]] }] },
    f5: { c: [
      { p: "Croisée, ta balle lui ouvre tout le couloir : il te passe le long de la ligne.", s: [["m", [.13, .11], [.08, -.03], "v", [.5, .61]], ["h", [.05, .8], 0, "v"]] },
      { p: "Long de ligne et tu suis ta balle : son passing vient sur toi, ta volée finit.", s: [["m", [.87, .1], [.86, -.02], "v", "bis"], ["h", 0, [.8, .58], "n"], ["m", [.12, .27], 0, "g"]] },
      { p: "Tu rends une balle neutre et tu recules : l'avantage est passé de son côté.", s: [["m", [.5, .14], [.5, -.02], "n", [.6, 1]], ["h", [.06, .86], 0, "v"]] }] },
    f6: { c: [
      { p: "Une deuxième balle haute lui laisse le temps de se replacer. Et cette fois, c'est lui qui attaque.", s: [["m", [.84, .1], [.84, -.02], "h", [.5, 1]], ["h", [.07, .86], 0, "v"]] },
      { p: "Tu attaques son revers et tu montes : son passing manque de force, ta volée finit.", s: [["m", [.89, .1], [.86, -.03], "v", "bis"], ["h", 0, [.76, .58], "n"], ["m", [.1, .27], 0, "g"]] },
      { p: "Il avançait déjà pour sortir du fond : il arrive sur ton amorti et joue dans le trou.", s: [["m", [.6, .38], [.62, .29], "d"], ["h", [.09, .76], 0, "v"]] }] },
    f7: { c: [
      { p: "De gauche à droite, ses grands pas et son allonge lui suffisent. Il frappe à sa hauteur.", s: [["m", [.08, .11], [.03, -.03], "n"], ["h", [.94, .84], 0, "v"]] },
      { p: "Courte et basse, il doit se baisser. Puis longue par-dessus lui : il ne revient pas.", s: [["m", [.64, .37], [.62, .28], "d"], ["h", [.48, .7], [.48, .86], "h"], ["m", [.3, .13], 0, "h"]] },
      { p: "Au centre, il n'a pas à bouger : la balle lui arrive à la hanche, il s'installe.", s: [["m", [.5, .12], [.5, -.02], "n"], ["h", [.07, .86], 0, "v"]] }] },
    f9: { c: [
      { p: "Aussi fort que lui, tu lui rends la vitesse qu'il aime. Il s'en sert mieux que toi.", s: [["m", [.92, .11], [.97, -.03], "v"], ["h", [.06, .86], 0, "v"]] },
      { p: "Une balle lente et basse, au centre : il doit tout créer seul, il force, et c'est dehors.", s: [["m", [.5, .15], [.5, -.01], "s"], ["h", [1.07, .92], 0, "v"]] },
      { p: "Un amorti surprend une fois. S'il n'y a que ça, il est déjà en route.", s: [["m", [.3, .38], [.32, .28], "d"], ["h", [.93, .78], 0, "v"]] }] },
    // ---------- Filet ----------
    n1: { c: [
      { me: [.5, .62], p: "Au centre du filet, son passing le long de la ligne passe à ta gauche.", s: [["h", [.04, .78], 0, "v"]] },
      { me: "bis", p: "Décalé du côté de ta balle, tu couvres son passing le plus court. Ta volée finit.", s: [["h", 0, [.2, .6], "v"], ["m", [.9, .28], 0, "g"]] },
      { me: [.7, .62], p: "Du côté de ton coup droit, tu t'éloignes de ta balle : tout le couloir est à lui.", s: [["h", [.05, .76], 0, "v"]] }] },
    n2: { c: [
      { t: NET, p: "La balle est plus basse que le filet : en la frappant, tu l'envoies dedans.", s: [["m", "net", 0, "g", [.42]]] },
      { p: "Profonde, elle le garde loin : son passing est court, et ta 2e volée finit le point.", s: [["m", [.13, .1], [.07, -.03], "g", [.42, .62]], ["h", 0, [.5, .6], "n"], ["m", [.93, .27], 0, "g"]] },
      { p: "Une volée amortie si basse retombe trop haute : il avance et te passe.", s: [["m", [.35, .4], [.36, .29], "d"], ["h", [.94, .74], 0, "v"]] }] },
    n3: { c: [
      { re: [.5, .72], p: "Un pas et demi plus loin, son lob tombe sur ta raquette : tu smashes.", s: [["h", 0, [.5, .78], "h"], ["m", [.1, .25], 0, "v"]] },
      { re: [.5, 1.02], p: "Au fond, plus rien ne le gêne : il joue tranquillement et c'est lui qui attaque.", s: [["h", [.2, .84], [.16, 1], "n"], ["m", [.5, .13], [.5, -.02], "n"], ["h", [.94, .86], 0, "v"]] },
      { re: [.5, .58], p: "Plus vite, c'est plus près du filet : son lob te passe au-dessus.", s: [["h", [.5, .88], 0, "h"]] }] },
    n5: { c: [
      { p: "Il est déjà loin derrière : ta volée longue lui arrive dessus, et il te lobe.", s: [["m", [.86, .1], [.9, -.09], "g", [.5, .62]], ["h", [.5, .87], 0, "h"]] },
      { p: "Courte, elle rebondit deux fois avant qu'il arrive. Rien à forcer.", s: [["m", [.3, .4], 0, "d"]] },
      { p: "En la laissant rebondir, tu lui rends le temps de revenir. Et c'est lui qui attaque.", c: [.5, .84], s: [["m", [.5, .13], [.5, -.02], "n"], ["h", [.94, .86], 0, "v"]] }] },
    // ---------- Lire le jeu ----------
    l2: { c: [
      { re: [.48, 1], t: ACE, p: "Décalé vers le T, tu lui laisses tout l'extérieur. Il l'a vu avant de servir.", s: [["h", [.95, .66], 0, "srv"]], G: { re: [1.08, 1], p: "Décalé vers le couloir, tu lui laisses tout le T. Il l'a vu avant de servir.", s: [["h", [.53, .67], 0, "srv"]] } },
      { re: "bis", p: "Bien placé, tu remets long au centre, et tu vois où il sert. Le point se construit ensuite.", s: [["h", [.76, .67], [.84, .99], "srv"], ["m", [.5, .11], [.5, -.03], "n"], ["h", [.58, .8], [.62, .98], "n"], ["m", [.07, .14], 0, "v"]] },
      { re: [.78, .86], t: NET, p: "Dans le court, sans connaître son service, tu n'as pas le temps de le lire.", s: [["h", [.7, .7], [.71, .85], "srv"], ["m", "net", 0, "v", [.6]]] }] },
    l3: { c: [
      { p: "Même plus fort, ton revers croisé retombe sur son coup droit : il change de côté et finit.", s: [["m", [.88, .11], [.93, -.03], "v"], ["h", [.95, .85], 0, "v"]] },
      { p: "Long de ligne, il doit jouer son revers en courant : il remet court, tu finis de l'autre côté.", s: [["m", [.1, .11], [.04, -.03], "v"], ["h", [.5, .69], [.48, .84], "s"], ["m", [.93, .14], 0, "v"]] },
      { p: "En tournant autour, tu restes sur son coup droit, et tu laisses tout ton côté droit.", s: [["m", [.88, .11], [.93, -.03], "v"], ["h", [.95, .84], 0, "v"]] }] },
    l4: { c: [
      { p: "Un slice bas arrive à la hauteur que son revers à une main préfère.", s: [["m", [.84, .13], [.9, -.01], "s"], ["h", [.94, .85], 0, "v"]] },
      { p: "Haute, au-dessus de son épaule : il coupe et remet court, tu finis.", s: [["m", [.84, .11], [.9, -.1], "h"], ["h", [.5, .68], [.46, .83], "s"], ["m", [.07, .14], 0, "v"]] },
      { p: "À plat au centre, il tourne autour et joue son coup droit.", s: [["m", [.52, .12], [.5, -.02], "v"], ["h", [.94, .85], 0, "v"]] }] },
    l5: { c: [
      { t: NET, p: "Si loin, il a le temps de tout remettre. Tu frappes encore plus fort, dans le filet.", s: [["m", [.92, .1], [.96, -.11], "v"], ["h", [.5, .84], [.5, 1.02], "h"], ["m", "net", 0, "v", [.5]]] },
      { p: "La balle courte le fait courir : il la remet comme il peut, et tu joues derrière lui.", s: [["m", [.22, .38], [.2, .27], "d"], ["h", [.5, .69], [.52, .84], "h"], ["m", [.92, .13], 0, "v"]] },
      { p: "Long au centre, c'est là qu'il veut être. Il s'installe et choisit son côté.", s: [["m", [.5, .1], [.5, -.12], "n"], ["h", [.07, .85], 0, "v"]] }] }
  };
  // type de coup : [vitesse (longueurs de court par seconde), hauteur avant le rebond, hauteur après]
  var V = { srv: [1.7, 13, 9], kick: [1.25, 22, 22], slc: [1.35, 14, 5], v: [1.75, 11, 9], n: [1.2, 19, 12], h: [0.72, 52, 24], s: [0.95, 11, 5], d: [0.75, 24, 6], g: [1.5, 7, 7] };
  var D = 0.9, H0 = 9; // durée d'un coup de la question ; hauteur de frappe
  function lerp(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
  function dist(a, b) { return Math.hypot((b[0] - a[0]) * 0.5, b[1] - a[1]); }
  // Ta place sur la bissectrice de ses angles de renvoi (H. Cochet), à la profondeur an.ry. Calcul fait aux proportions du court dessiné (208 × 256).
  function bis(an) {
    var n = function (v) { var l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }, c = an.cone, k = function (p) { return [p[0] * 208, p[1] * 256]; };
    var o = k(c[0]), a = k(c[1]), b = k(c[2]), u = n([a[0] - o[0], a[1] - o[1]]), v = n([b[0] - o[0], b[1] - o[1]]), s = n([u[0] + v[0], u[1] + v[1]]), y = (an.ry != null ? an.ry : 0.97) * 256;
    return [(o[0] + s[0] * (y - o[1]) / s[1]) / 208, y / 256];
  }
  // La situation jusqu'au moment de décider : trajets de la balle (b), déplacements (h lui, m toi), instant de la décision (tq), positions figées
  function scene(s) {
    if (!s.sc) { var eg = s.cv.side === "eg", X = P[s.id] || {}, hi = X.hi || [eg ? 0.12 : 0.88, -0.02], mi = [eg ? 0.62 : 0.38, 1.03]; return { b: [], h: [[hi, 0]], m: [[mi, 0]], tq: 0, hi: hi, me: mi, c: [mi[0] + 0.01, 0.98] }; }
    var sc = s.sc, me = sc.me, hp = sc.hi, ball = null, K = sc.k, fz = sc.fz || 0.55, o = { b: [], h: [[hp, 0]], m: [[me, 0]] }, t = 0;
    K.forEach(function (k, i) {
      var last = i === K.length - 1, z = last ? fz : 1, a = ball || (k[0] === "m" ? me : hp), y = k[1][1], ub = 0;
      if (k[0] === "m") ub = y > 0.1 ? 0.76 : 0.8;
      else if (s.th !== "net" && y > 0.62) ub = s.th === "ret" || s.id === "l2" ? (0.68 - a[1]) / (y - a[1]) : y < 0.8 ? 0.86 : 0.77;
      o.b.push({ a: a, z: k[1], t0: t, t1: t + D, te: last ? t + D * fz : t + D, bd: k[4] || 0, H: Math.abs(k[4] || 0) >= 28 ? 46 : 17, h0: H0, h1: H0, ub: ub, w: k[0] });
      // celui qui reçoit vient à peine de réagir : il a fait moins de chemin que la balle
      if (k[2]) { me = lerp(me, k[2], last ? (k[0] === "h" ? fz * 0.75 : fz) : 1); o.m.push([me, t + D * z]); }
      if (k[3]) { hp = lerp(hp, k[3], last ? (k[0] === "m" ? fz * 0.4 : fz) : 1); o.h.push([hp, t + D * z]); }
      ball = k[1]; t += D;
    });
    o.tq = o.b[o.b.length - 1].te; o.hi = hp; o.me = me; o.c = ball; o.lw = K[K.length - 1][0]; return o;
  }
  function height(l, u) {
    if (l.ub && u < l.ub) { var v = u / l.ub; return l.h0 * (1 - v) + 4 * l.H * v * (1 - v); }
    if (l.ub) { var w = (u - l.ub) / (1 - l.ub); return l.h1 * w + 4 * Math.min(12, l.H) * w * (1 - w); }
    return l.h0 * (1 - u) + l.h1 * u + 4 * l.H * u * (1 - u);
  }
  // Où est la balle à l'instant t : [x, y, hauteur], ou null (entre deux points)
  function ball(T, t) {
    for (var i = 0; i < T.b.length; i++) { var l = T.b[i]; if (t < l.t0) return null; if (t <= (l.te || l.t1)) { var u = (t - l.t0) / (l.t1 - l.t0 || 1), p = lerp(l.a, l.z, u); p[0] += 2 * u * (1 - u) * (l.bd || 0) / 208; return [p[0], p[1], height(l, u)]; } }
    return null;
  }
  // Où est un joueur à l'instant t (il démarre et s'arrête en douceur)
  function at(K, t) {
    if (t <= K[0][1]) return K[0][0];
    for (var i = 1; i < K.length; i++) if (t < K[i][1]) { var u = (t - K[i - 1][1]) / (K[i][1] - K[i - 1][1] || 1); return lerp(K[i - 1][0], K[i][0], u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)); }
    return K[K.length - 1][0];
  }
  function has(id) { return !!P[id]; }
  // Le point entier, de la question à la fin, si tu réponds i (gau : tu es gaucher). Même axe de temps que scene : la réponse part de tq.
  function play(s, i, gau) {
    var X = P[s.id]; if (!X) return null; var C = X.c[i]; if (gau && C.G) C = Object.assign({}, C, C.G);
    var S = scene(s), sc = s.sc || {}, an = sc.an || {}, lefty = s.tg.indexOf("G") >= 0, ok = i === s.ok, mc = (sc.mc || [])[i] || {};
    var T = { b: S.b.slice(), h: S.h.concat([[S.hi, S.tq]]), m: S.m.concat([[S.me, S.tq]]), hits: [], tq: S.tq, ok: ok, t: C.t || (ok ? "Point gagné !" : "Point perdu"), p: C.p, pz: X.pz ? [X.pz[0], X.pz[ok ? 1 : 2]] : null, hold: null, srv: !s.sc, tl: "" };
    var pos = { h: S.hi, m: S.me }, K = { h: T.h, m: T.m }, t = S.tq, c, where = function (p) { return p === "bis" ? bis(an) : p; }, st = C.s;
    var mv = function (w, p, q) { var L = K[w], z = L[L.length - 1]; if (q < z[1] + 0.02) q = z[1] + 0.02; L.push([p, q]); pos[w] = p; };
    var body = function (w, z) { var d = z[0] - pos[w][0], f = z[2] ? z[2] : Math.abs(d) < 0.05 ? (w === "h" ? (lefty ? 1 : -1) : gau ? -1 : 1) : d > 0 ? 1 : -1; return { p: [z[0] - f * 0.07, z[1] + (w === "m" ? 0.035 : -0.02)], f: f }; };
    if (!s.sc) { c = S.c; t += 0.6; }
    else if (C.re) { // on rejoue sa frappe, avec toi à la place choisie
      mv("h", sc.hi, t + 0.6); mv("m", where(C.re), t + 0.8); t += 1.15; c = [sc.hi[0] + (lefty ? 0.05 : -0.05), sc.hi[1] + 0.02]; T.wait = [S.tq + 0.55, t, c];
    } else {
      c = S.lw === "h" ? C.c || (mc.sh || [])[0] || S.c : S.c; var l0 = S.b[S.b.length - 1], fr = ball(S, S.tq - 1e-6), uz = (l0.te - l0.t0) / D, dt = Math.max((1 - uz) * D, 0.36);
      T.b.push({ a: [fr[0], fr[1]], z: c, t0: S.tq, t1: S.tq + dt, H: (l0.ub ? 0.5 : 0.25) * l0.H * (1 - uz), h0: fr[2], h1: H0, ub: l0.ub > uz ? (l0.ub - uz) / (1 - uz) : 0, w: l0.w }); t += dt;
      if (C.me) mv("m", where(C.me), t);
    }
    st.forEach(function (k, j) {
      var w = k[0], o = w === "m" ? "h" : "m", v = V[k[3]], b = k[1], z = k[2], B = body(w, c), q;
      if (j || !C.re) mv(w, j || s.sc ? B.p : pos[w], t);
      if (ok && an.cone && w === "h" && !T.hold) { q = 1.5; T.hold = [t, t + q]; T.tl = an.tl || ""; mv("m", bis(an), t + 0.35); T.b.push({ a: c, z: c, t0: t, t1: t + q, H: 0, h0: H0, h1: H0, w: w }); t += q; mv(w, pos[w], t); }
      if (!T.tl && ok && C.re && an.tl) T.tl = an.tl;
      mv(o, pos[o], t); mv(w, pos[w], t + 0.1); T.hits.push({ w: w, t: t, c: c, f: j || s.sc ? B.f : 1 });
      var e, tc, leg = function (a, y, dur, H, h0, h1) { T.b.push({ a: a, z: y, t0: t, t1: t + dur, H: H, h0: h0, h1: h1, w: w }); t += dur; };
      var h0 = k[3] === "srv" || k[3] === "kick" || k[3] === "slc" ? 26 : H0;
      if (b === "net") { e = [k[4][0], w === "m" ? 0.512 : 0.488]; leg(c, e, dist(c, e) / v[0], 4, h0, 5); T.im = e; T.end = t; leg(e, [e[0], e[1] + (w === "m" ? 0.03 : -0.03)], 0.3, 2, 5, 0); return; }
      if (b) leg(c, b, dist(c, b) / v[0], v[1], h0, 0);
      if (!z) { // fin du point : la balle continue, l'autre court après
        T.im = b; T.end = t + 0.1; var r = k[3] === "d" ? 0.35 : k[3] === "h" ? 0.45 : 0.55, x = [b[0] + (b[0] - c[0]) * r, b[1] + (b[1] - c[1]) * r];
        mv(o, lerp(pos[o], [lerp(b, x, 0.6)[0], pos[o][1]], 0.5), t + 0.35); leg(b, x, dist(b, x) / (v[0] * 0.75), v[2], 0, 4); return;
      }
      if (b) leg(b, z, dist(b, z) / (v[0] * 0.72), v[2], 0, H0); else leg(c, z, dist(c, z) / v[0], v[1], h0, k[3] === "h" ? 30 : 12);
      // le frappeur se replace pendant que la balle vole
      var rec = k[4] ? where(k[4]) : w === "m" ? (pos.m[1] < 0.75 ? [0.5, 0.62] : [0.5, 1.02]) : [0.5, -0.03], tb = T.hits[T.hits.length - 1].t; mv(w, lerp(pos[w], rec, k[4] ? 1 : Math.min(1, (t - tb) / 1.1)), t - 0.02);
      c = z;
    });
    T.z = C.z; T.dur = T.end + 1.35; return T;
  }
  root.POINTS = { P: P, has: has, scene: scene, play: play, ball: ball, at: at, bis: bis };
})(typeof window !== "undefined" ? window : globalThis);
