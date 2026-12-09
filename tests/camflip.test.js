// Follow-camera reversal hysteresis. node tests/camflip.test.js [baseline index.html]
// Synthetic 72-wide gravity room with a floor; the hero is driven with real key states and manual 1/60 ticks.
const fs=require("fs"),os=require("os"),path=require("path");const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
function prep(file,out){let src=fs.readFileSync(file,"utf8");if(!src.includes(anchor))throw new Error("anchor");
 src=src.replace(anchor,anchor+'window.__m={ev:c=>eval(c)};\n').replace("requestAnimationFrame(frame);","/*raf off*/");fs.writeFileSync(out,src);return out}
const files={new:prep(path.join(__dirname,"..","index.html"),path.join(os.tmpdir(),"camflip_new.html"))};
if(process.argv[2])files.old=prep(process.argv[2],path.join(os.tmpdir(),"camflip_old.html"));
let pass=0,fail=0;const ok=(n,c,d)=>{c?pass++:fail++;console.log((c?"ok   ":"FAIL ")+n+(d?"  "+d:""))};
const SCEN=`(function(){
 const m=window.__m;const T=32,step=n=>{for(let i=0;i<n;i++)m.ev("tick(1/60)")};
 function setup(){m.ev("newProject?0:0");}
 return {step};})()`;
async function run(file){const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});const p=await b.newPage();const errs=[];p.on("pageerror",e=>errs.push(String(e)));
 await p.goto("file://"+file+"#t");await p.waitForFunction(()=>window.__m);
 const res=await p.evaluate(()=>{const E=c=>window.__m.ev(c),T=32;const out={};
  function fresh(){E(`restoreProjectSnapshot(structuredClone(FACTORY_DEFAULT_SNAPSHOT))`);
   E(`cameraMode="follow";gravityEnabled=true;gravityDir="down";for(let x=0;x<roomCols();x++){board[16][x]="solid:none";board[17][x]="solid:none";}`);
   E(`actors.length=0;placeNewActor`);
   E(`(function(){selectedActorDefId=playerDefId;paintMode="actor";placeNewActor(30*32+16,15*32+16);})()`);
   E(`enterPlayMode()`);E(`playReadyUntil=null`);
   E(`(function(){const p=actors.find(a=>a.isPlayer);p.x=30*32+5;p.y=15*32-10;})()`);
   for(let i=0;i<30;i++)E("tick(1/60)");}
  const key=(k,v)=>E(`keys[${JSON.stringify(k)}]=${v}`);
  const st=()=>E(`(function(){const p=actors.find(a=>a.isPlayer);return {cx:cameraX,f:(p.x+p.w/2-cameraX)/768,side:cameraShiftSide,x:p.x}})()`);
  function walk(k,frames,rec){key(k,true);for(let i=0;i<frames;i++){E("tick(1/60)");if(rec)rec(st())}key(k,false);}
  function counter(){let starts=0,last=null,travel=0,prevCx=null,minF=9,maxF=-9;return {rec:s=>{if(s.side&&!last)starts++;last=s.side;if(prevCx!=null)travel+=Math.abs(s.cx-prevCx);prevCx=s.cx;minF=Math.min(minF,s.f);maxF=Math.max(maxF,s.f)},get:()=>({starts,travel:Math.round(travel),minF,maxF})}}
  // drive the hero back and forth between two screen fractions for ~8 s (position-controlled, so amplitude is exact)
  function osc(lo,hi,c){let dir=-1;for(let i=0;i<480;i++){const s=st();if(s.f<lo)dir=1;else if(s.f>hi)dir=-1;key("ArrowLeft",dir<0);key("ArrowRight",dir>0);E("tick(1/60)");c.rec(st())}key("ArrowLeft",false);key("ArrowRight",false);return c.get()}
  // A: oscillate around the rest point after a right shift
  fresh();walk("ArrowRight",150);for(let i=0;i<60;i++)E("tick(1/60)");let s0=st();out.A_rest=s0.f;
  let c=counter();out.A=osc(0.22,0.34,c);
  // A2: oscillate near the right trigger after a left shift (mirror)
  fresh();walk("ArrowRight",150);for(let i=0;i<60;i++)E("tick(1/60)");walk("ArrowLeft",220);for(let i=0;i<60;i++)E("tick(1/60)");out.A2_rest=st().f;
  c=counter();out.A2=osc(0.66,0.78,c);
  // B: a real reversal still shifts, and the hero never leaves the screen
  fresh();walk("ArrowRight",150);for(let i=0;i<60;i++)E("tick(1/60)");const cx0=st().cx;c=counter();walk("ArrowLeft",260,c.rec);for(let i=0;i<60;i++){E("tick(1/60)");c.rec(st())}
  out.B=c.get();out.B_dx=Math.round(st().cx-cx0);out.B_f=st().f;
  // C: same direction keeps following
  fresh();c=counter();walk("ArrowRight",420,c.rec);out.C=c.get();
  // D: a brief touch of the reversal trigger (under the dwell) does not flip
  fresh();walk("ArrowRight",150);for(let i=0;i<60;i++)E("tick(1/60)");c=counter();
  // walk left until just past the reversal trigger, then straight back
  key("ArrowLeft",true);let f=0;while(f<400){E("tick(1/60)");const s=st();c.rec(s);f++;if(s.f<0.215)break}key("ArrowLeft",false);key("ArrowRight",true);
  let below=0;for(let i=0;i<40;i++){E("tick(1/60)");const s=st();c.rec(s);if(s.f<0.2)below++}key("ArrowRight",false);for(let i=0;i<30;i++){E("tick(1/60)");c.rec(st())}out.D=c.get();out.D_frames=f;out.D_below=below;
  // E: camera clamped at the room's right end, hero runs back left: the camera must follow near mid-screen; F: running right into the end never pans left
  fresh();{let c2=counter();walk("ArrowRight",420,c2.rec);out.F=c2.get();for(let i=0;i<60;i++)E("tick(1/60)");const c3=counter();let first=null,n=0;walk("ArrowLeft",240,s=>{c3.rec(s);n++;if(s.side&&first==null)first=+(n/60).toFixed(2)});out.E=Object.assign(c3.get(),{first});}
  return out});
 await b.close();return {res,errs}}
