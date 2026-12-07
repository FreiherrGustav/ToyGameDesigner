const fs=require("fs"),os=require("os"),path=require("path");const {chromium}=require("/opt/node22/lib/node_modules/playwright");
let src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const a='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
src=src.replace(a,a+'window.__m={restoreProjectSnapshot,keys,get cx(){return cameraX},get peek(){return peekPx},get view(){return viewCameraX()},get actors(){return actors},clearReady(){playReadyUntil=null}};\n');
const tmp=path.join(os.tmpdir(),"peek27b.html");fs.writeFileSync(tmp,src);
(async()=>{const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});const p=await b.newPage({viewport:{width:1366,height:768}});p.on("pageerror",e=>console.log("ERR",String(e)));
await p.goto("file://"+tmp+"#t");await p.waitForFunction(()=>window.__m);
await p.evaluate(j=>{window.__m.restoreProjectSnapshot(JSON.parse(j).data)},fs.readFileSync(process.argv[2],"utf8"));
await p.click("#modePlayBtn");await p.waitForTimeout(1600);
const st=()=>p.evaluate(()=>{const m=window.__m,h=m.actors.find(a=>a.isPlayer);return `hero ${((h.x+11)/32).toFixed(1)},${((h.y+11)/32).toFixed(1)} face ${h.facingDir} cam ${(m.cx/32).toFixed(1)} peek ${(m.peek/32).toFixed(1)} view ${(m.view/32).toFixed(1)}`});
for(const [x,y,note] of [[20,13,"mid floor"],[40,13,"mid-right floor"],[60,13,"right"]]){
 await p.evaluate(([x,y])=>{const h=window.__m.actors.find(a=>a.isPlayer);h.x=x*32+5;h.y=y*32;h.vx=h.vy=0;h.facingDir=1},[x,y]);await p.waitForTimeout(900);
 console.log(note,"idle        ",await st());
 await p.keyboard.down("Shift");await p.waitForTimeout(900);console.log(note,"Shift idle  ",await st());await p.keyboard.up("Shift");await p.waitForTimeout(700);
 await p.keyboard.down("ArrowRight");await p.keyboard.down("Shift");await p.waitForTimeout(700);console.log(note,"Right+Shift ",await st());await p.keyboard.up("ArrowRight");await p.keyboard.up("Shift");await p.waitForTimeout(500);
}
// stuck key test: hold d, then Shift, release Shift first? release d with shift held
await p.evaluate(()=>{const h=window.__m.actors.find(a=>a.isPlayer);h.x=20*32+5;h.y=13*32;h.vx=h.vy=0});await p.waitForTimeout(600);
await p.keyboard.down("d");await p.waitForTimeout(300);await p.keyboard.down("Shift");await p.waitForTimeout(200);await p.keyboard.up("d");await p.keyboard.up("Shift");
await p.waitForTimeout(800);console.log("after d,Shift,release d: keys",JSON.stringify(await p.evaluate(()=>({d:window.__m.keys.d,D:window.__m.keys.D}))),await st());
await b.close()})();
