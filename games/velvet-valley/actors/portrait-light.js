// These three materials belong to an individual street actor. Geometry and
// textures can stay shared with the stage cast, whose shaders are independent.
export function portraitLight({ meshes }, id) {
  const [, , eyes, hair, , face] = meshes;
  eyes.material.onBeforeCompile = cornea;
  const skin = face.material.onBeforeCompile;
  face.material.onBeforeCompile = (shader) => {
    skin(shader);
    complexion(shader);
  };
  // Tight curls already have a cutout pattern matched to the afro texture.
  if (id !== 'nia') hair.material.onBeforeCompile = hairLight;
}

function cornea(shader) {
  // The packed eye includes a recessed iris. Build the reflection on a
  // virtual convex surface in front of it, carried by the same head bone.
  const axes = 'varying vec3 eyeAxis,eyeUp;\n';
  shader.vertexShader =
    axes +
    shader.vertexShader.replace(
      '#include <skinnormal_vertex>',
      `
    #include <skinnormal_vertex>
    eyeAxis=normalize(normalMatrix*mat3(skinMatrix)*vec3(0.,0.,1.));
    eyeUp=normalize(normalMatrix*mat3(skinMatrix)*vec3(0.,1.,0.));
  `,
    );
  shader.fragmentShader =
    axes +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    // The two eyes occupy opposite corners of the same atlas.
    vec2 centerUV=vMapUv.x<.5?vec2(.291,.291):vec2(.707,.703);
    vec2 irisUV=(vMapUv-centerUV)/.115;
    float pupilDist=length(irisUV);
    float irisRing=smoothstep(.25,.38,pupilDist)*(1.-smoothstep(.74,1.,pupilDist));

    diffuseColor.rgb*=1.+irisRing*(.55-.38*irisUV.y);
    diffuseColor.rgb*=1.-.17*smoothstep(.22,.92,irisUV.y);
    diffuseColor.rgb+=irisRing*vec3(.016,.012,.006)*(1.-irisUV.y);
  `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
    // A wet cornea catches a much tighter image of the key light than the
    // sclera. Its position follows both head rotation and the light direction.
    #if NUM_DIR_LIGHTS > 0
      vec3 halfRay=normalize(normalize(vViewPosition)+directionalLights[0].direction);
      vec2 lightXY=vec2(dot(halfRay,cross(eyeUp,eyeAxis)),dot(halfRay,eyeUp));
      float facing=smoothstep(.46,.87,dot(halfRay,eyeAxis));
      vec2 delta=irisUV-lightXY;
      float radius=clamp(length(fwidth(irisUV))*.6,.12,.35);
      float glint=1.-smoothstep(.025,radius,length(delta));
      float wet=1.-smoothstep(.86,1.16,pupilDist);
      outgoingLight+=min(directionalLights[0].color,vec3(3.))*glint*wet*facing*.94;
    #endif
    #include <opaque_fragment>
  `,
      );
}

function complexion(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    // Rest-space measurements keep the color and highlights fixed to the face.
    vec2 features=vec2(abs(neutral.x),neutral.y-eyeEdge.y);
    float faceMask=smoothstep(-.054,-.011,neutral.z-eyeEdge.z);
    float nose=1.-smoothstep(.001,.021,features.x);
    float cheek=(1.-smoothstep(.006,.042,length(features-vec2(.043,-.031))))*faceMask;
    float bridge=nose*(1.-smoothstep(.012,.052,abs(features.y+.008)))*faceMask;
    float lip=(1.-smoothstep(.001,.012,length(vec2(features.x*.38,features.y+.066))))*faceMask;
    vec2 eyelid=vec2((features.x-eyeEdge.x*.675)*.92,features.y-.003);
    float socket=(1.-smoothstep(.003,.022,length(eyelid)))*faceMask;
    diffuseColor.rgb*=1.-socket*.095;
    diffuseColor.rgb*=1.+vec3(.032,-.028,-.025)*(cheek+.55*bridge);
    // Short, soft variations in pigmentation break up highlights at close range.
    vec2 grainUV=vMapUv*410.;
    float skinDetail=1.-smoothstep(.22,1.18,length(fwidth(grainUV)));
    float fleck=speck(floor(grainUV))-.5;
    diffuseColor.rgb*=1.+skinDetail*fleck*vec3(.063,.080,.070);
  `,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-.088*bridge-.032*cheek-.091*lip+skinDetail*.052*fleck,.39,.76);
  `,
    );
}

function hairLight(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <map_fragment>',
      `
    #include <map_fragment>
    // Long fibers follow the sweep in the cap's UVs. Suppress the highest
    // frequencies as each strand falls below one screen pixel.
    float comb=(vMapUv.x+.043*sin(vMapUv.y*7.2+vMapUv.x*3.1))*400.;
    float visibleFibers=1.-smoothstep(.16,.81,fwidth(comb));
    float fibers=sin(comb*6.283)*.54+sin(comb*2.681)*.46;
    diffuseColor.rgb*=1.+.19*fibers*visibleFibers;
  `,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `
    #include <roughnessmap_fragment>
    roughnessFactor+=.048+visibleFibers*fibers*.06;
  `,
    );
}
