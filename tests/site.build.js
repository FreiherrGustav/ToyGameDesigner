// Generates site/ (static, deployable). Usage: python3 -I tests/site.assets.py && node tests/site.build.js
const fs = require("fs");
const ROOT = "https://thingamabox.app";
const TODAY = "2026-12-12";
const TAGLINE = "A tiny game maker where every piece does something.";
const EMAIL = "hello@thingamabox.app";
const OG = ROOT + "/og-image.png";
const OG_ALT = "The ThingamaBox logo: an open crate with a cupcake, a slime, a gem, a bomb and a star.";
const j = (o) => JSON.stringify(o, null, 2).replace(/</g, "\\u003c");

function head({ title, desc, path, robots = "index,follow", ld = [], extra = "" }) {
  const url = ROOT + path;
  return `<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${robots}">
<meta name="theme-color" content="#0d1842">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ThingamaBox">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${OG}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${OG_ALT}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${OG}">
<meta name="twitter:image:alt" content="${OG_ALT}">
${extra}${ld.map((o) => `<script type="application/ld+json">\n${j(o)}\n</script>\n`).join("")}`;
}
const ICONS = `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
`;
const CSS = `<style>
  :root { --navy:#0d1842; --navy2:#14235f; --yellow:#ffd166; --teal:#18c6c6; --text:#f2f4fb; --muted:#b9c0dc; }
  * { box-sizing: border-box; }
  html { background: var(--navy); }
  body { margin: 0; color: var(--text); background: var(--navy); font: 17px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Verdana, sans-serif; min-height: 100vh; display: flex; flex-direction: column; }
  a { color: var(--yellow); }
  a:hover { color: #fff; }
  a:focus-visible, .btn:focus-visible { outline: 3px solid var(--teal); outline-offset: 3px; }
  main { flex: 1 0 auto; width: 100%; max-width: 760px; margin: 0 auto; padding: 32px 20px 24px; }
  .logo { display: block; width: min(100%, 420px); height: auto; margin: 0 0 12px; image-rendering: auto; }
  .logo.sm { width: 150px; margin: 0; }
  .brand { display: inline-block; margin: 0 0 20px; }
  h1 { font-size: clamp(26px, 5vw, 38px); line-height: 1.15; margin: 8px 0 12px; }
  h2 { font-size: 22px; margin: 32px 0 8px; color: var(--yellow); }
  p, li { max-width: 62ch; }
  ul { padding-left: 22px; }
  li { margin: 6px 0; }
  .lead { font-size: 19px; color: var(--muted); margin: 0 0 22px; }
  .btn { display: inline-block; padding: 12px 22px; margin: 6px 10px 6px 0; border-radius: 8px; font-weight: 800; text-decoration: none; color: #14151e; background: var(--yellow); border: 3px solid #0a1030; box-shadow: 4px 4px 0 #0a1030; }
  .btn:hover { background: #fff; color: #14151e; }
  .btn.alt { background: var(--navy2); color: #fff; border-color: var(--teal); }
  .btn.alt:hover { background: var(--teal); color: #0a1030; }
  .note { color: var(--muted); font-size: 15px; }
  footer { flex: 0 0 auto; border-top: 2px solid var(--navy2); padding: 18px 20px 26px; text-align: center; font-size: 15px; color: var(--muted); }
  footer nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 20px; }
  code { overflow-wrap: anywhere; background: var(--navy2); padding: 1px 6px; border-radius: 4px; font-size: 0.92em; }
  table { border-collapse: collapse; width: 100%; max-width: 640px; margin: 8px 0; font-size: 15px; }
  th, td { text-align: left; padding: 7px 10px; border-bottom: 1px solid var(--navy2); vertical-align: top; }
  th { color: var(--yellow); }
</style>`;
const FOOT = `<footer><nav aria-label="Site"><a href="/">Home</a><a href="/play/">Make a game</a><a href="/teachers/">For teachers</a><a href="/privacy/">Privacy</a><a href="mailto:${EMAIL}">${EMAIL}</a></nav></footer>`;
const HOMELOGO = `<a class="brand" href="/" aria-label="ThingamaBox home"><img class="logo sm" src="/logo.png" width="666" height="329" alt="ThingamaBox"></a>`;
function page({ title, desc, path, body, robots, ld }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
${head({ title, desc, path, robots, ld })}${ICONS}${CSS}
</head>
<body>
${body}
${FOOT}
</body>
</html>
`;
}
const out = (p, s) => { fs.mkdirSync(require("path").dirname("site/" + p), { recursive: true }); fs.writeFileSync("site/" + p, s); };

// ---------- landing ----------
out("index.html", page({
  title: "ThingamaBox | Make a Game. Make a Mess. A Tiny Game Maker",
  desc: "ThingamaBox is a tiny game maker where every piece does something. Drop in a hero, ground and a goal, then break it, fix it and share your game.",
  path: "/",
  ld: [
    { "@context": "https://schema.org", "@type": "Organization", name: "ThingamaBox", url: ROOT + "/", logo: ROOT + "/icon-512.png", email: EMAIL },
    { "@context": "https://schema.org", "@type": "WebSite", name: "ThingamaBox", url: ROOT + "/", description: TAGLINE }
  ],
  body: `<main>
<img class="logo" src="/logo.png" width="666" height="329" alt="ThingamaBox: an open crate with a cupcake, a slime, a gem, a bomb and a star">
<h1>Make a game. Make a mess.</h1>
<p class="lead">${TAGLINE}</p>
<p>ThingamaBox is a game maker built from pieces: a hero, ground, an enemy, a goal, a cannon, a bomb, a fan, a black hole. Every piece already knows what it does, so you place it and watch what happens. There is nothing to write and no rules to set up.</p>
<p>Build a little level, press Play, then shake it all up with gravity flips, earthquakes and bomb storms. Save your game or send it to a friend as a single file.</p>
<p><a class="btn" href="/play/">Make a game</a><a class="btn alt" href="/teachers/">For teachers</a></p>
<p class="note">No account. No ads. Made for a keyboard on a computer or Chromebook.</p>
</main>`
}));

// ---------- privacy ----------
out("privacy/index.html", page({
  title: "ThingamaBox Privacy Policy: No Accounts, No Ads, No Tracking",
  desc: "ThingamaBox has no accounts, no ads and no tracking. Your games stay in your own browser unless you choose to download them or send them to someone.",
  path: "/privacy/",
  body: `<main>
${HOMELOGO}
<h1>Privacy</h1>
<p class="lead">ThingamaBox does not collect anything about you or your games.</p>
<p class="note">Effective ${TODAY}.</p>
<h2>What we don't do</h2>
<ul>
<li>There are no accounts and no sign-in.</li>
<li>There are no ads.</li>
<li>There is no analytics or tracking script.</li>
<li>The game does not load code, fonts or images from other websites, and it does not send your games anywhere.</li>
<li>It sets no cookies.</li>
</ul>
<h2>What is stored on your device</h2>
<p>The game keeps a few small items in your own browser. They never leave your device, and clearing your browser's site data removes them.</p>
<table>
<tr><th>Name</th><th>Why</th></tr>
<tr><td><code>toyGameDesigner.autosave.v1</code></td><td>Your current game, so it is still there when you come back.</td></tr>
<tr><td><code>toyGameDesigner.boardScale</code></td><td>The size you picked for the game board.</td></tr>
<tr><td><code>toyGameDesigner.tutorialDone</code></td><td>Remembers that you finished the short "Show me how" tutorial.</td></tr>
<tr><td><code>toyGameDesigner.surpriseOrder</code> (this tab only)</td><td>Where you are in the "Surprise me" list, until you close the tab.</td></tr>
</table>
<p class="note">The names start with <code>toyGameDesigner</code> because that was the project's working name. They are only labels.</p>
<h2>Saving and sharing</h2>
<p>"Save project" downloads a file to your computer, and "Share game" downloads your finished game as a single web page. Both are ordinary downloads. Nothing is uploaded. If you send either file to someone, that is your choice, and they will see whatever is in the game.</p>
<h2>This website's server</h2>
<p>Like any website, the server that delivers these pages can see that a page was requested, which includes your IP address. ThingamaBox does not add anything to that, and the pages do not ask your browser to contact any other site.</p>
<h2>Questions</h2>
<p>Write to <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>
</main>`
}));

// ---------- teachers ----------
out("teachers/index.html", page({
  title: "ThingamaBox for Teachers: A No-Account, Ad-Free Game Maker",
  desc: "A calm, ad-free game maker for classrooms and libraries. No accounts, no data collection, nothing to install. Kids build games from ready-made pieces.",
  path: "/teachers/",
  body: `<main>
${HOMELOGO}
<h1>ThingamaBox for teachers, librarians and parents</h1>
<p class="lead">${TAGLINE}</p>
<h2>What it is</h2>
<p>ThingamaBox is a game maker that runs in the web browser. Children place pieces on a board: a hero, ground, enemies, goals, cannons, bombs, fans and more. Each piece has a fixed behavior, so there is nothing to program. They can try their game at any moment, change it, and try it again.</p>
<h2>What kids can make</h2>
<ul>
<li>Platform games with gravity, jumping, ramps and bouncy floors.</li>
<li>Top-down chases and mazes with enemies and collectibles.</li>
<li>Puzzle rooms with buttons, gates, keys and locked doors.</li>
<li>Contraptions where a falling crate sets off a chain of events.</li>
</ul>
<p>Sample games and a short "Show me how" tutorial are built in.</p>
<h2>Privacy and cost</h2>
<ul>
<li>No accounts, so there is nothing for pupils to sign up for.</li>
<li>No ads and no tracking. The game does not contact other websites.</li>
<li>Games are stored in the browser on that computer. See the <a href="/privacy/">privacy page</a> for the exact list.</li>
</ul>
<h2>On school computers</h2>
<ul>
<li>It runs in the browser, with nothing to install. It was built and tested in Chromium-based browsers, the kind that runs on Chromebooks. It has not been tested on a school network, so if a filter blocks the site, ask your IT contact to allow <code>thingamabox.app</code>.</li>
<li>Playing needs a keyboard: arrow keys or WASD to move, Space to jump, E to grab and throw.</li>
<li>Once the page has loaded it keeps working without further internet use. It does not work offline from a cold start.</li>
<li>Because games live in the browser's storage on one computer, a pupil who switches computers should use "Save project" to take the game along.</li>
</ul>
<h2>Saving and sharing</h2>
<p>"Save project" downloads a small file. "Load project" opens it again on any computer. "Share game" downloads the finished game as a single web page that anyone can open by double-clicking it. Nothing is uploaded to any server.</p>
<h2>Ideas for class</h2>
<ul>
<li><strong>Build a level in ten minutes.</strong> Start with the tutorial, then ask pupils to add one thing they think will surprise a friend.</li>
<li><strong>Swap and play.</strong> Pupils save their games, trade files and write down one thing they liked and one thing that confused them.</li>
<li><strong>Make it harder, then fairer.</strong> Add a risky jump or an enemy, then check that the game can still be finished. A good talking point about fair challenge.</li>
<li><strong>Break it on purpose.</strong> Use the "Make a Mess" tab to shake a finished level, then rebuild it. It prompts discussion about cause and effect.</li>
</ul>
<h2>Contact</h2>
<p>Questions, or something not working in your setting? Write to <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>
<p><a class="btn" href="/play/">Make a game</a></p>
</main>`
}));

// ---------- 404 ----------
out("404.html", page({
  title: "Page Not Found: ThingamaBox",
  desc: "That page is not here. Head back to the ThingamaBox home page or start making a game.",
  path: "/404.html",
  robots: "noindex",
  body: `<main>
<a class="brand" href="/"><img class="logo" src="/logo.png" width="666" height="329" alt="ThingamaBox"></a>
<h1>That page wandered off.</h1>
<p class="lead">It is not here. Try one of these instead.</p>
<p><a class="btn" href="/">Home</a><a class="btn alt" href="/play/">Make a game</a></p>
</main>`
}));

// ---------- robots, sitemap ----------
out("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${ROOT}/sitemap.xml\n`);
out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  ["/", "/play/", "/teachers/", "/privacy/"].map((p) => `  <url><loc>${ROOT}${p}</loc><lastmod>${TODAY}</lastmod></url>\n`).join("") + `</urlset>\n`);

