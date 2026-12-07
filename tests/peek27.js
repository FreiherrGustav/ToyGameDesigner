// Real-keyboard peek test on a user project: node tests/peek27.js <project.json>
const fs=require("fs"),os=require("os"),path=require("path");const {chromium}=require("/opt/node22/lib/node_modules/playwright");
let src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const a='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
src=src.replace(a,a+'window.__m={restoreProjectSnapshot,enterPlayMode,keys,get cx(){return cameraX},get peek(){return peekPx},get view(){return viewCameraX()},get actors(){return actors},get mode(){return cameraMode},get paused(){return gamePaused},get ended(){return playSessionEnded},get lives(){return lives},get ready(){return playReadyUntil},get shift(){return keys.Shift},get keyR(){return keys.ArrowRight},get vx(){return actors.find(a=>a.isPlayer).vx},get hy(){return actors.find(a=>a.isPlayer).y/32}};\n');
const tmp=path.join(os.tmpdir(),"peek27.html");fs.writeFileSync(tmp,src);
(async()=>{const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});const p=await b.newPage({viewport:{width:1366,height:768}});p.on("pageerror",e=>console.log("ERR",String(e)));
await p.goto("file://"+tmp+"#t");await p.waitForFunction(()=>window.__m);
await p.evaluate(j=>{window.__m.restoreProjectSnapshot(JSON.parse(j).data)},fs.readFileSync(process.argv[2],"utf8"));
await p.click("#modePlayBtn");await p.waitForTimeout(1600);
const st=()=>p.evaluate(()=>({cx:window.__m.cx/32,peek:window.__m.peek/32,view:window.__m.view/32,mode:window.__m.mode,paused:window.__m.paused,ended:window.__m.ended,lives:window.__m.lives,shift:window.__m.shift,keyR:window.__m.keyR,vx:Math.round(window.__m.vx),hy:window.__m.hy,hx:(window.__m.actors.find(a=>a.isPlayer).x+11)/32}));
console.log("start",JSON.stringify(await st()));
await p.keyboard.down("Shift");await p.waitForTimeout(900);console.log("Shift held (idle) ",JSON.stringify(await st()));
await p.keyboard.up("Shift");await p.waitForTimeout(900);console.log("released          ",JSON.stringify(await st()));
// walk right with Shift
await p.keyboard.down("ArrowRight");await p.waitForTimeout(1500);await p.keyboard.up("ArrowRight");await p.waitForTimeout(500);console.log("walked right      ",JSON.stringify(await st()));
await p.keyboard.down("Shift");await p.waitForTimeout(900);console.log("Shift (facing R)  ",JSON.stringify(await st()));
await p.keyboard.down("ArrowLeft");await p.waitForTimeout(400);console.log("Shift+Left        ",JSON.stringify(await st()));
await p.keyboard.up("ArrowLeft");await p.keyboard.up("Shift");
await b.close()})();
