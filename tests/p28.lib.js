// Shared harness for the "my-project_28" Rampart level work: loads a project into a hooked temp copy of index.html with rAF off (manual ticking).
const fs = require("fs"), os = require("os"), path = require("path");
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
exports.open = async function (projPath, opts = {}) {
  let src = fs.readFileSync(opts.html || path.join(__dirname, "..", "index.html"), "utf8");
  const anchor = 'if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
  if (!src.includes(anchor)) throw new Error("anchor missing");
  src = src.replace(anchor, anchor + `window.__kill = () => consumeLifeIfPlaying(false); window.__m = { restoreProjectSnapshot, activateRoom, tick, enterPlayMode, rooms: () => rooms, get actors() { return actors; }, get board() { return board; }, get player() { return actors.find(a => a.isPlayer); }, actorDefs: () => actorDefs, keys, get lives() { return lives; }, get ended() { return playSessionEnded; }, get appMode() { return appMode; }, get camX() { return cameraX; }, setPan: c => { editorPanCol = c; }, renderGame, gameNow, advanceGameClock, get ready() { return playReadyUntil; }, setReady: v => { playReadyUntil = v; }, get cp() { return checkpoint; }, clearAllEnemyCount, setGamePaused, triggerCannon, geometryAt, TILE: TILE };\n`);
  if (opts.inject) src = opts.inject(src);
  src = src.replace("requestAnimationFrame(frame);", "/*raf off*/");
  const tmp = path.join(os.tmpdir(), "p28_" + process.pid + ".html"); fs.writeFileSync(tmp, src);
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const page = await b.newPage({ viewport: { width: opts.w || 1366, height: opts.h || 768 } });
  const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
  await page.goto("file://" + tmp + "#t"); await page.waitForFunction(() => window.__m);
  const json = fs.readFileSync(projPath, "utf8");
  await page.evaluate((j) => { const s = JSON.parse(j); const d = s.data || s; window.__proj = d; window.__m.restoreProjectSnapshot(structuredClone(d)); window.__m.activateRoom(d.currentRoomId != null ? d.currentRoomId : d.rooms[0].id); }, json);
  return { b, page, errs, tmp };
};
