import {
  expressionShapes,
  skinLight,
  faceAnimation,
  fabricShape,
  knitLight,
  seamMap,
  curlyCap,
  strandDetail,
} from './actor-detail.js';
import * as THREE from 'three';
import { canvasTexture } from './texture.js';

import { files } from './assets.js';
const stored = new Map();
const maps = new Map();
const textureManager = new THREE.LoadingManager(() => {
  window.dispatchEvent(new Event('charactersready'));
});
const loader = new THREE.TextureLoader(textureManager);
const parents = [-1, 0, 1, 1, 3, 4, 0, 6, 7, 1, 9, 10, 0, 12, 13];

const colors = { kit: 0x91b7ad, bea: 0xdfbd8b, edie: 0xb6c3cc, banker: 0xc1def4, courier: 0xcb9668 };

function decode(name) {
  if (stored.has(name)) return stored.get(name);
  const raw = atob(files[name + '.rig'].split(',')[1]);
  const split = raw.indexOf('\n');
  const { joints, parts, expressions } = JSON.parse(raw.slice(0, split));
  const bytes = Uint8Array.from(raw.slice(split + 1), (c) => c.charCodeAt(0));
  let offset = 0;
  function take(Type, count) {
    const array = new Type(bytes.buffer, offset, count);
    offset += array.byteLength;
    return array;
  }
  const pieces = parts.map(([key, count, size], part) => {
    const geom = new THREE.BufferGeometry();
    for (const [attr, n] of [
      ['position', 3],
      ['uv', 2],
    ]) {
      const values = Float32Array.from(take(Int16Array, count * n), (v) => v / 10000);
      geom.setAttribute(attr, new THREE.BufferAttribute(values, n));
    }
    // Sweep the avatar’s fringe away from the eyelids, keeping the sideburns,
    // hairline and crown in place. Recompute normals after fitting the cap.
    if (key === 'short03') {
      const p = geom.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const front = THREE.MathUtils.smoothstep(z, 0.026, 0.106);
        const fringe = front * (1 - THREE.MathUtils.smoothstep(y - joints[2][1], 0.133, 0.227));
        p.setY(i, y + fringe * (0.029 + 0.0013 * Math.sin(x * 141)));
        p.setZ(i, z - 0.015 * fringe);
      }
    }
    // Leave room at the skirt hem for the leading knee when the legs separate.
    if (key === 'female_elegantsuit01') {
      const p = geom.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const flare = 1 - THREE.MathUtils.smoothstep(p.getY(i), 0.53, 0.83);
        p.setX(i, p.getX(i) * (1 + 0.035 * flare));
        p.setZ(i, 0.023 + (p.getZ(i) - 0.023) * (1 + 0.17 * flare));
      }
    }
    geom.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, count * 4), 4));
    geom.setAttribute(
      'skinWeight',
      new THREE.BufferAttribute(
        Float32Array.from(take(Uint8Array, count * 4), (v) => v / 255),
        4,
      ),
    );
    geom.setIndex(new THREE.BufferAttribute(take(Uint16Array, size), 1));
    geom.computeVertexNormals();
    if (part === 5) expressionShapes(geom, expressions);
    if (part === 0) fabricShape(geom, joints[2][1], joints[0][1]);
    if (part === 2 || part === 4) {
      const shifts = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
      for (let i = 0; i < count; i++) {
        if (part === 2) shifts.setX(i, 0.0005);
        else shifts.setY(i, 0.0035);
      }
      geom.morphTargetsRelative = true;
      geom.morphAttributes.position = [shifts];
    }
    if (key === 'female_casualsuit01') {
      // Flood connected shirt triangles, keeping the overlapping denim waistband intact.
      const mask = Float32Array.from({ length: count }, (_, i) =>
        Number(geom.attributes.position.getY(i) > joints[0][1] * 1.13),
      );
      const indices = geom.index.array;
      let changed;
      do {
        changed = false;
        for (let k = 0; k < size; k += 3) {
          const a = indices[k],
            b = indices[k + 1],
            c = indices[k + 2];
          const sum = mask[a] + mask[b] + mask[c];
          if (sum > 0 && sum < 3) {
            mask[a] = mask[b] = mask[c] = 1;
            changed = true;
          }
        }
      } while (changed);
      geom.setAttribute('cottonPart', new THREE.BufferAttribute(mask, 1));
    }
    if (!maps.has(key)) {
      const map = loader.load(files[key + '.webp']);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      maps.set(key, map);
    }
    return { geom, key, map: maps.get(key) };
  });
  const result = { pieces, joints };
  stored.set(name, result);
  return result;
}

