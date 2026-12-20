import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

/* ---------- Config & state ---------- */
const $=id=>document.getElementById(id), ROUNDS=3;
const P={beat:60/80,notes:[],t0:0,end:0},WIN=()=>Math.max(.22,P.beat*.4); // P = the generated piece
const NAMES=['B♭','A','A♭','G','G♭','F','E'];
const HINT=['Open','2','1','1 + 2','2 + 3','1 + 3','1 + 2 + 3'];
// valve combo -> semitones below Bb1 (valve 3 alone doubles as a spare for 1+2)
const MAP={'000':0,'010':1,'100':2,'001':3,'110':3,'011':4,'101':5,'111':6};
const S={v:[0,0,0],mode:'',paused:true,held:false,voice:null,round:0,idx:0,combo:0,score:0,cue:null,next:0,tn:0,tc:0,cents:0,lock:0,gt:0};
const semi=()=>MAP[S.v.join('')], freq=s=>58.27*2**(-s/12);

/* ---------- Audio: layered brass synth + hall reverb ---------- */
let ac,master;
function initAudio(){
  ac=new AudioContext();master=ac.createGain();master.gain.value=.5;
  const len=ac.sampleRate*2.2,buf=ac.createBuffer(2,len,ac.sampleRate);
  for(let c=0;c<2;c++){const d=buf.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len)**3}
  const verb=ac.createConvolver(),wet=ac.createGain();verb.buffer=buf;wet.gain.value=.3;
  master.connect(ac.destination);master.connect(verb);verb.connect(wet);wet.connect(ac.destination);
}
function voice(f,cents){
  const t=ac.currentTime,g=ac.createGain(),lp=ac.createBiquadFilter();
  lp.type='lowpass';lp.Q.value=3;
  lp.frequency.setValueAtTime(250,t);                       // brass "blat": filter opens fast, then settles
  lp.frequency.exponentialRampToValueAtTime(2200,t+.06);
  lp.frequency.exponentialRampToValueAtTime(800,t+.35);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.35,t+.05);
  const mult=[1,1,2];
  const os=[['sawtooth',1],['triangle',1],['triangle',2]].map(([ty,m])=>{
    const o=ac.createOscillator();o.type=ty;o.frequency.value=f*m;o.detune.value=cents;o.connect(lp);o.start();return o});
  lp.connect(g);g.connect(master);
  return{set(f2,c){const n=ac.currentTime;os.forEach((o,i)=>{o.frequency.setTargetAtTime(f2*mult[i],n,.02);o.detune.setTargetAtTime(c,n,.02)})},
    stop(){const n=ac.currentTime;g.gain.cancelScheduledValues(n);g.gain.setTargetAtTime(0,n,.06);os.forEach(o=>o.stop(n+.4))}};
}

