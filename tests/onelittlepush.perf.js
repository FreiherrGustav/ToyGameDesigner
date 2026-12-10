// node tests/onelittlepush.perf.js [throttle=4]: real-time Play of One Little Push at a CPU throttle; reports fps and when the flag is reached
const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const fs=require("fs"),os=require("os"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
const tmp=path.join(os.tmpdir(),"olp_perf.html");fs.writeFileSync(tmp,src.replace(anchor,anchor+`window.__ev=f=>eval("("+f+")");`));
(async()=>{const TH=+process.argv[2]||4;const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
const pg=await b.newPage({viewport:{width:1366,height:768}});const errs=[];pg.on("pageerror",e=>errs.push(String(e)));pg.on("dialog",d=>d.accept());
await pg.goto("file://"+tmp+"#t");await pg.waitForFunction(()=>window.__ev);
await pg.evaluate(()=>window.__ev(`()=>{loadExampleGame(SAMPLE_GAMES.find(s=>s.id==="one-little-push").builder,"x",{skipConfirm:true});enterPlayMode();}`)());
const cdp=await pg.context().newCDPSession(pg);await cdp.send("Emulation.setCPUThrottlingRate",{rate:TH});
await pg.waitForTimeout(1600);
await pg.evaluate(()=>{window.__frames=0;const f=()=>{window.__frames++;requestAnimationFrame(f);};requestAnimationFrame(f);window.__t0=performance.now();});
await pg.keyboard.down("ArrowRight");
let win=null;const t0=Date.now();
for(let i=0;i<60;i++){await pg.waitForTimeout(250);const e=await pg.evaluate(()=>window.__ev("()=>playSessionEnded")());if(e){win=(Date.now()-t0)/1000;break;}}
const fps=await pg.evaluate(()=>window.__frames/((performance.now()-window.__t0)/1000));
const gt=await pg.evaluate(()=>window.__ev("()=>Math.round(gameNow())")());
console.log(`throttle ${TH}x: ${fps.toFixed(1)} fps (extra rAF loop included), session ended "${win!=null?"yes":"no"}" after ${win}s real time, game clock ${gt} ms, errors ${errs.length}`);
await pg.screenshot({path:`prototypes/onelittlepush-shots/throttle-${TH}x.png`});
await b.close();})();
