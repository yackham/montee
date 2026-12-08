// Notes de version des stores, en français. Écrit release_notes.json à la racine du build
// (Codemagic l'envoie à TestFlight, à l'App Store et à Google Play). Google Play limite à 500 caractères.
// 1. Si scripts/release/notes-store.txt existe et que sa 1re ligne « version: X.Y » est celle de l'app
//    (versionName de build.gradle), on prend ce texte écrit pour les stores (validé par Yann).
// 2. Sinon, on tire les notes du « Quoi de neuf » (NOTES dans web/app.js) : la page d'en-tête (hero)
//    de la version la plus récente, puis ses pages « titre : texte » tant que ça tient.
//    (8/12/2026 : l'ancienne lecture ne voyait plus les pages au nouveau format head/bub/vis
//    et renvoyait des notes d'une vieille version.)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../..");
const MAX = 495;
const unq = (s) => s.replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\u00a0/g, " ");
const field = (line, k) => { const m = line.match(new RegExp("\\b" + k + ': "((?:[^"\\\\]|\\\\.)*)"')); return m ? unq(m[1]) : null; };

function versionApp() {
  const g = fs.readFileSync(path.join(ROOT, "android/app/build.gradle"), "utf8").match(/versionName "(\d+)\.(\d+)/);
  return g ? g[1] + "." + g[2] : "";
}

function depuisFichier() {
  const f = path.join(__dirname, "notes-store.txt");
  if (!fs.existsSync(f)) return null;
  const lines = fs.readFileSync(f, "utf8").split("\n");
  const m = (lines[0] || "").match(/^version:\s*(\d+\.\d+)/);
  if (!m || m[1] !== versionApp()) return null;
  return lines.slice(1).join("\n").trim();
}

function depuisQuoiDeNeuf() {
  const src = fs.readFileSync(path.join(ROOT, "web/app.js"), "utf8");
  const i = src.indexOf("  var NOTES = {"); if (i < 0) throw new Error("NOTES introuvable");
  const block = src.slice(i, src.indexOf("\n    ]", i));
  const pages = block.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("{") && /\btitle: "/.test(l) && /\btext: "/.test(l))
    .map((l) => ({ hero: /\bhero: true\b/.test(l), t: field(l, "title"), x: field(l, "text") }));
  if (!pages.length) throw new Error("Aucune page dans le Quoi de neuf");
  const cur = []; for (const p of pages) { if (cur.length && p.hero) break; cur.push(p); }
  let out = "";
  for (const p of cur) { const l = (p.hero ? p.x : "• " + p.t + " : " + p.x) + "\n"; if ((out + l).trim().length > MAX) break; out += l; }
  return out.trim() || cur[0].x.slice(0, MAX);
}

let out = depuisFichier() || depuisQuoiDeNeuf();
if (out.length > MAX) out = out.slice(0, MAX);
const file = process.argv[2] || "release_notes.json";
fs.writeFileSync(file, JSON.stringify([{ language: "fr-FR", text: out }], null, 2));
console.log("Notes de version (" + out.length + " caractères) :\n" + out);
