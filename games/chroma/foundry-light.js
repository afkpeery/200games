import * as T from './three.js';
import { texture } from './foundry-textures.js';

function map(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'));
  return texture(canvas);
}

export function flareMaterial() {
  const glow = map(128, 128, (ctx) => {
    const falloff = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, a] of [
      [0, 1],
      [0.1, 0.62],
      [0.29, 0.275],
      [0.56, 0.097],
      [1, 0],
    ])
      falloff.addColorStop(stop, 'rgba(255,255,255,' + a + ')');
    ctx.fillStyle = falloff;
    ctx.fillRect(0, 0, 128, 128);
  });
  return new T.MeshBasicMaterial({
    map: glow,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    side: T.FrontSide,
  });
}

export function hazeMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.BackSide,
    vertexShader: `
      varying vec3 tint, normalView, sight;
      varying float t;
      void main() {
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        sight=-p.xyz;
        normalView=normalMatrix*mat3(instanceMatrix)*vec3(normal.x,0.,normal.z);
        tint=instanceColor; t=uv.y;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 tint, normalView, sight;
      varying float t;
      void main(){
        float soft=abs(dot(normalize(normalView),normalize(sight)));
        gl_FragColor=vec4(tint,soft*smoothstep(.0,.37,t)*(.054+.21*t*t*t));
        #include <colorspace_fragment>
      }`,
  });
}

function reflectionMap() {
  // An elevation of each end wall, including its practical light sources.
  // The wet-floor shader projects this from each player's own eye point.
  return map(1024, 512, (ctx) => {
    ctx.fillStyle = '#020b12';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.scale(1024 / 24, 512 / 12);
    ctx.translate(12, 12);
    for (const side of [-1, 1]) {
      const warm = side < 0;
      const color = warm ? '#ffab56' : '#6aeaff';
      const bar = (x, y, w, h, blur, tint = color) => {
        ctx.shadowColor = tint;
        ctx.shadowBlur = blur;
        ctx.fillStyle = tint;
        ctx.fillRect(x - w / 2, -y - h / 2, w, h);
      };
      bar(side * 6.32, 8.65, 2.4, 1.46, 71);
      bar(side * 6.32, 8.65, 1.99, 0.62, 31, '#fff9d5');
      bar(side * 7.7, 4.74, 1.27, 0.535, 36);
      bar(side * 5.25, 2.64, 1.44, 0.26, 33);
      bar(side * 10.28, 2.12, 1.37, 0.267, 33);
      for (let i = 0; i < 4; i++) bar(side * (4.27 + 0.39 * i), 3.85, 0.22, 0.34, 8, '#34778a');
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#766852';
    ctx.font = '900 1.86px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FOUNDRY', 0, -5.38, 7.4);
    ctx.fillStyle = '#db9159';
    ctx.fillRect(-3.81, -5.14, 7.62, 0.041);
  });
}

export function floorMaterial({ ground, gritMap }) {
  const material = new T.MeshPhongMaterial({ map: ground, specular: 0x121a1c, shininess: 28 });
  const reflections = reflectionMap();
  reflections.anisotropy = 1;
  const gloss = { value: 1 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      aggregate: { value: gritMap },
      reflections: { value: reflections },
      gloss,
    });
    shader.vertexShader =
      'varying vec3 yard;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `
       #include <worldpos_vertex>
       yard=(modelMatrix*vec4(transformed,1.)).xyz;
    `,
      );
    shader.fragmentShader =
      'varying vec3 yard;uniform sampler2D aggregate, reflections;uniform float gloss;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      if(gloss>.01) {
        vec2 xz=yard.xz;
        vec3 eye=yard-cameraPosition;
        vec3 ray=vec3(eye.x,-eye.y,eye.z);
        vec2 t=(sign(ray.xz)*vec2(12.,11.)-xz)/(ray.xz+vec2(.00001));
        if(abs(ray.x)<.0001)t.x=1.e4;
        if(abs(ray.z)<.0001)t.y=1.e4;
        vec3 hit=yard+ray*min(t.x,t.y);
        float face=t.x<t.y?hit.z*sign(eye.x):-hit.x*sign(eye.z);
        vec2 uv=vec2(.5+face/24.,(hit.y+.1)/12.);
        float edge=1.-smoothstep(10.2,11.,abs(face));
        float grain=texture2D(aggregate,xz*.235).r;
        float chip=texture2D(aggregate,xz*.711).r;
        float soak=texture2D(aggregate,xz*vec2(.072,.129)).r;
        float wet=smoothstep(.325,.49,soak+grain*.159);
        vec2 ripple=vec2(grain-.5,chip-.5);
        uv+=ripple*mix(vec2(.018,.044),vec2(.061,.194),wet);
        vec3 reflection=textureLod(reflections,uv,2.3+wet*.76).rgb*edge;
        float fresnel=1.-max(0.,normalize(ray).y);
        float glint=(.209+.84*fresnel)*(1.-.63*wet);
        outgoingLight*=.72+.24*wet+.194*grain;
        outgoingLight+=reflection*glint*(.45+chip)*gloss;
      }
      #include <opaque_fragment>
    `,
      );
  };
  return { material, gloss };
}

export function skyLighting(scene, gritMap) {
  scene.background = new T.Color(0x19334b);
  scene.fog = new T.FogExp2(0x23475a, 0.026);
  const sky = new T.Mesh(
    new T.SphereGeometry(95, 28, 16),
    new T.ShaderMaterial({
      uniforms: { clouds: { value: gritMap } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        vec3 p=mat3(viewMatrix)*position;
        gl_Position=projectionMatrix*vec4(p,1.);
        gl_Position.z=gl_Position.w*.999999;
      }`,
      fragmentShader: `
      varying vec3 ray;uniform sampler2D clouds;
      void main(){
        vec3 d=normalize(ray);
        float h=max(.0,d.y);
        vec2 p=d.xz/(.18+h);
        float a=textureLod(clouds,p*.165,1.09).r;
        float b=textureLod(clouds,p*.418,1.1).r;
        vec3 c=mix(vec3(.051,.128,.172),vec3(.003,.009,.031),smoothstep(.02,.67,h));
        float n=smoothstep(.28,.678,.84*a+.16*b);
        c*=.75+.49*n;
        float dist=distance(d,normalize(vec3(.224,.537,-1.)));
        c+=vec3(.122,.248,.348)*exp(-dist*7.4)*(.53+.47*n);
        float maria=textureLod(clouds,p*5.,1.93).r;
        c+=vec3(.146,.287,.35)*exp(-dist*17.)+vec3(.62,.74,.836)*(1.-smoothstep(.032,.034,dist))*(.29+.44*a+.345*maria);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 8;
  scene.add(sky);
  const hemi = new T.HemisphereLight(0xb0dcff, 0x84919a, 1.66);
  const key = new T.DirectionalLight(0xadd3ec, 1.74);
  key.position.set(-11.8, 24, 7.7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -17.9, right: 17.9, top: 17.9, bottom: -17.9, near: 1, far: 55 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00027;
  key.shadow.normalBias = 0.026;
  scene.add(hemi, key);
  const accents = [];
  for (const side of [-1, 1]) {
    const amber = new T.PointLight(0xff9031, 66, 13, 1.86);
    amber.position.set(side * 7.37, 4.42, side * 5.24);
    scene.add(amber);
    accents.push(amber);
  }
  return { accents, key };
}