/* ---------- Three.js scene ---------- */
const R=new THREE.WebGLRenderer({canvas:$('c'),antialias:true});
R.toneMapping=THREE.ACESFilmicToneMapping;R.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new THREE.Scene();scene.background=new THREE.Color(0x120606);scene.fog=new THREE.Fog(0x120606,14,34);
scene.environment=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.4;
const cam=new THREE.PerspectiveCamera(60,1,.1,60);cam.position.set(0,1.7,5);cam.lookAt(0,1.5,-3);scene.add(cam);
function resize(){const w=innerWidth,h=innerHeight;R.setSize(w,h);cam.aspect=w/h;cam.fov=w/h<1?62:48;cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();

const M=(c,r=.7,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const mesh=(g,m,x=0,y=0,z=0,p=scene)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
const GOLD=M(0xdca43c,.25,1),RED=M(0x6e0f1a,.9),DARK=M(0x0c0c10,.8);
const BOX=(x,y,z)=>new THREE.BoxGeometry(x,y,z), CYL=(a,b,h,s=16)=>new THREE.CylinderGeometry(a,b,h,s), SPH=r=>new THREE.SphereGeometry(r,16,12);

/* Lights: warm amber hemisphere, stage spot on conductor, sconces, lamp near the tuba */
scene.add(new THREE.HemisphereLight(0xffd9a0,0x2a0d0d,.9));
const spot=new THREE.SpotLight(0xffd7a0,260,20,.5,.6);spot.position.set(0,8,2);spot.target.position.set(0,1.5,-3);scene.add(spot,spot.target);
const lamp=new THREE.PointLight(0xffc880,6,6);lamp.position.set(0,.5,.5);cam.add(lamp);

/* Concert hall: crimson walls, gold balcony rails, pillars with sconces, tiered audience */
mesh(new THREE.CylinderGeometry(17,17,15,48,1,true),new THREE.MeshStandardMaterial({color:0x5a0c16,roughness:.9,side:THREE.BackSide}),0,6,-4);
mesh(new THREE.PlaneGeometry(40,40),M(0x3a2212,.5),0,0,-4).rotation.x=-Math.PI/2;
[3.6,7.4].forEach(y=>{const r=mesh(new THREE.TorusGeometry(16.6,.25,8,64),GOLD,0,y,-4);r.rotation.x=Math.PI/2;
  const b=mesh(new THREE.TorusGeometry(16.2,.5,8,64),RED,0,y-.6,-4);b.rotation.x=Math.PI/2});
for(let i=0;i<11;i++){const a=(i/10-.5)*Math.PI*.95,x=Math.sin(a)*15.5,z=-4-Math.cos(a)*15.5;
  mesh(CYL(.25,.25,9),GOLD,x,4.5,z);mesh(SPH(.22),new THREE.MeshStandardMaterial({color:0xfff0c0,emissive:0xffc060,emissiveIntensity:2}),x*.97,5.2,z*.97+.1);
  if(i%3==1){const l=new THREE.PointLight(0xffc070,40,14);l.position.set(x*.9,5,z*.9+.5);scene.add(l)}}
const aud=new THREE.InstancedMesh(BOX(.55,.8,.4),M(0x15100e,1),120),tmp=new THREE.Object3D();let n=0;
for(let r=0;r<6;r++)for(let x=-9;x<=9;x+=1){if(n>=120)break;tmp.position.set(x+Math.random()*.3,r*.55+.6,-8-r*1.3);tmp.updateMatrix();aud.setMatrixAt(n++,tmp.matrix)}
scene.add(aud);for(let r=0;r<6;r++)mesh(BOX(20,.5,1.3),M(0x2a0c10),0,r*.55+.2,-8-r*1.3);

/* Conductor: podium, tuxedo, bow tie, animated baton arm */
const cond=new THREE.Group();cond.position.set(0,.5,-2.8);scene.add(cond);
mesh(CYL(1,1.1,.5,24),M(0x2a1608,.5),0,-.25,0,cond);
mesh(BOX(.55,.85,.3),DARK,0,1.2,0,cond);mesh(BOX(.2,.6,.02),M(0xf4f4f0),0,1.3,.16,cond);mesh(BOX(.12,.05,.03),M(0xffffff),0,1.58,.17,cond);
mesh(BOX(.45,.8,.28),DARK,0,.45,0,cond);mesh(SPH(.16),M(0xc99a78),0,1.78,0,cond);mesh(SPH(.17),M(0xaaaaaa),0,1.83,-.03,cond);
const arm=s=>{const p=new THREE.Group();p.position.set(s*.34,1.55,0);cond.add(p);mesh(CYL(.06,.05,.6),DARK,0,-.3,0,p);mesh(SPH(.06),M(0xc99a78),0,-.62,0,p);return p};
const armR=arm(1),armL=arm(-1);mesh(CYL(.008,.008,.7),M(0xffffff),0,-.95,0,armR);

/* Musicians (seen from behind) with lit sheet-music stands */
const sc=document.createElement('canvas');sc.width=128;sc.height=96;const g2=sc.getContext('2d');
g2.fillStyle='#f6edd2';g2.fillRect(0,0,128,96);g2.strokeStyle='#333';g2.fillStyle='#222';
for(let s=0;s<4;s++)for(let l=0;l<5;l++){g2.beginPath();g2.moveTo(6,10+s*22+l*3);g2.lineTo(122,10+s*22+l*3);g2.stroke()}
for(let i=0;i<70;i++)g2.fillRect(8+Math.random()*110,8+(i%4)*22+Math.random()*12,3,3);
const SHEET=new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(sc),emissive:0xffd890,emissiveIntensity:.35,emissiveMap:new THREE.CanvasTexture(sc)});
const sway=[];
function musician(x,z,k){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=Math.PI;
  const body=new THREE.Group();g.add(body);
  mesh(BOX(.55,.75,.32),DARK,0,1,0,body);mesh(SPH(.14),M(0xc99a78),0,1.55,0,body);
  mesh(SPH(.15),M([0x3a2414,0x111111,0x6b4a2a,0x888888][k%4]),0,1.6,-.03,body);
  mesh(BOX(.5,.55,.3),DARK,0,.45,0,g);
  if(k%3==0){mesh(SPH(.28),M(0x8b3a12,.4),0,.85,.35,body).scale.set(.8,1.2,.4)}
  else if(k%3==1){const b=mesh(CYL(.04,.06,1.6),M(0x5a1a10,.4),-.3,1.1,.25,body);b.rotation.z=.2}
  else mesh(BOX(.18,.3,.06),M(0xb5541c,.3),.2,1.2,.3,body);
  mesh(CYL(.012,.012,1.1),DARK,0,.6,.75,g);
  const sh=mesh(new THREE.PlaneGeometry(.6,.45),SHEET,0,1.2,.77,g);sh.rotation.y=Math.PI;sh.rotation.x=-.25;
  scene.add(g);sway.push({b:body,p:Math.random()*6});
}
[[2.2,[-2,-.7,.7,2]],[.6,[-3,-1.6,-.2,1.2,2.6]],[-1,[-3.6,-2.4,-1.2,0,1.2,2.4,3.6]]].forEach(([z,xs],r)=>xs.forEach((x,i)=>musician(x,z,i+r)));

