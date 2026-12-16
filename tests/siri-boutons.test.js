// Montée 4.167.0 : Siri, Centre de contrôle, écran verrouillé, bouton Action (iPhone et montre).
// Vérifie que les phrases affichées dans Réglages › Siri et boutons sont bien celles déclarées à Siri,
// que chaque phrase contient le nom de l'app (exigé par Apple) et que chaque lien ouvert par Siri est connu de openLink.
const test = require("node:test"), assert = require("node:assert");
const fs = require("node:fs"), path = require("node:path");
const R = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const app = R("web/app.js"), ios = R("ios/App/App/AppDelegate.swift"), watch = R("ios/App/MonteeWatch/MonteeWatchApp.swift");
const widgets = R("ios/App/MonteeWidgets/MonteeWidgets.swift"), compl = R("ios/App/MonteeComplications/Complications.swift");

const phrases = (src, provider) => {
  const i = src.indexOf("struct " + provider + ": AppShortcutsProvider"); assert.ok(i >= 0, provider + " absent");
  return [...src.slice(i).matchAll(/"([^"\n]*\\\(\.applicationName\)[^"\n]*)"/g)].map((m) => m[1]);
};

test("chaque phrase Siri contient le nom de l'app, une seule fois", () => {
  for (const [src, prov] of [[ios, "MonteeShortcuts"], [watch, "MonteeWatchShortcuts"]]) {
    const ph = phrases(src, prov); assert.ok(ph.length >= 10, prov);
    for (const p of ph) assert.strictEqual(p.split("\\(.applicationName)").length, 2, p);
    assert.strictEqual(new Set(ph).size, ph.length, prov + " : phrase en double");
  }
});

test("les phrases montrées dans Réglages sont celles que Siri connaît (iPhone et montre)", () => {
  const m = /var SIRI_PH = (\[[\s\S]*?\]\]);/.exec(app); assert.ok(m, "SIRI_PH absent");
  const shown = eval(m[1]).map((x) => x[2].replace(/ \?$/, "").replace("Montée", "\\(.applicationName)"));
  const iph = phrases(ios, "MonteeShortcuts"), wph = phrases(watch, "MonteeWatchShortcuts");
  for (const p of shown) { assert.ok(iph.includes(p), "iPhone : " + p); assert.ok(wph.includes(p), "montre : " + p); }
});

test("chaque lien ouvert par Siri ou un bouton est connu de openLink", () => {
  const go = [...ios.matchAll(/MonteeSiri\.go\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.deepStrictEqual(go.sort(), ["accueil", "lancer/entrainement", "lancer/match", "lancer/seance"]);
  const ol = app.slice(app.indexOf("function openLink(url)"), app.indexOf("function openLink(url)") + 9000);
  for (const g of go) assert.ok(ol.indexOf('case "' + g.split("/")[0] + '"') >= 0, g);
  assert.ok(/case "lancer": siriLaunch\(/.test(ol));
  for (const k of ["match", "entrainement", "seance"]) assert.ok(app.indexOf('"' + k + '"') >= 0);
});

test("les intentions des boutons existent dans l'app ET dans l'extension (même nom)", () => {
  for (const n of ["MonteeLaunchMatchIntent", "MonteeOpenRankIntent"]) { assert.ok(ios.includes("struct " + n + ": AppIntent"), n); assert.ok(widgets.includes("struct " + n + ": AppIntent"), n); }
  assert.ok(watch.includes("struct MonteeWatchMatchIntent: AppIntent") && compl.includes("struct MonteeWatchMatchIntent: AppIntent"));
  for (const src of [ios, watch, widgets, compl]) assert.ok(/static var openAppWhenRun: Bool = true/.test(src));
});

test("les réponses de Siri viennent des données des widgets, et vont aussi à la montre", () => {
  assert.ok(/try \{ d\.siri = siriData\(d\); \} catch/.test(app));
  assert.ok(/siri: d\.siri \|\| null/.test(app));
  assert.ok(R("ios/App/MonteeWatch/Link.swift").includes("siri = try? c.decodeIfPresent(WSiri.self, forKey: .siri)"));
  assert.ok(/obj\["siri"\]/.test(ios));
});

test("« Montee » sans accent déclaré comme nom de l'app (Siri reconnaît mal l'accent)", () => {
  for (const p of ["ios/App/App/Info.plist", "ios/App/MonteeWatch/Info.plist"]) assert.ok(/<key>INAlternativeAppNames<\/key>[\s\S]*<string>Montee<\/string>/.test(R(p)), p);
  assert.ok(/developmentRegion = fr;/.test(R("ios/App/App.xcodeproj/project.pbxproj")));
});
