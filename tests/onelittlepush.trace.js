// Trace One Little Push: node tests/onelittlepush.trace.js [fps] [seconds] [every]   (hook-injected temp copy, manual ticking)
const fs=require("fs"),os=require("os"),path=require("path");
const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
if(!src.includes(anchor))throw new Error("anchor");
const tmp=path.join(os.tmpdir(),"olp_trace.html");
fs.writeFileSync(tmp,src.replace(anchor,anchor+`window.__ev=f=>eval("("+f+")");`));
(async()=>{
const FPS=+process.argv[2]||60,SECS=+process.argv[3]||14,EVERY=+process.argv[4]||0.5;
const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
const pg=await b.newPage();const errs=[];pg.on("pageerror",e=>errs.push(String(e)));pg.on("dialog",d=>d.accept());
await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
await pg.goto("file://"+tmp+"#t");await pg.waitForFunction(()=>window.__ev);
const out=await pg.evaluate(([FPS,SECS,EVERY,HX])=>window.__ev(`()=>{
 loadExampleGame(SAMPLE_GAMES.find(s=>s.id==="one-little-push").builder,"x",{skipConfirm:true});
 enterPlayMode();playReadyUntil=null;roomTransition=null;
 const dt=1/${FPS};const process_dbg=false;const lines=[];
 const P=()=>actors.find(a=>a.isPlayer);
 const fmt=a=>(process_dbg?(a.vy|0)+":":"")+a.defId.slice(0,5)+"@"+(a.x/32).toFixed(1)+","+(a.y/32).toFixed(1)+(a.detonating?"!":"");
 const snap=t=>lines.push(t.toFixed(2)+" "+actors.filter(a=>!a.isPlayer&&a.defId!=="colCoin").map(fmt).join(" ")+" | "+["red","green","yellow"].map(c=>isChannelOn(c)?1:0).join("")+" "+(playSessionEnded||"")+" L"+lives);
 for(let i=0;i<6;i++){roomTransition=null;tick(dt);}
 const p=P();p.x=${HX}*32+5;p.y=16*32+5;p.vx=p.vy=0; keys.ArrowRight=true; // walk over the pad
 let next=0;
 for(let i=0;i<Math.round(${SECS}*${FPS});i++){roomTransition=null;playReadyUntil=null;tick(dt);const t=(i+1)*dt;if(t>=next){snap(t);next+=${EVERY};} if(playSessionEnded)break;}
 return lines.join("\\n");}`)(),[FPS,SECS,EVERY,+process.env.HX||3]).catch(e=>String(e));
console.log(out);console.log("errs",errs);await b.close();})();
