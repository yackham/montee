// Lance les builds Codemagic d'une bêta ou d'une mise en prod, APRÈS avoir vérifié qu'il reste assez
// de minutes gratuites Mac ce mois-ci (250 min/mois sur un compte personnel depuis le 16/12/2026, remises à zéro le 1er ;
// décembre 2026 : Codemagic rembourse les minutes 251 à 500, la limite reste donc 500 jusqu'au 31/12).
// Usage : CODEMAGIC_TOKEN=… node scripts/release/codemagic.js <beta|prod|minutes> [defaut|ios|android|tout] (défaut : bêta = ios, prod = tout)
// Rien n'est lancé si les minutes ne peuvent pas être lues ou s'il n'en reste pas assez.
const API = "https://codemagic.io";
const TOKEN = process.env.CODEMAGIC_TOKEN, REPO = process.env.CODEMAGIC_REPO || "montee";
const FREE = +(process.env.CODEMAGIC_FREE_MIN || (new Date() < new Date("2027-01-01T00:00:00Z") ? 500 : 250)), /* Yann 16/12/2026 : 250 dès janvier */ MARGE = +(process.env.CODEMAGIC_MARGE_MIN || 0);
const WF = { beta: { ios: "ios-testflight", android: "android-beta" }, prod: { ios: "ios-appstore", android: "android-prod" }, aab: { android: "android-playstore" } };
// aab (Yann, 6/12) : construit le .aab Play Store sans le publier (à importer à la main dans la Play Console)
const COUT = { ios: 10, android: 10 }; // minutes Mac réservées avant de lancer (Yann, 6/12 : un build dure 3 à 4 min, marge de 10 min)
const kind = process.argv[2];
let plat = process.argv[3] || "defaut";
const out = (s) => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) require("fs").appendFileSync(process.env.GITHUB_STEP_SUMMARY, s + "\n"); };
const stop = (s) => { out("❌ " + s); process.exit(1); };
async function get(url) { const r = await fetch(API + url, { headers: { "x-auth-token": TOKEN, accept: "application/json" } }); if (!r.ok) throw new Error(url + " → HTTP " + r.status); return r.json(); }
const mois0 = () => { const d = new Date(); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
// Minutes Mac du mois sur le compte personnel (tous les projets : Montée, Vitre…) : la durée de chaque build commencé ce mois-ci, arrondie à la minute supérieure
async function minutesDuMois(team) {
  let tot = 0, n = 0, cursor = null; const t0 = mois0();
  for (let page = 0; page < 30; page++) {
    const j = await get("/api/v3/teams/" + team + "/builds?page_size=100" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""));
    const L = j.data || []; let vieux = false;
    for (const b of L) {
      const s = Date.parse(b.started_at || ""); if (!s) continue; // jamais démarré : rien de consommé
      if (s < t0) { vieux = true; continue; }
      if (b.instance_type && !/mac/i.test(b.instance_type)) continue; // seules les machines Mac comptent dans les minutes gratuites
      tot += Math.ceil(Math.max(0, (Date.parse(b.finished_at || "") || Date.now()) - s) / 60000); n++;
    }
    if (vieux || !j.cursor || !L.length) break; cursor = j.cursor;
  }
  return { tot, n };
}
(async () => {
  if (!TOKEN) stop("Le secret CODEMAGIC_TOKEN manque dans GitHub (Settings › Secrets and variables › Actions).");
  if (!/^(beta|prod|minutes|aab)$/.test(kind || "")) stop("Usage : beta | prod | minutes | aab");
  // Vitre : bêta iPhone (6/12) et bêta Android en test interne (8/12, workflow android-beta) ; ni prod ni .aab seul pour l'instant
  if (REPO === "vitre" && (kind === "prod" || kind === "aab")) stop("Vitre : seule la bêta (iPhone, Android) est automatisée pour l'instant. Rien n'est lancé.");
  let team, app, m;
  try {
    team = ((await get("/api/v3/user/teams")).data || []).find((t) => t.personal);
    app = ((await get("/api/v3/user/apps?page_size=100")).data || []).find((a) => !a.archived && (a.name || "").toLowerCase().replace(/é/g, "e").includes(REPO));
  } catch (e) { stop("Codemagic ne répond pas (" + e.message + ") : rien n'est lancé."); }
  if (!team) stop("Compte personnel Codemagic introuvable : rien n'est lancé.");
  if (!app && kind !== "minutes") stop("App « " + REPO + " » introuvable dans Codemagic : rien n'est lancé.");
  try { m = await minutesDuMois(team.id); } catch (e) { stop("Impossible de lire les minutes du mois (" + e.message + ") : rien n'est lancé."); }
  const reste = FREE - m.tot;
  out("Minutes Mac utilisées ce mois-ci : " + m.tot + " / " + FREE + " (" + m.n + " builds, tous projets). Reste : " + reste + " min.");
  if (kind === "minutes") return;
  // Par défaut (Yann, 6/12) : bêta = iPhone seul ; prod = les deux
  if (!plat || plat === "defaut") plat = kind === "beta" ? "ios" : kind === "aab" ? "android" : "tout";
  const plats = kind === "aab" ? ["android"] : plat === "tout" ? ["ios", "android"] : [plat];
  const besoin = plats.reduce((s, p) => s + COUT[p], 0);
  if (reste - besoin < MARGE) stop("Pas assez de minutes gratuites : il en faut environ " + besoin + " (+ " + MARGE + " de marge), il en reste " + reste + ". Rien n'est lancé.");
  // Prod Android : construite depuis le code de la dernière bêta (étiquette beta-testee), jamais depuis main
  // qui a pu bouger depuis. La prod iPhone, elle, soumet le dernier build TestFlight (rien à compiler).
  const ref = (k, p) => (k === "prod" && p === "android" ? { tag: "beta-testee" } : { branch: process.env.BRANCHE || "main" });
  if (kind === "prod" && plats.includes("android") && !process.env.BETA_TESTEE) stop("Aucune bêta lancée par l'automatisation (étiquette beta-testee absente) : rien n'est lancé.");
  for (const p of plats) {
    const wf = WF[kind][p];
    const r = await fetch(API + "/api/v3/apps/" + app.id + "/builds", { method: "POST", headers: { "x-auth-token": TOKEN, "content-type": "application/json" }, body: JSON.stringify(Object.assign({ workflow_id: wf }, ref(kind, p))) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) stop("Codemagic a refusé " + wf + " (HTTP " + r.status + ") " + JSON.stringify(j));
    out("✅ " + wf + " lancé : https://codemagic.io/app/" + app.id + "/build/" + j.id);
  }
})();
