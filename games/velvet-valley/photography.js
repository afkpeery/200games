import * as T from 'three';
import { water, detailMaps, lightStreet } from './surfaces.js';
import { cinematicPass } from './optics.js';

// HDR sky viewed from the center of the dome. A lower sun lights the cloud base.
function dome(scene, camera) {
  const uniforms = {
    zenith: { value: new T.Color() },
    horizon: { value: new T.Color() },
    lightAxis: { value: new T.Vector3() },
    sunColor: { value: new T.Color() },
    luminosity: { value: 1 },
    clock: { value: 0 },
    coverage: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(camera.far * 0.84, 36, 18),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;
      uniform vec3 zenith,horizon,lightAxis,sunColor;
      uniform float luminosity,clock,coverage;
      float hash(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float layers(vec2 p) {
        float d=0.;float a=.53;
        for(int i=0;i<5;i++) {d+=a*noise(p);p=mat2(1.63,1.2,-1.2,1.63)*p;a*=.51;}
        return d;
      }
      void main(){
        vec3 d=normalize(ray);
        float h=max(0.,d.y);
        float sunDistance=distance(d,lightAxis);
        vec3 sky=mix(horizon,zenith,smoothstep(0.,.68,pow(h,.67)));
        vec2 p=d.xz/(h+.095)*.73+vec2(clock*.002,0.);
        float bank=layers(p*vec2(1.3,2.5));
        float opacity=smoothstep(.43,.71,bank+coverage*.14)*smoothstep(.008,.07,h);
        sky+=sunColor*luminosity*(.24*exp(-sunDistance*3.)+1.18*exp(-sunDistance*12.));
        sky+=luminosity*vec3(4.,3.8,2.9)*(1.-smoothstep(.033,.035,sunDistance));
        vec3 shade=mix(horizon*.93,zenith*.6,smoothstep(.45,.68,bank));
        sky=mix(sky,shade+sunColor*luminosity*.62*exp(-sunDistance*3.),opacity*.78);
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  return { sky, uniforms };
}

function rainLines(scene) {
  let seed = 1966;
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const points = [];
  for (let i = 0; i < 1950; i++) {
    const x = 40 * (next() - 0.5),
      y = 16 * next(),
      z = 40 * (next() - 0.5);
    points.push(x, y, z, x + 0.041, y + 0.26 + next() * 0.14, z);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const rain = new T.LineSegments(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, amount: { value: 0 } },
      vertexShader: `uniform float time;varying float opacity;
      void main(){
        vec3 drop=position;
        float y=drop.y-time*11.2;
        drop.y=mod(y,16.);
        drop.x+=mod(20.-time*1.45,40.)-20.;
        drop.x=mod(drop.x+20.,40.)-20.;
        // Fade segment ends before wrapping to avoid flashes across the frame.
        opacity=smoothstep(.2,1.6,drop.y)*(1.-smoothstep(13.,15.5,drop.y));
        opacity*=1.-smoothstep(16.,19.,length(drop.xz));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(drop,1.);
      }`,
      fragmentShader: `uniform float amount;varying float opacity;
      void main(){gl_FragColor=vec4(.81,.90,1.,.32*opacity*amount);}`,
    }),
  );
  rain.frustumCulled = false;
  rain.userData.omitInReflection = true;
  scene.add(rain);
  return rain;
}

// Zenith, horizon, fog, key, direct and ambient exposure, visibility, rain, wetness.
const weather = [
  [0x567395, 0xffab76, 0xd7997a, 0xffb771, 3.45, 1.62, 0.0037, 0, 0.11],
  [0x3e405c, 0xbc8c94, 0x806977, 0xffca9b, 1.1, 1.42, 0.0068, 1, 1],
  [0x687986, 0xc7c9c0, 0xabb5b7, 0xffecce, 1.25, 1.65, 0.014, 0.12, 0.64],
  [0x0b1737, 0x433858, 0x252643, 0x99b6ff, 0.72, 1.08, 0.005, 0, 0.48],
];
const names = ['Cycle', 'Sunset', 'Rain', 'Fog', 'Night'];

// Preserve the game clock and save slots. Quality changes are reversible and
// never discard buildings, geometry or user controls.
export function photography({ scene, camera, renderer, refresh, sun, hemi, stage = false, step }) {
  const { sky, uniforms: u } = dome(scene, camera);
  const rain = rainLines(scene);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const post = cinematicPass(renderer);
  const c = new T.Color(),
    target = new T.Vector3(),
    direction = new T.Vector3();
  const forward = new T.Vector3(),
    keyColor = new T.Color();
  let high = false,
    preset = 0,
    clock = 0,
    falling = 0,
    level = 0,
    darkness = 0;
  const config = stage ? 'last-take-picture' : 'velvet-picture';
  const controls = [];
  const base = () => Math.min(devicePixelRatio, stage ? 1.35 : 1.45);
  try {
    const saved = JSON.parse(localStorage.getItem(config));
    if (saved && Number.isInteger(saved.preset) && names[saved.preset]) preset = saved.preset;
    high = saved?.high === true;
  } catch {}
  let redrawQueued = false;
  const redraw = () => {
    if (!refresh || redrawQueued) return;
    redrawQueued = true;
    requestAnimationFrame(() => {
      redrawQueued = false;
      refresh();
    });
  };
  T.DefaultLoadingManager.onLoad = redraw;
  lightStreet(scene, redraw);
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  if (!sun.target.parent) scene.add(sun.target);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = stage ? 0.029 : 0.051;
  sun.shadow.radius = 2.2;
  const radius = stage ? 19 : 58;
  Object.assign(sun.shadow.camera, {
    left: -radius,
    right: radius,
    top: radius,
    bottom: -radius,
    near: 0.4,
    far: stage ? 150 : 320,
  });
  sun.shadow.camera.updateProjectionMatrix();
  function resolution() {
    renderer.shadowMap.enabled = high || (level < 1 && innerWidth >= 820);
    const px = high ? Math.min(2, devicePixelRatio) : Math.min(base(), [1.45, 1, 0.79, 0.61][level]);
    if (renderer.getPixelRatio() !== px) renderer.setPixelRatio(px);
    const width = high ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== width) {
      sun.shadow.mapSize.set(width, width);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  }
  function sync() {
    for (const [q, w] of controls) {
      q.textContent = 'Graphics · ' + (high ? 'High' : 'Auto');
      q.setAttribute('aria-pressed', String(high));
      w.textContent = 'Weather · ' + names[preset];
    }
    try {
      localStorage.setItem(config, JSON.stringify({ high, preset }));
    } catch {}
    detailMaps(high);
    falling = level = 0;
    resolution();
    redraw();
  }
  for (const selector of stage ? ['#title .panel', '#paused .panel'] : ['#menu', '#pausepanel']) {
    const parent = document.querySelector(selector);
    if (!parent) continue;
    const row = document.createElement('div');
    row.className = 'picture-controls';
    row.innerHTML =
      '<button type="button" data-picture="quality"></button><button type="button" data-picture="weather"></button>';
    const [q, w] = row.children;
    q.onclick = () => {
      high = !high;
      sync();
      q.blur();
    };
    w.onclick = () => {
      preset = (preset + 1) % names.length;
      sync();
      w.blur();
    };
    controls.push([q, w]);
    const before = parent.querySelector('.menufoot');
    parent.insertBefore(row, before);
  }
  const css = document.createElement('style');
  css.textContent = `.picture-controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:13px}
    .picture-controls button{font:600 11px/1.25 system-ui,sans-serif;color:#f6dfc3;border:1px solid #f8dbab55;background:#18120e88;padding:8px 12px;letter-spacing:.03em;cursor:pointer;border-radius:3px;min-width:0}
    .picture-controls button:hover,.picture-controls button[aria-pressed=true]{border-color:#fcbb72;color:#ffcb83}
    .picture-controls button:focus-visible{outline:2px solid #ffc577;outline-offset:3px}
    @media(max-width:520px){.picture-controls{gap:6px}.picture-controls button{font-size:10px;padding:9px}}`;
  document.head.append(css);
  sync();
  addEventListener('resize', resolution);

  function render(dt, location, playing = true) {
    dt = Number.isFinite(dt) ? Math.min(0.12, Math.max(0, dt)) : 0;
    const set = stage ? location : 0,
      inside = stage ? set === 2 : Boolean(location);
    if (!reduced.matches && playing) clock += dt;
    if (!high && level < 3 && dt && !document.hidden) {
      falling = dt > 1 / 24 ? falling + 1 : Math.max(0, falling - 1);
      if (falling >= 9) {
        falling = 0;
        level++;
        resolution();
      }
    }
    const n = preset ? preset - 1 : (clock / 90) % 4;
    const a = weather[Math.floor(n)],
      b = weather[(Math.floor(n) + 1) % 4];
    const blend = T.MathUtils.smoothstep(n % 1, 0, 1);
    const mix = (i) => T.MathUtils.lerp(a[i], b[i], blend);
    const tint = (value, i) => value.setHex(a[i]).lerp(c.setHex(b[i]), blend);
    darkness = T.MathUtils.clamp((3.45 - mix(4)) / 2.78, 0, 1);
    const noir = stage && set === 1;
    const raining = inside ? 0 : Math.max(mix(7), noir && !preset ? 0.72 : 0);
    const damp = inside ? 0 : Math.max(mix(8), noir && !preset ? 0.98 : 0);
    sky.position.copy(camera.position);
    sky.visible = !inside;
    tint(u.zenith.value, 0);
    tint(u.horizon.value, 1);
    tint(u.sunColor.value, 3);
    if (noir && !preset) {
      u.zenith.value.setHex(0x152d48);
      u.horizon.value.setHex(0x614654);
    }
    u.luminosity.value = inside ? 0 : 1 - darkness * 0.95;
    u.lightAxis.value.set(-0.14, 0.18 - darkness * 0.14, -1).normalize();
    u.clock.value = clock;
    u.coverage.value = raining;
    tint(scene.fog.color, 2);
    scene.fog.density = mix(6) * (level === 3 ? 2 : 1);
    tint(keyColor, 3);
    sun.color.copy(keyColor);
    sun.intensity = mix(4);
    hemi.color.setHex(0xbdd8fb);
    hemi.groundColor.setHex(0xa26e50);
    hemi.intensity = mix(5);
    if (stage) {
      const colors = [0xa86e43, 0x213544, 0x113b48, 0x625461, 0x8c6b69];
      scene.fog.color.lerp(c.setHex(colors[set] || colors[0]), inside || noir ? 0.9 : 0.58);
      scene.fog.density = 0.014 + mix(6) * 0.56;
      if (inside) scene.background?.copy(scene.fog.color);
      if (noir || inside) {
        sun.color.setHex(0x78c5ed);
        sun.intensity = 1.25;
        hemi.intensity = 1.13;
      }
    } else if (inside) {
      scene.fog.density = 0.002;
      sun.intensity = 0.9;
      sun.color.setHex(0xffdab5);
      hemi.intensity = 1.46;
    }
    scene.environmentIntensity = stage ? 0.37 : 0.47;
    camera.getWorldDirection(forward);
    // Interior cameras share a compact set. Keep its shadow texels fixed
    // on the floor while the camera pans or cuts to a conversation.
    const room = inside && !stage;
    const span = room ? 18 : radius;
    const lens = sun.shadow.camera;
    if (lens.right !== span) {
      Object.assign(lens, { left: -span, right: span, top: span, bottom: -span });
      lens.updateProjectionMatrix();
      sun.shadow.normalBias = room ? 0.016 : stage ? 0.029 : 0.051;
    }
    target.copy(camera.position).addScaledVector(forward, stage ? 12 : 22);
    target.y = inside && !stage ? camera.position.y : 0;
    direction.set(stage ? -22 : -54, stage ? 34 : 72, stage ? -14 : -55);
    if (room) {
      target.set(0, 102, 0);
      const portrait = camera.userData.focusDistance;
      if (portrait) {
        // Soft off-axis key on the speaker, warm bounce on the opposite cheek.
        direction
          .set(-forward.x - 0.52 * forward.z, 0.52, -forward.z + 0.52 * forward.x)
          .normalize()
          .multiplyScalar(42);
        sun.intensity = 1.72;
        sun.color.setHex(0xffe3c9);
      } else direction.set(-13, 34, -9);
    }
    sun.position.copy(target).add(direction);
    sun.target.position.copy(target);
    rain.visible = !reduced.matches && raining > 0.015;
    rain.position.set(camera.position.x, 0, camera.position.z);
    rain.material.uniforms.time.value = clock;
    rain.material.uniforms.amount.value = raining;
    const uniforms = water.uniforms;
    uniforms.clock.value = clock;
    uniforms.showers.value = rain.visible ? raining : 0;
    uniforms.wetness.value = damp;
    step?.({ darkness, level, high, clock, inside, set, dt, forward });
    if (!inside && damp > 0.22 && (high || level === 0)) {
      water.capture(renderer, scene, camera, clock, high, renderer.getPixelRatio());
    } else uniforms.strength.value = 0;
    if (high) post(scene, camera, !inside);
    else renderer.render(scene, camera);
  }
  return {
    render,
    get high() {
      return high;
    },
    get darkness() {
      return darkness;
    },
  };
}