// ---------- _headers ----------
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
out("_headers", `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: ${CSP}
  Cache-Control: public, max-age=300, must-revalidate

/*.png
  Cache-Control: public, max-age=31536000, immutable

/*.ico
  Cache-Control: public, max-age=31536000, immutable
`);

// ---------- the game: /play/index.html (generated copy; the repo's index.html is untouched) ----------
let g = fs.readFileSync("index.html", "utf8");
const rep = (a, b, all) => { if (!g.includes(a)) throw new Error("missing: " + a.slice(0, 60)); g = all ? g.split(a).join(b) : g.replace(a, b); };
const GT = "ThingamaBox: A Tiny Game Maker for Kids and Curious Grown-Ups";
const GD = "Make a game with ready-made pieces: a hero, ground, enemies, cannons, bombs and more. ThingamaBox is a tiny game maker where every piece does something.";
// head: replace lines from <title> through the twitter:image placeholder
const a0 = g.indexOf("<title>"), a1 = g.indexOf("<link rel=\"icon\"");
if (a0 < 0 || a1 < a0) throw new Error("head anchors");
const gHead = head({
  title: GT, desc: GD, path: "/play/",
  ld: [{ "@context": "https://schema.org", "@type": "WebApplication", name: "ThingamaBox", description: TAGLINE, url: ROOT + "/play/",
    applicationCategory: "GameApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: "ThingamaBox", url: ROOT + "/" } }]
}).replace(/^<meta charset="UTF-8">\n<meta name="viewport"[^\n]*\n/, "");
g = g.slice(0, a0) + gHead + g.slice(a1);
rep('<div id="landingWordmark">TinyGameMaker</div>', '<div id="landingWordmark">ThingamaBox</div>');
rep('<h1 id="appTitle" style="display:none">TinyGameMaker</h1>', '<h1 id="appTitle" style="display:none">ThingamaBox</h1>');
rep('const APP_NAME = "TinyGameMaker";', 'const APP_NAME = "ThingamaBox";');
rep('document.title = APP_NAME + " — a toy for making games";', `document.title = ${JSON.stringify(GT)};`);
rep('const PRIVACY_URL = ""; // PLACEHOLDER: set to the privacy page before launch', 'const PRIVACY_URL = "/privacy/";');
rep('const CONTACT_URL = ""; // PLACEHOLDER: set to a mailto: or contact page before launch', `const CONTACT_URL = "mailto:${EMAIL}";`);
rep('const TELEMETRY_MODE = "flag";', 'const TELEMETRY_MODE = "off";');
// noscript + the visible intro (inside the landing screen, so the fullscreen editor layout is untouched)
rep("<body>\n", `<body>\n<noscript><div style="max-width:640px;margin:40px auto;padding:0 20px;color:#f2f2f2;font:17px/1.6 system-ui,sans-serif"><h1>ThingamaBox</h1><p>${TAGLINE} ThingamaBox is a game maker that runs in your browser, so it needs JavaScript turned on to work.</p><p><a href="/" style="color:#ffd166">Back to the ThingamaBox home page</a></p></div></noscript>\n`);
rep('<div id="landingTrust">Free. No account. Nothing leaves your browser.</div>',
  '<div id="landingTrust">Free. No account. Nothing leaves your browser.</div>\n    <p id="landingAbout">ThingamaBox is a game maker built from ready-made pieces. Place a hero, some ground and a goal, then press Play. Add cannons, bombs, fans and enemies, and see what happens. Save your game, or share it as one file. <a href="/teachers/">For teachers</a></p>');
rep("  #landingTrust { margin-top: 16px;", "  #landingAbout { position: absolute; right: 24px; top: 116px; width: min(300px, 30vw); margin: 0; padding: 12px 14px; font-size: 13px; line-height: 1.45; color: #e6e8f2; background: rgba(10,10,18,0.66); border: 1px solid rgba(255,255,255,0.18); border-radius: 10px; }\n  #landingAbout a { color: var(--accent); }\n  @media (max-width: 700px) { #landingAbout { position: static; width: auto; max-width: 360px; margin: 14px 0 0; padding: 0; background: none; border: 0; text-shadow: 0 1px 4px #000; } }\n  #landingTrust { margin-top: 16px;");
fs.mkdirSync("site/play", { recursive: true });
fs.writeFileSync("site/play/index.html", g);
console.log("built; play size", g.length);
