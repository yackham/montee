// Montée 4.97.1 (audit du 4/12) : la montre lit le contexte envoyé par l'iPhone avec une lecture tolérante (init(from:) écrit à la main).
// Un champ ajouté à WCtx mais oublié dans cette lecture reste toujours vide sur la montre, sans erreur (cas de « rt », ta routine, en 4.97.0).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");

function champsNonLus(fichier, struct, ext) {
  const src = fs.readFileSync(path.join(__dirname, "..", fichier), "utf8");
  const a = src.indexOf("struct " + struct + ": Codable {");
  assert.ok(a >= 0, struct + " introuvable");
  const corps = src.slice(a, src.indexOf("\n}\n", a));
  const champs = [...corps.matchAll(/^\s+var (\w+)\s*:/gm)].map((m) => m[1]);
  const i = src.indexOf("extension " + ext + " {\n    init(from decoder");
  assert.ok(i >= 0, "lecture tolérante de " + struct + " introuvable");
  const lecture = src.slice(i, src.indexOf("\n}\n", i));
  return champs.filter((c) => !lecture.includes("forKey: ." + c + ")"));
}

test("montre : chaque champ du contexte (WCtx) est lu", () => {
  assert.deepStrictEqual(champsNonLus("ios/App/MonteeWatch/Link.swift", "WCtx", "WCtx"), []);
});

test("complications : chaque champ du contexte (CCtx) est lu", () => {
  assert.deepStrictEqual(champsNonLus("ios/App/MonteeComplications/Complications.swift", "CCtx", "CCtx"), []);
});
