// 4.214.0 : le calendrier des indispos d'un tournoi place chaque jour sous le bon jour de la semaine et dit l'état de chacun.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const i = APP.indexOf("  function dzBar("), j = APP.indexOf("  function dzLoad(", i), J = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const min = (h) => { const m = h.split(":"); return +m[0] * 60 + +m[1]; };
const { dzCal, dzBar, dzPart } = new Function("E", "JOURS", "MOIS", "dN", "esc", "dzSl", "hbPc", "skBar", "coHour", APP.slice(i, j) + "return { dzCal, dzBar, dzPart };")(
  { parseDate: (s) => new Date(s + "T12:00:00") }, J, ["janv."].concat(Array(10).fill(""), "déc."), (d) => d.getDate(), String, (z) => z.from + "-" + z.to, (h) => ((min(h) / 60 - 8) / 15 * 100).toFixed(2) + "%", () => "<i></i>", String);

test("les cases vides calent le premier jour sous le bon jour", () => {
  for (const [iso, n] of [["2026-12-28", 0], ["2026-12-31", 3], ["2027-01-03", 6]]) assert.strictEqual(dzCal([iso]).split("<span></span>").length - 1, n, iso);
});
test("chaque jour dit s'il est dispo, pas dispo ou à vérifier, et ouvre sa feuille", () => {
  const z = [{ from: "18:30", to: "22:00" }], at = 'data-a="dzDay"';
  const h = dzCal(["2026-12-31"], [{ iso: "2026-12-31", d: { slots: z }, at }, { iso: "2027-01-01", d: { slots: [], ex: true }, off: true, at }, { iso: "2027-01-02", d: { slots: z, amb: true }, at: "" }]);
  assert.match(h, /<button data-a="dzDay" class="dzc-d" aria-label="jeudi 31 déc. : 18:30-22:00"/);
  assert.match(h, /class="dzc-d dzc-o" aria-label="vendredi 1 janv. : pas dispo"/);
  assert.match(h, /<span role="img" class="dzc-d dzc-q" aria-label="samedi 2 janv. : à vérifier"/);
});
test("la barre va de 8 h à 23 h", () => {
  assert.match(dzBar([{ from: "08:00", to: "23:00" }]), /top:0\.00%;bottom:0\.00%/);
  assert.match(dzBar([{ from: "08:00", to: "15:30" }], 1), /dzc-h"><i style="left:0\.00%;right:50\.00%/);
});
test("une partie : seulement si des heures d'habitude manquent", () => {
  const h = [{ from: "18:30", to: "22:00" }];
  assert.ok(dzPart(h, [{ from: "14:00", to: "19:00" }]));
  assert.ok(!dzPart(h, [{ from: "14:00", to: "23:00" }]));
  assert.ok(!dzPart(h, [{ from: "20:00", to: "22:00" }, { from: "18:00", to: "20:00" }]));
  assert.ok(dzPart(h, [{ from: "18:30", to: "19:00" }, { from: "20:00", to: "22:00" }]));
  assert.ok(!dzPart([], h));
});
test("l'heure habituelle est dite une fois par jour de la semaine, les exceptions dans leur case", () => {
  const z = (a) => [{ from: a, to: "22:00" }], W = [z("18:30"), z("18:30"), z("19:30"), z("18:30"), z("18:30"), z("14:00"), []];
  const h = dzCal(["2027-01-04"], [{ iso: "2027-01-04", d: { slots: W[0] }, at: "" }, { iso: "2027-01-05", d: { slots: z("20:00"), ex: true }, part: true, at: "" }], W);
  assert.match(h, /M<small>19:30<\/small>/); assert.match(h, /D<small>non<\/small>/);
  assert.match(h, /<b>4<\/b><\/span>/); assert.match(h, /dzc-p"[^>]*><b>5<\/b><small>20:00<\/small>/);
});
