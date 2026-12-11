// node tests/windinghalls.perf.js [throttle=4]: real-time Play at a CPU throttle in the two heaviest rooms (Hide and Seek: ~180 covered cells; Still Lost: a wide scrolling maze).
// Reports frame rate and frame-time spread while the hero runs back and forth.
const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const fs=require("fs"),os=require("os"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
const tmp=path.join(os.tmpdir(),"halls_perf.html");fs.writeFileSync(tmp,src.replace(anchor,anchor+`window.__ev=f=>eval("("+f+")");`));
(async()=>{const TH=+process.argv[2]||4;const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
const pg=await b.newPage({viewport:{width:1366,height:768}});const errs=[];pg.on("pageerror",e=>errs.push(String(e)));pg.on("dialog",d=>d.accept());
await pg.goto("file://"+tmp+"#t");await pg.waitForFunction(()=>window.__ev);
await pg.evaluate(()=>window.__ev(`()=>{loadExampleGame(SAMPLE_GAMES.find(s=>s.id==="the-winding-halls").builder,"x",{skipConfirm:true});enterPlayMode();}`)());
const cdp=await pg.context().newCDPSession(pg);await cdp.send("Emulation.setCPUThrottlingRate",{rate:TH});
const ev=f=>pg.evaluate(f=>window.__ev(f)(),f);
await pg.waitForTimeout(1600*Math.min(TH,3));
for(const [ri,x,y,keys,label] of [[2,1,15,["ArrowUp","ArrowRight"],"Hide and Seek"],[1,1,3,["ArrowRight","ArrowDown"],"Still Lost"]]){
 await ev(`()=>{const p=actors.find(a=>a.isPlayer);snapshotCurrentRoomState();const from=rooms.find(r=>r.id===currentRoomId);from.actors=from.actors.filter(a=>a!==p);activateRoom(rooms[${ri}].id);actors.push(p);p.x=${x}*32+5;p.y=${y}*32+5;p.vx=p.vy=0;playerRoomId=currentRoomId;playReadyUntil=null;}`);
 await pg.waitForTimeout(500);
 await pg.evaluate(()=>{window.__fr=[];let last=performance.now();const f=(t)=>{window.__fr.push(t-last);last=t;requestAnimationFrame(f);};requestAnimationFrame(f);});
 for(let k=0;k<4;k++){for(const key of keys){await pg.keyboard.down(key);await pg.waitForTimeout(450);await pg.keyboard.up(key);}await pg.keyboard.down("ArrowLeft");await pg.waitForTimeout(450);await pg.keyboard.up("ArrowLeft");await pg.keyboard.down("ArrowUp");await pg.waitForTimeout(450);await pg.keyboard.up("ArrowUp");}
 const fr=await pg.evaluate(()=>{const a=window.__fr;window.__fr=[];return a;});
 const dts=fr.slice(2).sort((a,b)=>a-b);const avg=dts.reduce((a,b)=>a+b,0)/dts.length;
 console.log(`${label} @${TH}x: ${(1000/avg).toFixed(1)} fps avg, frame p95 ${dts[Math.floor(dts.length*0.95)].toFixed(1)} ms, worst ${dts[dts.length-1].toFixed(0)} ms (${fr.length} frames)`);
}
console.log("errors",errs.length,errs.slice(0,2).join(";"));await b.close();})();
