import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
// Project a reflected perspective view into the district's nearly level roads.
// The texture is always sampled with the matrix from its own capture frame.
export function streetOptics() {
  const uniforms = {
    mirrored: { value: null },
    reflectionMatrix: { value: new THREE.Matrix4() },
    strength: { value: 0 },
    wetness: { value: 1 },
    showers: { value: 0 },
    clock: { value: 0 },
  };
  let target,
    wetMeshes,
    last = -1,
    captured = false;
  const reflected = new THREE.PerspectiveCamera();
  const forward = new THREE.Vector3();
  function capture(renderer, scene, camera, elapsed, high, ratio) {
    if ((!high && (ratio < 0.77 || camera.aspect < 1 || elapsed < 0.25)) || camera.position.y < 0.1) {
      uniforms.strength.value = 0;
      return;
    }
    if (!target) {
      target = new THREE.WebGLRenderTarget(2, 2);
      target.texture.name = 'Street reflection';
    }
    const w = high ? 640 : 360;
    const h = Math.round(w / Math.max(0.8, camera.aspect));
    uniforms.strength.value = high ? 0.87 : 0.65;
    if (captured && !high && elapsed - last < 0.115 && w === target.width && h === target.height) return;
    target.setSize(w, h);
    reflected.copy(camera, false);
    camera.getWorldDirection(forward);
    reflected.position.y = 0.04 - camera.position.y;
    forward.y = -forward.y;
    reflected.up.set(0, -1, 0);
    reflected.lookAt(forward.add(reflected.position));
    reflected.updateMatrixWorld();
    uniforms.reflectionMatrix.value.multiplyMatrices(reflected.projectionMatrix, reflected.matrixWorldInverse);
    const prior = renderer.getRenderTarget();
    wetMeshes = [];
    scene.traverse((o) => {
      if (o.material?.userData?.reflecting || o.userData?.omitInReflection) wetMeshes.push(o);
    });
    const visible = wetMeshes.map((o) => o.visible);
    const auto = renderer.shadowMap.autoUpdate;
    try {
      wetMeshes.forEach((o) => (o.visible = false));
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, reflected);
    } finally {
      renderer.setRenderTarget(prior);
      renderer.shadowMap.autoUpdate = auto;
      wetMeshes.forEach((o, i) => (o.visible = visible[i]));
    }
    uniforms.mirrored.value = target.texture;
    last = elapsed;
    captured = true;
  }
  return { uniforms, capture };
}

// High mode uses the current frame's HDR color and depth. Reconstruct view
// position, integrate single-scattering haze and gather nearby diffuse bounce.
export function cinematicPass(renderer) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const buffer = new THREE.WebGLRenderTarget(1, 1, {
    type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  const size = new THREE.Vector2();
  const uniforms = {
    frame: { value: buffer.texture },
    depthMap: { value: buffer.depthTexture },
    inverseProj: { value: new THREE.Matrix4() },
    viewWorld: { value: new THREE.Matrix4() },
    mist: { value: 0 },
    fogTint: { value: new THREE.Color() },
    street: { value: 0 },
  };
  const quad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D frame,depthMap;
      uniform mat4 inverseProj,viewWorld;
      uniform vec3 fogTint;
      uniform float mist,street;
      vec3 positionAt(vec2 uv) {
        float depth=texture2D(depthMap,uv).x;
        vec4 p=inverseProj*vec4(uv*2.-1.,depth*2.-1.,1.);
        return p.xyz/p.w;
      }
      void main(){
        vec3 p=positionAt(vUv);
        vec3 col=texture2D(frame,vUv).rgb;
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        float dist=length(p);
        float ao=0.;
        vec3 indirect=vec3(0.), glow=vec3(0.);
        vec2 d=vec2(.92388,.38268);
        float radius=clamp(.46/max(.25,-p.z),.006,.08);
        for(int i=0;i<12;i++){
          d=mat2(-.737,.676,-.676,-.737)*d;
          vec2 tap=clamp(vUv+d*radius*(.08+.076*float(i)),.001,.999);
          vec3 delta=positionAt(tap)-p;
          vec3 sampleColor=texture2D(frame,tap).rgb;
          float len=length(delta);
          float hemi=max(0.,dot(n,delta)/(len+.0001)-.09);
          float contact=hemi*(1.-smoothstep(.08,.85,len));
          ao+=contact;
          indirect+=contact*min(vec3(2.),sampleColor);
          glow+=clamp(sampleColor-.86,0.,2.);
        }
        col*=1.-clamp(ao*.13,0.,.42);
        col+=indirect*.105*sqrt(max(vec3(.01),col))+glow*.007;
        if(street>.5) {
          vec3 origin=viewWorld[3].xyz;
          vec3 ray=mat3(viewWorld)*normalize(p);
          float travel=min(58.,dist);
          float opticalDepth=0.;
          vec3 scatter=vec3(0.);
          for(int i=0;i<10;i++){
            vec3 q=origin+ray*travel*(float(i)+.5)/10.;
            float density=exp(-max(q.y,0.)*.34)*(.86+.14*sin(q.x*.8+q.z*.3));
            opticalDepth+=density;
            // Forward scattering through low haze, varying with altitude.
            float phase=pow(max(dot(ray,normalize(vec3(-.19,.18,-1.))),0.),9.);
            scatter+=vec3(1.,.64,.32)*phase*density*.3;
          }
          float densityStep=travel*mist*.037;
          col=mix(col,fogTint*1.28,1.-exp(-densityStep*opticalDepth))+scatter*densityStep;
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  return (scene, camera, street) => {
    camera.updateMatrixWorld();
    renderer.getDrawingBufferSize(size);
    const scale = Math.min(1, 2304 / Math.max(size.x, size.y));
    buffer.setSize(Math.floor(size.x * scale), Math.floor(size.y * scale));
    uniforms.inverseProj.value.copy(camera.projectionMatrixInverse);
    uniforms.viewWorld.value.copy(camera.matrixWorld);
    uniforms.street.value = street ? 1 : 0;
    if (street) {
      uniforms.fogTint.value.copy(scene.fog.color);
      uniforms.mist.value = scene.fog.density;
    }
    renderer.setRenderTarget(buffer);
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    quad.render(renderer);
  };
}
