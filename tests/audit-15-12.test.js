// 4.158.0 (audit du 15/12) : pile de retour gardée au rechargement, bouton collé en bas à l'arrivée, + de la montre à côté de l'heure
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const CSS = fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8");
const SW = fs.readFileSync(path.join(__dirname, "../ios/App/MonteeWatch/Views.swift"), "utf8");
test("la pile de retour est relue au démarrage et gardée à chaque changement d'écran", () => {
  assert.match(APP, /sessionStorage\.getItem\("montee\.nav"\)/);
  assert.match(APP, /UI\.menu = !!mnBack; stackKeep\(\);/);
});
test("Bienvenue et l'arrivée : le bouton principal est dans le bloc collé en bas", () => {
  assert.match(APP, /<div class="ob-cta">' \+ \(NATIVE \? '<button class="btn primary" data-a="wConnect">/);
  assert.match(APP, /<div class="ob-cta"><button class="btn primary" data-a="arrNext">Suite<\/button><\/div>/);
  assert.match(APP, /<div class="ob-cta"><a class="btn primary" href="#\/" data-a="arrNotif">/);
  assert.match(CSS, /\.ob-cta \{ position: sticky; bottom: 0;/);
});
test("montre : le + est dans la barre de l'heure, plus d'espace vide sous l'heure", () => {
  assert.match(SW, /ToolbarItem\(placement: \.topBarLeading\)/);
  assert.doesNotMatch(SW, /c\.lastM == nil \{ Color\.clear\.frame\(height: 18\) \}/);
});
test("montre façon Bevel : calendrier à droite (heure centrée), classement en titre avant les cartes du jour", () => {
  assert.match(SW, /ToolbarItem\(placement: \.topBarTrailing\) \{\s*NavigationLink \{ AVenirView\(\) \}/);
  const h = SW.slice(SW.indexOf("struct HomeView"));
  assert.ok(h.indexOf('"montée" : (c.next.isEmpty') < h.indexOf("DayCard(day: dy)"));
});
test("rond ▶ d'Aujourd'hui : icône foncée sur le jaune", () => {
  assert.match(CSS, /:root:not\(\[data-skin="retro"\]\) \.sj1-go \{ color: #121212; \}/);
});
