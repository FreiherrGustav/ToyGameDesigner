// Stonekeeper's Vault lesson (hook-injected temp copy). node tests/vaultlesson.test.js
const {chromium}=require('/opt/node22/lib/node_modules/playwright');const fs=require('fs');
let src=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
src=src.replace('  // ===== TELEMETRY (removable) =====','window.__t={tut:()=>tutorial,rooms:()=>rooms,cur:()=>currentRoomId,mode:()=>appMode,hero:()=>actors.find(a=>a.isPlayer),acts:()=>actors,keys,tutNow,isOn:c=>isChannelOn(c),ready:()=>playReadyUntil};\n  // ===== TELEMETRY (removable) =====');
fs.writeFileSync(''+require('os').tmpdir()+'/vault_copy.html',src);
let ok=0,bad=0;const chk=(n,c,x)=>{if(c){ok++}else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x))}};
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});const p=await b.newPage({viewport:{width:1366,height:768}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('os').tmpdir()+'/vault_copy.html');await p.waitForTimeout(1200);
await p.click('#landingShowBtn');await p.waitForTimeout(300);
chk('4 tiles',(await p.$$('#learnGrid .sampleTile')).length===4);
await p.click('#learnTile_vault');await p.waitForTimeout(2200);
const step=()=>p.evaluate(()=>__t.tut()&&__t.tut().curName);
chk('in play',await p.evaluate(()=>__t.mode())==='play');
chk('step grab',await step()==='grab',await step());
await p.screenshot({path:'/tmp/vault_shot_grab.png'});
const nt=await p.$eval('#tutNote',e=>e.textContent);chk('note E',nt.includes('press E'),nt);
// walk to crate (7,13): hero (2,8). teleport next to crate.
await p.evaluate(()=>{const h=__t.hero();h.x=6*32+3;h.y=13*32+5;h.vx=0;h.vy=0});await p.waitForTimeout(200);
await p.keyboard.press('e');await p.waitForTimeout(500);
chk('carrying',await p.evaluate(()=>__t.hero().carrying!=null));
chk('step carry',await step()==='carry',await step());
await p.screenshot({path:'/tmp/vault_shot_carry.png'});
// teleport to plate side and drop: hero near (10,8), face right
await p.evaluate(()=>{const h=__t.hero();h.x=10*32+8;h.y=8*32+5;h.vx=0;h.vy=0;h.facingDir=1});await p.waitForTimeout(150);
await p.keyboard.press('e');await p.waitForTimeout(80);await p.keyboard.up('e');await p.waitForTimeout(900);
chk('crate dropped',await p.evaluate(()=>__t.hero().carrying==null));
const on=await p.evaluate(()=>__t.isOn('red'));
chk('red channel on (plate)',on);
await p.waitForTimeout(1200);
chk('step run',await step()==='run',await step());
await p.screenshot({path:'/tmp/vault_shot_run.png'});
const lv=await p.evaluate(()=>({idx:__t.tut().lesson.idx,note:document.getElementById('tutNote').textContent,ring:!document.getElementById('tutLayer').classList.contains('off')}));
console.log(JSON.stringify(lv));
chk('latched past red',(lv.idx['The Entry Hall']||0)>=1,lv);
// hint after idle
await p.evaluate(()=>{const L=__t.tut().lesson;L.inviteDone=true;L.progressAt=__t.tutNow()-65000});await p.waitForTimeout(400);
const h2=await p.evaluate(()=>({n:document.getElementById('tutNote').textContent,ring:!document.getElementById('tutLayer').classList.contains('off')}));
chk('text hint after idle',h2.ring&&h2.n.length>5,h2);console.log(h2.n);
await p.screenshot({path:'/tmp/vault_shot_hint.png'});
await p.keyboard.press('Escape');await p.waitForTimeout(400);
chk('quit',await p.evaluate(()=>!__t.tut()&&__t.mode()==='build'));
console.log('errors',errs);console.log(ok,'passed',bad,'failed');await b.close()})()
