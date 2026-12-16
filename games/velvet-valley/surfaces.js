import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import evening from './maps/street.hdr';
import { streetOptics } from './optics.js';
export const water = streetOptics();
import scan0 from './maps/pbr/asphalt_02_AO.webp';
import scan1 from './maps/pbr/asphalt_02_Diffuse.webp';
import scan2 from './maps/pbr/asphalt_02_Displacement.webp';
import scan3 from './maps/pbr/asphalt_02_Rough.webp';
import scan4 from './maps/pbr/asphalt_02_nor_gl.webp';
import scan5 from './maps/pbr/brick_wall_001_AO.webp';
import scan6 from './maps/pbr/brick_wall_001_Diffuse.webp';
import scan7 from './maps/pbr/brick_wall_001_Rough.webp';
import scan8 from './maps/pbr/brick_wall_001_nor_gl.webp';
import scan9 from './maps/pbr/concrete_floor_02_Diffuse.webp';
import scan10 from './maps/pbr/concrete_floor_02_Rough.webp';
import scan11 from './maps/pbr/concrete_floor_02_nor_gl.webp';
import scan12 from './maps/pbr/concrete_pavement_AO.webp';
import scan13 from './maps/pbr/concrete_pavement_Diffuse.webp';
import scan14 from './maps/pbr/concrete_pavement_Displacement.webp';
import scan15 from './maps/pbr/concrete_pavement_Rough.webp';
import scan16 from './maps/pbr/concrete_pavement_nor_gl.webp';
import scan17 from './maps/pbr/grey_plaster_AO.webp';
import scan18 from './maps/pbr/grey_plaster_Diffuse.webp';
import scan19 from './maps/pbr/grey_plaster_Rough.webp';
import scan20 from './maps/pbr/grey_plaster_nor_gl.webp';
import scan21 from './maps/pbr/metal_plate_02_AO.webp';
import scan22 from './maps/pbr/metal_plate_02_Diffuse.webp';
import scan23 from './maps/pbr/metal_plate_02_Rough.webp';
import scan24 from './maps/pbr/metal_plate_02_nor_gl.webp';
import scan25 from './maps/pbr/old_stone_wall_02_AO.webp';
import scan26 from './maps/pbr/old_stone_wall_02_Diffuse.webp';
import scan27 from './maps/pbr/old_stone_wall_02_Rough.webp';
import scan28 from './maps/pbr/old_stone_wall_02_nor_gl.webp';
import scan29 from './maps/pbr/wood_planks_AO.webp';
import scan30 from './maps/pbr/wood_planks_Diffuse.webp';
import scan31 from './maps/pbr/wood_planks_Rough.webp';
import scan32 from './maps/pbr/wood_planks_nor_gl.webp';
import scan33 from './maps/detail/asphalt_02_Diffuse.webp';
import scan34 from './maps/detail/asphalt_02_nor_gl.webp';
import scan35 from './maps/detail/brick_wall_001_Diffuse.webp';
import scan36 from './maps/detail/brick_wall_001_nor_gl.webp';
import scan37 from './maps/detail/concrete_pavement_Diffuse.webp';
import scan38 from './maps/detail/concrete_pavement_nor_gl.webp';
import scan39 from './maps/detail/grey_plaster_Diffuse.webp';
import scan40 from './maps/detail/grey_plaster_nor_gl.webp';
import scan41 from './maps/detail/metal_plate_02_Diffuse.webp';
import scan42 from './maps/detail/metal_plate_02_nor_gl.webp';
import scan43 from './maps/detail/old_stone_wall_02_Diffuse.webp';
import scan44 from './maps/detail/old_stone_wall_02_nor_gl.webp';
import scan45 from './maps/detail/wood_planks_Diffuse.webp';
import scan46 from './maps/detail/wood_planks_nor_gl.webp';
const images = {
  'pbr/asphalt_02_AO.webp': scan0,
  'pbr/asphalt_02_Diffuse.webp': scan1,
  'pbr/asphalt_02_Displacement.webp': scan2,
  'pbr/asphalt_02_Rough.webp': scan3,
  'pbr/asphalt_02_nor_gl.webp': scan4,
  'pbr/brick_wall_001_AO.webp': scan5,
  'pbr/brick_wall_001_Diffuse.webp': scan6,
  'pbr/brick_wall_001_Rough.webp': scan7,
  'pbr/brick_wall_001_nor_gl.webp': scan8,
  'pbr/concrete_floor_02_Diffuse.webp': scan9,
  'pbr/concrete_floor_02_Rough.webp': scan10,
  'pbr/concrete_floor_02_nor_gl.webp': scan11,
  'pbr/concrete_pavement_AO.webp': scan12,
  'pbr/concrete_pavement_Diffuse.webp': scan13,
  'pbr/concrete_pavement_Displacement.webp': scan14,
  'pbr/concrete_pavement_Rough.webp': scan15,
  'pbr/concrete_pavement_nor_gl.webp': scan16,
  'pbr/grey_plaster_AO.webp': scan17,
  'pbr/grey_plaster_Diffuse.webp': scan18,
  'pbr/grey_plaster_Rough.webp': scan19,
  'pbr/grey_plaster_nor_gl.webp': scan20,
  'pbr/metal_plate_02_AO.webp': scan21,
  'pbr/metal_plate_02_Diffuse.webp': scan22,
  'pbr/metal_plate_02_Rough.webp': scan23,
  'pbr/metal_plate_02_nor_gl.webp': scan24,
  'pbr/old_stone_wall_02_AO.webp': scan25,
  'pbr/old_stone_wall_02_Diffuse.webp': scan26,
  'pbr/old_stone_wall_02_Rough.webp': scan27,
  'pbr/old_stone_wall_02_nor_gl.webp': scan28,
  'pbr/wood_planks_AO.webp': scan29,
  'pbr/wood_planks_Diffuse.webp': scan30,
  'pbr/wood_planks_Rough.webp': scan31,
  'pbr/wood_planks_nor_gl.webp': scan32,
  'detail/asphalt_02_Diffuse.webp': scan33,
  'detail/asphalt_02_nor_gl.webp': scan34,
  'detail/brick_wall_001_Diffuse.webp': scan35,
  'detail/brick_wall_001_nor_gl.webp': scan36,
  'detail/concrete_pavement_Diffuse.webp': scan37,
  'detail/concrete_pavement_nor_gl.webp': scan38,
  'detail/grey_plaster_Diffuse.webp': scan39,
  'detail/grey_plaster_nor_gl.webp': scan40,
  'detail/metal_plate_02_Diffuse.webp': scan41,
  'detail/metal_plate_02_nor_gl.webp': scan42,
  'detail/old_stone_wall_02_Diffuse.webp': scan43,
  'detail/old_stone_wall_02_nor_gl.webp': scan44,
  'detail/wood_planks_Diffuse.webp': scan45,
  'detail/wood_planks_nor_gl.webp': scan46,
};
const scans = {
  asphalt: 'asphalt_02',
  pavement: 'concrete_pavement',
  brick: 'brick_wall_001',
  plaster: 'grey_plaster',
  wood: 'wood_planks',
  metal: 'metal_plate_02',
  stone: 'old_stone_wall_02',
  floor: 'concrete_floor_02',
};
const maps = new Map();
const loader = new THREE.TextureLoader();
let high = false;

