import * as THREE from 'three';
import { seeded, canvasTexture } from './texture.js';

// The packed offsets are relative to each actor's neutral expression. Sequencing the
// shapes independently lets people keep blinking while speaking or looking around.
export function expressionShapes(geometry, shapes) {
  // Normal averaging at shared atlas boundaries keeps the neck and jaw continuous.
  const { position, normal } = geometry.attributes;
  const vertices = new Map();
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const key =
      Math.round(position.getX(i) * 1e4) * 2 ** 32 +
      Math.round(position.getY(i) * 1e4) * 65536 +
      Math.round(position.getZ(i) * 1e4);
    const prior = vertices.get(key);
    if (prior !== undefined) {
      n.fromBufferAttribute(normal, prior);
      n.set(n.x + normal.getX(i), n.y + normal.getY(i), n.z + normal.getZ(i)).normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
      normal.setXYZ(prior, n.x, n.y, n.z);
    } else vertices.set(key, i);
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = ['blink', 'smile', 'speech', 'brow'].map((name) => {
    const packed = shapes[name];
    const offset = new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
    for (let i = 0; i < packed.length; i += 4) {
      offset.setXYZ(packed[i], packed[i + 1] * 0.0001, packed[i + 2] * 0.0001, packed[i + 3] * 0.0001);
    }
    offset.name = name;
    return offset;
  });
}

export function skinLight(shader, eyes, older) {
  // Measure each face in its rest pose so smile lines follow the skin, not camera UVs.
  if (!eyes.boundingBox) eyes.computeBoundingBox();
  const { min, max } = eyes.boundingBox;
  shader.uniforms.eyeEdge = { value: new THREE.Vector3(max.x, (max.y + min.y) / 2, max.z) };
  shader.uniforms.crease = { value: older ? 0.115 : 0.044 };
  shader.vertexShader =
    'varying vec3 neutral;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nneutral = position;');
  // Fade pores and freckles before they become smaller than a pixel.
  shader.fragmentShader =
    `
    uniform vec3 eyeEdge;
    uniform float crease;
    varying vec3 neutral;
    float speck(vec2 p) {
      vec3 v = fract(vec3(p.xyx)*vec3(.1031,.0973,.1099));
      v += dot(v, v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
  ` +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      vec3 offset = vec3(abs(neutral.x),neutral.yz)-eyeEdge;
      float zone=smoothstep(-.006,.004,offset.x)*(1.-smoothstep(.006,.022,length(offset.xy)));
      zone*=smoothstep(-.027,-.008,offset.z);
      float line=offset.y+.002*cos(160.*offset.x);
      float fade=1.-smoothstep(.0005,.0025,fwidth(line));
      float lines=pow(.5+.5*cos(line*1280.),4.);
      diffuseColor.rgb *= 1. - zone*crease*lines*fade;
      vec2 poreUV = vMapUv*1750.;
      float detail = 1. - smoothstep(.3,2.,length(fwidth(poreUV)));
      float pore = speck(floor(poreUV))-.5;
      vec2 cell = vMapUv*318.;
      float spot = speck(floor(cell));
      float pigment = smoothstep(.968,1.,spot) * (1.-smoothstep(.04,.29,length(fract(cell)-.5)));
      diffuseColor.rgb *= 1. + .13*pore*detail - pigment*.28*(1.-smoothstep(.25,.95,length(fwidth(cell))));
    `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      vec3 ripple = vec3(pore, speck(floor(poreUV)+vec2(9., 1.))-.5, 0.);
      normal = normalize(normal + ripple*.054*detail);
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      // Warm, diffuse edge fill approximates light transmitted by thin skin.
      float rim = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      vec3 wrap = diffuseColor.rgb * vec3(.16,.063,.04) * (.16 + rim*rim);
      outgoingLight += wrap;
      #include <opaque_fragment>`,
      );
}

export function fabricShape(geometry, neckY, waistY) {
  const { position, normal } = geometry.attributes;
  const folds = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const phase = (y - waistY) / (neckY - waistY);
    const chest = Math.max(0, 1 - (phase - 0.51) ** 2 * 4) * Math.max(0, 1 - x * x * 25);
    const drape = chest * (0.0032 + 0.0018 * Math.sin(91 * y + 12 * x + 5 * z));
    folds.setXYZ(i, normal.getX(i) * drape, normal.getY(i) * drape, normal.getZ(i) * drape);
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [folds];
}

// Paint hemming onto the borders of UV islands once for each outfit.
const hems = new Map();
export function seamMap(key, geometry) {
  if (!hems.has(key)) {
    const { uv } = geometry.attributes;
    const edges = new Set(),
      ids = geometry.index.array;
    for (let i = 0; i < ids.length; i++) {
      const a = ids[i],
        b = ids[i % 3 === 2 ? i - 2 : i + 1];
      const edge = Math.min(a, b) * 65536 + Math.max(a, b);
      if (edges.has(edge)) edges.delete(edge);
      else edges.add(edge);
    }
    const map = canvasTexture(768, 768, (ctx, w, h) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.beginPath();
      for (const edge of edges) {
        const a = Math.floor(edge / 65536),
          b = edge % 65536;
        ctx.moveTo(w * uv.getX(a), h * (1 - uv.getY(a)));
        ctx.lineTo(w * uv.getX(b), h * (1 - uv.getY(b)));
      }
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#f00';
      ctx.stroke();
      ctx.lineWidth = 1.35;
      ctx.setLineDash([2.4, 1.3]);
      ctx.strokeStyle = '#0f0';
      ctx.stroke();
    });
    map.colorSpace = THREE.NoColorSpace;
    hems.set(key, map);
  }
  return hems.get(key);
}

