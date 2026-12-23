// 4.160.0 (Yann, 15/12/2026) : quiz du jour. Règle : chaque question a sa source, 3 réponses distinctes, a[0] = la bonne.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
global.window = global; require("../web/quiz.js"); const Z = global.QUIZ;
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
test("au moins 150 questions, sur les 3 niveaux et les 3 familles validées", () => {
  assert.ok(Z.Q.length >= 150);
  [1, 2, 3].forEach(l => assert.ok(Z.Q.filter(x => x.l === l).length >= 30));
  ["Règles", "Histoire", "Ton classement"].forEach(f => assert.ok(Z.Q.some(x => x.f === f)));
});
test("chaque question : id unique, source connue, 3 réponses distinctes, explication", () => {
  const ids = new Set();
  Z.Q.forEach(x => {
    assert.ok(!ids.has(x.id), x.id); ids.add(x.id);
    assert.ok(Z.SRC[x.s] && /^https:\/\//.test(Z.SRC[x.s].u), x.id);
    assert.strictEqual(new Set(x.a).size, 3, x.id);
    assert.ok(x.w && x.q, x.id);
  });
});
// 4.218.1 (Yann, 23/12/2026 : « franchement nul pour un niveau expert et même costaud »)
test("niveaux : Expert = des cas de jeu, jamais « qui a gagné en telle année » ; textes courts", () => {
  const an = l => Z.Q.filter(x => x.l === l && /^h[mw]\d{4}$/.test(x.id)).length;
  assert.strictEqual(an(3), 0); assert.ok(an(2) <= 15, "trop d'années en Costaud");
  assert.ok(Z.Q.filter(x => x.l === 3 && x.f === "Règles").length >= 30);
  ["r29", "r13", "r14"].forEach(id => assert.strictEqual(Z.Q.find(x => x.id === id).l, 1, id));
  Z.Q.forEach(x => { assert.ok(x.q.length <= 90, x.id + " question trop longue"); x.a.forEach(a => assert.ok(a.length <= 27, x.id + " réponse trop longue : " + a)); assert.ok(!/—| : \?$/.test(x.q + "|" + x.w) && !/ : \?$/.test(x.q), x.id); });
});
test("palmarès : la bonne réponse de chaque année est bien dans l'explication", () => {
  Z.Q.filter(x => /^h[mw]\d{4}$/.test(x.id)).forEach(x => assert.ok(x.w.indexOf(x.id.slice(2)) > 0 && x.w.indexOf(x.a[0].split(" ").pop()) >= 0, x.id));
});
test("l'accueil affiche la carte quiz en tête d'« Aujourd'hui »", () => {
  assert.match(APP, /'<h2 class="h3sec">Aujourd\\'hui' \+ tdStreak\(\) \+ \"<\/h2>\" \+ qzH \+ tdy/);
  assert.match(APP, /qzPick: function/);
});
test("notification du quiz : à un autre moment que le coup du jour, seulement si pas encore répondu", () => {
  assert.match(APP, /qm = hm != null && hm >= 15 \* 60 \? 12 \* 60 \+ 30 : 18 \* 60 \+ 30/);
  assert.match(APP, /if \(d <= now2 \|\| QZs\.log\[di\] \|\| sjMatchDay\(di\)\) continue;/);
  assert.match(APP, /var QZ_IDS = \[2610, 2611, 2612, 2613, 2614, 2615, 2616\]/);
});
test("Quoi de neuf 4.162 : chercher partout, puis le quiz, la montre, le capitaine", () => {
  assert.match(APP, /v: "4\.(16[2-9]|1[7-9]\d|[2-9]\d\d)\.\d+",/);
  assert.match(APP, /var PHARES = IOS \? \["pj191", "tc170", "cn169", "jm167", "sb171"\] : \["pj191", "tc170", "cn169", "ia168", "jm167"\]/); // 4.191 : le coup du jour jouable en tête ; 4.174 : la grosse version (tournoi cible, carnet, écran verrouillé, Siri, widget quiz)
  assert.match(APP, /hero: true, title: "Montée 4\.174"/);
  assert.match(APP, /k === "fd161"/);
});
