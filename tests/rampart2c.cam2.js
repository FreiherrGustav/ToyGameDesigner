// Hero walks right along the floor (row 14) from a start column to stop columns; prints camera frame. Also left-walk arrival for fortress 2 spots.
const fs=require("fs"),os=require("os"),path=require("path");const {chromium}=require("/opt/node22/lib/node_modules/playwright");
let src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const a='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
src=src.replace(a,a+'window.__m={restoreProjectSnapshot,enterPlayMode,tick,keys,get cx(){return cameraX},get actors(){return actors},clearReady(){playReadyUntil=null}};\n').replace("requestAnimationFrame(frame);","/*raf off*/");
const tmp=path.join(os.tmpdir(),"r2c2.html");fs.writeFileSync(tmp,src);
(async()=>{const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});const p=await b.newPage();p.on("pageerror",e=>console.log("ERR",String(e)));
await p.goto("file://"+tmp+"#t");await p.waitForFunction(()=>window.__m);
const res=await p.evaluate(json=>{const m=window.__m,T=32,out=[];m.restoreProjectSnapshot(JSON.parse(json).data);m.enterPlayMode();m.clearReady();
const pl=()=>m.actors.find(a=>a.isPlayer);const step=n=>{for(let i=0;i<n;i++)m.tick(1/60)};
for(const [from,to,row] of [[30,36,13],[30,34,13],[40,50,13],[40,53,13],[40,56,13],[40,60,13]]){
 const a=pl();a.x=from*T+5;a.y=row*T;a.vx=a.vy=0;step(60);m.keys.ArrowRight=true;let f=0;while(f<600&&(pl().x+11)/T<to){step(1);f++}m.keys.ArrowRight=false;step(60);
 const L=m.cx/T;out.push(`walk ${from}->${to}: hero ${((pl().x+11)/T).toFixed(1)} row ${((pl().y+11)/T).toFixed(1)} frame ${L.toFixed(1)}-${(L+24).toFixed(1)}`)}
return out},fs.readFileSync(path.join(__dirname,"..","examples","rampart-2c.json"),"utf8"));res.forEach(r=>console.log(r));await b.close()})();
