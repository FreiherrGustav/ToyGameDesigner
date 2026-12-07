// Hero parked at a spot (teleported), spawners left running; count staysGone enemies left over time. node tests/p27.passive.js <project>
const fs=require("fs"),os=require("os"),path=require("path");const {chromium}=require("/opt/node22/lib/node_modules/playwright");
let src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const a='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
src=src.replace(a,a+'window.__m={restoreProjectSnapshot,enterPlayMode,tick,keys,get cx(){return cameraX},get view(){return viewCameraX()},get actors(){return actors},get lives(){return lives},get ended(){return playSessionEnded},clearReady(){playReadyUntil=null},actorDefs:()=>actorDefs};\n').replace("requestAnimationFrame(frame);","/*raf off*/");
const tmp=path.join(os.tmpdir(),"p27pass.html");fs.writeFileSync(tmp,src);
(async()=>{const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});const p=await b.newPage();p.on("pageerror",e=>console.log("ERR",String(e)));
await p.goto("file://"+tmp+"#t");await p.waitForFunction(()=>window.__m);
const out=await p.evaluate(([json,SPOT,SECS])=>{const m=window.__m,T=32,res=[];
const left=()=>m.actors.filter(a=>!a.isPlayer&&m.actorDefs()[a.defId]&&m.actorDefs()[a.defId].staysGone&&!a.destroyed).length;
for(const [name,x,y] of [[["start (2,5)",2,5],["left fortress (9,3)",9,3],["middle (30,3)",30,3],["right (60,3)",60,3]][SPOT]]){
 m.restoreProjectSnapshot(JSON.parse(json).data);m.enterPlayMode();m.clearReady();const h=m.actors.find(a=>a.isPlayer);h.x=x*T+5;h.y=y*T;h.vx=h.vy=0;
 const row=[];for(let s=0;s<=SECS;s++){for(let i=0;i<60;i++)m.tick(1/60);if(s%15===0)row.push(`${s}s:${left()}`)}
 res.push(`${name}: enemies left ${row.join(" ")} | lives ${m.lives} ended ${m.ended} | frame ${(m.view/T).toFixed(1)}`)}
return res},[fs.readFileSync(process.argv[2],"utf8"),+process.argv[3]||0,+process.argv[4]||60]);out.forEach(r=>console.log(r));await b.close()})();
