import * as T from './three.js';
import {person,gait} from './characters.js';
import {expand} from './expansion.js';
import {enhance} from './visuals.js';
const $=id=>document.getElementById(id);
let renderer;
try {
  renderer = new T.WebGLRenderer({antialias: true});
} catch {
  $('start').disabled = true;
  $('start').querySelector('span').textContent = '3D graphics unavailable';
  const help = document.createElement('p');
  help.className = 'graphics-help';
  help.append('Velvet Valley needs WebGL. Enable browser graphics acceleration, or ');
  const alternative = document.createElement('a');
  alternative.href = '../blinker/';
  alternative.textContent = 'play BLINKER';
  help.append(alternative, '.');
  $('start').after(help);
  $('pause').hidden = $('sound').hidden = true;
}
if (renderer) {
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor(0xd49c7e);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;$('game').appendChild(renderer.domElement);
const scene=new T.Scene();scene.fog=new T.FogExp2(0xd8a58b,.0025);const camera=new T.PerspectiveCamera(52,innerWidth/innerHeight,.1,1800);scene.add(new T.HemisphereLight(0xffd9a2,0x6f7770,2.7));const sun=new T.DirectionalLight(0xffcc82,4);sun.position.set(-140,100,-230);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-180,right:180,top:180,bottom:-180,far:700});sun.shadow.bias=-.001;scene.add(sun);scene.add(sun.target);
const mats={};function mat(c){return mats[c]??=new T.MeshStandardMaterial({color:c,roughness:.78})}function box(w,h,d,c,x=0,y=0,z=0,parent=scene){const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat(c));o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}function sign(text,w,h,color,bg){const c=document.createElement('canvas');c.width=1024;c.height=256;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,1024,256);x.fillStyle=color;x.textAlign='center';x.font='bold 100px Georgia';x.fillText(text,512,160);const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}));return m}
// Group fixed scenery by city block, so the renderer can cull whole blocks
// and draw repeated architectural details in a single instanced call.
const cityBlocks = new Map();
const scenery = [];
const unitBox = new T.BoxGeometry();
function cityBox(w, h, d, color, x = 0, y = 0, z = 0) {
  const transform = new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
  addScenery(unitBox, color, x, z, transform, true);
}
function addScenery(geometry, color, x, z, transform, shadows) {
  const key = [Math.floor(x / 120), Math.floor(z / 120), geometry.id, color].join('/');
  if (!cityBlocks.has(key)) cityBlocks.set(key, { geometry, material: mat(color), transforms: [], shadows });
  cityBlocks.get(key).transforms.push(transform);
}
function finishCity() {
  for (const { geometry, material, transforms, shadows } of cityBlocks.values()) {
    const mesh = new T.InstancedMesh(geometry, material, transforms.length);
    transforms.forEach((transform, index) => mesh.setMatrixAt(index, transform));
    mesh.castShadow = mesh.receiveShadow = shadows;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
    scenery.push(mesh);
    scene.add(mesh);
  }
  cityBlocks.clear();
}
cityBox(1600,1,1600,0x9d9771,0,-.6,0);const roads=[-240,-120,0,120,240];for(const x of roads){cityBox(20,.07,620,0x505054,x,0,0);cityBox(620,.08,20,0x505054,0,0,x);for(let z=-300;z<300;z+=12){cityBox(.22,.09,5,0xc4b081,x,.06,z);cityBox(5,.1,.22,0xc4b081,z,.06,x)}for(const a of [-1,1]){cityBox(2,.35,620,0xb5aa91,x+a*11,.12,0);cityBox(620,.35,2,0xb5aa91,0,.12,x+a*11)}}
const windowColors = [0x4d6060, 0x7b7764];
const windowMaterials = new Set(windowColors.map(color => mat(color)));
let seed=1977;function rand(){seed=(seed*16807)%2147483647;return(seed-1)/2147483646}const buildings=[];const colors=[0xb6957a,0xd5bf9a,0xcca78a,0x928d80,0xc7ac91,0xb57e64];for(let x=-300;x<=300;x+=30)for(let z=-300;z<=300;z+=30){if(roads.some(r=>Math.abs(x-r)<20||Math.abs(z-r)<20))continue;const w=20+rand()*5,d=19+rand()*5,h=7+rand()*17;cityBox(w,h,d,colors[Math.floor(rand()*colors.length)],x,h/2,z);buildings.push({x,z,w:w/2+2,d:d/2+3});cityBox(w+1,.6,d+1,0xe0c7a0,x,h,z);for(let f=3;f<h-1;f+=4)for(let q=-w/2+3;q<w/2-1;q+=5){cityBox(2,1.8,.12,windowColors[0],x+q,f,z-d/2-.1);cityBox(2,1.8,.12,windowColors[1],x+q,f,z+d/2+.1)}if(rand()>.6)cityBox(w*.6,1,d*.5,0x8a8375,x,h+1,z)}
const palmTrunk = new T.CylinderGeometry(.22, .6, 1, 7);
const palmLeaf = new T.ConeGeometry(2, 12, 3);
function palm(x, z, height) {
  const part = new T.Object3D();
  part.position.set(x, height / 2, z);
  part.rotation.z = .07;
  part.scale.y = height;
  part.updateMatrix();
  addScenery(palmTrunk, 0x766048, x, z, part.matrix.clone(), false);
  part.scale.y = 1;
  for (let i = 0; i < 8; i++) {
    const dx = Math.sin(i * Math.PI / 4), dz = Math.cos(i * Math.PI / 4);
    part.position.set(x + dx * 3, height - .8, z + dz * 3);
    part.rotation.set(dz * 1.23, 0, -dx * 1.23);
    part.updateMatrix();
    addScenery(palmLeaf, i % 2 ? 0x505c39 : 0x6e7540, x, z, part.matrix.clone(), false);
  }
}
for(let z=-290;z<300;z+=28){palm(-14,z,18+rand()*7);palm(14,z,17+rand()*9);palm(z,-14,18+rand()*6)}
for(let i=0;i<22;i++){const m=new T.Mesh(new T.ConeGeometry(110+rand()*100,50+rand()*90,6),mat(0x938877));m.position.set(-650+i*65,12,-600-rand()*70);scene.add(m)}const disc=new T.Mesh(new T.SphereGeometry(25,32,16),new T.MeshBasicMaterial({color:0xffdc9a}));disc.position.set(-200,100,-600);scene.add(disc);
const club=sign('STARLIGHT',25,6,'#f7bc78','#4b3838');club.position.set(-39,13,-132);scene.add(club);const studio=sign('BELL PICTURES',23,5,'#e3cc96','#546257');studio.position.set(170,13,103);scene.add(studio);
function car(color){const g=new T.Group();box(3.2,.85,6.5,color,0,1,0,g);box(2.65,.9,2.8,color,0,1.8,-.2,g);box(2.5,.65,.1,0x33484b,0,1.9,-1.65,g);box(2.5,.65,.1,0x33484b,0,1.9,1.25,g);box(2.72,.12,2.8,0xe9d4a7,0,2.29,-.2,g);box(3.3,.24,.25,0xc5bbb0,0,.8,-3.3,g);box(3.3,.24,.25,0xc5bbb0,0,.8,3.3,g);for(const x of [-1,1]){box(.7,.3,.1,0xffe5a1,x,1.1,-3.28,g);box(.7,.25,.1,0x9e3927,x,1.1,3.28,g);for(const z of [-2,2]){let tire=new T.Mesh(new T.CylinderGeometry(.66,.66,.35,12),mat(0x252425));tire.rotation.z=Math.PI/2;tire.position.set(x*1.6,.65,z);g.add(tire)}}scene.add(g);return g}
const player=car(0x172329);player.position.set(-4,0,55);let angle=0,speed=0;const traffic=[];for(let i=0;i<15;i++){let c=car([0xb6a77b,0x617b78,0x9a6a52,0xc3b6a0][i%4]);const vertical=i%2===0,lane=roads[i%5]+4;c.position.set(vertical?lane:-290+i*35,0,vertical?-290+i*35:lane);c.rotation.y=vertical?0:-Math.PI/2;traffic.push({c,vertical,lane,v:7+rand()*7})}
const missions=[{title:'A favor for Frankie',act:'CHAPTER 01 / FIRST IMPRESSIONS',objective:'Meet Frankie outside the Starlight Club.',x:-4,z:-120,who:'FRANKIE BELL',heading:'Everybody starts somewhere.',text:'Eli, right? June says you can drive. My editor is waiting at Bell Pictures. Take this reel over there — and keep it off the dashboard. That little can is our whole summer.',reward:150},{title:'The last reel',act:'CHAPTER 02 / MOVING PICTURES',objective:'Deliver the film to Bell Pictures. Follow the gold marker.',x:120,z:116,who:'JUNE VEGA',heading:'You brought the picture.',text:'Frankie says you have a good head on your shoulders. Around here, that is rarer than talent. There is a producer waiting at the Sunset Motor Inn. Give him this envelope. Tell him we are making the picture our way.',reward:300},{title:'The golden hour',act:'CHAPTER 03 / A SHOT AT THE BIG TIME',objective:'Bring June’s envelope to the Sunset Motor Inn.',x:-120,z:236,who:'ELI MERCER',heading:'A name in the credits.',text:'The deal is done. The crew has their picture, and for the first time you have somewhere to be tomorrow. Out here, a little loyalty goes a long way. The Valley is yours to explore.',reward:500},{title:'Lights before midnight',act:'CHAPTER 04 / THE NIGHT CREW',objective:'Meet Rosa at the lighting warehouse on foot.',x:240,z:-120,who:'ROSA CRUZ',heading:'No lights, no movie.',text:'The studio sent the wrong lamps. Pick up our replacement case from the camera shop on Ventura. Nico has it waiting. Bring a car — this gear is heavy.',reward:225},{title:'Handle with care',act:'CHAPTER 05 / PRECIOUS CARGO',objective:'Collect the lighting case from Nico on Ventura.',x:-120,z:-240,who:'NICO REYES',heading:'The real magic.',text:'These old lamps have lit a hundred pictures. Rosa knows how to make them sing. Get them back to the warehouse in one piece, and I will put in a good word for you.',reward:275},{title:'The night shift',act:'CHAPTER 06 / ALL HANDS ON SET',objective:'Return to Rosa with the lighting case.',x:240,z:-120,who:'ROSA CRUZ',heading:'Now we have a picture.',text:'You made it. June needs one last favor: collect the invitation list from her at Bell Pictures. The premiere is tomorrow, and half the Valley thinks they are invited.',reward:350},{title:'The guest list',act:'CHAPTER 07 / BEHIND THE VELVET ROPE',objective:'Speak to June at Bell Pictures.',x:120,z:116,who:'JUNE VEGA',heading:'Save a seat for the crew.',text:'Give this list to Frankie at Starlight. And make sure he keeps a seat for every grip, runner and driver. The names in small print built this film too.',reward:400},{title:'A place in the picture',act:'CHAPTER 08 / OPENING NIGHT',objective:'Return to Frankie at the Starlight Club.',x:-4,z:-120,who:'FRANKIE BELL',heading:'Your name is on the door.',text:'Look at us, Eli. A real premiere. You kept the wheels turning when everything else stopped. There is a chair inside with your name on it. Enjoy the Valley — you earned it.',reward:800}];let stage=0,cash=250,active=false,paused=false,dialog=false,finished=false;try{const saved=JSON.parse(localStorage.getItem('velvet-save'));if(saved){stage=saved.stage;cash=saved.cash;if(stage>=missions.length)finished=true;$('start').querySelector('span').textContent='CONTINUE YOUR STORY'}}catch{}const beacon=new T.Group();scene.add(beacon);const ring=new T.Mesh(new T.TorusGeometry(5,.12,8,64),new T.MeshBasicMaterial({color:0xf6c66b}));ring.rotation.x=Math.PI/2;ring.position.y=.25;beacon.add(ring);const pillar=new T.Mesh(new T.CylinderGeometry(.4,.4,32,12),new T.MeshBasicMaterial({color:0xffc76b,transparent:true,opacity:.18,depthWrite:false}));pillar.position.y=16;beacon.add(pillar);const diamond=new T.Mesh(new T.OctahedronGeometry(1.8),new T.MeshBasicMaterial({color:0xffd180}));diamond.position.y=9;beacon.add(diamond);
function updateMission(){const m=missions[Math.min(stage,missions.length-1)];beacon.visible=!finished;beacon.position.set(m.x,0,m.z);$('act').textContent=finished?'STORY COMPLETE / THE ROAD IS OPEN':m.act;$('missionTitle').textContent=finished?'The Valley is yours':m.title;$('objective').textContent=finished?'Explore Los Angeles at your own pace.':m.objective;$('cash').textContent='$ '+cash.toLocaleString()}updateMission();
function save(){try{localStorage.setItem('velvet-save',JSON.stringify({stage,cash}));localStorage.setItem('velvet-character',JSON.stringify(profile))}catch{toast('Browser storage is unavailable. Progress lasts for this session.')}}function toast(s){$('toast').textContent=s;setTimeout(()=>$('toast').textContent='',3500)}function start(){active=true;paused=false;$('menu').hidden=true;$('sceneLabel').hidden=true;$('hud').hidden=false;document.body.classList.add('playing');updateMission();toast(finished?'Welcome back to the Valley.':'Follow the gold marker. Your story starts here.')} $('start').onclick=start;
function pause(){if(!active||dialog||!edit.hidden)return;paused=!paused;$('pausepanel').hidden=!paused;$('pause').textContent=paused?'▶ RESUME':'Ⅱ PAUSE'}$('pause').onclick=pause;$('resume').onclick=pause;$('home').onclick=e=>{e.preventDefault();if(active)pause()};$('restart').onclick=()=>{expansion.reset();stage=0;cash=250;finished=false;save();player.position.set(-4,0,55);avatar.position.set(-8,0,55);avatar.visible=true;inCar=false;player.rotation.y=angle=0;speed=0;paused=false;$('pausepanel').hidden=true;$('pause').textContent='Ⅱ PAUSE';updateMission();toast('A fresh start. Make it count.')};
function interact(){if(!active||paused||dialog)return;if(expansion.interact())return;if(inCar){toast('Stop and press F to get out, then approach on foot.');return}const near=nearestNpc();if(!near||near.distance>5)return;const m=missions[Math.min(stage,missions.length-1)];missionDialog=!finished&&near.n.name===m.who&&Math.hypot(avatar.position.x-m.x,avatar.position.z-m.z)<8;dialog=true;speed=0;$('dialog').hidden=false;$('speaker').textContent=near.n.name;$('dialogTitle').textContent=missionDialog?m.heading:near.n.heading;$('line').textContent=missionDialog?m.text:near.n.line;$('next').textContent=missionDialog?(stage===missions.length-1?'FINISH STORY →':'CONTINUE STORY →'):'BACK TO THE VALLEY →'}$('next').onclick=()=>{dialog=false;$('dialog').hidden=true;if(missionDialog){const reward=missions[stage].reward;cash+=reward;stage++;finished=stage>=missions.length;save();updateMission();toast(`MISSION PASSED · +$${reward}`)}};
const keys={};addEventListener('keydown',e=>{if(!edit.hidden||e.target.isContentEditable||e.target.matches?.('input,select,textarea'))return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys[e.key.toLowerCase()]=true;if(e.repeat)return;if(e.key==='Escape')pause();if(e.key.toLowerCase()==='e')interact();if(e.key.toLowerCase()==='f')toggleCar();if(e.key.toLowerCase()==='c')customize();if(e.key.toLowerCase()==='r'){expansion.reset();player.position.set(-4,0,55);avatar.position.set(-8,0,55);speed=0;angle=0;toast('Back on the boulevard.')}});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);addEventListener('blur',()=>{Object.keys(keys).forEach(k=>keys[k]=false);if(active&&!paused&&!dialog)pause()});for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{e.preventDefault();keys[b.dataset.key]=true;b.setPointerCapture(e.pointerId)};b.onpointerup=b.onpointercancel=()=>keys[b.dataset.key]=false}$('touchE').onclick=interact;
let audio=null,radio=false,tick=0;function radioToggle(){radio=!radio;$('sound').textContent=radio?'♫ RADIO ON':'♫ RADIO OFF';if(!audio)audio=new AudioContext();if(radio&&audio.state==='suspended')audio.resume()}$('sound').onclick=radioToggle;function music(dt){tick+=dt;if(!radio||tick<.23||!audio)return;tick=0;let n=Math.floor(performance.now()/230)%16,f=[110,110,164.81,130.81,110,146.83,164.81,98][n%8];const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.055,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.19);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.2)}
const ctx=$('map').getContext('2d');function map(){const focus=inCar?player:avatar;ctx.fillStyle='#343d37';ctx.fillRect(0,0,180,180);const s=.25,ox=90-focus.position.x*s,oz=90-focus.position.z*s;ctx.strokeStyle='#aaa18a';ctx.lineWidth=4;for(const r of roads){ctx.beginPath();ctx.moveTo(ox+r*s,0);ctx.lineTo(ox+r*s,180);ctx.moveTo(0,oz+r*s);ctx.lineTo(180,oz+r*s);ctx.stroke()}if(!finished){const m=missions[stage];ctx.fillStyle='#f6bd60';ctx.beginPath();ctx.arc(Math.max(7,Math.min(173,ox+m.x*s)),Math.max(7,Math.min(173,oz+m.z*s)),4,0,7);ctx.fill()}expansion.drawMap(ctx,focus);ctx.save();ctx.translate(90,90);ctx.rotate(-angle);ctx.fillStyle='#fff5dd';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,6);ctx.lineTo(0,3);ctx.lineTo(-5,6);ctx.fill();ctx.restore()}
let profile={name:'Eli Mercer',skin:'#ae8064',jacket:'#65402b',pants:'#344c60',hair:'#29201c'};try{profile={...profile,...JSON.parse(localStorage.getItem('velvet-character')||'{}')}}catch{}let inCar=false,missionDialog=false;const avatar=person(profile);avatar.position.set(-8,0,55);scene.add(avatar);$('hud').querySelector('.wallet>span').textContent=profile.name.toUpperCase();
function blocked(p,r){if(p.y>90)return false;return buildings.some(b=>Math.abs(p.x-b.x)<b.w+r-2&&Math.abs(p.z-b.z)<b.d+r-2)}
function toggleCar(){if(!active||paused||dialog)return;if(expansion.inside){toast('Leave the building before entering a car.');return}if(inCar){if(Math.abs(speed)>3){toast('Slow down before getting out.');return}const candidates=[-1,1].map(side=>new T.Vector3(player.position.x+Math.cos(angle)*4*side,0,player.position.z-Math.sin(angle)*4*side));const exit=candidates.find(p=>!blocked(p,.5));if(!exit){toast('Both doors are blocked. Move the car.');return}avatar.position.copy(exit);avatar.visible=true;inCar=false;speed=0;toast('ON FOOT · WASD move · Shift run · E talk · F enter car')}else if(avatar.position.distanceTo(player.position)<7){inCar=true;avatar.visible=false;angle=player.rotation.y;toast('PALOMINO · WASD drive · Space brake · F exit')}else toast('Walk closer to your Palomino to enter.')} 
const npcSpecs=[['FRANKIE BELL',-4,-120,'The show goes on.','Everyone sees the stars. I see the people who get them to work on time. Keep following that gold marker.','#9a5536'],['JUNE VEGA',120,116,'A little perspective.','The Valley is full of promises. Keep yours and you will always have a place on my crew.','#8f745b'],['ELI MERCER',-120,236,'The producer’s assistant.','The boss is inside. I handle the envelopes. They call me Eli too — small town, Hollywood.','#5d6863'],['ROSA CRUZ',240,-120,'Light finds a way.','A good crew can make a warehouse feel like the whole world. We just need the right lights.','#804939'],['NICO REYES',-120,-240,'Old glass, new stories.','Real lenses have character. Same goes for people. Stop by if June needs equipment.','#586a72'],['MILES CARTER',12,40,'Welcome to Ventura.','Your dark coupe is parked just down the road. Press F beside it. There is work waiting at Starlight.','#70583f'],['DANA FOX',-132,8,'Between takes.','I came here to act. Turns out I am pretty good at fixing engines too. Everyone gets a second role in this town.','#7a5b66']];const npcs=npcSpecs.map(([name,x,z,heading,line,jacket])=>{const model=person({jacket,skin:name==='MILES CARTER'?'#72503c':'#bd9273'});model.position.set(x,0,z);model.rotation.y=Math.PI/3;scene.add(model);const label=sign(name,8,1.5,'#fff0cf','#352d24');label.position.set(x,4.4,z);scene.add(label);return{name,x,z,heading,line,model,label}});function nearestNpc(){let best=null;for(const n of npcs){const distance=avatar.position.distanceTo(n.model.position);if(!best||distance<best.distance)best={n,distance}}return best}
// Asphalt aggregate, worn stucco and brick joints are drawn locally and need no asset service.
function surface(color,type){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#'+new T.Color(color).getHexString();x.fillRect(0,0,256,256);let seed=91;const r=()=>{seed=seed*16807%2147483647;return seed/2147483647};for(let i=0;i<13000;i++){x.fillStyle=r()>.5?'#ffffff0c':'#00000012';x.fillRect(r()*256,r()*256,1+r()*2,1+r()*2)}if(type==='brick'){x.strokeStyle='#30291e33';x.lineWidth=2;for(let y=0;y<256;y+=32){x.beginPath();x.moveTo(0,y);x.lineTo(256,y);x.stroke();for(let a=(y%64?32:0);a<256;a+=64){x.beginPath();x.moveTo(a,y);x.lineTo(a,y+32);x.stroke()}}}const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(type==='road'?16:2,type==='road'?16:2);t.colorSpace=T.SRGBColorSpace;return t}for(const color of colors){const m=mat(color);m.userData.buildingWall=true;m.map=surface(color,color===0xb57e64?'brick':'stucco');m.color.set(0xffffff);m.needsUpdate=true}const asphalt=mat(0x505054);asphalt.map=surface(0x505054,'road');asphalt.color.set(0xffffff);asphalt.needsUpdate=true;
const edit=document.createElement('section');edit.id='characterEditor';edit.hidden=true;edit.innerHTML=`<span class="eyebrow">YOUR PLACE IN THE PICTURE</span><h2>Create your character</h2><p>Weathered leather, woven denim, a face of your own.</p><label>Name<input id="charName" maxlength="24"></label><label>Skin tone<select id="charSkin"><option value="#ae8064">Warm tan</option><option value="#d5ad8b">Light</option><option value="#72503c">Deep brown</option><option value="#95654c">Medium brown</option></select></label><label>Leather jacket<select id="charJacket"><option value="#65402b">Tobacco</option><option value="#292c2d">Charcoal</option><option value="#814230">Oxblood</option><option value="#5b6452">Olive</option></select></label><label>Denim<select id="charPants"><option value="#344c60">Indigo</option><option value="#718894">Faded blue</option><option value="#383a3c">Washed black</option></select></label><button class="play" id="saveCharacter">SAVE & PLAY →</button>`;document.body.appendChild(edit);function customize(){if(dialog)return;paused=true;$('pausepanel').hidden=true;edit.hidden=false;$('charName').value=profile.name;$('charSkin').value=profile.skin;$('charJacket').value=profile.jacket;$('charPants').value=profile.pants} $('saveCharacter').onclick=()=>{profile.name=$('charName').value.trim()||'Eli Mercer';profile.skin=$('charSkin').value;profile.jacket=$('charJacket').value;profile.pants=$('charPants').value;const replacement=person(profile);for(const key of ['skin','jacket','pants']){const old=avatar.userData.materials[key];old.map.dispose();old.dispose();const next=replacement.userData.materials[key];avatar.traverse(o=>{if(o.material===old)o.material=next});avatar.userData.materials[key]=next}replacement.traverse(o=>{if(o.geometry)o.geometry.dispose()});$('hud').querySelector('.wallet>span').textContent=profile.name.toUpperCase();save();edit.hidden=true;paused=false;$('pause').textContent='Ⅱ PAUSE';if(!active)start();toast('Your character is ready. C · Customize anytime')};const customizeButton=document.createElement('button');customizeButton.className='small';customizeButton.textContent='C · CUSTOMIZE CHARACTER';customizeButton.onclick=customize;$('menu').insertBefore(customizeButton,$('menu').querySelector('.menufoot'));const touchF=document.createElement('button');touchF.textContent='F';touchF.onclick=toggleCar;document.querySelector('.mobile').appendChild(touchF);const startOriginal=$('start').onclick;$('start').onclick=()=>{startOriginal();let hasCharacter=false;try{hasCharacter=!!localStorage.getItem('velvet-character')}catch{}if(!hasCharacter)customize();else toast('WASD · Walk | E · Talk | F · Enter car | C · Customize')};

const expansion=expand({scene,avatar,camera,box,sign,buildings,toast,npcs,active:()=>active,locked:()=>!active||paused||dialog,inCar:()=>inCar,angle:()=>angle,setAngle:a=>{angle=a},keys:()=>keys,reward:n=>{cash+=n;save();updateMission()},prompt:t=>{$('prompt').textContent=t}});enhance({scene,renderer,player,traffic,buildings,box,cityBox,mat,sun});
finishCity();
const clock=new T.Clock();
let elapsed = 0, slowFrames = 0, redraw = true;
let shortView = false;
const nearestPoint = new T.Vector3();
// On slower GPUs paint the window rows into the six shared wall textures.
function facadeTexture(source) {
  const tile = document.createElement('canvas');
  tile.width = source.image.width;
  tile.height = source.image.height;
  const paint = tile.getContext('2d');
  paint.drawImage(source.image, 0, 0);
  paint.fillStyle = '#526362';
  for (const x of [.08, .58]) {
    for (const y of [.09, .59]) {
      paint.fillRect(x*tile.width, y*tile.height, .16*tile.width, .18*tile.height);
    }
  }
  const map = new T.CanvasTexture(tile);
  map.colorSpace = source.colorSpace;
  map.wrapS = source.wrapS;
  map.wrapT = source.wrapT;
  map.repeat.copy(source.repeat);
  return map;
}
function useShortView() {
  shortView = true;
  renderer.setPixelRatio(Math.min(.55,renderer.getPixelRatio()));
  scene.fog.density = .011;
  // Long-distance navigation still uses the gold marker and the minimap.
  beacon.traverse(part => { if (part.material) part.material.fog = false; });
  const materials = new Map();
  for (let index = scenery.length - 1; index >= 0; index--) {
    const mesh = scenery[index];
    const source = mesh.material;
    if (windowMaterials.has(source)) {
      scene.remove(mesh);
      scenery.splice(index, 1);
      mesh.dispose();
      continue;
    }
    if (!materials.has(source)) {
      const map = source.userData.buildingWall ? facadeTexture(source.map) : source.map;
      materials.set(source, new T.MeshLambertMaterial({color:source.color, map}));
    }
    mesh.material = materials.get(source);
  }
}
function updateShortView() {
  const horizon = 145;
  for (const mesh of scenery) {
    mesh.boundingBox.clampPoint(camera.position,nearestPoint);
    mesh.visible = nearestPoint.distanceToSquared(camera.position) < horizon*horizon;
  }
  for (const {c} of traffic) {
    c.visible = c.position.distanceToSquared(camera.position) < horizon*horizon;
  }
  for (const {model} of npcs) {
    model.visible = model.position.distanceToSquared(camera.position) < horizon*horizon;
  }
}
// Preserve crisp rendering on capable GPUs. Keep the simulation responsive on
// machines that repeatedly miss even a 24 fps frame budget.
function adaptQuality(delta) {
  if (document.hidden || delta > 1) { slowFrames = 0; return; }
  slowFrames = delta > 1 / 24 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
  if (slowFrames < 8) return;
  slowFrames = 0;
  if (renderer.shadowMap.enabled) {
    renderer.shadowMap.enabled = false;
    renderer.setPixelRatio(Math.min(renderer.getPixelRatio(), 1));
  } else if (renderer.getPixelRatio() > .67) {
    renderer.setPixelRatio(Math.max(.67, renderer.getPixelRatio() * .8));
  } else if (!shortView) {
    useShortView();
  }
}
function animate(){requestAnimationFrame(animate);
const delta=clock.getDelta();
if ((paused || dialog) && !redraw) return;
redraw=false;
adaptQuality(delta);
const dt=Math.min(delta,.08);elapsed+=dt;music(dt);if(active&&!paused&&!dialog){const forward=keys.w||keys.arrowup,back=keys.s||keys.arrowdown;const steer=(keys.a||keys.arrowleft?1:0)-(keys.d||keys.arrowright?1:0);if(inCar){speed+=(forward?19:back?-16:-speed*1.1)*dt;speed=T.MathUtils.clamp(speed,-13,44);if(keys[' '])speed*=Math.pow(.04,dt);angle+=steer*speed*.029*dt;const old=player.position.clone();player.position.x-=Math.sin(angle)*speed*dt;player.position.z-=Math.cos(angle)*speed*dt;if(blocked(player.position,2)){player.position.copy(old);speed*=-.25}player.rotation.y=angle;avatar.position.copy(player.position)}else{angle+=steer*2.5*dt;const v=(forward?1:back?-1:0)*(keys.shift?9:5);const old=avatar.position.clone();avatar.position.x-=Math.sin(angle)*v*dt;avatar.position.z-=Math.cos(angle)*v*dt;if(blocked(avatar.position,.4))avatar.position.copy(old);avatar.rotation.y=angle;gait(avatar,elapsed,!!v);speed=0}const focus=inCar?player:avatar;focus.position.x=T.MathUtils.clamp(focus.position.x,-309,309);focus.position.z=T.MathUtils.clamp(focus.position.z,-309,309);for(const t of traffic){if(t.c.position.distanceTo(focus.position)<10)continue;if(t.vertical){t.c.position.z-=t.v*dt;if(t.c.position.z<-310)t.c.position.z=310}else{t.c.position.x+=t.v*dt;if(t.c.position.x>310)t.c.position.x=-310}}for(const n of npcs)gait(n.model,elapsed+n.x,false);$('speed').textContent=inCar?String(Math.round(Math.abs(speed)*2.24)).padStart(2,'0'):'—';$('mode').textContent=inCar?'1972 PALOMINO · COUPE':'ON FOOT · '+profile.name.toUpperCase();const m=missions[Math.min(stage,missions.length-1)],distance=Math.hypot(focus.position.x-m.x,focus.position.z-m.z);$('distance').textContent=finished?'FREE ROAM':`${Math.round(distance)} M TO DESTINATION`;const near=nearestNpc();$('prompt').textContent=inCar?(Math.abs(speed)<3?'F · Exit car':''):near&&near.distance<5?'E · Talk to '+near.n.name:(avatar.position.distanceTo(player.position)<7?'F · Enter Palomino':'');map();expansion.tick(dt)}

if(active){const focus=inCar?player:avatar;const range=inCar?14:7;const offset=new T.Vector3(Math.sin(angle)*range,inCar?7:4.5,Math.cos(angle)*range);const desired=focus.position.clone().add(offset);camera.position.lerp(desired,1-Math.exp(-dt*4));camera.lookAt(focus.position.x,focus.position.y+1.8,focus.position.z);sun.position.set(focus.position.x-140,focus.position.y+100,focus.position.z-230);sun.target.position.copy(focus.position)}else{camera.position.set(35+Math.sin(elapsed*.035)*5,8.8,92);camera.lookAt(-13,8,-100)}diamond.rotation.y+=dt;ring.scale.setScalar(1+Math.sin(elapsed*2)*.06);if (shortView) updateShortView();
renderer.render(scene,camera)}animate();addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);redraw=true});
}
