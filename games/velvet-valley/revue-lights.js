import * as T from 'three';
import { canvasTexture } from './actors/texture.js';

// A single moving key and three visible shafts. The side lamps use stamped
// pools of light on the deck to avoid a light loop for every seat in the room.
export function spotlights(group) {
  const poolMap = canvasTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.69, '#ffffffcc');
    gradient.addColorStop(0.85, '#ffffff80');
    gradient.addColorStop(1, '#ffffff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
  const key = new T.SpotLight(0xffe5c2, 74, 16, 0.37, 0.72, 1.55);
  key.position.set(0, 6.12, 2.58);
  group.add(key, key.target);
  const cone = new T.CylinderGeometry(0.093, 1, 1, 28, 1, true);
  const floor = new T.PlaneGeometry(1, 1),
    up = new T.Vector3(0, 1, 0);
  const direction = new T.Vector3(),
    target = new T.Vector3();
  const rigs = [-1, 0, 1].map((side) => {
    const source = new T.Vector3(side * 4.1, 6.69, -0.2);
    const coneLight = new T.Mesh(
      cone,
      new T.ShaderMaterial({
        uniforms: { lampTint: { value: new T.Color() }, brightness: { value: 0.1 } },
        transparent: true,
        depthWrite: false,
        side: T.BackSide,
        blending: T.AdditiveBlending,
        vertexShader: `
        varying vec3 localNormal;
        varying vec3 sightline;
        varying float height;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          localNormal=normalMatrix*normal;
          sightline=-p.xyz;
          height=uv.y;
          gl_Position=projectionMatrix*p;
        }
      `,
        fragmentShader: `
        uniform vec3 lampTint;
        uniform float brightness;
        varying vec3 localNormal;
        varying vec3 sightline;
        varying float height;
        void main(){
          float scatter=pow(abs(dot(normalize(localNormal),normalize(sightline))),1.4);
          float amount=brightness*(.26+1.2*height*height)*scatter*smoothstep(.025,.32,height);
          gl_FragColor=vec4(lampTint,amount);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      }),
    );
    const pool = new T.Mesh(
      floor,
      new T.MeshBasicMaterial({
        map: poolMap,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    pool.rotation.x = -Math.PI / 2;
    group.add(coneLight, pool);
    return { source, coneLight, pool };
  });
  const cueColor = new T.Color();
  return (actors, clock, cue, reduced = false) => {
    const response = cue === 'spot' ? 1 : 0;
    const accent = cue === 'band' && !reduced ? 0.11 * (1 + Math.sin(6 * clock)) : 0;
    const order = actors.slice().sort((a, b) => a.anchor.position.x - b.anchor.position.x);
    for (const [i, { source, coneLight, pool }] of rigs.entries()) {
      const { anchor, spec } = order[i];
      const center = i === 1;
      const focus = center ? 1 + 0.42 * response : 0.64 * (1 - response);
      const radius = center ? 1.69 : 1.52;
      target.copy(anchor.position);
      target.y = 0.024;
      direction.subVectors(source, target);
      const distance = direction.length();
      coneLight.position.lerpVectors(source, target, 0.5);
      coneLight.scale.set(radius, distance, radius);
      coneLight.quaternion.setFromUnitVectors(up, direction.normalize());
      const uniforms = coneLight.material.uniforms;
      cueColor.set(spec.id === 'ruby' ? 0xffb65f : spec.id === 'pearl' ? 0xffefd4 : 0x588bff);
      uniforms.lampTint.value.set(spec.accent).lerp(cueColor, response);
      uniforms.brightness.value = (0.255 + accent) * focus;
      pool.position.copy(target);
      pool.scale.set(radius * 2, (radius * 2 * distance) / source.y, 1);
      pool.material.color.copy(uniforms.lampTint.value);
      pool.material.opacity = (0.25 + accent) * focus;
      if (center) {
        key.target.position.copy(target);
        key.target.position.y = 1.58;
        key.color.set(0xffe5c2).lerp(cueColor, response * 0.84);
        key.intensity = (45 + response * 18 + accent * 52) * (spec.id === 'ruby' ? 1 : 0.63);
      }
    }
  };
}
