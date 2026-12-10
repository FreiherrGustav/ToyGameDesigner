// Dev tool (not shipped): the new FIRST room of the Monster's Den, "The Monster's Lair" (a temple entrance with an
// idol-and-weight puzzle). Called by den.makeover.gen.js when LAIR=1; mutates the assembled project Q.
//
// The puzzle (Indiana Jones idol swap, existing pieces only):
//  - the golden idol sits on a yellow plate in the mouth of a monster-face tunnel; while it weighs the plate the
//    yellow Gate beyond the tunnel stays open. Walking through the tunnel takes the idol (no way round it), which
//    would drop the plate and slam the gate.
//  - a second yellow plate (the "weight pad") sits before the tunnel. A crate (the sandbag) left there keeps the
//    channel on, so the idol can be taken. The crates wait on the entry ledge, across a crumbling plank bridge over spikes.
module.exports = function ({ Q, R, hash, rnd, mix, px, floorTile, wallTile, torchFrames, bonesWall, goldWall, padTile, runeTile, CH, FLOOR, WALL, bgDefs, gnDefs }) {
  const W = 24, H = 18, COLS = R.board[0].length;
  WALL.temple = { b: "#7a6444", l: "#967d55", m: "#3a2c18" };
  FLOOR.temple = { b: "#5a4a30", l: "#6b5a3c", d: "#473a24", m: "#2e2414" };
  CH.yellow = "#fdd835";
  const dim = (a, t) => a.map(c => c && mix(c, "#000000", t));

  // ---------- art ----------
  const IDOL = (() => { // golden idol with ruby eyes
    const rows = ["..GGGG..", ".GeGGeG.", ".GGGGGG.", "..gGGg..", ".GGGGGG.", "GgGGGGgG", ".gGGGGg.", "gggggggg"];
    const col = { G: "#f2c94c", g: "#b8860b", e: "#d32f2f" };
    return rows.flatMap(r => [...r].map(ch => col[ch] || null));
  })();
  const plank = () => {
    const a = new Array(64).fill("#8b5a2b");
    for (let x = 0; x < 8; x++) { a[2 * 8 + x] = "#4a2e14"; a[5 * 8 + x] = "#4a2e14"; a[8 + x] = "#a8743a"; a[4 * 8 + x] = "#a8743a"; a[7 * 8 + x] = "#a8743a"; }
    [[1, 1], [6, 1], [2, 4], [5, 4], [1, 6], [6, 6]].forEach(([x, y]) => px(a, x, y, "#3b2410"));
    px(a, 3, 3, "#5a3a1a"); px(a, 4, 6, "#5a3a1a");
    return a;
  };
  const eyeWall = glow => wallTile("temple", 0, (a, T) => {
    const o = glow ? "#ffb300" : "#c78a00";
    [[2, 2], [3, 2], [4, 2], [5, 2], [1, 3], [6, 3], [2, 4], [3, 4], [4, 4], [5, 4]].forEach(([x, y]) => px(a, x, y, o));
    [[3, 3], [4, 3]].forEach(([x, y]) => px(a, x, y, glow ? "#ff5722" : "#b33a12"));
  });
  const teethWall = () => wallTile("temple", 0, (a, T) => {
    for (let q = 0; q < 64; q++) a[q] = "#2a1812";
    const widths = [4, 4, 2, 2, 1];
    for (const x0 of [0, 4]) widths.forEach((w, r) => { const s = x0 + (4 - w >> 1); for (let x = s; x < s + w; x++) px(a, x, r, x === s + w - 1 && w > 1 ? "#bfb69a" : "#efe8d0"); });
  });
  const pillar = kind => { // Paint only: a carved column, in front of the back wall
    const a = dim(wallTile("temple", 0), 0.45);
    const body = "#8a7352", lit = "#a58c66", shade = "#5a4a30", cap = "#b09870";
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      let c = null;
      if (kind === "cap") { if (y < 3) c = cap; else if (x >= 2 && x <= 5) c = body; }
      else if (kind === "base") { if (y > 4) c = cap; else if (x >= 2 && x <= 5) c = body; }
      else if (x >= 2 && x <= 5) c = body;
      if (c) a[y * 8 + x] = (x === 2 && c === body) ? lit : (x === 5 && c === body) ? shade : c;
    }
    return a;
  };
  const pitTile = () => dim(wallTile("temple", 2), 0.8);

  // ---------- board ----------
  const grid = fill => Array.from({ length: H }, () => new Array(COLS).fill(fill));
  const board = grid(null), color = grid(null), skin = grid(null), rot = grid(0), back = grid(null);
  const solid = (x, y, key = "solid:none") => { board[y][x] = key; };
  for (let x = 0; x < W; x++) { solid(x, 0); solid(x, 15); solid(x, 16); solid(x, 17); }
  for (let y = 0; y < H; y++) { solid(0, y); solid(23, y); }
  // the pit under the plank bridge (x5..8): planks that crumble, spikes below
  for (let x = 5; x <= 8; x++) { board[15][x] = "solid:trap"; board[16][x] = "solid:lethal"; }
  // the monster-face wall over the tunnel (x15..17), tunnel through row 14
  for (let y = 1; y <= 13; y++) for (let x = 15; x <= 17; x++) solid(x, y);
  // the yellow gate (x19), full height so it can't be jumped
  for (let y = 1; y <= 14; y++) { board[y][19] = "barrier-n:none"; color[y][19] = "yellow"; }
  // plates: the weight pad (12,13) and the idol's pedestal (16)
  [[11, 14], [12, 14], [16, 14]].forEach(([x, y]) => { board[y][x] = "plate:none"; color[y][x] = "yellow"; });
  solid(13, 14);                       // a one-tile step right after the weight pad: a crate shoved along stops on the pad, the hero hops over it
  board[14][22] = "door:none";

  // ---------- skins ----------
  gnDefs["tlPlank"] = { name: "plank", frames: [plank()], frameMs: 0, geometry: "solid", modifier: "trap" };
  gnDefs["tlEye0"] = { name: "carved eye", frames: [eyeWall(false), eyeWall(true)], frameMs: 600, geometry: "solid", modifier: "none" };
  gnDefs["tlTeeth"] = { name: "teeth", frames: [teethWall()], frameMs: 0, geometry: "solid", modifier: "none" };
  const wallId = v => { const id = `tlw_${v}`; if (!gnDefs[id]) gnDefs[id] = { name: "temple wall", frames: [wallTile("temple", v)], frameMs: 0, geometry: "solid", modifier: "none" }; return id; };
  const torchId = () => { if (!gnDefs.tltorch) gnDefs.tltorch = { name: "torch wall", frames: torchFrames("temple"), frameMs: 220, geometry: "solid", modifier: "none" }; return "tltorch"; };
  const goldId = () => { if (!gnDefs.tlgold) gnDefs.tlgold = { name: "gold wall", frames: [goldWall("temple")], frameMs: 0, geometry: "solid", modifier: "none" }; return "tlgold"; };
  const bonesId = () => { if (!gnDefs.tlbones) gnDefs.tlbones = { name: "bones wall", frames: [bonesWall("temple")], frameMs: 0, geometry: "solid", modifier: "none" }; return "tlbones"; };
  const TORCH = new Set(["0,6", "23,6", "15,4", "17,4", "15,9", "17,9", "3,0", "9,0", "13,0", "20,0"]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = board[y][x];
    if (!g || !g.startsWith("solid:") && g !== "solid:trap") continue;
    if (g === "solid:trap") { skin[y][x] = "tlPlank"; continue; }
    if (g === "solid:lethal") { skin[y][x] = "lthSpike"; continue; }
    const v = hash(x, y, 21) % 3;
    let id = wallId(v);
    if (TORCH.has(x + "," + y)) id = torchId();
    skin[y][x] = id;
  }
  // the monster's face over the tunnel: eyes, a gold brow, teeth along the mouth
  skin[11][15] = "tlEye0"; skin[11][17] = "tlEye0"; skin[10][16] = goldId(); skin[9][16] = goldId();
  [15, 16, 17].forEach(x => { skin[13][x] = "tlTeeth"; });
  skin[15][16] = goldId();                // the idol's stone pedestal
  skin[16][2] = bonesId();                // a fallen adventurer under the entry ledge
  skin[15][9] = bonesId();

  // ---------- Paint: a dim brick back wall, pillars, pads, runes ----------
  const back0 = v => { const id = `tlb_${v}`; if (!bgDefs[id]) bgDefs[id] = { name: "back wall", art: dim(wallTile("temple", v), 0.5), hidden: true }; return id; };
  const bgAdd = (id, name, art) => { bgDefs[id] = { name, art, hidden: true }; return id; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) back[y][x] = back0(hash(x, y, 8) % 3);
  const pCap = bgAdd("tlp_cap", "pillar top", pillar("cap")), pMid = bgAdd("tlp_mid", "pillar", pillar("mid")), pBase = bgAdd("tlp_base", "pillar base", pillar("base"));
  for (const x of [7, 21]) { back[1][x] = pCap; for (let y = 2; y <= 13; y++) back[y][x] = pMid; back[14][x] = pBase; }
  // pit: darkness behind the planks once they fall
  for (let x = 5; x <= 8; x++) { back[15][x] = bgAdd("tl_pit", "pit", pitTile()); }
  // yellow pads under the plates, runes where each is approached
  bgAdd("tlpad_yellow", "yellow pad", padTile("yellow", true)); bgAdd("tlrune_yellow", "yellow rune", runeTile("yellow"));
  [[11, 14], [12, 14], [16, 14]].forEach(([x, y]) => { back[y][x] = "tlpad_yellow"; });
  [[10, 14], [14, 14], [18, 14], [20, 14]].forEach(([x, y]) => { back[y][x] = "tlrune_yellow"; });
  // bones and a skull by the bridge
  const skullBack = () => { const a = dim(wallTile("temple", 1), 0.5); [[2, 5], [3, 5], [4, 5], [2, 6], [3, 6], [4, 6], [3, 7]].forEach(([x, y]) => px(a, x, y, "#d8d2c0")); px(a, 2, 6, "#1b1417"); px(a, 4, 6, "#1b1417"); return a; };
  back[14][9] = bgAdd("tl_skull", "skull", skullBack());

  // ---------- actors ----------
  const den = Q.rooms[0];
  const player = den.actors.find(a => a.isPlayer);
  den.actors = den.actors.filter(a => !a.isPlayer);
  const cellXY = (cx, cy) => ({ x: cx * 32 + 5, y: cy * 32 + 5 });
  let nextId = Q.nextActorInstId;
  // fresh actors with the engine's own default fields (cloning the Den's saved ones carried over nulls, e.g. stickyReleaseT
  // null = "just touched sticky", which switches gravity off for that actor)
  const mk = (defId, cx, cy, isPlayer) => {
    const p = cellXY(cx, cy);
    return { id: nextId++, defId, x: p.x, y: p.y, w: 22, h: 22, spawnX: p.x, spawnY: p.y, vx: 0, vy: 0, grounded: false, isPlayer: !!isPlayer, facingDir: 1,
      impactMag: 0, impactWobbleT: 0, impactAxis: "y", jumpCrouch: 0, flashTimer: 0, hazardCooldown: 0, goalCooldown: 0, flipCooldown: 0, bouncyCooldown: 0,
      doorCooldown: 0, cannonCooldown: 0, warpCooldown: 0, displacedCooldown: 0, stickyReleaseT: 500, nearFan: false, fanKickCooldown: 0, stickyClingT: 0,
      carried: false, carrying: isPlayer ? null : undefined, platformAxis: "x", platformT: 0 };
  };
  Q.actorDefs.colIdol = { temperament: "collectible", art: IDOL, poses: null, name: "idol", spin: false };
  if (!Q.collectibleSlotIds.includes("colIdol")) Q.collectibleSlotIds.push("colIdol");
  const hero = mk(player.defId, 3, 14, true);
  const actors = [hero, mk("pushable", 1, 14), mk("pushable", 2, 14), mk("colIdol", 16, 14)];
  Q.nextActorInstId = nextId;

  // ---------- the room, linked to the Den ----------
  const id = Q.nextRoomId; Q.nextRoomId = id + 1;
  const lair = {
    id, name: "The Monster's Lair", board, backgroundBoard: back, colorBoard: color, groundSkinBoard: skin, groundSkinRotationBoard: rot,
    actors, startPos: { x: hero.x, y: hero.y }, gravityEnabled: true, gravityDir: "down", wrapHEnabled: false, wrapVEnabled: false, cameraMode: "fixed", editorPanCol: 0,
  };
  // a door into the Den's start corridor (top of the flame passage), arrival one cell inside
  den.board[1][2] = "door:none";
  Q.doorLinks = Q.doorLinks || {};
  Q.doorLinks[`${id}:22,14`] = { toRoomId: den.id, toX: 2, toY: 2 };
  Q.doorLinks[`${den.id}:2,1`] = { toRoomId: id, toX: 21, toY: 14 };
  Q.rooms.unshift(lair);
  Q.currentRoomId = id; Q.playerRoomId = id;
  if (!Q.groundSlotIds.includes("tlw_0")) Q.groundSlotIds.push("tlw_0");
  Object.assign(Q.backgroundTileDefs, bgDefs); Object.assign(Q.groundTileDefs, gnDefs);
};
