// node tests/windinghalls.perf.js [throttle=4]: real-time Play of Mind the Cart (the Great Hall with the scooter) at a CPU throttle:
// frame rate, frame-time spread, and how evenly the hero and the scooter move from frame to frame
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
// put the hero in Mind the Cart, in the west corridor at row 3 (a long straight run next to the hall), and watch it run along it
await ev(`()=>{const p=actors.find(a=>a.isPlayer);snapshotCurrentRoomState();const from=rooms[currentRoomId?rooms.findIndex(r=>r.id===currentRoomId):0];from.actors=from.actors.filter(a=>a!==p);activateRoom(rooms[2].id);actors.push(p);p.x=1*32+5;p.y=3*32+5;p.vx=0;p.vy=0;playerRoomId=currentRoomId;playReadyUntil=null;}`);
await pg.waitForTimeout(500);
await pg.evaluate(()=>{window.__fr=[];let last=performance.now();const f=(t)=>{const s=window.__ev("()=>{const p=actors.find(a=>a.isPlayer),s=actors.find(a=>a.defId==='mvScooter');return [p.x,p.y,s?s.y:0,lives];}")();window.__fr.push([t-last,s[0],s[1],s[2]]);last=t;requestAnimationFrame(f);};requestAnimationFrame(f);});
// hero: run right along row 3 and back, three times (the corridor from x=1 to x=9 is open)
for(let k=0;k<3;k++){await pg.keyboard.down("ArrowRight");await pg.waitForTimeout(1100);await pg.keyboard.up("ArrowRight");await pg.keyboard.down("ArrowLeft");await pg.waitForTimeout(1100);await pg.keyboard.up("ArrowLeft");}
await pg.screenshot({path:`prototypes/halls-shots/perf-${TH}x.png`});
const fr=await pg.evaluate(()=>window.__fr);
const dts=fr.map(r=>r[0]).slice(2).sort((a,b)=>a-b);const avg=dts.reduce((a,b)=>a+b,0)/dts.length;
const p95=dts[Math.floor(dts.length*0.95)],mx=dts[dts.length-1];
// smoothness: while the hero runs, per-frame displacement relative to the frame time (px per second) should be steady; and the scooter's step per ms the same
const sp=[],sc=[];for(let i=3;i<fr.length;i++){const dt=fr[i][0];if(dt<=0)continue;const dx=Math.abs(fr[i][1]-fr[i-1][1]);if(dx>0.2)sp.push(dx/dt*1000);let dy=fr[i][3]-fr[i-1][3];if(dy<-300)dy+=576;if(dy>0&&dy<100)sc.push(dy/dt*1000);}
const stat=a=>{a=a.slice().sort((x,y)=>x-y);const m=a[Math.floor(a.length/2)];return {n:a.length,median:+m.toFixed(0),p10:+a[Math.floor(a.length*0.1)].toFixed(0),p90:+a[Math.floor(a.length*0.9)].toFixed(0)};};
const lives=await ev(`()=>lives`);
console.log(`throttle ${TH}x: ${(1000/avg).toFixed(1)} fps avg, frame time p95 ${p95.toFixed(1)} ms, worst ${mx.toFixed(0)} ms (${fr.length} frames); hero speed px/s ${JSON.stringify(stat(sp))}; scooter px/s ${JSON.stringify(stat(sc))}; lives ${lives}; errors ${errs.length}`);
await b.close();})();
