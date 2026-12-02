import * as T from './three.js';
const $=id=>document.getElementById(id),canvas=$('game');
let renderer;
try {
  renderer = new T.WebGLRenderer({canvas, antialias:true});
} catch {
  $('headline').textContent = '3D arena unavailable';
  $('graphics-help').hidden = false;
  $('message').hidden = true;
  $('status').textContent = '3D GRAPHICS REQUIRED';
  for (const control of document.querySelectorAll('button, select')) control.disabled = true;
  $('start').hidden = true;
}
if (renderer) initializeArena(renderer);

function initializeArena(renderer) {
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
const scene=new T.Scene();scene.background=new T.Color('#101b18');scene.fog=new T.FogExp2('#17201c',.027);
const camera=new T.PerspectiveCamera(43,1,.1,150);camera.position.set(0,22,25);camera.lookAt(0,0,0);
scene.add(new T.HemisphereLight(0xa8c5c4,0x35402a,2));
const light=new T.DirectionalLight(0xdfefd5,4);light.position.set(-8,18,4);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-20,right:20,top:20,bottom:-20});scene.add(light);
const mat=(c,metal=.2,rough=.7)=>new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough});
// The arena is static. Submit repeated box shapes once per material.
const boxGroups = new Map();
const decalGroups = new Map();
function instance(groups,material,w,h,d,x,y,z) {
  const object = new T.Object3D();
  object.position.set(x,y,z);
  object.scale.set(w,h,d);
  if (!groups.has(material)) groups.set(material, []);
  groups.get(material).push(object);
  return object;
}
function box(w,h,d,x,y,z,material) {
  return instance(boxGroups,material,w,h,d,x,y,z);
}
function buildStaticInstances(groups, geometry, castShadow) {
  for (const [material, objects] of groups) {
    const batch = new T.InstancedMesh(geometry, material, objects.length);
    objects.forEach((object,index) => {
      object.updateMatrix();
      batch.setMatrixAt(index,object.matrix);
    });
    batch.castShadow = castShadow;
    batch.receiveShadow = castShadow;
    scene.add(batch);
  }
  groups.clear();
}
const concrete=mat('#49524a'),dark=mat('#1e302b'),metal=mat('#34433e',.8,.35),ground=mat('#28352e',.45,.28);
box(24,.3,22,0,-.25,0,ground);
const grid=new T.GridHelper(24,24,0x627064,0x3e4b41);grid.position.y=-.08;scene.add(grid);
const detailLights = [];
const lamps = [0xb8f2ff,0xffe0a7].map(color => new T.MeshBasicMaterial({color}));
for(let x of [-12,12]){box(.5,3,24,x,1.3,0,concrete);for(let z=-10;z<=10;z+=4){box(.2,5,.2,x,2.5,z,metal);let pole=new T.PointLight(x<0?0xa5d4dc:0xf2ab54,12,8,2);pole.position.set(x,4,z);scene.add(pole);if(Math.abs(z)!==6) detailLights.push(pole);box(.12,.15,1,x,4,z,lamps[x<0?0:1]);}}
for(let z of [-11,11]){box(24,2,.5,0,.8,z,dark);for(let x=-11;x<12;x+=2)box(.05,3,.05,x,3,z,metal);box(24,.06,.08,0,4.5,z,metal);}
// Industrial silhouettes, containers, and overhead beams.
for(let x of [-16,16]){box(5,7,22,x,3,-7,dark);for(let z=-14;z<7;z+=3){box(.15,9,.3,x>0?13.6:-13.6,4,z,metal);}box(5,.2,22,x,7,-7,metal);}
for(let x of [-9,9]){box(.4,8,.4,x,4,-12,metal);box(3,.3,1,x,8,-12,metal);}
let obstacles=[[-5,-5,4,1.4],[5,-5,4,1.4],[-5,5,4,1.4],[5,5,4,1.4],[0,0,3,2],[-8,0,1.5,3],[8,0,1.5,3]];
const stripeMaterial = mat('#c1bb65');
const oldPaint = [0xd47742,0xbacf3e].map(color => new T.MeshBasicMaterial({color}));
for(const [x,z,w,d]of obstacles){box(w,1.4,d,x,.7,z,concrete);box(w+.04,.09,d+.04,x,1.42,z,metal);for(let v=-w/2+.3;v<w/2;v+=.6){let stripe=box(.23,.26,.015,x+v,1.14,z+d/2+.01,stripeMaterial);stripe.rotation.z=-.4;}for(let i=0;i<4;i++){const radius=.08+Math.random()*.13;
  instance(decalGroups,oldPaint[i%2],radius,radius,1,x+(Math.random()-.5)*w,Math.random()+.1,z+d/2+.013);
}}
const puddleMaterial=mat('#3d5145',.7,.08);
for(let i=0;i<28;i++){
  const z=(Math.random()-.5)*19,x=(Math.random()-.5)*22,radius=.3+Math.random();
  const puddle=instance(decalGroups,puddleMaterial,radius*2,radius,1,x,-.075,z);
  puddle.rotation.x=-Math.PI/2;
}
buildStaticInstances(boxGroups,new T.BoxGeometry(),true);
buildStaticInstances(decalGroups,new T.CircleGeometry(1,20),false);
const ring=new T.Mesh(new T.RingGeometry(2.2,2.23,64),new T.MeshBasicMaterial({color:0x849276,transparent:true,opacity:.4}));ring.rotation.x=-Math.PI/2;ring.position.y=-.06;scene.add(ring);
function player(color,x,z){let g=new T.Group(),cloth=mat('#27312c'),armor=mat('#47534a',.6,.55),accent=mat(color,.5,.25);const part=(geo,m,px,py,pz)=>{let q=new T.Mesh(geo,m);q.position.set(px,py,pz);q.castShadow=true;g.add(q);return q;};part(new T.CapsuleGeometry(.32,.5,4,8),cloth,0,.95,0);part(new T.BoxGeometry(.7,.5,.44),armor,0,1.03,0);part(new T.SphereGeometry(.27,16,12),armor,0,1.65,0);part(new T.BoxGeometry(.44,.13,.16),accent,0,1.65,.23);for(let a of [-1,1]){part(new T.CapsuleGeometry(.12,.45,4,8),cloth,a*.2,.36,0);part(new T.BoxGeometry(.25,.16,.4),armor,a*.2,.08,.07);part(new T.CapsuleGeometry(.12,.3,4,8),armor,a*.43,1,.22);}part(new T.BoxGeometry(.16,.17,.85),metal,.2,1.17,.52);part(new T.SphereGeometry(.14,8,8),accent,.2,1.4,.35);let r=new T.Mesh(new T.RingGeometry(.49,.53,40),new T.MeshBasicMaterial({color,transparent:true,opacity:.8}));r.rotation.x=-Math.PI/2;r.position.y=.02;g.add(r);g.position.set(x,0,z);scene.add(g);return {g,hp:3,score:0,cd:0,angle:0,color};}
const p1=player('#d5ff62',0,7.5),p2=player('#ff814f',0,-7.5);p2.g.rotation.y=Math.PI;
let keys={},aim=new T.Vector3(0,0,-6),mouse=false,mode='ai',state='ready',bullets=[],effects=[],time=0,round=1,sound=false,audio,aiTimer=0,aiDir=1;
const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-1);
let needsRender = true;
function resize(){needsRender = true; let r=canvas.getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}new ResizeObserver(resize).observe($('arena'));
function hud(){for(const [p,id]of [[p1,'hp1'],[p2,'hp2']])$(id).innerHTML=Array.from({length:3},(_,i)=>`<i class="${i>=p.hp?'off':''}"></i>`).join('');$('score').textContent=`${p1.score} : ${p2.score}`;}
function tone(freq){if(!sound)return;audio??=new AudioContext();audio.resume();let o=audio.createOscillator(),v=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(60,audio.currentTime+.08);v.gain.setValueAtTime(.06,audio.currentTime);v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.13);o.connect(v).connect(audio.destination);o.start();o.stop(audio.currentTime+.14);}
const ballGeometry = new T.SphereGeometry(.085,7,7);
const dropGeometry = new T.SphereGeometry(1,4,4);
const markGeometry = new T.CircleGeometry(.35,11);
for (const player of [p1,p2]) {
  player.paint = new T.MeshBasicMaterial({color:player.color});
  player.mark = new T.MeshBasicMaterial({color:player.color,transparent:true,opacity:.65,depthWrite:false});
}
function clear() {
  for (const item of [...bullets,...effects]) scene.remove(item.mesh);
  bullets=[]; effects=[]; needsRender=true;
}
function resetRound(){clear();p1.hp=p2.hp=3;p1.g.position.set(0,0,7.5);p2.g.position.set(0,0,-7.5);p1.cd=p2.cd=.5;p1.angle=Math.PI;p2.angle=0;hud();}
function start(){canvas.focus({preventScroll:true}); if(state==='paused'){state='playing';}else{if(state==='ready'||state==='match'){p1.score=p2.score=0;round=1;}resetRound();state='playing';}$('overlay').classList.add('hidden');$('status').textContent='● DUEL IN PROGRESS';$('round').textContent='ROUND '+round;}
function overlay(tag,title,msg,button){$('tag').textContent=tag;$('headline').innerHTML=title;$('message').textContent=msg;$('start').innerHTML=button+' <span>↗</span>';$('overlay').classList.remove('hidden');}
$('start').onclick=start;
function setMode(m){mode=m;$('ai').classList.toggle('active',m==='ai');$('local').classList.toggle('active',m==='local');$('difficulty').disabled=m==='local';$('help').textContent=m==='local'?'Player 2: arrow keys to move, Enter to shoot. Both players automatically aim at their rival in local mode.':'Stay behind concrete cover to block incoming paint. Keep moving when exposed.';resetMatch();}
$('ai').onclick=()=>setMode('ai');$('local').onclick=()=>setMode('local');
function resetMatch(){state='ready';p1.score=p2.score=0;round=1;resetRound();$('round').textContent='FIRST TO 3';$('status').textContent='● STANDBY';overlay('THE FOUNDRY / NIGHT OPS','LEAVE YOUR<br>MARK.','Three hits to eliminate. Three rounds to victory.','ENTER THE ARENA');}
$('restart').onclick=resetMatch;$('sound').onclick=()=>{sound=!sound;$('sound').textContent='SOUND: '+(sound?'ON':'OFF')+' ♫';if(sound)tone(240);};
function pause(){if(state==='playing'){state='paused';mouse=false;keys={};overlay('TIME OUT','HOLD YOUR<br>POSITION.','Your duel is paused.','RESUME DUEL');$('status').textContent='● PAUSED';}else if(state==='paused')start();}
addEventListener('keydown',e=>{
  if (e.key === 'Escape' && !e.repeat) { pause(); return; }
  if (state !== 'playing' || e.target.closest?.('button,select,input,a')) return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Enter'].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()]=true;
});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);addEventListener('blur',()=>{keys={};mouse=false;if(state==='playing')pause();});
canvas.addEventListener('pointermove',e=>{let r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);ray.ray.intersectPlane(plane,aim);});canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){aim.copy(p2.g.position);}mouse=true;});addEventListener('pointerup',()=>mouse=false);canvas.addEventListener('contextmenu',e=>e.preventDefault());
for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{e.preventDefault();keys[b.dataset.key]=true;b.setPointerCapture(e.pointerId);};b.onpointerup=b.onpointercancel=()=>keys[b.dataset.key]=false;}$('touchfire').onpointerdown=e=>{e.preventDefault();mouse=true;aim.copy(p2.g.position);};$('touchfire').onpointerup=$('touchfire').onpointercancel=()=>mouse=false;
function blocked(x,z,r=.4){if(Math.abs(x)>11.1||Math.abs(z)>10)return true;return obstacles.some(([a,b,w,d])=>Math.abs(x-a)<w/2+r&&Math.abs(z-b)<d/2+r);}
function move(p,dx,dz,dt){let l=Math.hypot(dx,dz);if(!l)return;let step=5*dt/l;let x=p.g.position.x+dx*step,z=p.g.position.z+dz*step;if(!blocked(x,p.g.position.z))p.g.position.x=x;if(!blocked(p.g.position.x,z))p.g.position.z=z;p.g.position.y=Math.sin(time*18)*.025;}
function shoot(p){if(p.cd>0)return;p.cd=.27;tone(180+Math.random()*60);let dir=new T.Vector3(Math.sin(p.angle),0,Math.cos(p.angle)),pos=p.g.position.clone().addScaledVector(dir,.9);pos.y=1.1;let mesh=new T.Mesh(ballGeometry,p.paint);mesh.position.copy(pos);scene.add(mesh);bullets.push({mesh,dir,owner:p,life:1.5});}
function splat(pos,player){for(let i=0;i<10;i++){let mesh=new T.Mesh(dropGeometry,player.paint);mesh.scale.setScalar(.045+Math.random()*.045);mesh.position.copy(pos);scene.add(mesh);effects.push({mesh,v:new T.Vector3((Math.random()-.5)*5,Math.random()*4,(Math.random()-.5)*5),life:.5});}let mesh=new T.Mesh(markGeometry,player.mark);mesh.rotation.x=-Math.PI/2;mesh.position.set(pos.x,-.055,pos.z);scene.add(mesh);effects.push({mesh,life:9});}
function win(winner){winner.score++;state=winner.score===3?'match':'between';mouse=false;keys={};hud();$('status').textContent='● ROUND COMPLETE';overlay(state==='match'?'MATCH COMPLETE':'ROUND '+round+' COMPLETE',(winner===p1?'VIPER':'GHOST')+'<br>TAKES THE '+(state==='match'?'MATCH.':'ROUND.'),state==='match'?'A mark well made. Ready for a rematch?':'Reset your position. The next duel is waiting.',state==='match'?'PLAY AGAIN':'NEXT ROUND');round++;}
let last=performance.now();
let slowFrames=0;
let simplifiedLights=false;
function loop(now){requestAnimationFrame(loop);const frameMs=now-last;
last=now;
if (state!=='playing' && !needsRender) return;
if (state==='playing') {
  // Reduce fragment work only when the device repeatedly misses its frame budget.
  slowFrames = frameMs>40 ? slowFrames+1 : 0;
  if (slowFrames>=10) {
    const ratio=renderer.getPixelRatio();
    if (ratio>.65) {
      renderer.setPixelRatio(Math.max(.65,ratio*.8));
    } else if (!simplifiedLights) {
      for (const light of detailLights) light.visible=false;
      renderer.shadowMap.enabled=false;
      simplifiedLights=true;
    }
    slowFrames=0;
  }
}
const dt=Math.min(frameMs/1000,.05); time+=dt;
if(state==='playing'){p1.cd-=dt;p2.cd-=dt;move(p1,(keys.d?1:0)-(keys.a?1:0),(keys.s?1:0)-(keys.w?1:0),dt);let target=mode==='local'||matchMedia('(pointer:coarse)').matches?p2.g.position:aim;p1.angle=Math.atan2(target.x-p1.g.position.x,target.z-p1.g.position.z);if(mouse||keys[' '])shoot(p1);if(mode==='local'){move(p2,(keys.arrowright?1:0)-(keys.arrowleft?1:0),(keys.arrowdown?1:0)-(keys.arrowup?1:0),dt);p2.angle=Math.atan2(p1.g.position.x-p2.g.position.x,p1.g.position.z-p2.g.position.z);if(keys.enter)shoot(p2);}else{let level=+$('difficulty').value;aiTimer-=dt;if(aiTimer<=0){aiTimer=.6+Math.random();aiDir=Math.random()>.5?1:-1;}let dx=p1.g.position.x-p2.g.position.x,dz=p1.g.position.z-p2.g.position.z;move(p2,aiDir*.8+(Math.abs(dx)>5?Math.sign(dx)*.7:0),Math.abs(dz)>7?Math.sign(dz)*.7:-Math.sign(dz)*.15,dt*(.5+level*.18));p2.angle=Math.atan2(dx,dz)+Math.sin(time*2.6)*(.28-level*.09);if(p2.cd<=0){shoot(p2);p2.cd=.85-level*.23;}}
for(let p of [p1,p2])p.g.rotation.y=p.angle;
for(let i=bullets.length-1;i>=0;i--){let b=bullets[i];b.mesh.position.addScaledVector(b.dir,dt*23);b.life-=dt;let pos=b.mesh.position,enemy=b.owner===p1?p2:p1,hit=pos.distanceTo(new T.Vector3(enemy.g.position.x,1.1,enemy.g.position.z))<.47;let wall=blocked(pos.x,pos.z,.05);if(hit||wall||b.life<0){if(hit){enemy.hp--;hud();tone(400);if(enemy.hp<=0)win(b.owner);}if(hit||wall)splat(pos,b.owner);scene.remove(b.mesh);bullets.splice(i,1);if(state!=='playing')break;}}
}for(let i=effects.length-1;i>=0;i--){let e=effects[i];e.life-=dt;if(e.v){e.v.y-=dt*10;e.mesh.position.addScaledVector(e.v,dt);}if(e.life<=0){scene.remove(e.mesh);effects.splice(i,1);}}renderer.render(scene,camera);needsRender=false;}
hud();resize();requestAnimationFrame(loop);
}
