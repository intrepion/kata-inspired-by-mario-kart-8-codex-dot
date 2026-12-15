const fs=require('fs'),path=require('path');const root=process.cwd();let code=fs.readFileSync('game.js','utf8').replace("import * as THREE from './vendor/three.module.js';",`import * as REAL from '${require('node:url').pathToFileURL(path.join(root,'vendor','three.module.js')).href}';\nconst THREE={...REAL, WebGLRenderer:class {setPixelRatio(){} setSize(){} render(){}}};`);
const pre=`const elements={};function element(s){return elements[s] ||= {hidden:false,innerHTML:'',textContent:'',onclick:null,value:'40',setAttribute(){},addEventListener(){},getBoundingClientRect(){return {width:1200,height:675}}}};const handlers={};const buttons=['left','right','item','switch','drift','gas','brake'].map(key=>({dataset:{key},handlers:{},setPointerCapture(){},addEventListener(event,fn){this.handlers[event]=fn}}));globalThis.document={querySelector:element,querySelectorAll:()=>buttons};function audioParam(){return {value:0,setValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v},cancelScheduledValues(){}}};class FakeAudio {constructor(){this.currentTime=1;this.destination={};this.state='running';this.sampleRate=48000;this.notes=0}createGain(){return {gain:audioParam(),connect(){}}}createOscillator(){this.notes++;return {frequency:audioParam(),connect(){},start(){},stop(){}}}createBuffer(channels,length){return {getChannelData(){return new Float32Array(length)}}}createBufferSource(){return {connect(){},start(){},stop(){}}}createBiquadFilter(){return {frequency:audioParam(),connect(){}}}resume(){return Promise.resolve()}};globalThis.setInterval=()=>1;globalThis.clearInterval=()=>{};globalThis.window={AudioContext:FakeAudio,addEventListener(event,fn){handlers[event]=fn}};globalThis.devicePixelRatio=1;globalThis.matchMedia=()=>({matches:false});globalThis.requestAnimationFrame=()=>{};\n`;
code=code.replace(/^import[^\n]+\n/,m=>m+pre);code+=`\n$('#volume').value='40';toggleMusic();if(!musicEnabled||musicTrack!=='menu')throw Error('menu music enable failed');musicContext.currentTime+=.15;musicTick();if(musicContext.notes<1)throw Error('notes not scheduled');$('#volume').value='10';$('#volume').oninput();if(Math.abs(musicGain.gain.value-.014)>1e-8)throw Error('volume failed');for(let track=0;track<3;track++){state='race';selectedTrack=track;musicContext.currentTime+=1;musicTick();if(musicTrack!==['sunset','copper','harbor'][track])throw Error('wrong race theme '+track)}state='finished';musicContext.currentTime+=1;musicTick();if(musicTrack!=='menu')throw Error('menu return failed');state='paused';selectedTrack=2;musicContext.currentTime+=1;musicTick();if(musicTrack!=='harbor')throw Error('paused theme failed');toggleMusic();if(musicEnabled||musicGain.gain.value!==0||musicTimer!==null)throw Error('music mute failed');if(phraseOrder.length!==16||Object.keys(themes).length!==4||new Set(Object.values(themes).map(t=>JSON.stringify(t.phrases))).size!==4)throw Error('arrangements must be distinct and 16 bars');for(const [name,t] of Object.entries(themes)){if(t.chords.length!==8||t.phrases.length!==4||t.phrases.some(p=>p.length!==8)||t.chords.some(c=>c.length!==3)||t.bpm<90||t.bpm>160)throw Error('invalid arrangement '+name);console.log('PASS '+name+' arrangement: 16 bars, '+(128*30/t.bpm).toFixed(1)+'s loop, '+t.bpm+' BPM')};$('#track').value='2';$('#start').onclick();if(selectedTrack!==2||tracks[selectedTrack].hazard!=='sweeper')throw Error('track selection failed');state='race';player.items=['PEEL','BOOST'];handlers.keydown({key:'c',repeat:false,preventDefault(){}});if(player.active!==1)throw Error('keyboard switch failed');buttons.find(b=>b.dataset.key==='switch').handlers.pointerdown({preventDefault(){},pointerId:1});if(player.active!==0)throw Error('touch switch failed');buttons.find(b=>b.dataset.key==='item').handlers.pointerdown({preventDefault(){},pointerId:1});if(player.items[0]!==null)throw Error('touch item use failed');selectedTrack=0;reset();state='race';player.speed=20;keys.gas=true;let heading=player.angle;keys.right=true;update(.025);if(!(player.angle<heading))throw Error('right must turn toward camera right');keys.right=false;heading=player.angle;keys.left=true;update(.025);if(!(player.angle>heading))throw Error('left must turn toward camera left');keys.left=false;keys.right=true;keys.drift=true;heading=player.angle;update(.025);if(!(player.angle<heading&&player.mesh.rotation.y<player.angle))throw Error('right drift direction mismatch');keys.right=false;keys.left=true;heading=player.angle;update(.025);if(!(player.angle>heading&&player.mesh.rotation.y>player.angle))throw Error('left drift direction mismatch');keys.left=false;keys.drift=false;keys.gas=false;reset();state='race';player.pos.copy(point(player.index,12));player.speed=0;for(let i=0;i<110;i++)update(.025);if(nearest(player.pos,player.index).distance>2)throw Error('automatic off-road recovery failed');player.pos.copy(point(player.index,12));recover();if(nearest(player.pos,player.index).distance>2)throw Error('manual recovery failed');player.speed=20;keys.gas=true;keys.right=true;keys.drift=true;for(let i=0;i<35;i++)update(.025);keys.drift=false;update(.025);if(player.boost<=0)throw Error('drift boost did not activate');player.items=[null,null];let boxes=pickups.filter(p=>p.type==='box');player.index=boxes[0].index;player.speed=0;player.pos.copy(boxes[0].mesh.position).setY(0);update(.001);player.index=boxes[1].index;player.pos.copy(boxes[1].mesh.position).setY(0);update(.001);if(player.items.some(i=>!i))throw Error('two item boxes did not fill both slots');player.items=['PEEL','BOOST'];player.active=0;switchItem();if(player.active!==1)throw Error('switch failed');useItem();if(player.boost<=1||player.active!==0||player.items[1]!==null)throw Error('item boost or slot promotion failed');useItem();if(!hazards.length||player.items[0]!==null)throw Error('peel was not created');keys.right=false;for(let type of ['DART','SEEKER']){reset();state='race';player.index=50;player.progress=50;player.pos.copy(point(50));player.angle=angleFor(50);rivals[0].progress=55;rivals[0].lane=0;player.items=[type,null];player.active=0;useItem();if(projectiles.length!==1||projectiles[0].type!==type)throw Error(type+' did not launch');if(type==='SEEKER'&&projectiles[0].target!==rivals[0])throw Error('seeker did not lock');projectiles[0].mesh.position.copy(point(55)).setY(1);updateProjectiles(.001);if(rivals[0].hit<=0||projectiles.length)throw Error(type+' did not hit');}for(let track=0;track<tracks.length;track++){selectedTrack=track;reset();state='race';let o=obstacles[0];player.pos.copy(point(o.index,0));player.speed=25;update(.025);player.pos.copy(o.mesh.position).setY(0);update(.025);if(player.spin<=0)throw Error('obstacle interaction failed for track '+track);if(obstacles[0].kind!==tracks[track].hazard)throw Error('wrong track obstacles');}for(let track=0;track<tracks.length;track++){selectedTrack=track;reset();keys.gas=true;for(let i=0;i<80;i++)update(.05);let max=0;for(let i=0;i<12000&&state==='race';i++){let n=nearest(player.pos,player.index);let goal=point(n.index+15,0);let desired=Math.atan2(goal.x-player.pos.x,goal.z-player.pos.z);let diff=Math.atan2(Math.sin(desired-player.angle),Math.cos(desired-player.angle));keys.left=diff>.04;keys.right=diff<-.04;update(.025);max=Math.max(max,Math.abs(n.offset))}if(state!=='finished')throw Error('race did not finish, progress='+player.progress);console.log('PASS '+tracks[track].name+' simulated 3 laps; seconds='+time.toFixed(1)+' max offset='+max.toFixed(1));keys.left=keys.right=keys.gas=false;}\n`;
code+=`
// Exercise race edge cases against the same fixed-step simulation as the core smoke.
{
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const clear = () => { for (const key of Object.keys(keys)) keys[key] = false; };
  for (const [remaining, expected] of [[3, 'TOO EARLY!'], [1.25, 'ROCKET START!'], [.20, null]]) {
    reset(); clear(); countdown = remaining; keys.gas = true; update(.01);
    keys.gas = false; update(remaining + .01);
    check(state === 'race', 'countdown did not enter race');
    check(expected ? notice === expected : player.boost === 0 && player.spin === 0, 'wrong countdown launch outcome');
  }
  for (const [charge, expected] of [[.2, 0], [.7, .6], [1.6, 1.1], [2.8, 1.7]]) {
    reset(); clear(); state = 'race'; prevDrift = true; player.charge = charge;
    update(0); check(player.boost === expected && player.charge === 0, 'wrong drift charge release');
  }
  reset(); clear(); state = 'race'; player.index = 1; player.pos.copy(point(SAMPLES-2));
  const beforeCrossing = player.progress;
  update(0); check(player.progress === beforeCrossing - 3, 'reverse lap crossing should reduce progress by three');
  player.pos.copy(point(player.index, 18)); update(0);
  check(Math.abs(nearest(player.pos,player.index).offset) <= 13.01, 'off-road boundary not clamped');

  reset(); clear(); state = 'race'; player.index = 45; player.progress = 2;
  let coin = pickups.find(p => p.type === 'coin'); player.pos.copy(coin.mesh.position).setY(0);
  player.coins = 9; update(0); check(player.coins === 10, 'coin did not reach cap');
  coin.cool = 0; update(0); check(player.coins === 10 && coin.cool === 0, 'coin cap consumed another pickup');

  reset(); clear(); state = 'race'; player.index = 45; player.pos.copy(point(45));
  player.items = ['PEEL', null]; player.active = 0; useItem();
  check(hazards.length === 1, 'peel missing');
  hazards[0].mesh.position.copy(player.pos); hazards[0].life = 22;
  update(0); check(player.spin === 1 && hazards.length === 0, 'old peel should spin out driver and be removed');
  player.items = ['PEEL', null]; useItem(); hazards[0].mesh.position.copy(rivals[0].mesh.position); update(0);
  check(rivals[0].hit > 0 && hazards.length === 0, 'rival should hit peel and consume it');

  reset(); clear(); state = 'race'; player.index = 0; player.progress = 1000;
  player.items = ['SEEKER', null]; useItem();
  check(projectiles.length === 1 && !projectiles[0].target, 'seeker unexpectedly locked a distant rival');
  projectiles[0].mesh.position.set(0, 100, 0); updateProjectiles(0);
  check(projectiles.length === 1, 'active projectile removed too early');
  updateProjectiles(20); check(projectiles.length === 0, 'expired projectile not removed');

  for (const [place, suffix] of [[1,'ST'], [2,'ND'], [3,'RD'], [4,'TH']]) {
    player.progress = SAMPLES * 3;
    rivals.forEach((r, i) => { r.progress = player.progress + (i < place-1 ? 1 : -1) });
    finish(); check($('#overlay .panel').innerHTML.includes('<h1>' + place + '<em>' + suffix + '</em>'), 'wrong finishing suffix');
  }
  $('#again').onclick(); check(state === 'countdown', 'retry did not start countdown');
  finish(); $('#choose').onclick(); check(state === 'title' && $('#hud').hidden, 'track menu did not reopen');
  // Capture the current production frame output rather than duplicating HUD logic.
  reset(); clear(); state = 'race'; selectedTrack = 0;
  const key = (name, repeat = false) => ({key:name, repeat, preventDefault(){}});
  handlers.keydown(key('p', true)); check(state === 'race', 'repeat paused race');
  handlers.keydown(key('p')); check(state === 'paused', 'P did not pause');
  const slot = player.active;
  switchItem(); check(player.active === slot, 'paused slot changed');
  handlers.keydown(key('p')); check(state === 'race', 'P did not resume');
  const brake = buttons.find(b => b.dataset.key === 'brake');
  brake.handlers.pointerdown({preventDefault(){},pointerId:1});
  player.speed = 25; update(.05);
  check(keys.brake && player.speed < 24, 'touch brake did not slow the kart');
  brake.handlers.pointercancel(); check(!keys.brake, 'canceled touch held the brake');
  buttons.find(b => b.dataset.key === 'item').handlers.pointerup();
  buttons.find(b => b.dataset.key === 'switch').handlers.lostpointercapture();
  handlers.keydown(key('ArrowUp')); handlers.blur();
  check(state === 'paused' && !keys.gas, 'blur left race moving or held input');
  handlers.keydown(key('p'));
  for (const [place, suffix, charge, sparks] of [[2,'nd',.7,'BLUE SPARKS'],[3,'rd',1.6,'ORANGE SPARKS'],[4,'th',2.8,'PINK SPARKS'],[1,'st',.2,'']]) {
    rivals.forEach((r,i)=>{r.progress=player.progress+(i<place-1?1:-1);});
    last=1000; noticeTime=0; player.charge=charge; frame(1000);
    check($('#place').innerHTML===place+'<sup>'+suffix+'</sup>', 'wrong live placing');
    check($('#message').textContent===sparks, 'wrong live drift indicator');
  }
  player.items=['PEEL',null]; player.active=0; useItem();
  const peel=hazards.at(-1);
  peel.mesh.position.set(0,100,0);update(.02);
  check(hazards.includes(peel)&&peel.life<25,'live peel was removed early');
  peel.life=.01; player.pos.copy(peel.mesh.position); player.spin=0;
  update(.02); check(!hazards.includes(peel)&&!player.spin, 'expired peel affected driver');
  const random=Math.random;
  try {
    Math.random=()=>.1; player.progress=50; player.index=50; player.pos.copy(point(50)); player.coins=4;
    for(const r of rivals){r.progress=10;r.itemTimer=10;}
    rivals[0].progress=60; rivals[0].itemTimer=0;
    update(0);
    check(player.coins===2&&player.spin===1&&notice==='HIT BY A RIVAL!', 'nearby rival did not spend its item');
  } finally { Math.random=random; }
  showMenu(); recover(); handlers.keydown(key('p')); handlers.blur();
  check(state==='title', 'race-only controls changed the menu');
  $('#track').value='0';$('#start').onclick();check(selectedTrack===0, 'default circuit not selected');

  // Advance a fake audio clock through the full arrangement with no real audio.
  setMusicVolume();
  musicContext = null; musicGain = null;
  setMusicVolume(); musicTick();
  window.webkitAudioContext=window.AudioContext; delete window.AudioContext;
  toggleMusic(); check(musicEnabled && musicContext, 'prefixed audio did not start');
  musicContext.state='suspended';const beforeSuspend=musicStep;musicTick();
  check(musicStep===beforeSuspend, 'suspended context scheduled more notes');
  musicContext.state='running';
  for(let i=0;i<180;i++){musicContext.currentTime+=.23;musicTick();}
  check(musicStep>=128, 'full 16-bar arrangement was not scheduled');
  toggleMusic();const stableStep=musicStep;musicTick();check(musicStep===stableStep, 'muted music scheduled notes');
  musicContext.resume=()=>Promise.reject(Error('denied'));
  toggleMusic();await Promise.resolve();
  check(!musicEnabled && musicTimer===null && $('#sound').textContent.includes('unavailable'), 'failed resume left music enabled');
  let rejectStale;
  musicContext.resume=()=>new Promise((resolve,reject)=>{rejectStale=reject;});
  toggleMusic();toggleMusic();musicContext.resume=()=>Promise.resolve();toggleMusic();
  rejectStale(Error('stale'));await Promise.resolve();
  check(musicEnabled && musicTimer!==null, 'stale rejection muted current playback');
  toggleMusic();
  console.log('PASS extended countdown, drift, lap crossing, track edge, coin cap, peel, seeker, and finish regressions');
}
`;
const os=require('os'),cp=require('child_process');const out=path.join(os.tmpdir(),'sunset-3d-test-'+process.pid+'.mjs');try { fs.writeFileSync(out,code);cp.execFileSync(process.execPath,[out],{stdio:'inherit'}); } finally {fs.rmSync(out,{force:true});}
