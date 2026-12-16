// The stage swimsuit is opaque in every phase, with or without the mantle and fans.
import { fitFigure } from './revue-figure.js';
import * as T from 'three';
import { makeRig } from './actors/rig.js';
const { smoothstep, lerp } = T.MathUtils;

// Pearl's street outfit has a pencil skirt and ends at the knee. Fit the
// company's leg mesh to her own pelvis, knees and ankles.
// Keep the shared geometry untouched for the cast in the green room.
let legPattern;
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
  if (!legPattern) {
    const reference = makeRig(new T.Group(), 'nia', 3.06);
    legPattern = { geometry: reference.meshes[0].geometry, joints: reference.joints };
  }
  const { geometry, joints } = legPattern;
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
  // Retire only the old, hidden calf layer. The swimsuit uses the fitted leg mesh.
  skin.geometry = copySection(body, (i) => body.attributes.position.getY(i) > 0.92 * waist);
  const leggings = new T.SkinnedMesh(hose, outfit.material);
  leggings.name = 'Pearl · swimsuit';
  leggings.bind(outfit.skeleton, outfit.bindMatrix);
  leggings.castShadow = leggings.receiveShadow = true;
  outfit.parent.add(leggings);
  return leggings;
}

// Two separate swimsuit patterns on a sealed, opaque surface. The cut follows
// bind-pose coordinates, including through all the stage bends and turns.
const weave = `
  varying vec3 panel;
  varying vec2 stitch;
  uniform vec3 ground, braid, sleeve, shoulder;
  uniform float style;
  float edge(float d,float radius){
    float feather=min(.022,fwidth(d)*.49);
    return 1.-smoothstep(radius,radius+.001+feather,abs(d));
  }
  float mote(vec2 cell){
    return fract(52.982*fract(dot(floor(cell),vec2(.06711,.005837))));
  }
`;

