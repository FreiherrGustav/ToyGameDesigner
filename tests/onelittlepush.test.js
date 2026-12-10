// One Little Push: node tests/onelittlepush.test.js   (hook-injected temp copy; manual ticking; fresh page per run)
const fs=require("fs"),os=require("os"),path=require("path");
const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
const tmp=path.join(os.tmpdir(),"olp_test.html");
fs.writeFileSync(tmp,src.replace(anchor,anchor+`window.__ev=f=>eval("("+f+")");`));
let pass=0,fail=0;const ck=(n,ok,x)=>{(ok?pass++:fail++);console.log((ok?"ok   ":"FAIL ")+n+(x!==undefined?"  "+x:""));};
async function page(b){const pg=await b.newPage();const errs=[];pg.on("pageerror",e=>errs.push(String(e)));pg.on("dialog",d=>d.accept());
 await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0;});await pg.goto("file://"+tmp+"#t");await pg.waitForFunction(()=>window.__ev);return {pg,errs};}
// one full run: hold Right from the start; optional: detour over the yellow pad before the flag
const RUN=(FPS,detour)=>`()=>{
 loadExampleGame(SAMPLE_GAMES.find(s=>s.id==="one-little-push").builder,"x",{skipConfirm:true});
 enterPlayMode();playReadyUntil=null;roomTransition=null;
 const dt=1/${FPS},P=()=>actors.find(a=>a.isPlayer);const ev={};const encore=new Set();const mark=(k,t)=>{if(ev[k]==null)ev[k]=+t.toFixed(2);};
 let t=0;const detour=${detour};let phase=0,tWait=0;
 for(let i=0;i<Math.round(40*${FPS});i++){
  roomTransition=null;playReadyUntil=null;
  const p=P();
  if(!detour||phase===9) keys.ArrowRight=true; else {
    // detour: wait for the green gate, pass it, hop onto the yellow ledge, cross its pad, step off the west end, then on to the flag
    if(phase===0){ keys.ArrowRight=p.x/32<17.9; if(isChannelOn("green")&&p.x/32>17) phase=1; }
    else if(phase===1){ keys.ArrowRight=true; if(p.x/32>=18.4&&p.grounded){ keys[" "]=true; phase=2; } }
    else if(phase===2){ keys.ArrowRight=true; if(!p.grounded) keys[" "]=false; if(p.y<15*32&&p.grounded) phase=3; }
    else if(phase===3){ keys.ArrowRight=true; if(p.x/32>=21.6){ keys.ArrowRight=false; keys.ArrowLeft=true; phase=4; } }
    else if(phase===4){ keys.ArrowLeft=true; if(p.x/32<=19.6){ keys.ArrowLeft=false; keys.ArrowRight=false; } if(p.y>15.5*32&&p.grounded){ keys.ArrowLeft=false; keys.ArrowRight=false; phase=5; tWait=t; } }
    else if(phase===5){ keys.ArrowRight=false; keys.ArrowLeft=false; if(t-tWait>8) phase=9; } // wait for the encore to play out
  }
  tick(dt);t+=dt;
  if(actors.some(a=>a.detonating&&a.x<5*32))mark("bomb1",t);
  if(actors.some(a=>a.defId==="pushable"&&a.x>6*32&&a.x<9*32&&a.y<8*32&&!a.carried))mark("crate1Fired",t);
  {const f=actors.find(q=>q.defId==="pushable"&&q.vx<-150&&q.x>14*32&&q.x<19*32&&q.y<9*32);if(f){ if(!ev.yellowPad)mark("crate2Fired",t); else encore.add(f.id); }}
  if(isChannelOn("blue")&&actors.some(a=>a.defId==="pushable"&&a.x>9*32&&a.x<13*32&&a.y>9*32&&a.y<11*32&&a.grounded))mark("bluePlate",t);
  if(actors.some(a=>a.detonating&&a.x>6*32&&a.x<10*32))mark("bomb2",t);
  if(isChannelOn("green")&&actors.some(a=>a.defId==="largestone"&&a.x>6*32&&a.x<8*32&&a.y>15*32))mark("greenPlate",t);
  if(isChannelOn("yellow")&&p.y>13*32)mark("yellowPad",t);
  if(playSessionEnded){mark("end:"+playSessionEnded,t);break;}
 }
 ev.encore=encore.size;return {ev,lives,room:currentRoomId,yellowOn:isChannelOn("yellow"),crates:actors.filter(a=>a.defId==="pushable").length,hx:(P().x/32).toFixed(1)};}`;
