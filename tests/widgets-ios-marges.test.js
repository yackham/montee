// 4.108.1 : sur iPhone (iOS 17+), un widget dessiné en image doit couper les marges d'Apple,
// sinon l'image s'affiche réduite dans un cadre blanc ou noir (Ace, Ce qui arrive, Ton équipe, Tes chances, Ta forme, Ton sac).
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../ios/App/MonteeWidgets/MonteeWidgets.swift"), "utf8");
test("chaque widget image coupe les marges d'Apple", () => {
  const blocs = src.split(/struct \w+: Widget \{/).slice(1).filter((b) => /ImgProvider\(/.test(b.split(/\n\}\n/)[0]));
  assert.ok(blocs.length >= 14, "widgets image trouvés : " + blocs.length);
  blocs.forEach((b) => {
    const corps = b.split(/\n\}\n/)[0], kind = (/kind: "(\w+)"/.exec(corps) || [])[1];
    assert.ok(/\.contentMarginsDisabled\(\)/.test(corps), kind + " sans .contentMarginsDisabled()");
  });
});
