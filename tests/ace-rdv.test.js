// 4.111.0 (Yann, 7/12/2026) : le rendez-vous d'Ace, un par jour au plus, et un seul Ace par jour dans la file commune.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const app = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(app.match(/  \/\/ ——— RDV début[\s\S]*?  \/\/ ——— RDV fin/)[0] + "\n" + app.match(/  \/\/ ——— NQ début[\s\S]*?  \/\/ ——— NQ fin/)[0] + "\nthis.rdvPlan = rdvPlan; this.nqPlan = nqPlan;", ctx);
const X = { cq: { t: "Le coup du jour", b: "b" }, tb: { t: "Le tie-break du dimanche", b: "b" }, don: { t: "Ta donnée de la semaine", b: "63 %" } };
const plan = (o) => ctx.rdvPlan(Object.assign({ now: new Date("2026-12-08T07:00:00"), hm: 12 * 60 + 30, ign: 0 }, X, o)); // mardi 8 décembre
const days = (L) => L.map((n) => n.schedule.at.getDay() + "@" + n.schedule.at.getHours() + ":" + String(n.schedule.at.getMinutes()).padStart(2, "0") + "#" + n.id);

test("une semaine type : coup du jour à ton heure, donnée le vendredi, tie-break le dimanche, rien le lundi", () => {
  assert.deepEqual(days(plan({})), ["2@12:30#2603", "3@12:30#2604", "4@12:30#2605", "5@18:30#2602", "6@12:30#2606", "0@10:00#2601"]);
});
test("un par jour au plus : le débrief prend la place du coup du jour", () => {
  const L = plan({ dbf: { at: new Date("2026-12-08T07:30:00").getTime(), won: true, t: "Ton débrief est prêt", b: "b" } });
  assert.equal(L[0].id, 2600); assert.equal(L.filter((n) => n.schedule.at.getDate() === 8).length, 1);
});
test("jamais le soir d'une défaite : le débrief attend le lendemain 8 h 30, et rien d'autre ce jour-là", () => {
  const L = plan({ now: new Date("2026-12-08T20:40:00"), lostToday: true, dbf: { at: new Date("2026-12-08T20:30:00").getTime(), won: false, t: "Ton débrief est prêt", b: "b" } });
  assert.equal(L[0].id, 2600); assert.equal(L[0].schedule.at.toString(), new Date("2026-12-09T08:30:00").toString());
  assert.ok(!L.some((n) => n.schedule.at.getDate() === 8));
});
test("coup du jour déjà joué : pas de rappel aujourd'hui ; heure gardée entre 8 h et 21 h", () => {
  assert.ok(!plan({ cqDone: true }).some((n) => n.schedule.at.getDate() === 8));
  assert.equal(plan({ hm: 23 * 60 })[0].schedule.at.getHours(), 21);
});
test("3 rendez-vous ignorés : seulement le dimanche (et le débrief)", () => {
  assert.deepEqual(days(plan({ ign: 3 })), ["0@10:00#2601"]);
});
test("pas de donnée chiffrée : pas de notification « donnée de la semaine »", () => {
  assert.ok(!plan({ don: null }).some((n) => n.id === 2602));
});
test("la file commune : un seul Ace par jour (le lundi, « Ton lundi » d'abord)", () => {
  const n = (id, s) => ({ id, title: "n" + id, body: "", schedule: { at: new Date(s) } }), w = {};
  [n(1400, "2026-12-14T08:30:00"), n(2420, "2026-12-14T18:00:00"), n(1600, "2026-12-14T19:00:00"), n(2603, "2026-12-15T12:30:00")].forEach((x) => (w[x.id] = x));
  assert.deepEqual(ctx.nqPlan(w, new Date("2026-12-14T07:00:00"), {}).map((x) => x.id), [1400, 1600, 2603]);
});
test("branché : réglage rdv, liens ouverts, file commune", () => {
  assert.match(app, /row\("rdv", "Le rendez-vous d'Ace"/);
  assert.match(app, /case "debrief":/); assert.match(app, /case "carnet":/);
  assert.match(app, /nqSet\(RDV_IDS\.map/);
});
test("jamais deux fois le même numéro, quel que soit le jour de départ", () => {
  for (let d = 7; d <= 13; d++) { const ids = plan({ now: new Date(2026, 11, d, 7), don: null }).map((n) => n.id); assert.equal(new Set(ids).size, ids.length); }
});
test("Courbes : la carte profil de compétiteur reprend compSkills et aceCh, la ligne « Ton bilan avec Ace » reste en secours", () => {
  const f = app.match(/function cpxCardHtml\(\) \{[\s\S]*?\n  \}/)[0];
  assert.match(f, /compSkills\(\)/); assert.match(f, /aceCh\(\)/); assert.match(f, /compFlower\(P, 64, null, !sup\)/);
  assert.match(app, /if \(cpx\) s \+= cpx \+ bdS; else if \(!SK\) s \+= '<button class="card mmo-det"/);
});
