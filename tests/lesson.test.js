// Tilt Tower lesson + Show me how card (hook-injected temp copy). node tests/lesson.test.js
const {chromium}=require('/opt/node22/lib/node_modules/playwright');const fs=require('fs');
let src=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
src=src.replace('  // ===== TELEMETRY (removable) =====','window.__t={tut:()=>tutorial,rooms:()=>rooms,cur:()=>currentRoomId,mode:()=>appMode,gd:()=>gravityDir,ended:()=>playSessionEnded,hero:()=>actors.find(a=>a.isPlayer),ack:()=>0,keys,tutNow,setRoom:(i)=>{activateRoom(rooms[i].id)},skipReady:()=>{playReadyUntil=0}};\n  // ===== TELEMETRY (removable) =====');
const COPY=require('os').tmpdir()+'/lesson_copy.html';fs.writeFileSync(COPY,src);
let ok=0,bad=0;const chk=(n,c,x)=>{if(c){ok++}else{bad++;console.log('FAIL',n,x===undefined?'':x)}};
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});const p=await b.newPage({viewport:{width:1366,height:768}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+COPY);await p.waitForTimeout(1200);
await p.click('#landingShowBtn');await p.waitForTimeout(400);
chk('card open',await p.$eval('#learnOverlay',e=>getComputedStyle(e).display)==='flex');
chk('three tiles',(await p.$$('#learnGrid .sampleTile')).length===3);
chk('start here on build',await p.$eval('#learnTile_build',e=>e.classList.contains('start')));
await p.click('#learnTile_tilt');await p.waitForTimeout(900);
chk('tutorial active',await p.evaluate(()=>!!__t.tut()));
chk('room is Ceiling Walk, switch removed',await p.evaluate(()=>{const r=__t.rooms().find(r=>r.id===__t.cur());return r.name==='Ceiling Walk'&&!r.gravButtons['5,16']}));
const step=()=>p.evaluate(()=>__t.tut().curName);
chk('step see',await step()==='see',await step());
chk('note has Got it',await p.$eval('#tutNote',e=>e.textContent.includes('Got it')));
await p.click('#tutNote .skip');await p.waitForTimeout(1800);
chk('step pick',await step()==='pick',await step());
await p.screenshot({path:'/tmp/lesson_shot_pick.png'});
await p.click('#fixtureSwatches .swatch[data-name="switch"]');await p.waitForTimeout(500);
chk('step opt',await step()==='opt',await step());
await p.click('#buttonOptSwatches .swatch[data-opt="up"]');await p.waitForTimeout(500);
chk('step place',await step()==='place',await step());
const box=await p.$eval('#gameCanvas',e=>{const r=e.getBoundingClientRect();return {l:r.left,t:r.top,w:r.width}});
const k=(box.w-6)/768;
await p.mouse.click(box.l+3+(5*32+16)*k,box.t+3+(16*32+16)*k);await p.waitForTimeout(1200);
chk('placed',await p.evaluate(()=>{const r=__t.rooms().find(r=>r.id===__t.cur());return r.gravButtons['5,16']==='up'}));
chk('step play',await step()==='play',await step());
await p.click('#modePlayBtn');await p.waitForTimeout(1600);
chk('step run',await step()==='run',await step());
await p.screenshot({path:'/tmp/lesson_shot_run1.png'});
const note=await p.$eval('#tutNote',e=>({on:e.classList.contains('on'),t:e.textContent}));
chk('invite note shown',note.on&&note.t.includes('switch'),note);
chk('no dim in play',await p.$eval('#tutLayer',e=>e.classList.contains('nodim')));
// walk right to the switch
await p.evaluate(()=>{__t.keys['ArrowRight']=true});await p.waitForTimeout(1500);await p.evaluate(()=>{__t.keys['ArrowRight']=false});
chk('gravity up',await p.evaluate(()=>__t.gd())==='up',await p.evaluate(()=>__t.gd()));
// idle hint levels
await p.evaluate(()=>{const L=__t.tut().lesson;L.inviteDone=true;L.progressAt=__t.tutNow()-30000});await p.waitForTimeout(400);
let lv=await p.evaluate(()=>({ring:!document.getElementById('tutLayer').classList.contains('off'),note:document.getElementById('tutNote').classList.contains('on')}));
chk('quiet ring at 30s',lv.ring&&!lv.note,lv);
await p.evaluate(()=>{const L=__t.tut().lesson;L.progressAt=__t.tutNow()-65000});await p.waitForTimeout(400);
lv=await p.evaluate(()=>({ring:!document.getElementById('tutLayer').classList.contains('off'),note:document.getElementById('tutNote').classList.contains('on'),t:document.getElementById('tutNote').textContent}));
chk('text at 65s',lv.ring&&lv.note,lv);await p.screenshot({path:'/tmp/lesson_shot_hint.png'});
await p.evaluate(()=>{const L=__t.tut().lesson;L.progressAt=__t.tutNow()});await p.waitForTimeout(400);
lv=await p.evaluate(()=>({ring:!document.getElementById('tutLayer').classList.contains('off')}));
chk('no hint right after progress',!lv.ring,lv);
// quit restores
await p.keyboard.press('Escape');await p.waitForTimeout(500);
chk('quit: tutorial gone',await p.evaluate(()=>!__t.tut()));
chk('quit: back in build',await p.evaluate(()=>__t.mode())==='build');
console.log('errors',errs);console.log(ok,'passed',bad,'failed');await b.close()})()