(async()=>{let base=null;for(const [name,f] of Object.entries(files).reverse()){const {res,errs}=await run(f);if(name==="old")base=res;console.log("== "+name,JSON.stringify(res));
 if(name==="new"){
  ok("no page errors",errs.length===0,errs.join("|"));
  ok("A: oscillating at the left rest point never flips the camera",res.A.starts===0,JSON.stringify(res.A));
  ok("A2: oscillating at the right rest point never flips the camera",res.A2.starts===0,JSON.stringify(res.A2));
  ok("B: a real reversal still shifts the camera back",res.B_dx<-150,`dx ${res.B_dx}`);
  ok("B: the hero stays on screen the whole time",res.B.minF>0.02&&res.B.maxF<0.98,`f ${res.B.minF.toFixed(2)}..${res.B.maxF.toFixed(2)}`);
  ok("B: it settles back toward the opposite rest point",res.B_f>0.6,`f ${res.B_f.toFixed(2)}`);
  ok("C: walking on in one direction follows exactly as before",!base||Math.abs(res.C.travel-base.C.travel)<=5,JSON.stringify(res.C)+(base?" base "+base.C.travel:""));
  ok("E: clamped at the room end, turning back shifts the camera while the hero is still near mid-screen",res.E.first!=null&&res.E.first<2.2&&res.E.minF>0.4,JSON.stringify(res.E));
  ok("F: running right into the room end never pans the camera left",res.F.starts===1,JSON.stringify(res.F));
    ok("D: a quick brush with the reversal trigger does not flip",res.D.starts===0,JSON.stringify(res.D)+" below-trigger frames "+res.D_below);
 } else {console.log("   (baseline) A flips:",res.A.starts,"A2 flips:",res.A2.starts,"D flips:",res.D.starts)}
}
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)})();
