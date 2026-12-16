// The corset, opaque briefs and stockings are one continuous, double-sided
// skinned base. The moving fringe and removable mantle never provide coverage.
import * as T from 'three';
import { makeRig } from './actors/rig.js';
const { smoothstep, lerp } = T.MathUtils;

// Pearl's street outfit has a pencil skirt and ends at the knee. Fit the
// company's full-length tights pattern to her own pelvis, knees and ankles.
// Keep the shared geometry untouched for the cast in the green room.
let tights;
function copySection(geometry, keep) {
  const g = geometry.clone(),
    source = geometry.index.array,
    indices = [];
  for (let i = 0; i < source.length; i += 3) {
    const a = source[i],
      b = source[i + 1],
      c = source[i + 2];
    if (keep(a, b, c)) indices.push(a, b, c);
  }
  g.setIndex(indices);
  return g;
}

function fitPearl(rig) {
  const [outfit, , , , , skin] = rig.meshes;
  const waist = rig.joints[0][1];
  if (!tights) {
    const reference = makeRig(new T.Group(), 'nia', 3.06);
    tights = { geometry: reference.meshes[0].geometry, joints: reference.joints };
  }
  const { geometry, joints } = tights;
  const sewing = geometry.attributes.cottonPart;
  const hose = copySection(geometry, (i) => !sewing.getX(i));
  const p = hose.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const side = p.getX(i) > 0 ? 1 : -1;
    const joint = side === 1 ? 6 : 12;
    const y = p.getY(i);
    const lower = y < joints[joint + 1][1];
    const a = joint + Number(lower);
    const t = T.MathUtils.clamp((y - joints[a][1]) / (joints[a + 1][1] - joints[a][1]), 0, 1);
    const offset = (axis) =>
      lerp(rig.joints[a][axis] - joints[a][axis], rig.joints[a + 1][axis] - joints[a + 1][axis], t);
    p.setXYZ(
      i,
      p.getX(i) + offset(0) * smoothstep(Math.abs(p.getX(i)), 0, 0.072),
      y + offset(1),
      p.getZ(i) + offset(2),
    );
  }
  // The skirt has its own connected UV island. Strip its complete set of
  // faces while preserving the blouse's overlap with the new waistband.
  const old = outfit.geometry;
  const v = old.attributes.position;
  const skirt = new Set();
  const f = old.index.array;
  for (let i = 0; i < v.count; i++) if (v.getY(i) < waist) skirt.add(i);
  let change = true;
  while (change) {
    const size = skirt.size;
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i],
        b = f[i + 1],
        c = f[i + 2];
      if (skirt.has(a) || skirt.has(b) || skirt.has(c)) {
        skirt.add(a);
        skirt.add(b);
        skirt.add(c);
      }
    }
    change = skirt.size !== size;
  }
  outfit.geometry = copySection(old, (i) => !skirt.has(i));
  const body = skin.geometry;
  // Retire only the old, hidden calf layer. The leg surface is now the tights.
  skin.geometry = copySection(body, (i) => body.attributes.position.getY(i) > 0.92 * waist);
  const leggings = new T.SkinnedMesh(hose, outfit.material);
  leggings.name = 'Pearl · satin tights';
  leggings.bind(outfit.skeleton, outfit.bindMatrix);
  leggings.castShadow = leggings.receiveShadow = true;
  outfit.parent.add(leggings);
  return leggings;
}

function tailor(geometry, waist) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / waist,
      y = p.getY(i) / waist,
      z = p.getZ(i) / waist;
    const center = Math.sign(x) * lerp(0.198, 0.146, smoothstep(y, 0.11, 0.53));
    const ankle = (1 - smoothstep(y, 0.08, 0.33)) * 0.29;
    const waistBand = smoothstep(y, 0.91, 1.155) * (1 - smoothstep(y, 1.155, 1.36));
    const inset = waistBand * (1 - smoothstep(Math.abs(x), 0.18, 0.235));
    p.setX(i, waist * (x - (x - center) * ankle - 0.087 * inset * x));
    p.setZ(i, waist * (z - (z - 0.028) * (ankle + inset * 0.22)));
  }
  geometry.computeVertexNormals();
}