export function knitLight(shader, hem) {
  shader.uniforms.seams = { value: hem };
  shader.fragmentShader = 'uniform sampler2D seams;\n' + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <color_fragment>',
    `
    #include <color_fragment>
    vec2 weaveUV = vMapUv * vec2(910.,780.);
    float fine = 1.-smoothstep(.18,.74,length(fwidth(weaveUV)));
    float ridges = sin(weaveUV.x*6.283) * cos(weaveUV.y*6.283);
    vec2 stitches = texture2D(seams,vMapUv).rg;
    diffuseColor.rgb *= 1. + .078*fine*ridges + .125*stitches.g - .091*stitches.r;
  `,
  );
}

export function curlyCap(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <map_fragment>',
      `
    #include <map_fragment>
    vec2 q = vMapUv*vec2(230.,146.);
    float textureMask=.5+.5*sin(q.x*6.28+sin(q.y*12.56))*cos(q.y*6.28);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.018,.009,.005)*(.42+textureMask),.9);
  `,
    )
    .replace(
      '#include <opaque_fragment>',
      `
    outgoingLight = mix(outgoingLight, diffuseColor.rgb, .28);
    #include <opaque_fragment>
  `,
    );
}

// Tapered strands following the outer hair surface. Render only within conversation
// distance, in one draw per head. Hair caps provide the silhouette further away.
export function strandDetail(piece, neck, seed) {
  const palette = { bob02: 0xc9ad89, short02: 0x624232, short03: 0x5e3927, ponytail01: 0x6b4028 };
  const color = new THREE.Color(palette[piece.key] ?? 0x221914);
  const { position, normal } = piece.geom.attributes;
  const coords = [],
    colors = [];
  const random = seeded(seed);
  const root = new THREE.Vector3(),
    axis = new THREE.Vector3(),
    side = new THREE.Vector3();
  const radial = new THREE.Vector3(),
    comb = new THREE.Vector3();
  const pivot = new THREE.Vector3(...neck);
  const center = pivot.clone().add(new THREE.Vector3(0, 0.17, 0.018));
  const curly = piece.key === 'afro01';
  const limit = curly ? 1680 : 530;
  for (let i = 0; i < limit; i++) {
    const index = Math.floor(random() * position.count);
    root.fromBufferAttribute(position, index);
    radial.copy(root).sub(center).normalize();
    axis.fromBufferAttribute(normal, index);
    if (axis.dot(radial) < 0.18 || root.y < neck[1] + 0.065) continue;
    const fringe = radial.z > 0.35 || root.y < neck[1] + 0.135;
    const length = (0.006 + random() * 0.014) * (fringe ? 0.33 : curly ? 0.64 : 1);
    comb
      .set(0.24 + random() * 0.28, -1, -0.55)
      .projectOnPlane(axis)
      .normalize();
    side.crossVectors(comb, axis).normalize();
    root.sub(pivot);
    const intensity = 0.7 + random() * 0.65;
    const curl = (random() - 0.5) * length * (curly ? 0.9 : 0.21);
    function point(t, w) {
      const up = (curly ? 0.006 : 0.0028) * Math.sin(t * 2.05) - 0.0008;
      const twist = curl * Math.sin(t * 3.9) + w;
      for (const k of ['x', 'y', 'z'])
        coords.push(root[k] + comb[k] * length * t + axis[k] * up + side[k] * twist);
      colors.push(color.r * intensity, color.g * intensity, color.b * intensity);
    }
    point(0, -0.00041);
    point(0, 0.00041);
    point(0.5, 0.00025);
    point(0.5, 0.00025);
    point(0.5, -0.00025);
    point(0, -0.00041);
    point(0.5, -0.00025);
    point(0.5, 0.00025);
    point(1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const near = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.51,
    }),
  );
  const lod = new THREE.LOD();
  lod.addLevel(near, 0);
  lod.addLevel(new THREE.Group(), 3.8, 0.1);
  return lod;
}

export function faceAnimation(meshes, seed) {
  const [garment, , eyes, , brows, skin] = meshes;
  const rig = skin.morphTargetInfluences;
  const offset = (seed % 189) * 0.073;
  const period = 3.47 + (seed % 19) * 0.09;
  let response = 0,
    last = 0;
  return (time = 0, talking = false, still = false) => {
    const dt = THREE.MathUtils.clamp(time - last, 0, 0.2);
    last = time;
    const clock = time + offset;
    // Some street actors use a negative time offset at the start of a visit.
    const beat = THREE.MathUtils.euclideanModulo(clock, period);
    const blink = Math.max(0, 1 - Math.abs(beat - 0.117) / 0.107);
    response = still ? 0 : THREE.MathUtils.damp(response, Number(talking), 8, dt);
    const word = Math.max(0, Math.sin(clock * 13.3 + 0.73 * Math.sin(clock * 5.1)));
    const phrase = Math.max(0, Math.sin(clock * 2.65) + 0.73);
    const raise = response * (0.36 + 0.33 * Math.cos(clock * 3.24));
    rig[0] = still ? 0 : Math.sin(blink * Math.PI * 0.5);
    rig[1] = 0.065 + response * (0.23 + 0.057 * Math.cos(clock * 1.74));
    rig[2] = response * word * Math.min(phrase, 0.78);
    rig[3] = raise;
    brows.morphTargetInfluences[0] = raise;
    eyes.morphTargetInfluences[0] = still ? 0 : Math.tanh(4 * Math.sin(clock * 1.71));
    garment.morphTargetInfluences[0] = still ? 0 : 0.48 + 0.46 * Math.sin(clock * 1.72);
  };
}