/* Player's tuba: lathe bell, coiled tubing, 3 piston valves */
const tuba=new THREE.Group();tuba.position.set(.05,-.85,-1.5);tuba.rotation.x=-.25;cam.add(tuba);
const bellPts=[[.05,0],[.07,.3],[.11,.6],[.2,.85],[.38,1.05],[.6,1.15]].map(([x,y])=>new THREE.Vector2(x,y));
const bell=mesh(new THREE.LatheGeometry(bellPts,32),new THREE.MeshStandardMaterial({color:0xdca43c,roughness:.25,metalness:1,side:THREE.DoubleSide}),-.5,-.35,.1,tuba);bell.rotation.z=.3;
[[.55,.07,0,-.55,.1,1.15],[.35,.05,.25,-.45,.05,1.4],[.25,.045,-.05,-.2,.2,.9]].forEach(([R_,t,x,y,z,rx])=>{const c=mesh(new THREE.TorusGeometry(R_,t,12,40),GOLD,x,y,z,tuba);c.rotation.x=rx});
const valves=[0,1,2].map(i=>{const v=new THREE.Group();v.position.set(.3+i*.17,-.05,0);v.rotation.z=-.15;tuba.add(v);
  mesh(CYL(.06,.06,.4),GOLD,0,-.1,0,v);const st=new THREE.Group();v.add(st);
  mesh(CYL(.014,.014,.3),M(0xcccccc,.2,1),0,.2,0,st);mesh(CYL(.05,.05,.04),M(0xfff0b0,.2,1),0,.36,0,st);st.userData.p=0;return st});

/* ---------- Animation ---------- */
function animate(t,dt){
  const bp=S.mode==='play'?(ac.currentTime-P.t0)/P.beat:t/P.beat,b=((bp%4)+4)%4,ph=Math.PI*2*(b%1);                     // 4/4 conducting
  armR.rotation.z=-.9-.5*Math.abs(Math.sin(Math.PI*b));armR.rotation.x=.4*Math.cos(Math.PI*b/2);
  armL.rotation.z=.8+.3*Math.sin(ph/2+1);armL.rotation.x=.2*Math.sin(t*1.3);
  sway.forEach(s=>{s.b.rotation.z=Math.sin(bp*Math.PI/2+s.p)*.04;s.b.position.y=Math.sin(bp*Math.PI+s.p)*.01});
  valves.forEach((v,i)=>{v.userData.p+=(S.v[i]-v.userData.p)*Math.min(1,dt*25);v.position.y=-.06*v.userData.p});
}

