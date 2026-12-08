// 8/12/2026 : notes de version des stores (scripts/release/notes.js), jamais celles d'une vieille version
const test = require("node:test"), assert = require("node:assert");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const run = () => { const f = path.join(os.tmpdir(), "rn-" + process.pid + ".json"); execFileSync("node", [path.join(__dirname, "../scripts/release/notes.js"), f]); const t = JSON.parse(fs.readFileSync(f, "utf8"))[0].text; fs.unlinkSync(f); return t; };
test("notes de 500 caractères au plus, non vides", () => {
  const t = run(); assert.ok(t.length > 40 && t.length <= 500, t.length);
});
test("le texte des stores sert seulement s'il porte la version de l'app", () => {
  const f = path.join(__dirname, "../scripts/release/notes-store.txt");
  if (!fs.existsSync(f)) return;
  const v = fs.readFileSync(path.join(__dirname, "../android/app/build.gradle"), "utf8").match(/versionName "(\d+\.\d+)/)[1];
  const first = fs.readFileSync(f, "utf8").split("\n")[0];
  const t = run();
  if (first === "version: " + v) assert.ok(fs.readFileSync(f, "utf8").includes(t.split("\n")[0]));
  else assert.ok(!fs.readFileSync(f, "utf8").includes(t.split("\n")[0]));
});
