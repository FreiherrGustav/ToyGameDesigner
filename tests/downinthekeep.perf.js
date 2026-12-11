// node tests/downinthekeep.perf.js [throttle=4]: real-time Play of Room 3 (the crowd) at a CPU throttle; reports fps and writes screenshots
const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const fs=require("fs"),os=require("os"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
const tmp=path.join(os.tmpdir(),"keep_perf.html");fs.writeFileSync(tmp,src.replace(anchor,anchor+`window.__ev=f=>eval("("+f+")");`));
(async()=>{const TH=+process.argv[2]||4;const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
const pg=await b.newPage({viewport:{width:1366,height:768}});const errs=[];pg.on("pageerror",e=>errs.push(String(e)));pg.on("dialog",d=>d.accept());
await pg.goto("file://"+tmp+"#t");await pg.waitForFunction(()=>window.__ev);
await pg.evaluate(()=>window.__ev(`()=>{loadExampleGame(SAMPLE_GAMES.find(s=>s.id==="down-in-the-keep").builder,"x",{skipConfirm:true});enterPlayMode();}`)());
const cdp=await pg.context().newCDPSession(pg);await cdp.send("Emulation.setCPUThrottlingRate",{rate:TH});
const ev=f=>pg.evaluate(f=>window.__ev(f)(),f);
await pg.waitForTimeout(1500*Math.min(TH,3));
// walk to room 3 through the real doors (teleport next to each door, then hold the key)
await ev(`()=>{const p=actors.find(a=>a.isPlayer);p.x=20.5*32+5;p.y=15*32+5;p.vx=0;p.vy=0;}`);
await pg.keyboard.down("ArrowRight");await pg.waitForFunction(()=>window.__ev("()=>rooms.findIndex(r=>r.id===currentRoomId)")()===1,null,{timeout:20000});await pg.keyboard.up("ArrowRight");
await pg.waitForTimeout(800);
await ev(`()=>{keyChannelsUnlocked.red=true;const p=actors.find(a=>a.isPlayer);p.x=2*32+5;p.y=15*32+5;p.vx=0;p.vy=0;}`);
await pg.keyboard.down("ArrowLeft");await pg.waitForFunction(()=>window.__ev("()=>rooms.findIndex(r=>r.id===currentRoomId)")()===2,null,{timeout:20000});await pg.keyboard.up("ArrowLeft");
await pg.evaluate(()=>{window.__frames=0;const f=()=>{window.__frames++;requestAnimationFrame(f);};requestAnimationFrame(f);window.__t0=performance.now();});
const shots=[];
for(let i=0;i<3;i++){await pg.waitForTimeout(700);await pg.screenshot({path:`prototypes/keep-shots/room3-play-${TH}x-${i}.png`});}
const fps=await pg.evaluate(()=>window.__frames/((performance.now()-window.__t0)/1000));
const st=await ev(`()=>({guards:actors.filter(a=>a.defId==="dkGuard").length,lives,room:rooms.findIndex(r=>r.id===currentRoomId)+1,gt:Math.round(gameNow())})`);
console.log(`throttle ${TH}x: ${fps.toFixed(1)} fps in Room 3 (extra rAF loop included), ${JSON.stringify(st)}, errors ${errs.length}`);
await b.close();})();
