// 4.142.0 (Yann, 9/12) : « Personnaliser » un partage à la Bevel (fond série ou surface, Ace / matchs / chiffres), plus d'option « Texte »
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
test("plus d'option Texte dans la feuille Partager", () => { assert.ok(!src.includes('["txt", "Texte"]')); assert.ok(!/shvF === "txt"/.test(src)); /* 4.194 : le format a disparu du code, plus rien à rattraper */ });
test("fonds proposés : la série et les 4 surfaces, ni photo ni sombre", () => {
  assert.match(src, /\["", "gazon", "terre", "dur", "indoor"\]\.map\(sw\)/);
  const f = src.slice(src.indexOf("function shvDrawDA("), src.indexOf("function shvDrawDA(") + 2000);
  assert.ok(!/transparent|"sombre"/.test(f));
});
test("le choix est retenu et lu par le dessin", () => {
  assert.match(src, /S\.shvO \|\| \{\}\), bg = SHV_SURF\[O\.bg\] \? O\.bg : shvSurfOf\(V\)/);
  assert.match(src, /shvBg: function/); assert.match(src, /el\.dataset\.a === "shvOpt"/);
});
test("un interrupteur seulement s'il y a la chose sur l'image", () => {
  assert.match(src, /\(V\.say \? tg\("ace"/); assert.match(src, /\(V\.rows && V\.rows\.length \? tg\("rows"/); assert.match(src, /\(hasT \? tg\("tiles"/);
});