const panels = `
  #include <color_fragment>
  float x=abs(panel.x),y=panel.y,z=panel.z;
  bool ruby=style<.5, pearl=style>.5 && style<1.5;
  float front=smoothstep(.005,.105,z);
  float side=smoothstep(.075,.20,x);
  float bevel=pearl?.004:.007;
  float topEdge=ruby?1.456+.049*cos((x-.096)*21.):1.468+.029*cos((x-.083)*26.);
  if(style>1.5)topEdge=max(1.457,1.681-1.26*x);
  topEdge=mix(1.398+.066*side,topEdge,front);
  float band=1.282+.013*side;
  float waist=(pearl?1.055:1.032)+.047*side+.018*(1.-front);
  float leg=mix(.834,.858,front)+.132*smoothstep(.027,.238,x);
  vec3 satin=diffuseColor.rgb;
  float wire=0., shine=0., shadow=0., rough=.6;
  float grain=mote(panel.xy*1960.)-.5;
  float closeup=1.-smoothstep(.001,.006,length(fwidth(panel.xy)));
  vec3 skin=shoulder*(.985+.069*grain*closeup);
  vec3 tone=skin;
  if(y>1.135 && x>.204){
    float d=x-.69*(y-1.406)-(pearl?.266:.258);
    float glove=smoothstep(-.004,.004,d);
    tone=mix(skin,sleeve,glove);
    wire=max(edge(d,.006),edge(d-.024,.002));
    rough=mix(.61,.35,glove);
    shine=.17*glove;
  }else if(y>topEdge){
    // The straps meet the neck or the shoulders according to the cut.
    float diagonal=x-(ruby?.135:pearl?.149:.09)+(y-1.47)*(ruby?.18:pearl?.43:.28);
    float tie=edge(diagonal,pearl?.009:.013);
    tone=mix(skin,ground,tie);
    wire=max(edge(diagonal,.003),edge(y-topEdge,bevel));
    shine=.4*tie;
  }else if(y>=band){
    // Ruby's gold-trimmed sweetheart, Pearl's gathered bandeau and
    // Kit's sapphire halter all have an unbroken, solid front and back.
    float cupLine=1.321-.024*cos((x-.091)*28.);
    float clasp=length(vec2(x,(y-1.376)*.59));

    wire=max(edge(y-topEdge,bevel),edge(y-band,.008));
    if(ruby){
      float fold=sin((y+.46*x)*255.)*.5+.5;
      shadow=.28*side+.19*fold*(1.-smoothstep(.013,.108,x));
      wire=max(wire,edge(y-cupLine,.004)*front);
      wire=max(wire,edge(y-topEdge+.017,.0024));
      wire=max(wire,edge(clasp-.016,.004)*front);
    }else if(pearl){
      float gathers=sin((y-1.372)*(.68+1.1*smoothstep(.01,.125,x))*208.);
      shadow=.16*(1.+gathers)+.49*edge(y-topEdge+.019,.011);
      wire=max(wire,edge(y-topEdge+.026+.004*cos(x*148.),.004));
      wire=max(wire,edge(x,.011)*front);
    }else{
      float angle=y-x*.73;
      shadow=.73*edge(angle-1.293,.027);
      wire=max(wire,max(edge(angle-1.315,.003),edge(angle-1.268,.006))*front);
      wire=max(wire,edge(y-topEdge+.032,.006));
    }
    tone=mix(satin,ground,shadow);
    shine=1.; rough=.367;
  }else if(y>waist){
    // Skin between the two bands. A shallow navel and flank shadows
    // use the same coordinates as the rig, so they follow the torso.
    float hollow=length(vec2(x, .69*(y-1.129)));
    float navel=(1.-smoothstep(.003,.009,hollow))*front;
    float rim=edge(hollow-.011,.002)*front*smoothstep(1.125,1.139,y);
    float groove=(1.-smoothstep(.0,.017,x))*front;
    float contour=smoothstep(.08,.198,x);
    float occlusion=.15*exp(-30.*(band-y))+.098*exp(-45.*(y-waist));
    float highlight=exp(-pow(abs(x-.07)*17.,2.))*front;
    tone=skin*(1.-navel*.59+rim*.087-.049*groove-.094*contour-occlusion+.064*highlight);
  }else if(y>=leg){
    // Full-seat bikini briefs. The waist stripe stays above the leg binding
    // all the way around, including the inside of each hip.
    wire=max(edge(y-waist,.009),edge(y-leg,bevel));
    float buckle=length(vec2(x,(y-waist+.025)*.77));
    if(ruby){
      wire=max(wire,edge(y-waist+.022,.0025));
      shadow=.5*edge(y-waist+.032,.013)+.2*side;
      wire=max(wire,edge(buckle-.015,.004)*front);
    }else if(pearl){
      float lace=.005*cos((x+z*.28)*150.);
      wire=max(wire,edge(y-waist+.027+lace,.005));
      shadow=.59*edge(y-waist+.026,.017)+.13*side;
    }else{
      float stripe=y-.63*x;
      wire=max(wire,edge(stripe-.938,.007));
      shadow=.77*edge(stripe-.92,.012);
    }
    tone=mix(satin,ground,shadow);
    rough=.39;shine=.89;
  }else{
    // Bare legs with matching ankle straps and Kit's short dance boots.
    float boot=style>1.5?.304:pearl?.251:.164;
    if(y<boot){
      tone=mix(vec3(.01,.006,.015),ground,style>1.5?.5:.19);
      wire=max(edge(y-boot+.009,.006),edge(y-boot+.031,.003));
      rough=.267;shine=.22;
    }else{
      float seam=smoothstep(.002,.032,x);
      float knee=1.-smoothstep(.015,.087,abs(y-.53));
      tone=skin*(.957+.043*seam-.067*knee-.093*exp(-30.*(leg-y)));
      wire=edge(leg-y,.004);
    }
  }
  vec2 cells=stitch*vec2(143.,147.);
  float facets=mote(cells);
  float visibility=1.-smoothstep(.34,2.1,length(fwidth(cells)));
  float spangle=(1.-smoothstep(.16,.46,length(fract(cells)-.5)))*visibility*shine;
  diffuseColor.rgb=mix(tone,braid,wire)*(.978+.22*spangle+.055*facets*visibility*shine);
`;

