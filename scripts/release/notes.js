// Notes de version des stores tirées du « Quoi de neuf » (NOTES dans web/app.js), en français.
// Écrit release_notes.json à la racine du build (Codemagic l'envoie à TestFlight, à l'App Store et à Google Play).
// Google Play limite à 500 caractères : on garde les premières pages entières qui tiennent.
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../../web/app.js"), "utf8");
const i = src.indexOf("  var NOTES = {"); if (i < 0) { console.error("NOTES introuvable"); process.exit(1); }
const block = src.slice(i, src.indexOf("\n    ]", i));
const pages = [...block.matchAll(/title: "((?:[^"\\]|\\.)*)", text: "((?:[^"\\]|\\.)*)"/g)].map(m => ({ t: m[1].replace(/\\"/g, '"'), x: m[2].replace(/\\"/g, '"') }));
if (!pages.length) { console.error("Aucune page dans le Quoi de neuf"); process.exit(1); }
// La version la plus récente : les pages jusqu'au 2e titre « Montée X.Y »
const cur = []; for (const p of pages) { if (cur.length && /^Montée \d/.test(p.t)) break; cur.push(p); }
let out = "";
for (const p of cur) { const l = (/^Montée \d/.test(p.t) ? p.x : p.t + " : " + p.x) + "\n"; if ((out + l).trim().length > 495) break; out += l; }
out = out.trim() || cur[0].x.slice(0, 495);
const file = process.argv[2] || "release_notes.json";
fs.writeFileSync(file, JSON.stringify([{ language: "fr-FR", text: out }], null, 2));
console.log("Notes de version (" + out.length + " caractères) :\n" + out);
