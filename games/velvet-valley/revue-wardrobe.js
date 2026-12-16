// One skinned, opaque costume stays on each performer for the entire number.
// Only the mantle is released. Plumes, stones and wrist pieces follow the bones.
import * as T from 'three';
import { canvasTexture, seeded } from './actors/texture.js';

const { sin, cos, PI, pow } = Math;
const { clamp, smoothstep, lerp } = T.MathUtils;

function stageSuit(spec, rig) {
  const [outfit, shoes, , , , skin] = rig.meshes;
  const waist = rig.joints[0][1],
    kit = spec.id === 'kit',
    pearl = spec.id === 'pearl';
  skin.material.color.multiplyScalar(pearl ? 0.65 : kit ? 0.68 : 0.92);
  skin.material.roughness = 0.65;
  if (pearl) rig.meshes[3].material.color.set(0xe0c29f);
  if (kit) {
    // Widen the lower trousers around each shin to create a split bell hem.
    const geometry = (outfit.geometry = outfit.geometry.clone());
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i),
        y = vertices.getY(i),
        z = vertices.getZ(i);
      const flare = 1 - smoothstep(y, 0.065, 0.37);
      const axis = Math.sign(x) * lerp(0.15, 0.125, y / 0.43);
      vertices.setXYZ(i, x + (x - axis) * flare * 1.48, y - 0.032 * flare, z + (z - 0.025) * flare * 1.1);
    }
    geometry.computeVertexNormals();
  }
  const mat = (outfit.material = new T.MeshStandardMaterial({
    color: spec.base,
    metalness: pearl ? 0.18 : 0.23,
    roughness: 0.405,
    side: T.DoubleSide,
    normalMap: outfit.material.normalMap,
    normalScale: new T.Vector2(0.33, 0.33),
  }));
  mat.customProgramCacheKey = () => 'satin-sequins';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      cut: { value: kit ? 2 : pearl ? 1 : 0 },
      waist: { value: waist },
      inset: { value: new T.Color(spec.deep) },
      binding: { value: new T.Color(spec.trim) },
    });
    shader.vertexShader =
      'varying vec3 panel; varying vec2 pattern;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npanel=position;pattern=uv;',
      );
    shader.fragmentShader =
      `
      varying vec3 panel;
      varying vec2 pattern;
      uniform float waist;
      uniform float cut;
      uniform vec3 inset;
      uniform vec3 binding;
      float lattice(float d, float width){
        float feather=min(.019,fwidth(d)*.45);
        return 1.-smoothstep(width,width+.002+feather,abs(d));
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec3 q=panel/waist;
        float x=abs(q.x);
        float y=q.y;
        float piping=0.;
        float contrast=0.;
        float belt=lattice(y-1.035,.034);
        if(cut<.5){
          // A scalloped crimson bolero with gold braid and satin boots.
          float v=y-1.12-x*.94;
          piping=max(lattice(v,.012),lattice(v-.061,.006));
          piping=max(piping,lattice(y-.67-.16*x,.018));
          contrast=max(1.-smoothstep(.64,.67,y),1.-smoothstep(-.003,.003,v)*step(1.06,y));
          piping=max(piping,lattice(y-1.51+.17*x,.012)*step(y,1.53));
        }else if(cut<1.5){
          // Cascading pearl embroidery on a bias-cut ivory shift.
          float cascade=y-.68-.36*x;
          piping=max(lattice(cascade,.014),lattice(cascade-.052,.008));
          piping=max(piping,lattice(y-1.3-.47*x,.007));
          contrast=.65*max(lattice(y-1.28-.47*x,.032),lattice(y-.666-.36*x,.036));
        }else{
          // Alternating chevrons and mirror trim on the flared jumpsuit.
          float ray=y-1.14-.83*x;
          piping=max(lattice(ray,.017),lattice(ray-.079,.01));
          piping=max(piping,lattice(y-.15-.43*x,.018));
          piping=max(piping,lattice(y-.23-.43*x,.013));
          contrast=max(lattice(ray,.048),1.-smoothstep(.14,.155,y));
        }
        float rim=lattice(abs(y-1.035)-.034,.006);
        float buckle=belt*lattice(length(vec2(x,(y-1.035)*1.68)),.053)*smoothstep(.04,.075,q.z);
        vec3 dye=mix(diffuseColor.rgb,inset,contrast);
        dye=mix(dye,inset,.85*belt);
        dye=mix(dye,binding,max(max(piping,rim),buckle));
        vec2 tiles=pattern*vec2(185.,171.);
        vec2 stone=floor(tiles);
        float key=fract(52.982*fract(dot(stone,vec2(.06711,.005837))));
        float detail=1.-smoothstep(.35,2.35,length(fwidth(tiles)));
        float sequin=(1.-smoothstep(.19,.46,length(fract(tiles)-.5)))*detail;
        diffuseColor.rgb=dye*(.94+.11*sequin+.05*detail*key);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.09*(key-.5)*detail-.061*sequin,.22,.49);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float glint=pow(max(0.,sin(23.*key+dot(normal,normalize(vViewPosition))*10.)),28.);
        outgoingLight+=binding*(.11*piping+.16*glint*sequin);
        #include <opaque_fragment>
      `,
        );
  };
  shoes.material = new T.MeshStandardMaterial({
    color: pearl ? 0xd9d5cd : spec.deep,
    metalness: 0.24,
    roughness: 0.23,
  });
  if (pearl) {
    // Silver stockings below the hem. Keep existing face, eyes and expression shading.
    const material = skin.material;
    const prior = material.onBeforeCompile;
    material.customProgramCacheKey = () => 'pearl-stockings';
    material.onBeforeCompile = (shader) => {
      prior(shader);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        if(neutral.y<.76) diffuseColor.rgb=vec3(.46,.41,.41);
      `,
      );
    };
  }
}

let plume;
function featherMap() {
  if (plume) return plume;
  const random = seeded(1977);
  plume = canvasTexture(192, 640, (ctx, w, h) => {
    ctx.lineCap = 'round';
    const spine = (t) => w * (0.49 + 0.055 * sin(4 * t));
    for (let i = 0; i < 770; i++) {
      const t = 0.015 + random() * 0.948;
      const length = w * (0.007 + 0.473 * pow(sin(PI * t), 0.69)) * (0.67 + 0.33 * random());
      const rise = Math.min(0.68 * (1 - t), 0.029 + 0.22 * t) * h * (0.63 + 0.37 * random());
      const side = (i % 2) * 2 - 1;
      const x = spine(t),
        y = h * (1 - t);
      const shade = 144 + Math.round(111 * random());
      ctx.strokeStyle = 'rgb(' + shade + ',' + shade + ',' + shade + ')';
      ctx.lineWidth = 0.72 + 1.42 * random();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(
        x + side * length * 0.3,
        y - rise * 0.72,
        x + side * length * 1.25,
        y - rise * 0.58,
        x + side * length,
        y - Math.min(rise, y * 0.94),
      );
      ctx.stroke();
    }
    for (let i = 0; i < 85; i++) {
      const t = i / 85;
      ctx.beginPath();
      ctx.moveTo(spine(t), h * (1 - t));
      ctx.lineTo(spine(t + 0.013), h * (0.987 - t));
      ctx.lineWidth = 7.1 - 6.65 * t;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
  });
  return plume;
}

// A curved strip per feather, combined into one draw for a whole fan or crown.
function plumes(parent, rows) {
  const pos = [],
    cols = [],
    uv = [],
    index = [];
  for (const [x, y, z, angle, length, width, color, bend] of rows) {
    const offset = pos.length / 3;
    const c = new T.Color(color);
    for (let i = 0; i <= 9; i++)
      for (let j = 0; j < 2; j++) {
        const t = i / 9,
          w = (j - 0.5) * width;
        pos.push(
          x + sin(angle) * length * t + cos(angle) * w,
          y + cos(angle) * length * t - sin(angle) * w,
          z + bend * t * t - ((w * w) / width) * 0.27,
        );
        cols.push(c.r, c.g, c.b);
        uv.push(j, t);
        if (i > 0 && j === 0) {
          const k = offset + 2 * i;
          index.push(k - 2, k - 1, k, k, k - 1, k + 1);
        }
      }
  }
  const g = new T.BufferGeometry();
  for (const [name, values, n] of [
    ['position', pos, 3],
    ['color', cols, 3],
    ['uv', uv, 2],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(values, n));
  g.setIndex(index);
  g.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    map: featherMap(),
    vertexColors: true,
    alphaTest: 0.41,
    alphaToCoverage: true,
    side: T.DoubleSide,
    roughness: 0.62,
  });
  const mesh = new T.Mesh(g, mat);
  parent.add(mesh);
  return mesh;
}

const gemShape = new T.IcosahedronGeometry(1, 0);
function jewels(parent, stones) {
  if (!stones.length) return;
  const mesh = new T.InstancedMesh(
    gemShape,
    new T.MeshStandardMaterial({ roughness: 0.19, metalness: 0.42 }),
    stones.length,
  );
  const matrix = new T.Matrix4();
  stones.forEach(([x, y, z, rx, ry, rz, color], i) => {
    mesh.setMatrixAt(i, matrix.makeScale(rx, ry, rz).setPosition(x, y, z));
    mesh.setColorAt(i, new T.Color(color));
  });
  parent.add(mesh);
}

function tiara(spec, rig) {
  const { head, joints, meshes } = rig;
  const { trim, base, accent } = spec;
  const eyes = meshes[2].geometry;
  if (!eyes.boundingBox) eyes.computeBoundingBox();
  const y = eyes.boundingBox.max.y - joints[2][1];
  const z = eyes.boundingBox.max.z - joints[2][2];
  const scale = spec.id === 'kit' ? 0.89 : 1;
  const band = [],
    rows = [];
  for (let i = -15; i <= 15; i++) {
    const angle = i * 0.083;
    band.push([
      sin(angle) * 0.094 * scale,
      y + 0.026 + 0.011 * Math.abs(angle),
      z + 0.014 - (1 - cos(angle)) * 0.085,
      0.006,
      i === 0 ? 0.016 : 0.006,
      0.006,
      i % 3 === 0 ? accent : trim,
    ]);
  }
  if (spec.id === 'ruby') {
    for (let i = -5; i <= 5; i++)
      rows.push([
        i * 0.006,
        y + 0.035,
        z - 0.045,
        i * 0.135,
        0.26 - 0.021 * Math.abs(i),
        0.078,
        i % 2 === 0 ? base : accent,
        -0.075,
      ]);
    for (let i = -3; i <= 3; i++)
      rows.push([0, y + 0.046, z - 0.025, i * 0.22, 0.12 - 0.019 * Math.abs(i), 0.055, trim, -0.056]);
  } else if (spec.id === 'pearl') {
    for (let i = 0; i < 6; i++)
      rows.push([
        0.07,
        y + 0.05,
        z - 0.017,
        0.24 + i * 0.109,
        0.18 - i * 0.012,
        0.059,
        i % 2 === 0 ? base : trim,
        -0.06,
      ]);
    band.push([0.074, y + 0.047, z - 0.003, 0.023, 0.028, 0.013, trim]);
  } else {
    for (let i = -4; i <= 4; i++)
      band.push([
        i * 0.014,
        y + 0.052,
        z + 0.011 - Math.abs(i) * 0.006,
        0.007,
        0.036 - 0.006 * Math.abs(i),
        0.008,
        i % 2 === 0 ? accent : trim,
      ]);
  }
  if (rows.length) plumes(head, rows);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 15; i++) {
      const angle = (i * PI) / 8,
        radius = spec.id === 'kit' ? 0.031 : 0.017;
      band.push([
        side * 0.086 * scale + radius * sin(angle),
        y - 0.074 + radius * cos(angle),
        z - 0.067,
        0.004,
        0.005,
        0.004,
        trim,
      ]);
    }
  }
  jewels(head, band);
}

function handPieces(spec, rig) {
  const { base, trim, accent, deep } = spec;
  const ruby = spec.id === 'ruby',
    pearl = spec.id === 'pearl';
  const props = rig.limbs.map(({ side, wrist, arm, elbow }) => {
    const cuff = [];
    for (let i = 0; i < 18; i++) {
      const a = (i * PI) / 9;
      cuff.push([
        cos(a) * 0.039,
        0.008 + sin(a) * 0.033,
        -0.012 + 0.017 * sin(a),
        0.009,
        0.01,
        0.011,
        i % 3 ? trim : accent,
      ]);
    }
    jewels(wrist, cuff);
    const handle = new T.Group();
    handle.position.set(side * (ruby ? 0.017 : 0.034), ruby ? -0.048 : -0.023, ruby ? 0.078 : 0.047);
    wrist.add(handle);
    const rows = [],
      beads = [];
    if (ruby) {
      for (let i = -9; i <= 9; i++)
        rows.push([
          0,
          0,
          0.008 * cos(i * 0.6),
          i * 0.145,
          0.48 - 0.074 * pow(i * 0.1, 2) + 0.021 * sin(i * 2.7),
          0.12,
          i % 4 === 0 ? accent : i % 2 ? base : 0x710622,
          0.062,
        ]);
      for (let i = -6; i <= 6; i++)
        rows.push([0, 0, 0.022, i * 0.198, 0.244 - 0.01 * Math.abs(i), 0.078, i % 2 ? trim : base, 0.068]);
      for (let i = -11; i <= 11; i++)
        beads.push([0.14 * sin(0.11 * i), 0.14 * cos(0.11 * i), 0.055, 0.012, 0.012, 0.009, trim]);
      beads.push([0, 0.05, 0.055, 0.035, 0.05, 0.017, trim]);
      beads.push([0, 0.016, 0.008, 0.012, 0.061, 0.012, trim]);
    } else if (pearl) {
      // Full ostrich cuffs extend the silhouette of the jazz number.
      for (let i = -6; i <= 6; i++)
        rows.push([
          0,
          0.015,
          0,
          PI + i * 0.165,
          0.24 - 0.015 * Math.abs(i),
          0.077,
          i % 2 ? base : trim,
          0.022,
        ]);
    } else {
      for (let i = -3; i <= 3; i++)
        rows.push([
          0,
          0.005,
          0,
          PI + i * 0.14,
          0.245 - 0.04 * Math.abs(i),
          0.058,
          i % 2 ? trim : accent,
          0.036,
        ]);
    }
    plumes(handle, rows);
    jewels(handle, beads);
    // Pearl and Kit unfold a second pair of fans only for a called cue.
    const fan = new T.Group();
    if (!ruby) {
      const silver = [];
      for (let i = -8; i <= 8; i++)
        silver.push([
          0,
          0,
          0.006 * cos(i),
          i * 0.145,
          0.44 - 0.08 * pow(i / 8, 2) + 0.018 * sin(i * 3),
          0.114,
          i % 2 ? 0xeeeee9 : trim,
          0.06,
        ]);
      plumes(fan, silver);
      handle.add(fan);
    }
    return { side, wrist, arm, elbow, handle, fan };
  });
  const inverse = new T.Quaternion(),
    angle = new T.Quaternion(),
    euler = new T.Euler();
  return (time, beat, energy, open, lift) => {
    for (const { side, wrist, arm, elbow, handle, fan } of props) {
      inverse
        .copy(rig.top.quaternion)
        .multiply(arm.quaternion)
        .multiply(elbow.quaternion)
        .multiply(wrist.quaternion)
        .invert();
      const roll = ruby
        ? -side * (0.93 + 0.48 * sin(0.45 * beat + side * 0.6) * energy)
        : 0.28 * sin(beat + side);
      angle.setFromEuler(euler.set(0.06 * sin(time * 2), side * 0.15, roll));
      handle.quaternion.copy(inverse).multiply(angle);
      if (ruby) handle.scale.x = lerp(0.35 + open * 0.61, 1, lift);
      else {
        fan.visible = lift > 0.03;
        fan.rotation.z = -side * 0.73;
        fan.scale.set(lift, lift ** 0.52, lift);
      }
    }
  };
}

// Pleated satin opens like a pair of wings. Once released, the mantle has its
// own stage-space transform and cannot slide along behind the moving performer.
function mantle(spec, rig, anchor) {
  const { base, deep, trim } = spec;
  const cols = 64,
    rows = 16;
  const scale = rig.top.parent.parent.scale.y;
  const height = rig.joints[0][1],
    shoulder = rig.joints[3][1];
  const pos = new T.BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const geo = new T.BufferGeometry(),
    index = [],
    colors = [];
  const shade = new T.Color(),
    shadowDye = new T.Color(deep);
  for (let y = 0; y <= rows; y++)
    for (let x = 0; x <= cols; x++) {
      const k = y * (cols + 1) + x;
      if (x && y) index.push(k - cols - 2, k - 1, k, k, k - cols - 1, k - cols - 2);
      const border = y === rows || x === 0 || x === cols || y === 0;
      shade.set(border ? trim : base);
      if (!border) shade.lerp(shadowDye, 0.24 + 0.21 * cos(x * 0.73 - y * 0.16));
      colors.push(shade.r, shade.g, shade.b);
    }
  geo.setIndex(index);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.18,
    roughness: 0.49,
  });
  const cloth = new T.Mesh(geo, mat);
  cloth.frustumCulled = false;
  cloth.scale.setScalar(scale);
  const contact = new T.Mesh(new T.PlaneGeometry(0.67, 0.55), rig.shade.material.clone());
  contact.rotation.x = -PI / 2;
  anchor.parent.add(cloth, contact);
  const direction = spec.id === 'pearl' ? -1 : 1;
  const kit = spec.id === 'kit';
  const clasp = new T.Vector3(),
    span = new T.Vector3();
  let attached = true;
  return (time, beat, energy, open, drop) => {
    if (drop === 1 && cloth.userData.folded) return;
    cloth.userData.folded = drop === 1;
    if (attached || drop === 0) {
      cloth.position.copy(anchor.position);
      cloth.rotation.copy(anchor.rotation);
      if (kit) {
        clasp.copy(rig.top.parent.position);
        clasp.y += height * 0.08;
        clasp.z -= 0.146;
        span.set(0.175, 0, 0);
      } else {
        clasp
          .set(0, shoulder - rig.joints[1][1], -0.057)
          .applyQuaternion(rig.top.quaternion)
          .add(rig.top.position)
          .add(rig.top.parent.position);
        span.set(0.164, 0, 0).applyQuaternion(rig.top.quaternion);
      }
    }
    attached = drop === 0;
    const flare = 0.21 + 0.49 * open + 0.17 * sin(beat * 0.5) + 0.17 * energy;
    const heightTop = kit ? height * 1.08 : shoulder;
    const heightAdjust = rig.top.parent.position.y - height;
    const shoulderTilt = kit ? 0 : rig.top.rotation.z;
    const travel = smoothstep(drop, 0, 0.94);
    const fold = smoothstep(drop, 0.43, 1);
    contact.visible = drop > 0.5;
    if (contact.visible) {
      contact.position
        .set(direction * 0.735 * scale, 0.034, -0.355 * scale)
        .applyQuaternion(cloth.quaternion)
        .add(cloth.position);
      contact.material.opacity = 0.84 * fold;
    }
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const v = j / rows,
          u = (i * 2) / cols - 1;
        const ripple = sin(time * 4 - v * 4 + u * 7);
        const width = kit ? 0.183 + v * (0.26 + 0.29 * flare) : 0.18 + v * (0.27 + 0.52 * flare);
        const neck = (1 - smoothstep(v, 0, 0.27)) * (1 - fold);
        const x = lerp(
          u * width * (1 - 0.78 * fold) + rig.top.parent.position.x * (1 - v) * (1 - fold),
          clasp.x + span.x * u,
          neck,
        );
        const freeEdge = pow(Math.abs(u), 2) * v * flare * (kit ? 0.36 : 0.83);
        const fall = (heightTop - 0.135) * v;
        const y =
          lerp(
            heightTop +
              heightAdjust +
              shoulderTilt * x +
              freeEdge +
              0.048 * ripple * v +
              0.051 * u * sin(time * 2.35),
            clasp.y + span.y * u,
            neck,
          ) - fall;
        const pleat = sin(u * PI * 7.5 + 0.22 * sin(time * 1.8) + v * 0.73) * (0.013 + 0.036 * v);
        const z = lerp(
          clasp.z + span.z * u,
          -0.27 + 0.057 * ripple + pleat + 0.038 * u * u + 0.029 * sin(time * 2.32 + u),
          v,
        );
        const release = smoothstep(drop + 0.16 * (1 - v), 0.17, 0.85);
        const trajectory = 0.18 * sin(drop * PI);
        pos.setXYZ(
          j * (cols + 1) + i,
          x + direction * travel * (0.69 + 0.09 * v),
          Math.max(0.011, lerp(y, 0.027 + 0.054 * v + 0.013 * ripple + pleat * 0.71, release) + trajectory),
          z - travel * 0.13 + sin(drop * PI) * u * 0.41 + fold * 0.06 * cos(u * 7),
        );
      }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

// Grip the two handles. Curl just the hand vertices of this cast member,
// preserving all shared pedestrian geometry and facial blend targets.
function grip(rig) {
  const body = rig.meshes[5];
  body.geometry = body.geometry.clone();
  const { position: p, skinIndex } = body.geometry.attributes;
  const v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const index = skinIndex.getX(i);
    if (index !== 5 && index !== 11) continue;
    const [x, y, z] = rig.joints[index],
      side = index === 5 ? 1 : -1;
    v.fromBufferAttribute(p, i);
    const amount = smoothstep((v.z - z) * 0.77 - (v.y - y) * 0.67, 0.05, 0.15);
    if (!amount) continue;
    v.x = lerp(v.x, x + side * 0.007, 0.38 * amount);
    v.y = lerp(v.y, y - 0.047, 0.58 * amount);
    v.z = lerp(v.z, z + 0.074, 0.71 * amount);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  body.geometry.computeVertexNormals();
}

export function dress(spec, rig, anchor) {
  if (spec.id === 'ruby') grip(rig);
  stageSuit(spec, rig);
  tiara(spec, rig);
  const hands = handPieces(spec, rig);
  const cape = mantle(spec, rig, anchor);
  return (time, beat, energy, open, drop, lift) => {
    hands(time, beat, energy, open, lift);
    cape(time, beat, energy, open, drop);
  };
}