// This pattern is cut in bind-pose coordinates. The stitches, scallops and
// facings therefore deform with the garment, including through full turns.
const weave = `
  varying vec3 panel;
  varying vec2 stitch;
  uniform vec3 ground, braid, sleeve, shoulder;
  uniform float corset;
  float edge(float d, float radius){
    float fade=min(.023,fwidth(d)*.58);
    return 1.-smoothstep(radius,radius+.001+fade,abs(d));
  }
  float stripe(float u,float width){
    return 1.-smoothstep(width,width+.003+min(.039,.65*fwidth(u)),abs(fract(u+.5)-.5));
  }
`;
const panels = `
  #include <color_fragment>
  float x=abs(panel.x), y=panel.y, z=panel.z;
  bool ruby=corset<.5, pearl=corset>.5 && corset<1.5;
  vec3 satin=diffuseColor.rgb;
  float front=smoothstep(.012,.087,z);
  float dark=0., wire=0., satinGlint=1., rough=.375;
  float brief=.872+.156*smoothstep(.022,.233,x);
  float line=1.45+.051*cos((x-.095)*20.5);
  if(pearl)line=1.467+.026*cos((x-.083)*27.);
  if(corset>1.5)line=max(1.448,1.696-1.3*x);
  line=mix(1.412+.059*smoothstep(.02,.21,x),line,front);
  vec3 tone=satin;
  if(y<brief){
    // Smoked tights with woven diamond pattern, a satin welt and suspenders.
    float height=.714+.033*smoothstep(.055,.205,x);
    float band=edge(y-height,.032);
    float strap=edge(x-(.146+.092*(y-.75)),.013)*step(height,y);
    float lace=abs(cos(x*128.+z*42.));
    float point=edge(y-height+.046-.008*lace,.004);
    float netA=(x+.47*z+y*.58)*34.;
    float netB=(x+.47*z-y*.58)*34.;
    float mesh=max(stripe(netA,.052),stripe(netB,.052));
    float detail=1.-smoothstep(.28,1.,max(fwidth(netA),fwidth(netB)));
    vec3 stocking=mix(vec3(.035,.018,.029),vec3(.075,.038,.045),step(height,y));
    tone=stocking*(1.-.49*mesh*detail);
    tone=mix(tone,vec3(.009,.003,.008),max(strap,band));
    wire=max(edge(abs(y-height)-.03,.003),point)*.6;
    wire=max(wire,edge(x-.146,.018)*edge(y-height,.011));
    wire=max(wire,.47*strap*edge(abs(x-(.146+.092*(y-.75)))-.012,.0025));
    float boot=corset>1.5?.401:.18;
    if(y<boot){
      tone=mix(vec3(.012,.009,.018),ground,corset>1.5?.66:.26);
      wire=max(edge(y-boot+.009,.009),edge(y-boot+.052,.003));
      rough=.235;
    }else rough=.57;
    satinGlint=.04;
  }else if(y>1.135 && x>.204){
    float end=pearl?.266:.311;
    float boundary=x-.69*(y-1.406);
    float glove=smoothstep(end-.004,end+.003,boundary);
    tone=mix(shoulder,sleeve,glove);
    wire=max(edge(boundary-end,.007),edge(boundary-end-.025,.003));
    rough=mix(.68,.34,glove);
    satinGlint=.07;
  }else if(y>line){
    // Halter straps and a separate, high choker above the opaque shaped front.
    float diagonal=x-(ruby?.132:pearl?.157:.086)+(y-1.47)*(ruby?.215:pearl?.42:.22);
    float tie=edge(diagonal,pearl?.008:.013);
    tone=mix(shoulder,ground,tie);
    wire=max(edge(diagonal,.003),edge(y-line,.008));
    satinGlint=.02;
    rough=.63;
  }else{
    float curve=x*(1.+.53*(1.-smoothstep(.01,.26,abs(y-1.16))));
    float cup=1.275+.04*cos((x-.088)*25.);
    float rib=max(edge(curve-.069,.004),edge(curve-.15,.005));
    float rim=edge(y-line,.011);
    float under=edge(y-cup,.007);
    float clasp=edge(x,.013)*step(y,cup);
    if(y<cup){
      if(ruby){
        dark=.83*smoothstep(.064,.078,curve);
        wire=max(rib,clasp*.7);
      }else if(pearl){
        dark=.61*smoothstep(.052,.17,curve);
        wire=max(rib,edge(curve-.106,.002));
      }else{
        float chevron=y-.86*x;
        dark=.83*edge(chevron-1.081,.045);
        wire=max(edge(chevron-1.039,.005),edge(chevron-1.126,.006));
      }
      float belt=edge(y-1.012-.19*x,.021);
      dark=max(dark,belt);
      wire=max(wire,edge(abs(y-1.012-.19*x)-.021,.004));
    }else{
      dark=.4*smoothstep(.107,.204,x);
      if(pearl)dark=max(dark,.86*edge(y-line+.023,.016));
      float bead=abs(cos(x*132.+z*52.));
      wire=max(edge(y-line+.037+.006*bead,.004),rim);
      if(corset>1.5){
        wire=max(wire,edge(x-.025-.68*(1.584-y),.013));
        dark=max(dark,edge(x-.023-.68*(1.584-y),.032));
      }
    }
    wire=max(wire,max(under,edge(y-brief,.009)));
    tone=mix(satin,ground,dark);
    if(y<1.008)tone=mix(tone,ground,.29);
    if(pearl)tone=mix(tone,ground,.55*edge(abs(y-cup)-.011,.004));
  }
  vec2 cells=stitch*vec2(149.,137.);
  float facets=fract(52.982*fract(dot(floor(cells),vec2(.06711,.005837))));
  float visibility=1.-smoothstep(.34,2.1,length(fwidth(cells)));
  float spangle=(1.-smoothstep(.16,.46,length(fract(cells)-.5)))*visibility*satinGlint;
  diffuseColor.rgb=mix(tone,braid,wire)*(.96+.22*spangle+.055*facets*visibility);
`;

