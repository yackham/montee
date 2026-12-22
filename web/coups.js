/* Montée — « Le coup du jour » (4.99, Yann 4/12/2026 : maquettes validées).
   Une situation de match en 30 secondes, tirée de ton prochain adversaire, de ton jeu ou de la saison.
   Données et choix du jour : purs (testés dans tests/coup-du-jour.test.js). L'affichage est dans app.js.
   Vu côté droitier. Court : x de 0 (gauche) à 1 (droite) vu de ta place ; y de 0 (sa ligne de fond) à 1 (la tienne), filet à 0,5.
   cv.t = "srv" : zones du carré de service où tu sers (côté égalité « eg » ou avantage « av »), la bonne zone = cv.ok ;
   cv.t = "pt"  : positions (me, him) et la trajectoire de la bonne réponse (a = [départ, arrivée]), légende facultative (l).
   4.153.0 : cv.t = "pt" remplacé par sc, le point animé (voir app.js cqvSvg). Théorie des angles (H. Cochet, 1933 ; vérifiée sur 5 679 frappes Hawk-Eye,
   Scientific Reports 2024) : on se place sur la bissectrice des angles de renvoi possibles, tracés depuis l'endroit où IL frappe.
   4.155.1 : un mini-terrain (sc.mc) peut porter G, ses positions si TU es gaucher (ta main lue sur ta fiche). Ex. l2 « tout prendre en coup droit » :
   droitier côté égalité = décalé vers le T (côté revers), son service extérieur passe ; gaucher = décalé vers le couloir, son service au T passe.
   tg : déclencheurs. G = gaucher, bh1 = revers à une main, style de jeu (filet, defense, contre, fond, service),
   clés des notes (srv+, srv-, lob, mur, frp, grd, men, tri, ret, hgt, slc) ; w:… = ton point à protéger ; terre, dur, salle. */