/* ---------- Procedural composer: a new piece every time ---------- */
function tone(type,f,t,d,vol,lpf){
  d=Math.max(d,.25);const o=ac.createOscillator(),g=ac.createGain(),l=ac.createBiquadFilter();
  o.type=type;o.frequency.value=f;l.type='lowpass';l.frequency.value=lpf;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.08);g.gain.setValueAtTime(vol,t+d-.1);g.gain.linearRampToValueAtTime(0,t+d+.15);
  o.connect(l);l.connect(g);g.connect(master);o.start(t);o.stop(t+d+.2);
}
function timp(t,v=.5){const o=ac.createOscillator(),g=ac.createGain();
  o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(65,t+.25);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.6);o.connect(g);g.connect(master);o.start(t);o.stop(t+.7)}
function compose(){
  const major=Math.random()<.55,bpm=rnd(72,104),beat=60/bpm,BARS=12,t0=ac.currentTime+.4,third=major?4:3,deg=[0,third,7,12];
  const pool=major?[0,0,3,5,1,5,3]:[0,0,2,3,5,4,3];                      // tuba pitches (semitones below B♭1)
  const pats=[[1,1,1,1],[2,1,1],[1,1,2],[2,2],[1.5,.5,1,1],[1,.5,.5,1,1],[3,1]];
  P.beat=beat;P.t0=t0;P.notes=[];
  for(let b=0;b<=BARS;b++){                                              // bar 0 = count-in
    let root=0,pos=0;
    if(b>0)pats[rnd(0,pats.length-1)].forEach((d,i)=>{const s=pool[rnd(0,pool.length-1)];if(i==0)root=s;P.notes.push({t:(b*4+pos)*beat,s});pos+=d});
    const bt=t0+b*4*beat,f=freq(root)*4;                                  // chord follows the bar's first bass note
    [0,third,7].forEach(k=>tone('sawtooth',f*2**(k/12),bt,4*beat,.05,900));  // strings
    for(let p=0;p<4;){const d=Math.random()<.6?1:.5;                      // woodwind melody over the chord
      if(b>0)tone('triangle',f*2*2**(deg[rnd(0,3)]/12),bt+p*beat,d*beat,.12,2500);p+=d}
    timp(bt);timp(bt+2*beat,.3);
    if(b==0)for(let i=0;i<4;i++)tone('square',880,bt+i*beat,.1,.05,3000);
  }
  P.end=(BARS+1)*4*beat+1.5;
}

/* ---------- Game flow & HUD ---------- */
const rnd=(a,b)=>Math.floor(a+Math.random()*(b-a+1));
function fx(txt){const e=$('fx');e.textContent=txt;e.classList.remove('show');void e.offsetWidth;e.classList.add('show')}
function ui(){
  const t=S.mode==='tune';document.body.className=S.mode;
  $('mv').textContent=t?'Movement I · Tuning':'Movement II · Performance';
  $('prog').textContent=t?`${S.round+1} / ${ROUNDS}`:`${Math.min(S.idx+1,P.notes.length)} / ${P.notes.length}`;
  const s=t?S.tn:P.notes[S.idx]?P.notes[S.idx].s:null;
  $('note').textContent=s===null?'…':NAMES[s];
  const nx=P.notes[S.idx+1];$('hint').textContent=s===null?'Get ready':`Valves: ${HINT[s]}`+(t?' · hold Buzz and slide onto the gold mark':nx?` · then ${NAMES[nx.s]}`:'');
  $('act').textContent=t?'Buzz':'Play';
  $('combo').textContent=S.combo>=3?`Fast Combo ×${S.combo}`:'';$('score').textContent=S.score;
}
function newRound(){
  S.tn=rnd(0,6);S.tc=rnd(-35,35);S.lock=0;S.cents=Math.random()<.5?-45:45;$('sl').value=S.cents;
  $('win').style.left=`calc(${S.tc+50}% - 6%)`;ui();
}
function startPlay(){compose();S.mode='play';S.idx=0;S.cents=0;fx('Count-in…');ui()}
function finish(){S.mode='end';S.paused=true;$('ovt').textContent='Bravo!';$('ovp').textContent=`Final score: ${S.score}`;$('go').textContent='Play Again';$('ov').hidden=false}
function resolve(txt){fx(txt);S.idx++;ui()}
function begin(){
  if(!ac)initAudio();ac.resume();Object.assign(S,{mode:'tune',paused:false,round:0,idx:0,combo:0,score:0,cue:null});
  $('ov').hidden=true;newRound();
}
function update(dt){
  S.gt+=dt;
  if(S.mode==='tune'){
    const ok=S.held&&semi()===S.tn&&Math.abs(S.cents-S.tc)<7;           // right valves + inside the gold window
    S.lock=ok?S.lock+dt:Math.max(0,S.lock-dt*2);$('lk').style.width=Math.min(S.lock,1)*100+'%';
    if(S.lock>=1){S.score+=300;fx('Locked in');S.round++;S.round>=ROUNDS?startPlay():newRound()}
  }else if(S.mode==='play'){
    const now=ac.currentTime-P.t0,n=P.notes[S.idx];                     // song clock = audio clock
    if(n){if(now>n.t+WIN()){S.combo=0;resolve('Miss')}else $('lk').style.width=Math.max(0,Math.min(1,1-(n.t-now)/(P.beat*2)))*100+'%'}
    else if(now>P.end)finish();
  }
}

