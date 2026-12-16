// Copie l'app web (dossier web/) dans www/, que Capacitor embarque dans l'app iPhone.
// 4.121.0 (audit P5) : app.js est allégé au passage (commentaires et blancs retirés, AUCUN nom changé, aucune
// réécriture du code) : 3,7 Mo → 2,7 Mo, 1er affichage ~20 % plus rapide. Si l'outil manque ou échoue, la copie
// reste l'originale : le build ne casse jamais à cause de ça. tenup.js n'est pas touché (son code est injecté
// tel quel dans la page Ten'Up).
const fs = require("fs"), path = require("path");
const src = path.join(__dirname, "../web"), dst = path.join(__dirname, "../www");
fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log("App web copiée dans www/");

(async function () {
  if (process.env.MONTEE_NO_MIN) return;
  const f = path.join(dst, "app.js"), code = fs.readFileSync(f, "utf8");
  try {
    const { minify } = require("terser");
    const r = await minify(code, { compress: false, mangle: false, format: { comments: false } });
    if (!r.code || r.code.length < code.length * 0.5) throw new Error("sortie suspecte");
    new Function(r.code); // doit rester du JavaScript valide
    fs.writeFileSync(f, r.code);
    console.log("app.js allégé : " + Math.round(code.length / 1024) + " Ko → " + Math.round(r.code.length / 1024) + " Ko");
  } catch (e) {
    console.log("app.js copié tel quel (" + (e && e.message || e) + ")");
  }
})();

// 4.172 (audit C8) : styles.css allégé (même garde-fou : au moindre doute, la copie reste l'originale).
(function () {
  if (process.env.MONTEE_NO_MIN) return;
  const f = path.join(dst, "styles.css"), css = fs.readFileSync(f, "utf8");
  try {
    const out = require("./min-css.js").minCss(css), cnt = (s, ch) => s.split(ch).length;
    if (out.length < css.length * 0.4 || cnt(out, "{") !== cnt(css.replace(/\/\*[\s\S]*?\*\//g, ""), "{")) throw new Error("sortie suspecte");
    fs.writeFileSync(f, out);
    console.log("styles.css allégé : " + Math.round(css.length / 1024) + " Ko → " + Math.round(out.length / 1024) + " Ko");
  } catch (e) {
    console.log("styles.css copié tel quel (" + (e && e.message || e) + ")");
  }
})();