(function (root) {
  "use strict";
  var TH = [
    ["srv", "Service"], ["ret", "Retour"], ["fdc", "Fond de court"], ["net", "Filet"],
    ["pts", "Points clés"], ["men", "Mental"], ["cnd", "Conditions"], ["lec", "Lire le jeu"]
  ];
  var L = [
    // ---------- Service ----------
    { id: "s1", th: "srv", tg: ["G", "ch:srvkey"], ctx: ["30-40", "Côté égalité", "Il est gaucher"], q: "Balle de break contre toi. Où mets-tu ta 1re balle ?", ch: ["Extérieur", "Sur le corps", "Au T"], ok: 0,
      rule: "Contre un gaucher, côté égalité : à l'extérieur. Côté avantage : au T. Toujours sur son revers.",
      why: "Un gaucher a son revers à l'opposé d'un droitier. Côté égalité, l'extérieur l'envoie hors du court, sur ce revers.", b: "2e balle liftée, sur le revers, avec de la marge.",
      cv: { t: "srv", side: "eg", ok: "ext", lab: "son revers" } },
    { id: "s2", th: "srv", tg: ["G"], ctx: ["Côté avantage", "Il est gaucher"], q: "Il retourne bien. Où sers-tu ta 1re ?", ch: ["Extérieur", "Sur le corps", "Au T"], ok: 2,
      rule: "Contre un gaucher, côté avantage : au T, sur son revers.",
      why: "Côté avantage, l'extérieur tombe sur son coup droit de gaucher. Au T, tu restes sur son revers et tu fermes son angle.", b: "Sur le corps si ta 1re ne passe pas : il n'a pas le temps d'armer.",
      cv: { t: "srv", side: "av", ok: "t", lab: "son revers" } },
    { id: "s3", th: "srv", tg: ["ch:2e"], ctx: ["5-5", "30-30", "2e balle"], q: "Ta 1re est faute. Tu joues ta 2e comment ?", ch: ["Plate et forte", "Liftée sur le revers", "Slicée extérieur"], ok: 1,
      rule: "2e balle sous pression : lift, marge, sur son côté faible.",
      why: "Une double faute à 30-30 offre une balle de break. Le lift passe haut au-dessus du filet et redescend dans le carré.",
      cv: { t: "srv", side: "eg", ok: "corps", lab: "liftée, haute" } },
    { id: "s4", th: "srv", tg: ["frp", "ret", "fond"], ctx: ["Il retourne tôt"], q: "Il avance et frappe ses retours en montée. Où sers-tu ?", ch: ["Extérieur", "Sur le corps", "Au T"], ok: 1,
      rule: "Contre un retourneur agressif, sers sur le corps.",
      why: "Sur le corps, il n'a ni la place d'armer ni l'angle pour ouvrir le court.", cv: { t: "srv", side: "eg", ok: "corps", lab: "dans le corps" } },
    { id: "s5", th: "srv", tg: ["mur", "defense"], ctx: ["Il recule pour retourner"], q: "Il retourne 3 m derrière sa ligne. Quel service ?", ch: ["Long et lifté", "Court et slicé dehors", "Plat au T"], ok: 1,
      rule: "S'il recule, sers court et dehors : il doit courir vers l'avant.",
      why: "Ton slice court l'oblige à avancer en biais : tu le sors du court et tout le terrain s'ouvre.", cv: { t: "srv", side: "eg", ok: "ext", lab: "court, slicé" } },
    { id: "s6", th: "srv", tg: ["w:service"], ctx: ["3 jeux sans 1re"], q: "Ta 1re balle ne passe plus. Tu fais quoi ?", ch: ["Je tape plus fort", "Je garde la vitesse", "75 % et plus de lift"], ok: 2,
      rule: "1re en panne : 75 % de vitesse, plus de lift, 70 % de réussite.",
      why: "Une 1re qui passe vaut mieux qu'une 2e attaquée. Tu retrouves ton geste, puis la vitesse revient.", cv: null },
    { id: "s7", th: "srv", tg: [], ctx: ["Vent dans le dos"], q: "Le vent pousse dans ton dos au service. Tu changes quoi ?", ch: ["Plus fort", "Plus de lift", "Plus à plat"], ok: 1,
      rule: "Vent dans le dos : plus d'effet, la balle va plus loin.", why: "Le lift fait plonger la balle et la ramène dans le carré malgré le vent.", cv: null },
    { id: "s8", th: "srv", tg: ["ch:srvkey"], ctx: ["30-40", "Tes chiffres"], q: "Balle de break contre toi. Ce set, tu gagnes 70 % des points quand ta 1re va sur son revers, 45 % sur son coup droit. Ta 1re ?", ch: ["Sur son coup droit, pour surprendre", "Sur son revers, à 80 % de vitesse", "Ta plus rapide, au T"], ok: 1, rule: "Sur les points chauds, sers là où tu gagnes le plus souvent, à une vitesse que tu passes.", why: "Le point clé n'est pas le moment de tester. Tes chiffres te disent où il souffre.", cv: null },
    { id: "s9", th: "srv", tg: ["bh1"], ctx: ["Côté avantage", "Revers à une main"], q: "Il a un revers à une main. Quel service côté avantage ?", ch: ["Lifté extérieur", "Plat au T", "Slicé sur le corps"], ok: 0,
      rule: "Contre un revers à une main, kick extérieur : la balle lui saute au-dessus de l'épaule.",
      why: "Côté avantage, l'extérieur tombe sur son revers ; le lift le fait monter haut, là où un revers à une main n'a plus de force.", cv: { t: "srv", side: "av", ok: "ext", lab: "kick, haut" } },
    // ---------- Retour ----------
    { id: "r1", th: "ret", tg: ["srv+", "service"], ctx: ["Grosse 1re balle", "Côté égalité"], q: "Sa 1re balle part fort et te bouscule depuis le début. Tu retournes comment ?", ch: ["Recul d'un pas, geste court, au centre", "Je reste dans le court et je frappe", "Retour croisé court, pour l'angle"], ok: 0, rule: "Contre une grosse 1re : un pas en arrière, geste court, retour profond au centre. Le centre lui enlève ses angles pour la balle d'après.", why: "Remettre la balle au milieu, profond, neutralise son service : le point redevient un échange.",
      sc: { me: [0.82, 1], hi: [0.4, -0.03], k: [["h", [0.8, 1.06], [0.8, 1.06], [0.42, 0], -10]], fz: 0.5, lab: [["sa 1re, à pleine vitesse", 0.7, 0.3, "end", 0.2, 1]], an: { sh: [[0.8, 1.06], [0.5, 0.07], 10], shl: "bloqué, profond au centre" }, mc: [{ me: [0.8, 1.08], sh: [[0.8, 1.08], [0.5, 0.08], 10] }, { me: [0.8, 0.92], sh: [[0.8, 0.92], [0.95, 0.08], 0] }, { me: [0.8, 1], sh: [[0.8, 1], [0.06, 0.36], 10] }] } },
    { id: "r2", th: "ret", tg: ["srv-", "ch:ret"], ctx: ["30-30", "Sa 2e balle", "Côté avantage"], q: "30-30. Sa 2e balle arrive lente et courte, sur ton revers. Tu fais quoi ?", ch: ["Revers bloqué au centre", "Coup droit décalé, sur son revers", "Chip long de ligne et filet"], ok: 1, rule: "Sur une 2e lente, décale-toi et attaque en coup droit sur son côté faible. C'est le point qui fait la différence à 30-30.", why: "Il voit ta position : ça ajoute de la pression, et tu prends la balle plus haut.",
      sc: { me: [0.22, 1], hi: [0.6, -0.03], k: [["h", [0.2, 0.78], [0.14, 0.8], [0.6, 0], 10]], fz: 0.5, lab: [["sa 2e, lente", 0.36, 0.34, "middle", 0.2, 1]], an: { sh: [[0.14, 0.8], [0.86, 0.08], -10], shl: "coup droit décalé : son revers" }, mc: [{ me: [0.22, 0.8], sh: [[0.22, 0.8], [0.5, 0.1], 0] }, { me: [0.13, 0.8], run: [0.22, 1], sh: [[0.13, 0.8], [0.86, 0.08], -10] }, { me: [0.22, 0.8], sh: [[0.22, 0.8], [0.12, 0.08], 0] }] } },
    { id: "r3", th: "ret", tg: ["filet", "net+"], ctx: ["Il fait service-volée"], q: "Il monte derrière son service. Ton retour ?", ch: ["Fort au centre", "Bas, dans les pieds", "Un lob"], ok: 1, rule: "Contre un serveur-volleyeur, retour bas dans les pieds.", why: "Il doit volleyer vers le haut : sa volée est faible, tu passes au coup suivant.",
      sc: { me: [0.82, 1], hi: [0.4, -0.03], k: [["h", [0.8, 1], [0.8, 1], [0.46, 0.34], -10]], fz: 0.55, lab: [["il suit au filet", 0.47, 0.2, "middle", 0.3, 1]], an: { sh: [[0.8, 1], [0.48, 0.38], 10], shl: "bas, dans ses pieds" }, mc: [{ sh: [[0.8, 1], [0.5, 0.3], 0] }, { sh: [[0.8, 1], [0.48, 0.38], 10] }, { sh: [[0.8, 1], [0.5, 0.02], -30] }] } },
    { id: "r4", th: "ret", tg: ["G"], ctx: ["Côté avantage", "Il est gaucher"], q: "Il est gaucher. Côté avantage, son slice extérieur te sort du court sur ton revers. Tu te places où ?", ch: ["Un pas vers l'extérieur", "Au milieu de ton demi-court", "Un pas vers le T"], ok: 0, rule: "Place-toi sur la bissectrice de ses deux services, le T et l'extérieur. Contre le slice d'un gaucher côté avantage, elle est un pas plus à l'extérieur.", why: "Théorie des angles : la bonne place est au milieu de ses deux services possibles, pas au milieu de ton carré. Son slice ouvre l'angle extérieur, donc la bissectrice se décale vers lui.",
      sc: { me: [0.22, 1], hi: [0.6, -0.03], k: [["h", [-0.08, 0.86], [-0.05, 0.86], [0.6, 0], -20]], fz: 0.45, lab: [["son slice extérieur", 0.06, 0.6, "start", 0.3, 1]], an: { cone: [[0.6, -0.03], [0.5, 0.73], [-0.06, 0.8], 0.8], ry: 1, tl: "toi, sur la bissectrice", cl: [["son T", 0.62, 0.66, "middle"], ["son extérieur", -0.04, 0.6, "start"]] }, mc: [{ bis: 1, run: [0.22, 1] }, { me: [0.25, 1] }, { me: [0.38, 1], run: [0.22, 1] }] } },
    { id: "r5", th: "ret", tg: ["ch:ret"], ctx: ["Balle de break pour toi", "Sa 1re au corps"], q: "Balle de break. Sa 1re arrive vite, sur le corps. Ton retour ?", ch: ["Long de ligne, pour finir", "Bloqué, profond au centre", "Croisé fort, dans l'angle"], ok: 1, rule: "Sur balle de break, le retour doit rentrer : bloqué, profond, au centre. C'est lui qui a la pression.", why: "C'est à lui de prendre un risque. Un retour dans le court, et c'est lui qui a la pression.",
      sc: { me: [0.78, 1], hi: [0.4, -0.03], k: [["h", [0.72, 0.98], [0.74, 1], [0.42, 0], -6]], fz: 0.5, lab: [["au corps", 0.66, 0.3, "middle", 0.2, 1]], an: { sh: [[0.74, 1], [0.5, 0.07], 8], shl: "profond, au centre" }, mc: [{ sh: [[0.74, 1], [0.95, 0.07], 0] }, { sh: [[0.74, 1], [0.5, 0.07], 8] }, { sh: [[0.74, 1], [0.04, 0.3], 10] }] } },
    { id: "r6", th: "ret", tg: ["w:revers", "hgt"], ctx: ["Kick sur ton revers"], q: "Son service lifté saute haut sur ton revers. Tu fais quoi ?", ch: ["Je recule", "J'avance et je la prends tôt", "Je coupe tard"], ok: 1,
      rule: "Contre le kick, avance et prends la balle en montée.", why: "Plus tu attends, plus elle monte au-dessus de ton épaule. Prise tôt, elle est à hauteur de hanche.", cv: null },
    { id: "r7", th: "ret", tg: [], ctx: ["Il sert toujours au T"], q: "Côté égalité, il sert au T 8 fois sur 10. Tu te places où ?", ch: ["Un pas vers le T", "Au milieu", "Je recule"], ok: 0, rule: "Quand il a une habitude, triche d'un pas vers elle.", why: "Il devra changer de zone, souvent sur un service moins sûr. C'est toi qui décides.",
      sc: { me: [0.8, 1], hi: [0.4, -0.03], k: [["h", [0.58, 0.96], [0.6, 0.98], [0.42, 0], 0]], fz: 0.5, lab: [["au T, encore", 0.53, 0.32, "middle", 0.2, 1]], an: { run: [0.71, 1], tl: "un pas vers le T" }, mc: [{ me: [0.71, 1], run: [0.8, 1] }, { me: [0.8, 1] }, { me: [0.8, 1.1], run: [0.8, 1] }] } },
    { id: "r8", th: "ret", tg: ["terre"], ctx: ["Terre battue", "Service sans danger"], q: "Sur terre, son service ne fait pas mal. Ton retour vise ?", ch: ["Le coin du coup droit", "Profond sur son revers", "Court croisé"], ok: 1, rule: "Retour profond sur son côté faible, puis on construit.", why: "Sur terre, le retour donne le ton de l'échange : profond sur le revers, il ne peut pas attaquer.",
      sc: { me: [0.8, 1], hi: [0.4, -0.03], k: [["h", [0.8, 0.98], [0.8, 0.98], [0.42, 0], -10]], fz: 0.5, an: { sh: [[0.8, 0.98], [0.86, 0.06], 0], shl: "profond, sur son revers" }, mc: [{ sh: [[0.8, 0.98], [0.12, 0.07], 10] }, { sh: [[0.8, 0.98], [0.86, 0.06], 0] }, { sh: [[0.8, 0.98], [0.15, 0.36], 10] }] } },
    // ---------- Fond de court ----------
    { id: "f1", th: "fdc", tg: ["mur", "defense", "ch:long"], ctx: ["Il renvoie tout"], q: "Il ne fait aucune faute. Tu fais quoi ?", ch: ["Je frappe plus fort", "Je varie hauteur et longueur", "Je monte à chaque point"], ok: 1, rule: "Contre un mur, varie, ne force pas.", why: "Il aime le rythme régulier. Une balle haute, une courte, une slicée : le changement le fait douter.",
      sc: { me: [0.6, 1], hi: [0.5, -0.08], k: [["m", [0.42, -0.08], [0.6, 1], [0.42, -0.08], 0], ["h", [0.62, 1], [0.62, 1], [0.5, -0.08], 0]], fz: 0.55, lab: [["il joue loin derrière", 0.5, 0.12, "middle", 0.2, 1]], an: { sh: [[0.62, 1], [0.18, 0.36], 12], shl: "courte, croisée", hi: [0.22, 0.3] }, mc: [{ sh: [[0.62, 1], [0.96, 0.04], 0] }, { sh: [[0.62, 1], [0.18, 0.36], 12] }, { me: [0.55, 0.6], run: [0.62, 1] }] } },
    { id: "f2", th: "fdc", tg: ["contre", "hgt"], ctx: ["Il lifte haut", "Sur ton revers"], q: "Ses balles liftées montent au-dessus de ton épaule. Tu fais quoi ?", ch: ["Je recule de 3 m", "J'avance ou je coupe", "J'attends qu'elle descende"], ok: 1,
      rule: "Contre le lift haut, avance ou coupe la balle.", why: "Tu frappes à hauteur de hanche, pas d'épaule : c'est toi qui prends le temps.", cv: null },
    { id: "f3", th: "fdc", tg: [], ctx: ["Tu as l'initiative"], q: "Échange croisé, coup droit contre coup droit. Ta croisée courte le sort du court. Tu joues long de ligne, dans le trou. Et juste après ?", ch: ["Je reste au fond, au centre", "Je suis ma balle au filet", "Je monte au centre du filet"], ok: 1, rule: "Après une attaque long de ligne qui le sort, suis ta balle : place-toi sur la bissectrice de ses deux passings, un pas côté ligne.", why: "Le long de ligne va droit dans le trou et lui laisse le moins de temps. Au filet, sur la bissectrice, son passing le long et son croisé court sont chacun à une enjambée.",
      sc: { me: [0.84, 1], hi: [0.22, -0.02], k: [["m", [-0.08, 0.2], [0.84, 1], [-0.08, 0.2], 10], ["h", [0.84, 0.98], [0.84, 0.98], [-0.08, 0.2], 20], ["m", [0.88, -0.03], [0.84, 0.98], [0.88, -0.03], -12]], fz: 0.55, lab: [["ta croisée courte le sort", 0.5, 0.22, "middle", 0.4, 1.7], ["ton long de ligne", 0.84, 0.36, "end", 2.2, 1]], an: { cone: [[0.88, -0.03], [1, 0.5], [-0.02, 0.7]], ry: 0.62, tl: "toi, sur la bissectrice", cl: [["son passing croisé", -0.07, 0.6, "start"], ["son passing le long", 1.08, 0.2, "end"]] }, mc: [{ me: [0.5, 1] }, { bis: 1, run: [0.84, 1] }, { me: [0.5, 0.62], run: [0.84, 1] }] } },
    { id: "f4", th: "fdc", tg: [], ctx: ["Tu es loin derrière"], q: "Tu es débordé, 3 m derrière ta ligne. Tu joues ?", ch: ["Un coup gagnant", "Haut, long, au centre", "Un amorti"], ok: 1, rule: "En défense, gagne du temps : haut, long, au centre.", why: "La balle haute te laisse le temps de revenir au centre avant son coup suivant.",
      sc: { me: [0.7, 1], hi: [0.32, 0.08], k: [["h", [0.96, 1.1], [0.96, 1.1], [0.32, 0.08], -20]], fz: 0.6, lab: [["il t'a sorti large", 0.62, 0.36, "middle", 0.2, 1]], an: { sh: [[0.96, 1.1], [0.5, 0.05], -40], shl: "haute, profonde, au centre", run: [0.62, 1.02], tl: "tu as le temps de revenir" }, mc: [{ sh: [[0.96, 1.1], [0.96, 0.05], 0] }, { sh: [[0.96, 1.1], [0.5, 0.05], -40] }, { sh: [[0.96, 1.1], [0.7, 0.36], 0] }] } },
    { id: "f5", th: "fdc", tg: ["w:balle courte"], ctx: ["Balle courte", "Sur ton coup droit"], q: "Il te donne une balle courte sur ton coup droit. Il est au centre. Ton approche ?", ch: ["Croisée, et je monte", "Long de ligne, et je suis ma balle", "Je la remets et je recule"], ok: 1, rule: "Sur une balle courte : approche long de ligne, puis suis ta balle au filet. Tu réduis ses angles de passing.", why: "Le long de ligne arrive plus vite et te laisse monter dans l'axe de ta balle. Après une approche croisée, son passing long de ligne a tout le couloir.",
      sc: { me: [0.62, 1], hi: [0.5, -0.02], k: [["m", [0.5, -0.02], [0.62, 1], [0.5, -0.02], 0], ["h", [0.76, 0.64], [0.76, 0.64], [0.5, -0.02], 10]], fz: 0.55, lab: [["sa balle courte", 0.76, 0.44, "end", 0.9, 1]], an: { sh: [[0.76, 0.64], [0.86, 0.06], -6], shl: "long de ligne, sur son revers", hi: [0.86, -0.02], cone: [[0.86, -0.02], [1, 0.5], [-0.02, 0.68]], ry: 0.58, tl: "toi, sur la bissectrice" }, mc: [{ sh: [[0.76, 0.64], [0.14, 0.07], 10], me: [0.5, 0.6] }, { sh: [[0.76, 0.64], [0.86, 0.06], -6], bis: 1 }, { me: [0.7, 1], run: [0.76, 0.64] }] } },
    { id: "f6", th: "fdc", tg: ["bh1"], ctx: ["Revers à une main", "Il recule"], q: "Ta balle haute le fait reculer sur son revers à une main. Il te renvoie un slice court. Tu fais quoi ?", ch: ["Je la remets haute au même endroit", "J'attaque sur son revers et je monte", "Un amorti"], ok: 1, rule: "Quand ta balle haute le fait reculer, sa réponse est courte : avance, attaque sur son revers et monte.", why: "Ta balle haute a fait le travail : il a reculé et sa réponse est courte. C'est le moment d'attaquer, pas de recommencer.",
      sc: { me: [0.5, 1], hi: [0.7, -0.02], k: [["m", [0.86, -0.08], [0.5, 1], [0.86, -0.08], -30], ["h", [0.56, 0.66], [0.56, 0.66], [0.86, -0.08], 10]], fz: 0.55, lab: [["ta balle haute", 0.62, 0.3, "middle", 0.2, 1], ["son slice court", 0.3, 0.8, "end", 1.1, 1]], an: { sh: [[0.56, 0.66], [0.88, 0.07], -6], shl: "attaque sur son revers", hi: [0.86, -0.03], cone: [[0.86, -0.03], [1, 0.5], [-0.02, 0.68]], ry: 0.58, tl: "toi, au filet" }, mc: [{ sh: [[0.56, 0.66], [0.86, 0.05], -30], run: [0.56, 0.66], me: [0.5, 1] }, { sh: [[0.56, 0.66], [0.88, 0.07], -6], bis: 1 }, { sh: [[0.56, 0.66], [0.6, 0.36], 0] }] } },
    { id: "f7", th: "fdc", tg: ["grd"], ctx: ["Il est très grand"], q: "Il est grand et lent à se baisser. Tu le fais courir comment ?", ch: ["De gauche à droite", "D'avant en arrière", "Au centre"], ok: 1, rule: "Contre un grand, joue court puis long.", why: "Les déplacements avant-arrière et les balles basses sont les plus durs pour lui.",
      sc: { me: [0.5, 1], hi: [0.5, -0.04], k: [["h", [0.5, 0.98], [0.5, 0.98], [0.5, -0.04], 0]], fz: 0.55, an: { sh: [[0.5, 0.98], [0.64, 0.36], 8], shl: "courte et basse", hi: [0.6, 0.28] }, mc: [{ sh: [[0.5, 0.98], [0.05, 0.07], 10] }, { sh: [[0.5, 0.98], [0.64, 0.36], 8] }, { sh: [[0.5, 0.98], [0.5, 0.07], 0] }] } },
    { id: "f8", th: "fdc", tg: [], ctx: ["Vent de face"], q: "Tu joues face au vent. Tu changes quoi ?", ch: ["Plus à plat et plus fort", "Plus de lift", "Plus d'amortis"], ok: 0,
      rule: "Vent de face : frappe plus à plat, la balle sera freinée.", why: "Le vent freine la balle et la fait tomber court : tu peux appuyer sans la voir sortir.", cv: null },
    { id: "f9", th: "fdc", tg: ["frp", "fond"], ctx: ["Il cogne fort"], q: "Il frappe fort et aime la vitesse. Tu joues quoi ?", ch: ["Aussi fort que lui", "Slice et balles lentes au centre", "Que des amortis"], ok: 1, rule: "Contre un frappeur, casse son rythme : slice, balles lentes, au centre.", why: "Sans vitesse à reprendre, il doit créer seul. C'est là qu'il fait des fautes.",
      sc: { me: [0.5, 1], hi: [0.5, -0.02], k: [["h", [0.62, 1], [0.62, 1], [0.5, -0.02], -10]], fz: 0.55, lab: [["sa balle, très rapide", 0.5, 0.3, "middle", 0.2, 1]], an: { sh: [[0.62, 1], [0.5, 0.12], 0], shl: "slice bas, au centre" }, mc: [{ sh: [[0.62, 1], [0.95, 0.06], 0] }, { sh: [[0.62, 1], [0.5, 0.12], 0] }, { sh: [[0.62, 1], [0.3, 0.36], 0] }] } },
    // ---------- Filet ----------
    { id: "n1", th: "net", tg: [], ctx: ["Approche croisée", "Au filet"], q: "Tu montes derrière une approche croisée. Tu te places où au filet ?", ch: ["Au centre du filet", "Décalé du côté de ta balle", "Côté de ton coup droit"], ok: 1, rule: "Au filet, place-toi sur la bissectrice de ses angles de passing : elle est décalée du côté de ta balle.", why: "Ton approche croisée l'envoie dans son coin coup droit. Depuis là, son long de ligne longe ta gauche : la bissectrice de ses deux passings passe à gauche du centre.",
      sc: { me: [0.78, 0.72], hi: [0.5, -0.02], k: [["m", [0.1, -0.02], [0.62, 0.6], [0.1, -0.02], 8]], fz: 0.6, lab: [["ton approche croisée", 0.45, 0.3, "middle", 0.2, 1]], an: { cone: [[0.1, -0.02], [0, 0.5], [1.02, 0.68]], ry: 0.6, tl: "toi, sur la bissectrice", cl: [["son passing le long", -0.06, 0.24, "start"], ["son croisé", 1.06, 0.82, "end"]] }, mc: [{ me: [0.5, 0.6] }, { bis: 1 }, { me: [0.7, 0.6] }] } },
    { id: "n2", th: "net", tg: [], ctx: ["1re volée basse"], q: "Ta 1re volée est sous le filet. Tu joues ?", ch: ["Une volée gagnante", "Une volée profonde", "Une volée amortie"], ok: 1, rule: "1re volée basse : profonde. La 2e finit le point.", why: "Une balle basse ne permet pas de frapper vers le bas : profonde, elle le garde loin.",
      sc: { me: [0.6, 0.7], hi: [0.4, -0.02], k: [["h", [0.6, 0.68], [0.6, 0.68], [0.4, -0.02], -8]], fz: 0.6, lab: [["son passing plongeant", 0.5, 0.3, "middle", 0.2, 1]], an: { sh: [[0.6, 0.68], [0.15, 0.06], 6], shl: "profonde, dans le coin" }, mc: [{ sh: [[0.6, 0.68], [0, 0.32], 0] }, { sh: [[0.6, 0.68], [0.15, 0.06], 6] }, { sh: [[0.6, 0.68], [0.35, 0.36], 0] }] } },
    { id: "n3", th: "net", tg: ["lob"], ctx: ["Il lobe bien"], q: "Il lobe dès que tu montes. Tu fais quoi ?", ch: ["Je monte moins près", "Je ne monte plus", "Je monte plus vite"], ok: 0, rule: "Contre un lobeur, arrête-toi un pas et demi plus loin du filet.", why: "Tu restes au filet, prêt à reculer : son lob devient un smash pour toi.",
      sc: { me: [0.5, 0.6], hi: [0.5, -0.02], k: [["h", [0.5, 0.96], [0.5, 0.6], [0.5, -0.02], -30]], fz: 0.45, lab: [["son lob", 0.5, 0.3, "middle", 0.2, 1]], an: { run: [0.5, 0.7], tl: "un pas et demi plus loin du filet" }, mc: [{ me: [0.5, 0.7] }, { me: [0.5, 1] }, { me: [0.5, 0.56] }] } },
    { id: "n4", th: "net", tg: [], ctx: ["Smash en reculant"], q: "Smash difficile, tu recules. Tu le joues comment ?", ch: ["Fort", "Placé, à 70 %", "Je laisse rebondir"], ok: 1,
      rule: "Smash en reculant : placement, pas puissance.", why: "Tu frappes en déséquilibre : la puissance fait la faute, le placement fait le point.", cv: null },
    { id: "n5", th: "net", tg: ["mob"], ctx: ["Il est loin derrière"], q: "Balle haute et lente au filet. Il est 3 m derrière sa ligne. Tu joues ?", ch: ["Une volée de coup droit", "Une volée amortie", "Je laisse rebondir"], ok: 1, rule: "Il est loin derrière ? Volée courte.", why: "Il ne peut pas courir 15 m vers l'avant. La volée courte finit le point sans risque.",
      sc: { me: [0.5, 0.62], hi: [0.5, -0.1], k: [["h", [0.46, 0.6], [0.46, 0.6], [0.5, -0.1], -20]], fz: 0.55, lab: [["il est loin derrière", 0.5, 0.1, "middle", 0.2, 1]], an: { sh: [[0.46, 0.6], [0.3, 0.38], 0], shl: "volée courte" }, mc: [{ sh: [[0.46, 0.6], [0.86, 0.05], 0] }, { sh: [[0.46, 0.6], [0.3, 0.38], 0] }, { me: [0.5, 0.82], run: [0.46, 0.6] }] } },
    { id: "n6", th: "net", tg: [], ctx: ["Il passe long de ligne"], q: "Ses passings partent toujours long de ligne. Tu couvres quoi ?", ch: ["La ligne", "Le centre", "Je reste derrière"], ok: 0,
      rule: "Couvre son passing préféré, oblige-le au croisé.", why: "Le croisé sous pression est plus difficile : soit il te le donne, soit il le rate.", cv: null },
    { id: "n7", th: "net", tg: ["w:volee", "w:filet", "ch:long"], ctx: ["Tu ne montes jamais"], q: "Tu perds les longs échanges. Quand montes-tu ?", ch: ["À chaque point", "Après une balle courte", "Jamais"], ok: 1, rule: "Contre un joueur plus solide que toi au fond, monte sur la balle courte, pas sur une balle moyenne.", why: "Il doit penser à toi au filet : il force ses passings et ça le fait douter.", cv: null },
    { id: "n8", th: "net", tg: ["terre"], ctx: ["Terre battue"], q: "Service-volée sur terre battue ?", ch: ["Souvent", "Par surprise, sur une 1re extérieure", "Jamais"], ok: 1,
      rule: "Sur terre, le service-volée est une surprise, pas un système.", why: "La balle ralentit : il a le temps de passer. Par surprise, après une 1re qui l'écarte, ça marche.", cv: null },
    // ---------- Points clés ----------
    { id: "p1", th: "pts", tg: ["ch:srvkey"], ctx: ["5-5", "15-30", "Ton service"], q: "Ta 1re balle, tu la joues comment ?", ch: ["À 100 %", "À 70 %, sur ton schéma sûr", "Comme une 2e balle"], ok: 1,
      rule: "Points chauds : schéma sûr, 1re à 70 %.", why: "Une 1re qui rentre change le score dans sa tête : il retourne sur la défensive.", cv: null },
    { id: "p2", th: "pts", tg: ["fst"], ctx: ["Tu menais 5-2", "Il revient à 5-4"], q: "Il revient. Tu fais quoi ?", ch: ["Je continue comme avant", "Je reviens à ce qui m'a fait mener", "J'attaque tout"], ok: 1,
      rule: "Quand il revient, reviens à ton plan du début.", why: "C'est souvent toi qui as changé, pas lui : tu as levé le pied ou forcé.", cv: null },
    { id: "p3", th: "pts", tg: [], ctx: ["Tie-break", "5-5"], q: "Tu joues comment ?", ch: ["Je prends un risque", "Mon schéma préféré", "J'attends sa faute"], ok: 1,
      rule: "En tie-break, joue ce qui marche depuis le début.", why: "C'est là que tu as le plus de confiance, et c'est ce qu'il a eu du mal à contrer.", cv: null },
    { id: "p4", th: "pts", tg: [], ctx: ["Balle de set pour toi"], q: "Tu joues ce point comment ?", ch: ["Je finis vite", "Un point normal", "Je joue court"], ok: 1,
      rule: "Balle de set : un point comme un autre.", why: "Vouloir finir trop vite crée la faute. Ton jeu habituel t'a mené là.", cv: null },
    { id: "p5", th: "pts", tg: [], ctx: ["1er set perdu 6-1"], q: "Tu changes quoi ?", ch: ["Rien, je garde le plan", "Une seule chose", "Tout"], ok: 1,
      rule: "Après un set raté, change une seule chose.", why: "Tout changer te fait perdre tes repères. Une seule chose (plus de lift, plus de 1res) et tu vois si ça marche.", cv: null },
    { id: "p6", th: "pts", tg: [], ctx: ["Super tie-break"], q: "Super tie-break en 10 points. Tu démarres comment ?", ch: ["Doucement", "Fort dès le 1er point", "J'attends 5-5"], ok: 1,
      rule: "Super tie-break : les premiers points valent autant que les derniers.", why: "Dix points, c'est court : trois points de retard au départ coûtent très cher.", cv: null },
    { id: "p7", th: "pts", tg: ["dsl"], ctx: ["Il démarre lentement"], q: "Il met du temps à rentrer dans son match. Tes premiers jeux ?", ch: ["Je m'échauffe aussi", "Je démarre fort", "J'attends de voir"], ok: 1,
      rule: "Contre un diesel, prends le break tout de suite.", why: "Trois jeux d'avance d'entrée, et c'est lui qui court après le score.", cv: null },
    { id: "p8", th: "pts", tg: [], ctx: ["30-30"], q: "Le point le plus important du jeu, c'est lequel ?", ch: ["0-0", "30-30", "40-0"], ok: 1,
      rule: "À 30-30, joue ton point le plus sûr : il mène à la balle de jeu ou de break.", why: "C'est le point qui décide du jeu. Pas de risque gratuit à 30-30.", cv: null },
    // ---------- Mental ----------
    { id: "m1", th: "men", tg: ["w:mental", "err", "ch:serie"], ctx: ["3 fautes d'affilée"], q: "Tu viens de faire trois fautes. Le point suivant ?", ch: ["Je tape plus fort", "Un point long, avec de la marge", "Je change de raquette"], ok: 1,
      rule: "Après trois fautes, un point à 70 %, au centre.", why: "Tu retrouves le rythme avant de reprendre des risques.", cv: null },
    { id: "m2", th: "men", tg: ["up"], ctx: ["Contre plus fort", "1er jeu"], q: "Il est classé deux échelons au-dessus. Tu sers le premier jeu. Ton objectif ?", ch: ["Le surprendre en attaquant tout", "Tenir ton service avec ton schéma sûr", "Jouer prudent, attendre ses fautes"], ok: 1, rule: "Contre plus fort : tiens ton service avec ton schéma sûr. Le score se fait sur ses jeux de service, pas sur les tiens.", why: "« Rien à perdre » pousse au tout ou rien. Ton plan te garde dans le match assez longtemps pour qu'il doute.", cv: null },
    { id: "m3", th: "men", tg: ["down"], ctx: ["Il est moins bien classé"], q: "Le piège de ce match, c'est quoi ?", ch: ["Jouer trop facile", "Jouer trop fort", "Jouer trop vite"], ok: 0,
      rule: "Contre moins bien classé, joue chaque point comme à 4-4.", why: "Les contre-perfs viennent du relâchement, pas du niveau de l'adversaire.", cv: null },
    { id: "m4", th: "men", tg: ["w:mental", "ch:serie"], ctx: ["4-4", "Tu viens de rater une volée facile"], q: "4-4. Tu viens de rater une volée facile. Tu as 25 secondes. Tu en fais quoi ?", ch: ["Je sers tout de suite, pour ne pas y penser", "Dos au filet, cordes, souffle, ma cible", "Je refais le geste de la volée trois fois"], ok: 1, rule: "Routine de 15 secondes : dos au filet, cordes, une respiration, ta cible du point suivant.", why: "Refaire le geste te garde dans le point raté. La routine te remet dans le suivant.", cv: null },
    { id: "m5", th: "men", tg: ["tri"], ctx: ["Annonces douteuses"], q: "Il annonce faute des balles bonnes. Tu fais quoi ?", ch: ["Je triche aussi", "Je demande le juge-arbitre", "Je laisse faire"], ok: 1,
      rule: "On ne répond pas à la triche : on appelle le juge-arbitre, puis le point suivant.", why: "Tu restes dans ton match. La colère te coûte plus que le point.", cv: null },
    { id: "m6", th: "men", tg: [], ctx: ["5-4", "Tu sers pour le match"], q: "5-4, tu sers pour le match. Tes deux derniers jeux de service, tu les as gagnés en attaquant. Tu fais quoi ?", ch: ["Je sers plus doucement, pour ne pas rater", "J'attaque comme dans mes jeux d'avant", "Je monte à chaque point pour finir vite"], ok: 1, rule: "Pour conclure, garde le jeu qui t'a mis devant. À un pas de gagner, pense au point, pas au match.", why: "Penser au score crispe ton bras. Le dernier jeu se joue comme le premier.", cv: null },
    { id: "m7", th: "men", tg: ["frp", "srv+"], ctx: ["Échauffement"], q: "À l'échauffement, il frappe très fort. Tu fais quoi ?", ch: ["Je me dis qu'il est trop fort", "Je regarde ses fautes et son revers", "Je tape aussi fort"], ok: 1,
      rule: "L'échauffement sert à le lire, pas à l'impressionner.", why: "Tu y trouves son côté faible et ses habitudes : c'est le début de ton plan.", cv: null },
    { id: "m8", th: "men", tg: ["w:coup droit"], ctx: ["Tu doutes"], q: "Ton coup droit ne passe plus. Tu le joues comment ?", ch: ["Je l'évite", "Croisé, avec de la marge", "Long de ligne"], ok: 1,
      rule: "Un coup en doute se rejoue croisé, haut au-dessus du filet.", why: "Le croisé est le coup le plus long et le plus sûr : la confiance revient vite.", cv: null },
    // ---------- Double ----------
    { id: "d1", th: "dbl", tg: [], ctx: ["Double", "Tu es au filet"], q: "Ton partenaire sert. Ton rôle au filet ?", ch: ["Je reste dans mon couloir", "Je bouge sur les balles au centre", "Je recule"], ok: 1, rule: "Au filet, le centre est à toi.", why: "La plupart des retours passent par le milieu : un pas de côté et tu interceptes." },
    { id: "d2", th: "dbl", tg: [], ctx: ["Double", "Retour"], q: "Ton retour en double, tu vises où ?", ch: ["Le joueur au filet", "Croisé bas, aux pieds du serveur", "Un lob"], ok: 1, rule: "En double, retour croisé et bas.", why: "Le joueur au filet ne peut pas l'intercepter et le serveur volleye vers le haut." },
    { id: "d3", th: "dbl", tg: [], ctx: ["Double", "Ils sont au filet"], q: "Les deux adversaires sont au filet. Tu joues ?", ch: ["Fort au centre", "Un lob", "Dans le couloir"], ok: 0, rule: "Contre deux au filet, au centre ou aux pieds.", why: "Au centre, ils hésitent à qui la prend : souvent, personne." },
    { id: "d4", th: "dbl", tg: [], ctx: ["Double", "3 jeux perdus"], q: "Vous perdez trois jeux de suite. Tu proposes quoi ?", ch: ["Continuer", "Une formation australienne", "Changer de raquette"], ok: 1,
      rule: "Un changement de formation casse leur rythme de retour.", why: "Leurs retours croisés tombent sur ton partenaire : ils doivent changer, et ça les fait douter.", cv: null },
    { id: "d5", th: "dbl", tg: [], ctx: ["Double", "Lob sur ton partenaire"], q: "Ils lobent par-dessus ton partenaire au filet. Tu fais quoi ?", ch: ["Je laisse", "Je cours en diagonale et on change", "Je crie « à toi »"], ok: 1,
      rule: "Sur le lob, croise et annonce « change ».", why: "Vous restez chacun d'un côté : pas de trou dans le court.", cv: null },
    { id: "d6", th: "dbl", tg: [], ctx: ["Double", "Balle au milieu"], q: "Une balle passe entre vous deux. Elle est pour qui ?", ch: ["Toujours celui qui l'a en coup droit", "Celui que vous avez décidé avant", "Le premier qui crie"], ok: 1, rule: "Au centre, décidez-le avant le match (souvent : celui en diagonale du frappeur). Ce qui compte : ne jamais hésiter.", why: "Les deux règles existent : la diagonale du frappeur, ou le coup droit. La mauvaise, c'est celle que vous n'avez pas décidée.", cv: null },
    { id: "d7", th: "dbl", tg: [], ctx: ["Double", "Il rate tout"], q: "Ton partenaire rate beaucoup. Tu fais quoi ?", ch: ["Je lui dis de se concentrer", "Je joue à sa place", "Un mot simple et un plan"], ok: 2,
      rule: "En double, un mot positif et un plan.", why: "Un partenaire tendu rate encore plus : « 1res balles au T, je bouge au filet ».", cv: null },
    { id: "d8", th: "dbl", tg: [], ctx: ["Double", "Ton service"], q: "Tu sers en double. Où vises-tu ?", ch: ["Extérieur", "Au T", "Sur le corps"], ok: 1,
      rule: "En double, sers au T.", why: "Le retourneur ne trouve pas d'angle et ton partenaire au filet intercepte au centre.",
      cv: { t: "srv", side: "eg", ok: "t", lab: "au T" } },
    // ---------- Conditions ----------
    { id: "c1", th: "cnd", tg: [], ctx: ["Soleil dans les yeux"], q: "Lob haut, le soleil t'éblouit. Tu fais quoi ?", ch: ["Je smashe quand même", "Je laisse rebondir", "Je cours en arrière"], ok: 1,
      rule: "Soleil dans les yeux : laisse rebondir.", why: "Un smash sans voir la balle est une loterie. Après le rebond, tu la vois.", cv: null },
    { id: "c2", th: "cnd", tg: ["terre"], ctx: ["Terre lourde", "Après la pluie"], q: "Terre battue lourde et humide : la balle rebondit bas et lentement. Tu joues quoi ?", ch: ["Ton lift haut, comme d'habitude", "Slice, balles basses et amortis", "Que de la vitesse, à plat"], ok: 1, rule: "Terre lourde : la balle rebondit bas. Slice, balles basses, amortis : fais-le se baisser et courir vers l'avant.", why: "Sur terre humide, le lift rebondit moins haut et perd son effet. Une balle basse l'oblige à se baisser à chaque frappe.", cv: null },
    { id: "c3", th: "cnd", tg: [], ctx: ["8 h, 4 °C"], q: "Il fait froid, match tôt. Tu fais quoi ?", ch: ["10 min d'échauffement en plus", "Je démarre directement", "Je joue fort d'entrée"], ok: 0,
      rule: "Froid : échauffement plus long, balle plus lente.", why: "Les muscles et la balle sont froids : les premiers jeux se jouent avec marge.", cv: null },
    { id: "c4", th: "cnd", tg: ["salle"], ctx: ["En salle", "Balles neuves"], q: "Court couvert, balles neuves. Tu changes quoi ?", ch: ["Rien", "Plus à plat", "Plus de lift"], ok: 2,
      rule: "Balles neuves et sans vent : plus de lift pour garder la balle dans le court.", why: "Les balles neuves volent plus loin et rebondissent plus haut : le lift les fait plonger.", cv: null },
    { id: "c5", th: "cnd", tg: ["ch:fin"], ctx: ["34 °C"], q: "Il fait très chaud. Tu fais quoi ?", ch: ["Je monte vite au filet", "Je bois à chaque changement de côté", "Je ralentis le jeu"], ok: 1,
      rule: "Chaleur : boire tôt, points plus courts.", why: "La fatigue arrive au 3e set, pas avant : elle se prépare dès le 1er.", cv: null },
    { id: "c6", th: "cnd", tg: [], ctx: ["Vent de côté"], q: "Le vent souffle de gauche à droite. Tu vises où ?", ch: ["Au milieu, marge côté vent", "Sur les lignes", "Plus fort"], ok: 0,
      rule: "Vent de côté : vise loin de la ligne que le vent menace.", why: "Le vent pousse la balle dehors : une marge d'un mètre suffit.", cv: null },
    { id: "c7", th: "cnd", tg: ["dur"], ctx: ["Dur après la terre"], q: "Ton 1er match sur dur après trois mois de terre. Tu changes quoi ?", ch: ["Rien", "Je prépare plus tôt", "Je frappe plus fort"], ok: 1,
      rule: "Sur dur, prépare plus tôt.", why: "La balle arrive plus vite et plus bas : un geste plus court et une préparation plus tôt.", cv: null },
    { id: "c8", th: "cnd", tg: ["ch:fin"], ctx: ["3e match du jour"], q: "Deux heures avant ton match suivant. Tu fais quoi ?", ch: ["Je reste assis", "Je mange léger, je bois, je m'étire", "Je regarde les matchs debout"], ok: 1,
      rule: "Entre deux matchs : manger léger, boire, s'étirer.", why: "Tu récupères pour le match suivant, sans t'endormir.", cv: null },
    // ---------- Lire le jeu (4.99, Yann : « si je ne le connais pas, il faut aussi des solutions ») ----------
    { id: "l1", th: "lec", tg: ["inc"], ctx: ["Échauffement", "Tu ne le connais pas"], q: "À l'échauffement, il tourne autour de son revers. Tes premiers points, tu joues où ?", ch: ["Sur son coup droit", "Sur son revers", "Au centre"], ok: 1,
      rule: "À l'échauffement, regarde ce qu'il évite : c'est là que tu joues les premiers points.", why: "Un joueur qui contourne son revers à l'échauffement le fera sous pression. Tu le vérifies dans les 3 premiers jeux.", b: "S'il le tient bien, reviens au centre et cherche sa 2e faiblesse.", cv: null },
    { id: "l2", th: "lec", tg: ["inc"], ctx: ["1er jeu de retour", "Tu ne le connais pas"], q: "1er jeu de retour : tu ne sais pas encore où il sert. Tu te places où, et tu retournes comment ?", ch: ["Décalé, pour tout prendre en coup droit", "Sur la bissectrice, retour long au centre", "Dans le court, pour attaquer"], ok: 1, rule: "Au retour, place-toi sur la bissectrice de ses deux services, le T et l'extérieur. Contre un inconnu : retour long au centre, et regarde où il sert à 30-30.", why: "Le 1er jeu sert à lire, pas à gagner. À 30-30, un joueur sert là où il a confiance : c'est ce que tu retiens.",
      sc: { me: [0.85, 1], hi: [0.36, -0.03], k: [["h", [0.82, 0.98], [0.85, 1], [0.38, -0.02], -6]], fz: 0.4, an: { cone: [[0.36, -0.03], [0.5, 0.73], [1, 0.73], 0.85], ry: 1, tl: "toi, sur la bissectrice", sh: [[0.85, 1], [0.5, 0.1], 10], shl: "long, au centre", cl: [["son T", 0.48, 0.62, "end"], ["son extérieur", 1.02, 0.62, "end"]] }, mc: [{ me: [0.48, 1], op: [[0.36, -0.03], [1.06, 0.84], -6], G: { me: [1.08, 1], op: [[0.36, -0.03], [0.5, 0.86], 4] } }, { bis: 1, sh: [[0.85, 1], [0.5, 0.1], 10] }, { me: [0.78, 0.84] }] } },
    { id: "l3", th: "lec", tg: ["G"], ctx: ["Il est gaucher", "Échange croisé"], q: "Il est gaucher : son coup droit croisé tombe sur ton revers et il gagne la diagonale. Tu en sors comment ?", ch: ["Revers croisé, plus fort", "Revers long de ligne, sur son revers", "Je tourne autour, coup droit croisé"], ok: 1, rule: "Contre un gaucher qui gagne la diagonale coup droit contre revers, sors-en par le revers long de ligne : il tombe sur son revers.", why: "Son revers est à l'opposé de celui d'un droitier. Ton revers croisé et ton coup droit décentré tombent tous les deux sur son coup droit, son point fort.", b: "Si ton revers long de ligne n'est pas sûr : revers croisé haut et profond, pour casser son rythme.",
      sc: { me: [0.3, 1], hi: [0.86, -0.02], k: [["h", [0.16, 0.98], [0.16, 0.98], [0.86, -0.02], 12], ["m", [0.88, -0.03], [0.2, 1], [0.88, -0.03], -10], ["h", [0.14, 0.98], [0.14, 0.98], [0.88, -0.03], 12]], fz: 0.55, lab: [["son coup droit croisé", 0.5, 0.42, "middle", 0.3, 1]], an: { sh: [[0.14, 0.98], [0.12, 0.06], 8], shl: "long de ligne : son revers", hi: [0.14, -0.02] }, mc: [{ sh: [[0.14, 0.98], [0.86, 0.08], 10] }, { sh: [[0.14, 0.98], [0.12, 0.06], 8] }, { me: [0.08, 0.98], run: [0.14, 0.98], sh: [[0.08, 0.98], [0.86, 0.08], -10] }] } },
    { id: "l4", th: "lec", tg: ["bh1", "inc"], ctx: ["Revers à une main"], q: "Tu remarques son revers à une main. Tu lui envoies quoi ?", ch: ["Slice bas", "Balle haute liftée", "À plat, fort"], ok: 1, rule: "Revers à une main : balles hautes et liftées dessus.", why: "Au-dessus de l'épaule, une main n'a pas de levier : il coupe ou il remet court.", b: "S'il recule pour la prendre, amorti ou balle courte croisée.",
      sc: { me: [0.35, 0.98], hi: [0.62, -0.02], k: [["h", [0.38, 0.98], [0.38, 0.98], [0.66, -0.02], -6]], fz: 0.55, an: { sh: [[0.38, 0.98], [0.84, 0.06], -40], shl: "haute, sur son revers", hi: [0.84, -0.06] }, mc: [{ sh: [[0.38, 0.98], [0.84, 0.1], 0] }, { sh: [[0.38, 0.98], [0.84, 0.06], -40] }, { sh: [[0.38, 0.98], [0.5, 0.08], 0] }] } },
    { id: "l5", th: "lec", tg: ["inc", "defense", "mur"], ctx: ["Il joue loin derrière sa ligne"], q: "Il se place deux mètres derrière sa ligne de fond. Tu fais quoi ?", ch: ["Je frappe plus fort", "Amorti ou balle courte croisée", "Je joue long au centre"], ok: 1, rule: "Il joue loin derrière : fais-le avancer, amorti ou balle courte croisée.", why: "Plus il est loin, plus la balle courte lui coûte de pas. Et un joueur qui avance mal te donne des balles faciles.",
      sc: { me: [0.66, 0.96], hi: [0.5, -0.1], k: [["h", [0.66, 0.94], [0.66, 0.94], [0.5, -0.1], -6]], fz: 0.55, lab: [["il joue loin derrière", 0.5, 0.12, "middle", 0.2, 1]], an: { sh: [[0.66, 0.94], [0.22, 0.38], 10], shl: "courte, croisée", hi: [0.26, 0.3] }, mc: [{ sh: [[0.66, 0.94], [0.92, 0.05], 0] }, { sh: [[0.66, 0.94], [0.22, 0.38], 10] }, { sh: [[0.66, 0.94], [0.5, 0.06], 0] }] } },
    { id: "l6", th: "lec", tg: ["inc", "err"], ctx: ["Les 4 premiers jeux", "Il rate beaucoup"], q: "Il frappe fort et il rate beaucoup. Toi, tu fais quoi ?", ch: ["Je frappe aussi fort", "Une balle de plus, au centre, avec marge", "Je monte au filet"], ok: 1,
      rule: "Il rate en forçant : une balle de plus que lui, au centre, avec marge.", why: "Ses fautes sont tes points gratuits. Varier ou accélérer lui redonne du rythme.", cv: null },
    { id: "l7", th: "lec", tg: ["inc", "mur", "defense", "ch:long"], ctx: ["Après 4 jeux", "Tu perds les longs échanges"], q: "Il renvoie tout et tu perds les échanges longs. Tu changes quoi ?", ch: ["Rien, ça va tourner", "J'attaque la balle courte et je monte", "Je frappe plus près des lignes"], ok: 1,
      rule: "Il gagne les longs échanges : raccourcis-les sur la balle courte, et finis au filet.", why: "Contre un mur, viser les lignes t'use. La balle courte est ton signal d'attaque, le filet ferme le point.", cv: null },
    { id: "l8", th: "lec", tg: ["inc"], ctx: ["Après 4 jeux", "Le bilan"], q: "4 jeux joués. Comment tu sais si ton plan marche ?", ch: ["Au score", "Où je gagne et où je perds mes points", "À ce que je ressens"], ok: 1,
      rule: "Après 4 jeux, regarde où tu gagnes tes points et où tu les perds : tu gardes ou tu changes.", why: "Le score ment au début : 2-2 peut cacher un plan qui marche. Tes points gagnés disent quoi garder.", cv: null },
    // ---------- 4.110 (Yann, 7/12 : « que le carnet tactique s'étoffe ») : 30 situations de plus, dont une famille par chantier (ch:…) ----------
    { id: "s10", th: "srv", tg: ["ch:2e"], ctx: ["2e balle", "Il attaque ta 2e"], q: "Il avance d'un mètre sur ta 2e balle. Tu fais quoi ?", ch: ["Je la frappe plus fort", "Je garde le lift, je change de cible", "Je sers à la cuillère"], ok: 1,
      rule: "Il attaque ta 2e : même lift, autre cible, sur le corps ou sur son revers.", why: "Forcer la 2e, c'est la double faute assurée. Changer de cible suffit à lui enlever son appui.", cv: null },
    { id: "s11", th: "srv", tg: ["ch:2e"], ctx: ["Après une double faute"], q: "Tu viens de faire une double faute. Ta 2e balle d'après ?", ch: ["Plus lente, plus prudente", "Une 1re plus forte pour éviter la 2e", "La même, décidée avant de lancer"], ok: 2,
      rule: "Après une double faute : la même 2e, décidée avant de lancer la balle.", why: "Ralentir le bras fait tomber la balle dans le filet. Une décision prise ne tremble pas.", cv: null },
    { id: "s12", th: "srv", tg: ["ch:2e"], ctx: ["Échauffement"], q: "Avant le match, ta 2e balle, tu la prépares comment ?", ch: ["10 deuxièmes balles, comme en match", "Je ne la sers pas, je garde mes forces", "Seulement des 1res, pour le rythme"], ok: 0,
      rule: "À l'échauffement, sers aussi des 2es balles, comme en match.", why: "La 2e balle est celle qui tremble. Si elle n'est pas chaude, c'est à 30-30 que tu le découvres.", cv: null },
    { id: "s13", th: "srv", tg: ["ch:2e",  "w:service"], ctx: ["Balle de break", "2e balle"], q: "Balle de break contre toi, 2e balle. Ta cible ?", ch: ["La ligne de côté", "Son point faible, avec 1 m de marge", "Le T, à plat"], ok: 1,
      rule: "2e balle sur balle de break : son point faible, avec de la marge partout.", why: "Il attend une 2e prudente au milieu. Sur son point faible avec de la marge, tu gardes l'initiative sans risquer la faute.", cv: null },
    { id: "s14", th: "srv", tg: ["ch:srvkey"], ctx: ["30-30", "Ton service"], q: "30-30 sur ton service. Ta 1re balle ?", ch: ["Ta plus forte", "Un ace tenté au T", "Ton service le plus sûr, à 80 %"], ok: 2,
      rule: "À 30-30, ton service le plus sûr : 1re à 80 %, sur ta cible préférée.", why: "Une 1re qui passe te donne bien plus de chances de gagner le point qu'une 2e. À 30-30, la 1re qui passe vaut plus que la 1re qui va vite.", cv: null },
    { id: "s15", th: "srv", tg: ["ch:srvkey"], ctx: ["0-0", "1er point du jeu"], q: "Premier point de ton jeu de service. Tu le joues comment ?", ch: ["Comme une balle de break : routine complète", "Tranquille, ce n'est que 0-0", "Je tente un ace"], ok: 0,
      rule: "Le 1er point de ton jeu se joue comme un point clé.", why: "Gagné, il te met devant dans le jeu. Perdu, chaque point suivant devient un point chaud.", cv: null },
    { id: "s16", th: "srv", tg: ["ch:srvkey",  "ch:serie"], ctx: ["Égalité", "2 points perdus"], q: "Égalité sur ton service, tu viens de perdre deux points. Tu fais quoi ?", ch: ["Je sers vite pour enchaîner", "Ta routine en entier, puis ta 1re sûre", "Je change de cible pour surprendre"], ok: 1,
      rule: "Après deux points perdus : routine complète, puis ton service le plus sûr.", why: "Servir vite prolonge la série. La routine coupe l'élan et remet ton corps à son rythme.", cv: null },
    { id: "r9", th: "ret", tg: ["ch:ret"], ctx: ["2e balle", "30-30"], q: "Sa 2e balle à 30-30. Ton retour ?", ch: ["Un coup gagnant sur la ligne", "Un amorti", "Profond au centre, et j'avance"], ok: 2,
      rule: "Sur sa 2e à un point clé : profond au centre, puis tu avances.", why: "Le retour gagnant rate une fois sur deux. Profond au centre, c'est lui qui doit jouer sous pression.", cv: null },
    { id: "r10", th: "ret", tg: ["ch:ret",  "srv+"], ctx: ["Il sert fort", "Tu rates tes retours"], q: "Tu rates tes retours sur sa 1re balle. Tu changes quoi ?", ch: ["Geste plus court, je bloque au centre", "Je frappe plus fort", "Je recule de 3 m"], ok: 0,
      rule: "Sur une grosse 1re : geste court, tu bloques et tu renvoies au centre.", why: "Contre la vitesse, le grand geste arrive en retard. Bloquer suffit : sa vitesse fait la longueur.", cv: null },
    { id: "r11", th: "ret", tg: ["ch:ret",  "srv-"], ctx: ["Balle de break pour toi", "2e balle lente"], q: "Balle de break, il joue une 2e lente. Tu fais quoi ?", ch: ["Je tente le coup gagnant", "J'attaque son côté faible et j'avance", "Je joue au milieu sans avancer"], ok: 1,
      rule: "Sur une 2e lente à balle de break : attaque son côté faible et avance.", why: "C'est le moment où il a peur de la double faute : sa 2e est courte. Prends-la tôt, sans viser la ligne.", cv: null },
    { id: "f10", th: "fdc", tg: ["ch:long"], ctx: ["Échange long", "10e frappe"], q: "L'échange dure. Quand accélères-tu ?", ch: ["Tout de suite, pour en finir", "Jamais, j'attends sa faute", "Sur la première balle courte"], ok: 2,
      rule: "Dans l'échange long, accélère sur la balle courte, pas avant.", why: "Accélérer sur une balle profonde, c'est la faute. La balle courte te donne l'angle et le temps.", cv: null },
    { id: "f11", th: "fdc", tg: ["ch:long",  "mur"], ctx: ["Tu perds les longs échanges"], q: "Tu perds les longs échanges. Ta cible pour tenir ?", ch: ["Profond au centre, 1 m à l'intérieur", "Les lignes", "Court croisé"], ok: 0,
      rule: "Pour tenir l'échange : profond, 1 m à l'intérieur des lignes, au centre.", why: "Profond au centre lui enlève les angles. Les lignes, c'est pour finir le point, pas pour le tenir.", cv: null },
    { id: "f12", th: "fdc", tg: ["ch:long"], ctx: ["Il te fait courir"], q: "Il te balade de droite à gauche. Tu réponds comment ?", ch: ["Je frappe fort en courant", "Croisé, haut et profond, pour revenir au centre", "Long de ligne à chaque fois"], ok: 1,
      rule: "En défense : croisé, haut et profond, le temps de revenir au centre.", why: "Le croisé passe au plus bas du filet et sur la plus grande longueur. La hauteur te donne le temps de te replacer.", cv: null },
    { id: "f13", th: "fdc", tg: ["w:balle courte"], ctx: ["Balle courte et basse"], q: "Il te donne une balle courte et basse. Tu fais quoi ?", ch: ["Je frappe fort", "Je la remets haute au centre", "Je la joue long et profond, et je monte"], ok: 2,
      rule: "Balle courte et basse : long et profond, puis au filet.", why: "Une balle basse frappée fort part dans le filet. Long et profond, tu montes en position de finir.", cv: null },
    { id: "m9", th: "men", tg: ["ch:serie"], ctx: ["4 points perdus de suite"], q: "Tu viens de perdre 4 points d'affilée. Le suivant ?", ch: ["Je ralentis : routine, respiration, une cible", "Je frappe plus fort pour me réveiller", "Je change toute ma tactique"], ok: 0,
      rule: "Après une série : ralentis, routine complète, une cible simple.", why: "Une série se nourrit de la précipitation. 20 secondes de routine cassent un rythme qui t'est contraire.", cv: null },
    { id: "m10", th: "men", tg: ["ch:serie",  "w:mental"], ctx: ["Mené 1-4"], q: "Mené 1-4 dans le set. Tu te dis quoi ?", ch: ["Ce set est perdu, je pense au suivant", "Un jeu à la fois, d'abord mon service", "Je joue tout ou rien"], ok: 1,
      rule: "Mené : un jeu à la fois, en commençant par tenir ton service.", why: "À 1-4, un break suffit pour revenir à 3-4. Le tout ou rien t'enlève tes points gratuits.", cv: null },
    { id: "m11", th: "men", tg: ["w:mental"], ctx: ["Il revient au score"], q: "Tu menais 5-2, il revient à 5-4. Tu fais quoi ?", ch: ["Je joue prudemment", "Je presse pour finir vite", "Je garde mon plan et je prends l'initiative"], ok: 2,
      rule: "Quand il revient : garde le plan qui t'a mis devant, et prends l'initiative.", why: "Devant, on recule souvent sans le vouloir. Ce qui t'a donné 5-2, c'est ton jeu, pas sa prudence.", cv: null },
    { id: "m12", th: "men", tg: [], ctx: ["Balle de match pour toi"], q: "Balle de match pour toi. Tu joues comment ?", ch: ["Mon schéma préféré, décidé avant", "J'attends qu'il rate", "Un coup gagnant sur la ligne"], ok: 0,
      rule: "Balle de match : ton schéma préféré, décidé avant le point.", why: "Attendre sa faute, c'est jouer petit bras. Ton schéma préféré est celui que tu rates le moins.", cv: null },
    { id: "m13", th: "men", tg: ["ch:serie"], ctx: ["1er set perdu"], q: "Tu viens de perdre le 1er set. La pause ?", ch: ["Je repense à ce que j'ai raté", "Je bois, je change une seule chose, je repars", "Je change tout mon jeu"], ok: 1,
      rule: "Set perdu : une seule chose à changer, choisie pendant la pause.", why: "Tout changer te fait perdre ce qui marchait. Une chose suffit : une cible, un rythme, ta 1re.", cv: null },
    { id: "m14", th: "men", tg: ["ch:serie"], ctx: ["Une balle facile ratée"], q: "Tu viens de rater une balle facile. Le point d'après ?", ch: ["Je m'en veux, ça me motive", "Je rejoue le coup dans ma tête", "Raquette dans l'autre main, une respiration, la suite"], ok: 2,
      rule: "Après une faute bête : un geste pour la laisser derrière, puis le point suivant.", why: "La faute est faite, le point suivant est à jouer. Le geste dit à ta tête que c'est fini.", cv: null },
    { id: "p9", th: "pts", tg: ["ch:srvkey"], ctx: ["Tie-break", "2-2, tu sers"], q: "Tie-break, 2-2, tu sers deux points. Ton plan ?", ch: ["Deux 1res sûres, et la balle d'après", "Deux aces tentés", "Je ralentis tout"], ok: 0,
      rule: "Au tie-break, tes points de service : 1res sûres et la balle d'après.", why: "Un mini-break se paie cher. Garder tes deux points de service, c'est déjà mettre la pression.", cv: null },
    { id: "p10", th: "pts", tg: [], ctx: ["Juste après ton break"], q: "Tu viens de breaker. Le premier point de ton jeu ?", ch: ["Je me relâche, j'ai le break", "Je le joue comme une balle de break", "Je tente un ace"], ok: 1,
      rule: "Après ton break : le 1er point comme une balle de break.", why: "C'est le jeu où l'on se relâche. Confirmer le break vaut presque un set.", cv: null },
    { id: "p11", th: "pts", tg: ["ch:ret"], ctx: ["0-30 sur son service"], q: "0-30 sur son service. Ton retour ?", ch: ["Je tente le coup gagnant", "Je le laisse servir, sans pression", "Je le fais jouer, profond"], ok: 2,
      rule: "À 0-30 sur son service : fais-le jouer, c'est lui qui a la pression.", why: "Un retour dehors lui redonne un point gratuit. Profond, tu gardes tes deux occasions.", cv: null },
    { id: "p12", th: "pts", tg: [], ctx: ["40-0 sur ton service"], q: "40-0 sur ton service. Tu en profites pour ?", ch: ["Essayer le service que tu veux à 30-30", "Tout donner sur ta 1re", "Servir à la cuillère"], ok: 0,
      rule: "À 40-0 : essaie le service que tu veux pouvoir jouer à 30-30.", why: "C'est le seul moment sans risque pour tester. Un service essayé à 40-0 servira à 30-30.", cv: null },
    { id: "c9", th: "cnd", tg: ["ch:fin"], ctx: ["3e set", "Les jambes lourdes"], q: "3e set, tes jambes sont lourdes. Tu changes quoi ?", ch: ["Je cours moins et je frappe plus fort", "1re sûre, points plus courts, routine plus longue", "Je monte au filet à chaque point"], ok: 1,
      rule: "Fatigué : 1re sûre, points plus courts, et prends tes 25 secondes.", why: "Frapper plus fort fatigué, c'est la faute. Une routine plus longue te redonne du souffle à chaque point.", cv: null },
    { id: "c10", th: "cnd", tg: ["ch:fin"], ctx: ["Changement de côté", "2e set"], q: "Changement de côté au 2e set. Tu fais quoi ?", ch: ["Je bois et je mange un peu", "Rien, je n'ai pas soif", "Je reste debout pour rester chaud"], ok: 0,
      rule: "Bois et mange un peu à chaque changement de côté, avant d'avoir soif.", why: "Quand la soif arrive, il est déjà tard. Le 3e set se gagne au 2e.", cv: null },
    { id: "l9", th: "lec", tg: ["filet"], ctx: ["Il change de tactique"], q: "Il se met à monter au filet à chaque point. Tu fais quoi ?", ch: ["Je frappe fort sur lui", "Je recule pour avoir le temps", "Balle basse dans ses pieds, puis passing ou lob"], ok: 2,
      rule: "Il monte : balle basse dans ses pieds, puis passing ou lob.", why: "Au filet, la balle basse l'oblige à volleyer vers le haut. La suivante est pour toi.", cv: null },
    { id: "l10", th: "lec", tg: ["inc"], ctx: ["Ses jeux de service"], q: "Il sert toujours sa 1re au même endroit. Tu fais quoi ?", ch: ["Rien, je retourne comme d'habitude", "Je me décale d'un pas vers sa cible", "Je recule d'un mètre"], ok: 1,
      rule: "Il sert toujours au même endroit : un pas vers sa cible.", why: "Un pas suffit pour transformer son service sûr en retour facile. S'il change, il sert moins bien.", cv: null },
    { id: "n9", th: "net", tg: [], ctx: ["Au filet", "Il est dans son coin revers"], q: "Tu es au filet. Il va frapper son passing depuis son coin revers. Tu te places où ?", ch: ["Au centre du filet", "Décalé côté ligne", "Collé au filet, au centre"], ok: 1, rule: "Au filet, pas au centre : sur la bissectrice de ses deux passings. Contre un passing depuis son coin revers, elle est décalée côté ligne.", why: "Son passing long de ligne longe ta droite, son croisé file à gauche : la bissectrice passe à droite du centre.", cv: null },
    { id: "d9", th: "dbl", tg: [], ctx: ["Ton partenaire sert sa 2e"], q: "Ton partenaire rate sa 1re. Tu fais quoi au filet ?", ch: ["J'avance encore", "Je ne change rien", "Je recule d'un pas"], ok: 2,
      rule: "Sur la 2e balle de ton partenaire, recule d'un pas au filet.", why: "Sur une 2e, le relanceur attaque : un pas en arrière te laisse le temps de volleyer.", cv: null }
  ];
  // 4.153.2 (Yann, 11/12 : « on se focus sur le jeu en simple ») : les situations de double sont gardées ici mais plus jamais proposées
  L = L.filter(function (s) { return s.th !== "dbl"; });
  var BY = {}; L.forEach(function (s) { BY[s.id] = s; });
  // Le coup du jour : un par jour, toujours le même dans la journée. Priorité aux déclencheurs (ton prochain adversaire, ton jeu),
  // jamais un coup vu dans les 45 derniers jours (sauf s'il n'y a plus rien d'autre), et pas deux jours de suite le même thème.
  // log = [{ d: "AAAA-MM-JJ", id, ok }] ; tags = déclencheurs du jour (ex. ["G", "srv+", "w:revers", "terre"]).
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function daysBetween(a, b) { return Math.round((Date.parse(b + "T12:00:00") - Date.parse(a + "T12:00:00")) / 864e5); }
  function pick(day, log, tags) {
    log = log || []; tags = tags || [];
    var seen = {}, last = log.length ? log[log.length - 1] : null, lastTh = last && BY[last.id] && daysBetween(last.d, day) <= 1 ? BY[last.id].th : "";
    log.forEach(function (x) { if (daysBetween(x.d, day) < 45) seen[x.id] = 1; });
    var pool = L.filter(function (s) { return !seen[s.id]; }); if (!pool.length) pool = L.slice();
    var sc = function (s) { var n = s.tg.filter(function (t) { return tags.indexOf(t) >= 0; }).length; return n * 10 - (s.th === lastTh ? 5 : 0) + (hash(day + s.id) % 7) / 10; };
    return pool.slice().sort(function (a, b) { return sc(b) - sc(a); })[0];
  }
  // Le carnet du mois : coups justes par thème (un même coup ne compte qu'une fois), maîtrisé à 4
  function month(log, ym) {
    var by = {}, n = 0, ok = {};
    (log || []).forEach(function (x) { if (String(x.d).slice(0, 7) !== ym || !x.ok || ok[x.id] || !BY[x.id]) return; ok[x.id] = 1; n++; var t = BY[x.id].th; by[t] = (by[t] || 0) + 1; });
    return { n: n, by: by, done: TH.filter(function (t) { return (by[t[0]] || 0) >= 4; }).length };
  }
  // 4.99 (Yann, 4/12 : « on prépare le match comme si Ace était vraiment le coach ») : l'avant-match, 5 situations de thèmes différents,
  // tirées de l'adversaire (ou, s'il est inconnu, de la lecture du jeu et de TES points), sans répéter le coup du jour.
  function plan(day, log, tags, skip) {
    log = log || []; tags = tags || []; var seen = {}, inc = tags.indexOf("inc") >= 0, out = [];
    log.forEach(function (x) { if (daysBetween(x.d, day) < 45) seen[x.id] = 1; });
    var ths = inc ? ["lec", "srv", "ret", "fdc", "men"] : ["srv", "ret", "fdc", "pts", "men"];
    ths.forEach(function (th) {
      // une situation propre à un autre profil (« il est gaucher » alors qu'il ne l'est pas, ou qu'on ne le sait pas) passe après les autres
      var sc = function (s) { var m = s.tg.filter(function (t) { return tags.indexOf(t) >= 0; }).length; return m * 10 - (s.tg.length && !m ? 8 : 0) - (seen[s.id] ? 5 : 0) + (hash(day + s.id) % 7) / 10; };
      var c = L.filter(function (s) { return s.th === th && s.id !== skip && out.indexOf(s) < 0; }).sort(function (a, b) { return sc(b) - sc(a); })[0];
      if (c) out.push(c);
    });
    return out;
  }
  // 4.110 : « À revoir ». Un coup raté revient 2 jours après ta dernière réponse, puis 7 jours après une bonne réponse,
  // jusqu'à 2 bonnes réponses de suite depuis le dernier raté. Renvoie les coups à revoir, le plus en retard d'abord (due = date où il revient).
  function addD(d, n) { var t = new Date(Date.parse(d + "T12:00:00") + n * 864e5); return t.toISOString().slice(0, 10); }
  function review(log, day) {
    var by = {}, out = [];
    (log || []).forEach(function (x) { if (BY[x.id]) (by[x.id] = by[x.id] || []).push(x); });
    Object.keys(by).forEach(function (id) {
      var L = by[id], lm = -1; L.forEach(function (x, i) { if (!x.ok) lm = i; }); if (lm < 0) return;
      var aft = L.slice(lm + 1), okA = aft.filter(function (x) { return x.ok; }).length; if (okA >= 2) return;
      var last = L[L.length - 1]; out.push({ id: id, miss: L[lm].d, last: last.d, n: okA, due: addD(last.d, okA ? 7 : 2) });
    });
    return out.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
  }
  // 4.110 : « Le tie-break du dimanche ». 16 coups au plus, tirés une fois pour la journée : d'abord 2 de ton chantier (tags),
  // puis des thèmes variés, jamais deux fois de suite le même thème, et pas un coup vu dans les 7 derniers jours s'il en reste d'autres.
  function mix(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; } // FNV-1a + brassage final : un vrai mélange
  function tb(day, log, tags) {
    tags = tags || []; var seen = {}, out = [], lastTh = "";
    (log || []).forEach(function (x) { if (daysBetween(x.d, day) < 7) seen[x.id] = 1; });
    var pool = L.filter(function (s) { return !seen[s.id] && s.th !== "dbl"; }); if (pool.length < 16) pool = L.filter(function (s) { return s.th !== "dbl"; });
    var hit = pool.filter(function (s) { return s.tg.some(function (t) { return tags.indexOf(t) >= 0; }); }).sort(function (a, b) { return mix(day + a.id) - mix(day + b.id); }).slice(0, 2);
    hit.forEach(function (s) { out.push(s.id); });
    var rest = pool.filter(function (s) { return out.indexOf(s.id) < 0; }).sort(function (a, b) { return mix(day + "tb" + a.id) - mix(day + "tb" + b.id); });
    while (out.length < 16 && rest.length) {
      lastTh = BY[out[out.length - 1]] ? BY[out[out.length - 1]].th : "";
      var i = 0; while (i < rest.length && rest[i].th === lastTh) i++; if (i >= rest.length) i = 0;
      out.push(rest.splice(i, 1)[0].id);
    }
    return out;
  }
  // Fin du tie-break : 7 points et 2 d'écart (au plus 16 points ; au-delà, le premier devant gagne)
  function tbEnd(me, ace, n) { return (Math.max(me, ace) >= 7 && Math.abs(me - ace) >= 2) || (n >= 16 && me !== ace); }
  // 4.191.0 : « Ton jeu contre Ace ». Chaque coup du jour vaut un point : juste, il est pour toi ; faux, pour Ace. Compté comme un vrai jeu (15, 30, 40,
  // égalité, avantage, 2 points d'écart). Un jour sans réponse n'existe pas dans le compte : rien à perdre. Tie-break et avant-match à part.
  // Renvoie le score affiché (me, ace), le jeu fini par le dernier point (won), la balle de jeu (gp) et les jeux gagnés dans le mois (gm, ga).
  function game(log, ym) {
    var a = 0, b = 0, gm = 0, ga = 0, won = "", last = "";
    (log || []).forEach(function (x) {
      if (x.tb || x.am || x.d === last) return; last = x.d; won = ""; if (x.ok) a++; else b++;
      if (Math.max(a, b) >= 4 && Math.abs(a - b) >= 2) { won = a > b ? "me" : "ace"; if (String(x.d).slice(0, 7) === ym) { if (a > b) gm++; else ga++; } a = b = 0; }
    });
    var P = ["0", "15", "30", "40"], adv = a >= 3 && b >= 3, sc = function (x, y) { return adv ? (x > y ? "Av." : "40") : P[x]; };
    return { me: sc(a, b), ace: sc(b, a), won: won, gp: a >= 3 && a > b ? "me" : b >= 3 && b > a ? "ace" : "", gm: gm, ga: ga };
  }
  root.COUPS = { game: game, TH: TH, LIST: L, BY: BY, pick: pick, month: month, plan: plan, review: review, tb: tb, tbEnd: tbEnd, MASTER: 4, BADGE: 20 };
})(typeof window !== "undefined" ? window : globalThis);