function costumeMaterial(spec, waist, glove) {
  const ruby = spec.id === 'ruby',
    pearl = spec.id === 'pearl';
  const mat = new T.MeshStandardMaterial({
    color: pearl ? 0xe2e2df : spec.base,
    metalness: 0.17,
    roughness: 0.43,
    side: T.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'satin-room-couture';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      corset: { value: ruby ? 0 : pearl ? 1 : 2 },
      ground: { value: new T.Color(pearl ? 0x766673 : spec.deep) },
      braid: { value: new T.Color(spec.trim) },
      shoulder: { value: new T.Color(ruby ? 0x774333 : pearl ? 0xd49e86 : 0xd19776) },
      sleeve: { value: glove },
      beltY: { value: waist },
    });
    shader.vertexShader =
      'varying vec3 panel; varying vec2 stitch; uniform float beltY;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npanel=position/beltY; stitch=uv;',
      );
    shader.fragmentShader =
      weave +
      shader.fragmentShader
        .replace('#include <color_fragment>', panels)
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(rough-.094*spangle-.078*wire,.18,.67);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float glint=pow(max(0.,sin(23.*facets+dot(normal,normalize(vViewPosition))*11.)),32.);
        outgoingLight+=braid*(.06*wire+.22*glint*spangle);
        #include <opaque_fragment>
      `,
        );
  };
  return mat;
}

export function stageSuit(spec, rig) {
  const [outfit, shoes, , , , skin] = rig.meshes;
  const waist = rig.joints[0][1],
    ruby = spec.id === 'ruby',
    pearl = spec.id === 'pearl';
  const glove = new T.Color(ruby ? 0x540b20 : pearl ? 0xeadbc5 : 0x11255d);
  if (ruby) tights = { geometry: outfit.geometry, joints: rig.joints };
  const hose = pearl ? fitPearl(rig) : null;
  if (!pearl) outfit.geometry = outfit.geometry.clone();
  tailor(outfit.geometry, waist);
  outfit.material = costumeMaterial(spec, waist, glove);
  if (hose) {
    tailor(hose.geometry, waist);
    hose.material = outfit.material;
    rig.meshes[3].material.color.set(0xe0c29f);
  }
  shoes.material = new T.MeshStandardMaterial({
    color: ruby ? 0x2a111b : pearl ? 0x171220 : 0x111641,
    metalness: 0.24,
    roughness: 0.22,
  });
  const shoe = (shoes.geometry = shoes.geometry.clone());
  const shoePositions = shoe.attributes.position;
  for (let i = 0; i < shoePositions.count; i++) {
    const x = shoePositions.getX(i),
      y = shoePositions.getY(i),
      z = shoePositions.getZ(i);
    const toe = smoothstep(z, 0.111, 0.213);
    const heel = (1 - smoothstep(z, 0.018, 0.107)) * (1 - smoothstep(y, 0.018, 0.087));
    const axis = Math.sign(x) * rig.joints[8][0];
    const arch = smoothstep(z, 0.009, 0.056) * (1 - smoothstep(z, 0.056, 0.135));
    const instep = (1 - smoothstep(y, 0.02, 0.084)) * arch;
    shoePositions.setXYZ(i, x - (x - axis) * (0.22 * toe + 0.26 * heel), y + 0.022 * instep, z + 0.012 * toe);
  }
  shoe.computeVertexNormals();
  shoes.material.onBeforeCompile = (shader) => {
    shader.uniforms.edgeColor = { value: new T.Color(spec.trim) };
    shader.vertexShader =
      'varying vec3 lastPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlastPoint=position;');
    shader.fragmentShader =
      'uniform vec3 edgeColor; varying vec3 lastPoint;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float welt=1.-smoothstep(.0017,.0045,abs(lastPoint.y-.014));
        float bow=(1.-smoothstep(.0014,.004,abs(lastPoint.z-.146)))*smoothstep(.018,.048,lastPoint.y);
        float ankle=1.-smoothstep(.003,.007,abs(lastPoint.y-.11));
        diffuseColor.rgb=mix(diffuseColor.rgb,edgeColor,.49*max(max(welt,bow),ankle));
      `,
      );
  };
  const material = skin.material;
  material.color.multiplyScalar(pearl ? 0.65 : ruby ? 0.92 : 0.68);
  material.roughness = 0.65;
  const prior = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'satin-room-gloves';
  material.onBeforeCompile = (shader) => {
    prior(shader);
    Object.assign(shader.uniforms, {
      fabric: { value: glove },
      piping: { value: new T.Color(spec.trim) },
      opening: { value: pearl ? 0.266 : 0.311 },
      level: { value: waist },
      lining: { value: new T.Color(spec.base) },
    });
    shader.fragmentShader =
      'uniform vec3 fabric,piping,lining; uniform float opening,level;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float armX=abs(neutral.x)/level;
        float armOffset=armX>.198?armX-.69*(neutral.y/level-1.406)-opening:-1.;
        if(armOffset>0.){
          float cuff=max(1.-smoothstep(.004,.009,armOffset),1.-smoothstep(.002,.006,abs(armOffset-.022)));
          diffuseColor.rgb=mix(fabric,piping,cuff);
        }else if(armX<.172 && neutral.y/level<1.472){
          diffuseColor.rgb=lining;
        }
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        if(armOffset>0.)roughnessFactor=.34;
      `,
        );
  };
}