export function lightStreet(scene, redraw) {
  new HDRLoader().load(
    evening,
    (texture) => {
      texture.mapping = THREE.EquirectangularReflectionMapping;
      scene.environment = texture;
      redraw();
    },
    undefined,
    () => console.warn('Evening environment unavailable. Using district lights.'),
  );
}

// Clones share a source but retain independent UV transforms. Upgrade only
// once the larger bitmap has decoded, keeping the 1K material on network failure.
function refresh(record) {
  const bitmap = (high && record.fine) || record.base;
  if (!bitmap || bitmap === record.source.image) return;
  // WebGL2 texture storage has a fixed size. Release references to the old
  // allocation before binding a source with different dimensions.
  for (const texture of record.copies) texture.dispose();
  record.source.source = new THREE.TextureSource(bitmap);
  for (const texture of record.copies) {
    texture.source = record.source.source;
    texture.needsUpdate = true;
  }
}

function requestFine(record) {
  if (!record.url || record.requested) return;
  record.requested = true;
  loader.load(
    record.url,
    (t) => {
      record.fine = t.image;
      refresh(record);
    },
    undefined,
    () => {
      record.requested = false;
      console.warn('High resolution texture unavailable. Retaining default map.');
    },
  );
}
export function detailMaps(enabled) {
  high = enabled;
  for (const record of maps.values()) {
    if (high) requestFine(record);
    refresh(record);
  }
}