/* ---------- Input ---------- */
const refresh=()=>S.voice&&S.voice.set(freq(semi()),S.mode==='tune'?S.cents:0);
function setV(i,on){S.v[i]=on?1:0;$('v'+i).classList.toggle('on',!!on);refresh()}
function actDown(){
  if(S.held||S.paused||!ac)return;S.held=true;$('act').classList.add('on');
  S.voice=voice(freq(semi()),S.mode==='tune'?S.cents:0);
  const n=S.mode==='play'&&P.notes[S.idx],d=n?ac.currentTime-P.t0-n.t:9;   // d = seconds early(-)/late(+)
  if(n&&Math.abs(d)<WIN()){
    if(semi()===n.s){S.combo++;S.score+=100+S.combo*10;resolve(Math.abs(d)<.09?'Perfect':d<0?'Good · early':'Good · late')}
    else{S.combo=0;resolve('Wrong note')}}
}
function actUp(){if(!S.held)return;S.held=false;$('act').classList.remove('on');S.voice&&S.voice.stop();S.voice=null}
[0,1,2].forEach(i=>{const e=$('v'+i);e.onpointerdown=ev=>{ev.preventDefault();setV(i,1)};
  ['pointerup','pointerleave','pointercancel'].forEach(n=>e.addEventListener(n,()=>setV(i,0)))});
const a=$('act');a.onpointerdown=ev=>{ev.preventDefault();actDown()};['pointerup','pointerleave','pointercancel'].forEach(n=>a.addEventListener(n,actUp));
const KEYS={'1':0,'2':1,'3':2,j:0,k:1,l:2};
addEventListener('keydown',e=>{if(e.repeat)return;const k=e.key.toLowerCase();
  if(k in KEYS)setV(KEYS[k],1);else if(k===' '){e.preventDefault();actDown()}
  else if(S.mode==='tune'&&(k==='arrowleft'||k==='arrowright')){S.cents=Math.max(-50,Math.min(50,S.cents+(k==='arrowleft'?-4:4)));$('sl').value=S.cents;refresh()}});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k in KEYS)setV(KEYS[k],0);else if(k===' ')actUp()});
$('sl').oninput=e=>{S.cents=+e.target.value;refresh()};
$('ref').onclick=()=>{if(!ac)return;const s=S.mode==='tune'?S.tn:(P.notes[S.idx]||{}).s;if(s==null)return;
  const v=voice(freq(s),S.mode==='tune'?S.tc:0);setTimeout(()=>v.stop(),1200)};
$('pause').onclick=()=>{if(!S.mode||S.mode==='end')return;S.paused=true;actUp();ac.suspend();$('ovt').textContent='Paused';$('ovp').textContent='Take a breath.';$('go').textContent='Resume';$('ov').hidden=false};
$('go').onclick=()=>{if(!S.mode||S.mode==='end')begin();else{S.paused=false;$('ov').hidden=true;ac.resume()}};

/* ---------- Main loop ---------- */
const clock=new THREE.Clock();
R.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05);if(!S.paused)update(dt);animate(clock.elapsedTime,dt);R.render(scene,cam)});