// Both materials meet along separate meshes. Blend the seam normals in
// bind space, before the skeleton rotates the neck or the upper arm.
function seamNormals(vertexShader) {
  return vertexShader.replace(
    '#include <beginnormal_vertex>',
    `
    #include <beginnormal_vertex>
    vec3 seam=position/beltY;
    float sx=abs(seam.x);
    float collar=smoothstep(1.48,1.532,seam.y)*(1.-smoothstep(1.596,1.63,seam.y));
    collar*=(1.-smoothstep(.056,.112,sx))*smoothstep(.05,.074,seam.z);
    vec3 neckline=normalize(vec3(5.5*seam.x,.62+.36*smoothstep(1.52,1.58,seam.y),1.));
    objectNormal=normalize(mix(objectNormal,neckline,collar));
    float d=sx-.69*(seam.y-1.406);
    float sleeve=smoothstep(.14,.205,d)*(1.-smoothstep(.32,.42,d))*smoothstep(.186,.217,sx);
    vec3 bone=vec3(sign(seam.x)*.675,-.737,.015);
    vec3 offset=seam-vec3(sign(seam.x)*.185,1.525,.025);
    vec3 cuff=offset-bone*dot(bone,offset);
    objectNormal=normalize(mix(objectNormal,cuff/max(length(cuff),.001),sleeve));
  `,
  );
}

function costumeMaterial(spec, waist, glove, shoulder) {
  const ruby = spec.id === 'ruby',
    pearl = spec.id === 'pearl';
  const mat = new T.MeshStandardMaterial({
    color: pearl ? 0xe2e2df : spec.base,
    metalness: 0.17,
    roughness: 0.43,
    side: T.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'satin-room-swimwear';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      style: { value: ruby ? 0 : pearl ? 1 : 2 },
      ground: { value: new T.Color(pearl ? 0x766673 : spec.deep) },
      braid: { value: new T.Color(spec.trim) },
      shoulder: { value: shoulder },
      sleeve: { value: glove },
      beltY: { value: waist },
    });
    shader.vertexShader =
      'attribute vec3 patternPoint; varying vec3 panel; varying vec2 stitch; uniform float beltY;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npanel=patternPoint/beltY; stitch=uv;',
      );
    shader.vertexShader = seamNormals(shader.vertexShader);
    shader.fragmentShader =
      weave +
      shader.fragmentShader
        .replace('#include <color_fragment>', panels)
        .replace(
          '#include <metalnessmap_fragment>',
          `
          #include <metalnessmap_fragment>
          metalnessFactor *= max(shine,wire);
        `,
        )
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
        float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        outgoingLight+=diffuseColor.rgb*vec3(.16,.063,.04)*(.16+rim*rim)*(1.-max(shine,wire));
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
  const shoulder = new T.Color(ruby ? 0x74402f : pearl ? 0xd09b80 : 0xcf9676);
  const glove = new T.Color(ruby ? 0x540b20 : pearl ? 0xeadbc5 : 0x11255d);
  if (ruby) legPattern = { geometry: outfit.geometry, joints: rig.joints };
  const hose = pearl ? fitPearl(rig) : null;
  if (!pearl) outfit.geometry = outfit.geometry.clone();
  fitFigure(outfit.geometry, waist, spec.id);
  outfit.material = costumeMaterial(spec, waist, glove, shoulder);
  if (hose) {
    fitFigure(hose.geometry, waist, spec.id);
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
    shader.vertexShader = seamNormals('uniform float beltY;\n' + shader.vertexShader);
    Object.assign(shader.uniforms, {
      fabric: { value: glove },
      piping: { value: new T.Color(spec.trim) },
      opening: { value: pearl ? 0.266 : 0.258 },
      beltY: { value: waist },
      skinTone: { value: shoulder },
      lining: { value: new T.Color(spec.base) },
    });
    shader.fragmentShader =
      'uniform vec3 fabric,piping,lining,skinTone; uniform float opening,beltY;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        // The face texture meets both upper-arm seams and a different
        // neckline on each rig. Match its diffuse tint to the shoulders,
        // fading back into the original skin map just below the chin.
        float collar=smoothstep(1.595,1.684,neutral.y/beltY);
        diffuseColor.rgb=mix(skinTone*(.978+.043*pore*detail),diffuseColor.rgb,collar);
        float armX=abs(neutral.x)/beltY;
        float armOffset=armX>.198?armX-.69*(neutral.y/beltY-1.406)-opening:-1.;
        if(armOffset>0.){
          float cuff=max(1.-smoothstep(.004,.009,armOffset),1.-smoothstep(.002,.006,abs(armOffset-.022)));
          diffuseColor.rgb=mix(fabric,piping,cuff);
        }else if(armX<.172 && neutral.y/beltY<1.472){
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
