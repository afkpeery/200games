import * as T from 'three';
import { canvasTexture } from './texture.js';

// Project the stitched crew identifier in the rest pose. It stays on the jacket
// during deformation, even when the torso twists or the runner slides.
export function costume(rig, enforcer) {
  const mat = rig.meshes[0].material;
  const badge = canvasTexture(384, 144, (ctx, w, h) => {
    ctx.fillStyle = '#191811';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = enforcer ? '#db9a35' : '#f9d091';
    ctx.fillRect(7, 7, w - 14, h - 14);
    ctx.strokeStyle = '#47301a';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#201811';
    ctx.font = '900 96px Arial,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(enforcer ? 'CREW' : 'STUNT', w / 2, 105, w - 44);
  });
  const customize = mat.onBeforeCompile,
    key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-back-patch';
  mat.onBeforeCompile = (shader) => {
    customize(shader);
    shader.uniforms.crewPatch = { value: badge };
    shader.uniforms.neckY = { value: rig.joints[2][1] };
    shader.vertexShader =
      'varying vec3 jacketPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\njacketPos=position;');
    shader.fragmentShader =
      'varying vec3 jacketPos;uniform sampler2D crewPatch;uniform float neckY;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec2 patchUV = vec2(-jacketPos.x/.334, (jacketPos.y-neckY+.231)/.124)+.5;
        vec3 emblem=texture2D(crewPatch,patchUV).rgb;
        if(jacketPos.z<-.04 && all(lessThan(abs(patchUV-.5), vec2(.50)))) {
          diffuseColor.rgb=mix(diffuseColor.rgb,emblem,.98);
        }`,
      );
  };
  if (!enforcer) return;
  const eyes = rig.meshes[2].geometry;
  if (!eyes.boundingBox) eyes.computeBoundingBox();
  const mask = new T.Group();
  const center = eyes.boundingBox.getCenter(new T.Vector3());
  mask.position.set(0, center.y - rig.joints[2][1], eyes.boundingBox.max.z - rig.joints[2][2] + 0.013);
  const frame = new T.MeshStandardMaterial({ color: 0x222520, roughness: 0.42 });
  const amber = new T.MeshStandardMaterial({ color: 0x724422, roughness: 0.18, metalness: 0.45 });
  for (const side of [-1, 1]) {
    const lens = new T.Mesh(new T.SphereGeometry(1, 20, 12), amber);
    lens.position.x = side * 0.035;
    lens.scale.set(0.036, 0.023, 0.005);
    const arm = new T.Mesh(new T.BoxGeometry(0.004, 0.007, 0.1), frame);
    arm.position.set(side * 0.071, 0.006, -0.049);
    mask.add(lens, arm);
  }
  const bridge = new T.Mesh(new T.BoxGeometry(0.025, 0.006, 0.008), frame);
  bridge.position.set(0, 0.005, 0.003);
  mask.add(bridge);
  rig.head.add(mask);
}