(async()=>{
const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
// 1+2: fresh load from the Samples grid, no errors
{const {pg,errs}=await page(b);
 await pg.evaluate(()=>{document.getElementById("samplesBtn").click();});
 const names=await pg.$$eval(".sampleTile .sampleName",e=>e.map(x=>x.textContent));
 ck("grid lists the new sample last",names[names.length-1]==="One Little Push",names.length+" tiles");
 await pg.evaluate(()=>{[...document.querySelectorAll(".sampleTile")].pop().click();});await pg.waitForTimeout(200);
 if(await pg.evaluate(()=>getComputedStyle(document.getElementById("askOverlay")).display!=="none")){await pg.click("#askYes");}
 await pg.waitForTimeout(400);
 ck("opened with no errors; room name",errs.length===0&&await pg.evaluate(()=>window.__ev("()=>rooms.length===1&&rooms[0].name===\"Do Not Poke\"")()),errs.join("|"));
 await pg.close();}
// 3: five identical runs per frame rate
const base={};
for(const FPS of [60,30,144]){
 const runs=[];for(let i=0;i<5;i++){const {pg,errs}=await page(b);const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,false));r.errs=errs.length;runs.push(r);await pg.close();}
 const same=runs.every(r=>JSON.stringify(r.ev)===JSON.stringify(runs[0].ev));
 ck(FPS+" fps: 5 runs, identical milestones, no errors, no life lost, win",same&&runs.every(r=>r.errs===0&&r.lives===3&&r.ev["end:win"]!=null),JSON.stringify(runs[0].ev));
 base[FPS]=runs[0];
}
// 5: the optional branch, and winning without it already shown above (hold Right only)
{const {pg,errs}=await page(b);const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,true));
 ck("optional branch: yellow pad -> two crates -> encore shots, still wins",r.ev.yellowPad!=null&&r.ev.encore>=2&&r.ev["end:win"]!=null&&errs.length===0,JSON.stringify(r.ev)+" lives "+r.lives);await pg.close();}
// loaded but idle: nothing moves by itself
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(()=>window.__ev(`()=>{
  loadExampleGame(SAMPLE_GAMES.find(s=>s.id==="one-little-push").builder,"x",{skipConfirm:true});
  enterPlayMode();playReadyUntil=null;roomTransition=null;
  const key=()=>JSON.stringify(actors.filter(a=>a.defId!=="player").map(a=>[a.defId,Math.round(a.x),Math.round(a.y)]));
  for(let i=0;i<30;i++){roomTransition=null;tick(1/60);} const k0=key();
  for(let i=0;i<20*60;i++){roomTransition=null;tick(1/60);}
  return {same:key()===k0,red:isChannelOn("red"),green:isChannelOn("green"),ended:playSessionEnded};}`)(),null);
 ck("idle for 20 s: nothing starts by itself",r.same&&!r.red&&!r.green&&!r.ended,JSON.stringify(r));await pg.close();}
// 4: reset to start after a full run (Build mode, always live)
{const {pg,errs}=await page(b);
 const res=await pg.evaluate(()=>window.__ev(`()=>{
  loadExampleGame(SAMPLE_GAMES.find(s=>s.id==="one-little-push").builder,"x",{skipConfirm:true});
  const dt=1/60,P=()=>actors.find(a=>a.isPlayer);
  const hash=()=>JSON.stringify({b:board,c:colorBoard,a:actors.filter(a=>!a.isPlayer).map(a=>a.defId+","+Math.round(a.x/8)+","+Math.round(a.y/8)).sort(),ch:[isChannelOn("red"),isChannelOn("green"),isChannelOn("yellow")]});
  for(let i=0;i<30;i++){roomTransition=null;tick(dt);}   // let loaded bombs convert to actors and everything settle
  const h0=hash();
  keys.ArrowRight=true;
  for(let i=0;i<600;i++){roomTransition=null;tick(dt);} keys.ArrowRight=false;
  const h1=hash();
  document.getElementById("resetBtn").click();
  for(let i=0;i<30;i++){roomTransition=null;tick(dt);}
  const h2=hash();
  const d=(A,B)=>{const a=JSON.parse(A),b=JSON.parse(B);const out=[];a.a.forEach((x,i)=>{if(x!==b.a[i])out.push(x+" vs "+b.a[i]);});if(a.a.length!==b.a.length)out.push("count "+a.a.length+"/"+b.a.length);if(JSON.stringify(a.b)!==JSON.stringify(b.b))out.push("board differs");if(JSON.stringify(a.ch)!==JSON.stringify(b.ch))out.push("channels "+a.ch+" vs "+b.ch);return out.slice(0,6);};
  return {changed:h0!==h1,restored:h0===h2,diff:d(h0,h2)};}`)(),null);
 ck("Reset to start restores the loaded room after a full run",res.changed&&res.restored,JSON.stringify(res));await pg.close();}
await b.close();console.log(pass+" passed, "+fail+" failed");process.exit(fail?1:0);})();