export function scanned(name, x, y, options = {}, water = null) {
  if (!scans[name]) return null;
  function load(channel) {
    const key = scans[name] + '_' + channel + '.webp';
    const url = images['pbr/' + key];
    if (!url) return null;
    if (!maps.has(key)) {
      const placeholder = document.createElement('canvas');
      placeholder.width = placeholder.height = 1;
      const ctx = placeholder.getContext('2d');
      ctx.fillStyle = channel === 'nor_gl' ? '#8080ff' : channel === 'AO' ? '#fff' : '#808080';
      ctx.fillRect(0, 0, 1, 1);
      const source = new THREE.Texture(placeholder);
      if (channel === 'Diffuse') source.colorSpace = THREE.SRGBColorSpace;
      source.wrapS = source.wrapT = THREE.RepeatWrapping;
      source.anisotropy = 4;
      const record = { source, copies: [], url: images['detail/' + key] };
      maps.set(key, record);
      loader.load(
        url,
        (t) => {
          record.base = t.image;
          refresh(record);
        },
        undefined,
        () => {
          console.warn('Using fallback texel for ' + key);
        },
      );
      if (high) requestFine(record);
    }
    const record = maps.get(key);
    const copy = record.source.clone();
    record.copies.push(copy);
    copy.repeat.set(x, y);
    return copy;
  }
  const wet = Boolean(water);
  const strength = wet ? 0.49 : 0.82;
  const material = new THREE.MeshStandardMaterial({
    ...options,
    map: load('Diffuse'),
    normalMap: load('nor_gl'),
    roughnessMap: load('Rough'),
    aoMap: load('AO'),
    aoMapIntensity: 0.84,
    normalScale: new THREE.Vector2(strength, strength),
    metalness: 0.015,
    roughness: wet ? 0.87 : (options.roughness ?? 0.88),
  });
  if (wet) {
    material.userData.reflecting = true;
    const displacement = load('Displacement');
    if (displacement) {
      material.displacementMap = displacement;
      material.displacementScale = 0.009;
      material.displacementBias = -0.0045;
    }
    const moisture = pooling();
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, water, { moisture: { value: moisture } });
      shader.vertexShader =
        'uniform mat4 reflectionMatrix; varying vec4 vMirror; varying vec3 vStreet;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 mirroredPoint=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            mirroredPoint=instanceMatrix*mirroredPoint;
          #endif
          vStreet=(modelMatrix*mirroredPoint).xyz;
          vMirror = reflectionMatrix * vec4(vStreet,1.);`,
        );
      shader.fragmentShader =
        `
        uniform sampler2D moisture, mirrored;
        uniform float strength, showers, wetness, clock;
        varying vec4 vMirror;
        varying vec3 vStreet;
        vec2 drops(vec2 p) {
          vec2 cell=floor(p);
          vec2 seed=fract(sin(vec2(dot(cell,vec2(17.3,89.7)),dot(cell,vec2(37.1,11.4))))*813.4);
          vec2 offset=fract(p)-.3-.4*seed;
          float age=fract(clock*1.32+seed.x);
          float r=length(offset);
          return offset/(.03+r)*sin(83.*(r-age*.33))*exp(-920.*pow(abs(r-age*.33),2.))*(1.-age);
        }
        ` +
        shader.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
          float puddle=wetness*(1.-smoothstep(.16,.78,texture2D(moisture,vMapUv*.71).g));
          roughnessFactor=mix(max(roughnessFactor,.34),.105,puddle);
          diffuseColor.rgb*=mix(1.,.36,puddle);`,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `vec3 baseN=normal;
          #include <normal_fragment_maps>
          normal=normalize(mix(normal,baseN,.93*puddle));`,
          )
          .replace(
            '#include <opaque_fragment>',
            `
          if(strength>.0 && vMirror.w>.01){
            vec2 uv=.5+.5*vMirror.xy/vMirror.w;
            vec2 ripple=drops(vStreet.xz*3.5)*showers*.023;
            uv+=(normal-baseN).xy*.036+ripple;
            vec2 margin=min(uv,1.-uv);
            float edge=smoothstep(.01,.095,min(margin.x,margin.y));
            float fresnel=pow(1.-clamp(dot(normalize(vViewPosition),baseN),0.,1.),3.);
            vec3 reflectedColor=texture2D(mirrored,uv).rgb;
            float reflectivity=strength*edge*(puddle*.76+.11*wetness)*(.44+.56*fresnel);
            outgoingLight=mix(outgoingLight,reflectedColor,reflectivity);
          }
          #include <opaque_fragment>`,
          );
    };
  }
  return material;
}

// A periodic blend of broad swales and grit keeps pooling continuous across tiles.
let moisture;
function pooling() {
  if (moisture) return moisture;
  const n = 256,
    field = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i / n) * Math.PI * 2,
        y = (j / n) * Math.PI * 2;
      const h =
        0.5 +
        0.19 * Math.sin(x + Math.cos(2 * y)) +
        0.18 * Math.cos(2 * y + Math.sin(3 * x)) +
        0.09 * Math.cos(6 * x + 4 * y) +
        0.05 * Math.cos(17 * y - 11 * x) +
        0.03 * Math.cos(51 * x + 38 * y);
      const k = (j * n + i) * 4;
      field[k + 1] = Math.round(255 * h);
      field[k + 3] = 255;
    }
  moisture = new THREE.DataTexture(field, n, n);
  moisture.wrapS = moisture.wrapT = THREE.RepeatWrapping;
  moisture.magFilter = moisture.minFilter = THREE.LinearFilter;
  moisture.needsUpdate = true;
  return moisture;
}

const finishes = new Map();
export function surface(name, tint = 0xffffff, u = 1, v = 1, exposed = name === 'asphalt' || name === 'dirt') {
  const id = [name, tint, u, v, exposed].join('/');
  if (!finishes.has(id)) {
    const material = scanned(name, u, v, { color: tint }, exposed ? water.uniforms : null);
    if (!material) throw new Error('Unknown surface ' + name);
    if (name === 'metal') {
      material.metalness = 0.56;
      material.roughness = 0.61;
    }
    material.userData.finish = name;
    finishes.set(id, material);
  }
  return finishes.get(id);
}