let shadow;
export function makeRig(parent, id, height) {
  const { pieces, joints } = decode(id);
  const rig = new THREE.Group();
  const bones = joints.map(() => new THREE.Bone());
  bones.forEach((bone, i) => {
    bone.position.fromArray(joints[i]);
    if (parents[i] >= 0) {
      bone.position.sub(new THREE.Vector3().fromArray(joints[parents[i]]));
      bones[parents[i]].add(bone);
    } else rig.add(bone);
  });
  rig.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const meshes = pieces.map(({ geom, map, key }, i) => {
    const Material = i === 2 ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const material = new Material({
      map,
      color: i === 0 ? (colors[id] ?? 0xffffff) : 0xffffff,
      roughness: [0.84, 0.52, 0.24, 0.58, 0.78, 0.56][i],
      side: THREE.DoubleSide,
      alphaTest: i === 3 || i === 4 ? 0.33 : 0.05,
    });
    if (i === 5) {
      material.alphaTest = 0;
      material.onBeforeCompile = (shader) => skinLight(shader, pieces[2].geom, key.startsWith('middleage'));
    }
    if (key === 'afro01') {
      material.roughness = 0.94;
      material.alphaTest = 0.45;
      material.onBeforeCompile = curlyCap;
    }
    if (i === 4) {
      material.alphaTest = 0.24;
      material.transparent = true;
      material.depthWrite = false;
      material.opacity = 0.82;
    }
    if (i === 2) {
      material.clearcoat = 0.68;
      material.clearcoatRoughness = 0.15;
      material.specularIntensity = 0.78;
    }
    if (i === 0) {
      material.onBeforeCompile = (shader) => knitLight(shader, seamMap(key, geom));
      const name = key + '_normal';
      const source = files[name + '.webp'];
      if (source) {
        if (!maps.has(name)) maps.set(name, loader.load(source));
        material.normalMap = maps.get(name);
        material.normalScale.set(0.58, 0.58);
      }
    }
    if (key === 'female_casualsuit01') {
      // Reuse the garment's baked occlusion, giving each neighbor a different knit.
      if (!maps.has('weave')) maps.set('weave', loader.load(files['shirt.webp']));
      const shades = { nia: 0x256365, kit: 0xb0774a, bea: 0x85556d };
      material.onBeforeCompile = (shader) => {
        knitLight(shader, seamMap(key, geom));
        shader.uniforms.weave = { value: maps.get('weave') };
        shader.uniforms.dye = { value: new THREE.Color(shades[id]) };
        shader.vertexShader =
          'attribute float cottonPart; varying float shirt;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nshirt = cottonPart;');
        shader.fragmentShader =
          'varying float shirt; uniform sampler2D weave; uniform vec3 dye;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            float cotton = texture2D(weave,vMapUv).r;
            float thread = .96+.04*sin(1800.*vMapUv.y);
            diffuseColor.rgb = mix(diffuseColor.rgb,dye*cotton*thread,shirt);`,
          );
      };
    }
    const mesh = new THREE.SkinnedMesh(geom, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.normalizeSkinWeights();
    mesh.bind(skeleton, new THREE.Matrix4());
    rig.add(mesh);
    return mesh;
  });
  const seed = [...id].reduce((acc, c) => acc * 31 + c.charCodeAt(0), 1) >>> 0;
  bones[2].add(strandDetail(pieces[3], joints[2], seed));
  const animateFace = faceAnimation(meshes, seed);
  rig.scale.setScalar(height / (joints[2][1] + 0.26));
  parent.add(rig);
  shadow ??= canvasTexture(64, 64, (ctx) => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#000');
    gradient.addColorStop(1, '#0000');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  });
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.76),
    new THREE.MeshBasicMaterial({ map: shadow, transparent: true, opacity: 0.77, depthWrite: false }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.017;
  parent.add(shade);
  const limbs = [3, 9].map((i, k) => {
    const [arm, elbow, wrist, hip, knee, foot] = bones.slice(i, i + 6);
    const side = k ? -1 : 1;
    arm.rotation.order = 'XYZ';
    arm.rotation.z = -side * 0.47;
    elbow.rotation.x = 0.49;
    elbow.rotation.z = -side * 0.07;
    wrist.rotation.z = side * 0.16;
    hip.rotation.z = -side * 0.09;
    foot.rotation.z = side * 0.09;
    return { arm, shoulder: arm, elbow, wrist, hip, knee, foot, side };
  });
  return { meshes, joints, head: bones[2], top: bones[1], limbs, shade, animateFace };
}
