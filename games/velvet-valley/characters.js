import * as T from './three.js';
// Original procedural materials: weathered skin, grained leather and woven denim.
const grainPatterns = new Map();
function grain(kind) {
  if (grainPatterns.has(kind)) return grainPatterns.get(kind);
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');let s=97;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};for(let i=0;i<11000;i++){const n=r();x.fillStyle=n>.5?'rgba(255,236,205,.09)':'rgba(25,15,12,.13)';const a=r()*256,b=r()*256;x.fillRect(a,b,kind==='denim'?4:1,kind==='leather'?2:1)}if(kind==='leather'){x.strokeStyle='#23181040';for(let i=0;i<95;i++){let a=r()*256,b=r()*256;x.beginPath();x.moveTo(a,b);x.lineTo(a+15*r(),b+12);x.stroke()}}
  grainPatterns.set(kind, c);
  return c;
}
function texture(base, kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.drawImage(grain(kind), 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function person({skin='#ae8064',jacket='#65402b',pants='#344c60',hair='#29201c'}={}){const g=new T.Group();const materials={skin:new T.MeshStandardMaterial({map:texture(skin,'skin'),roughness:.86}),jacket:new T.MeshStandardMaterial({map:texture(jacket,'leather'),roughness:.7}),pants:new T.MeshStandardMaterial({map:texture(pants,'denim'),roughness:.95}),hair:new T.MeshStandardMaterial({color:hair,roughness:1}),shoe:new T.MeshStandardMaterial({color:0x29221e}),shirt:new T.MeshStandardMaterial({color:0xcfbc97})};function ell(rx,ry,rz,m,x,y,z,parent=g){const o=new T.Mesh(new T.SphereGeometry(1,16,12),materials[m]);o.scale.set(rx,ry,rz);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o}ell(.47,.65,.25,'jacket',0,1.85,0);ell(.23,.48,.27,'shirt',0,1.94,-.045);ell(.24,.29,.22,'skin',0,2.75,0);ell(.25,.14,.23,'hair',0,2.96,.025);ell(.075,.09,.11,'skin',0,2.73,-.21);for(const x of [-.095,.095])ell(.03,.025,.012,'hair',x,2.8,-.206);ell(.13,.025,.025,'hair',0,2.63,-.2);ell(.15,.18,.14,'skin',0,2.43,0);const arms=[],legs=[];for(const a of [-1,1]){const arm=new T.Group();arm.position.set(a*.47,2.27,0);g.add(arm);ell(.16,.48,.16,'jacket',a*.06,-.36,0,arm);ell(.12,.16,.11,'skin',a*.07,-.86,0,arm);arms.push(arm);const leg=new T.Group();leg.position.set(a*.22,1.32,0);g.add(leg);ell(.2,.6,.2,'pants',0,-.52,0,leg);ell(.19,.13,.31,'shoe',0,-1.18,-.1,leg);legs.push(leg)}g.userData={arms,legs,materials};return g}
export function gait(g,time,moving){g.userData.legs.forEach((l,i)=>l.rotation.x=moving?Math.sin(time*9+i*Math.PI)*.65:0);g.userData.arms.forEach((l,i)=>l.rotation.x=moving?-Math.sin(time*9+i*Math.PI)*.45:Math.sin(time*1.4+i)*.03)}
