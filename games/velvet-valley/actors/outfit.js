import * as T from 'three';

// Color the individual cut pieces, retaining the baked shadows, seams and folds.
const masks = new WeakMap();
function coatMask(geometry, waist) {
  if (masks.has(geometry)) return;
  const v = geometry.attributes.position;
  const set = Uint16Array.from({ length: v.count }, (_, i) => i);
  function root(i) {
    while (set[i] !== i) {
      set[i] = set[set[i]];
      i = set[i];
    }
    return i;
  }
  const indices = geometry.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    const a = root(indices[i]),
      b = root(indices[i + 1]),
      c = root(indices[i + 2]);
    set[b] = a;
    set[c] = a;
  }
  const extrema = new Map();
  for (let i = 0; i < v.count; i++) {
    const id = root(i),
      y = v.getY(i);
    if (!extrema.has(id)) extrema.set(id, { min: y, max: y });
    const span = extrema.get(id);
    span.min = Math.min(span.min, y);
    span.max = Math.max(span.max, y);
  }
  const region = Float32Array.from({ length: v.count }, (_, i) => {
    const { min, max } = extrema.get(root(i));
    if (min < waist * 0.52 && max > waist * 1.22)
      return T.MathUtils.smoothstep(v.getY(i), waist * 0.94, waist * 1.04);
    return Number(max > waist * 1.13 || min > waist);
  });
  geometry.setAttribute('coatPart', new T.BufferAttribute(region, 1));
  masks.set(geometry, true);
}

export function wardrobe({ meshes, joints }, id) {
  const cloth = meshes[0],
    mat = cloth.material;
  coatMask(cloth.geometry, joints[0][1]);
  const tint = {
    upper: { value: new T.Color() },
    lower: { value: new T.Color() },
    custom: { value: new T.Vector2() },
  };
  const customize = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-wardrobe';
  mat.onBeforeCompile = (shader) => {
    customize(shader);
    Object.assign(shader.uniforms, tint);
    shader.uniforms.waxed = { value: Number(id === 'amir' || id === 'rafi') };
    shader.vertexShader =
      'attribute float coatPart; varying float coat;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncoat=coatPart;');
    shader.fragmentShader =
      'uniform float waxed; uniform vec3 upper,lower; uniform vec2 custom; varying float coat;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        float value=dot(diffuseColor.rgb,vec3(.22,.65,.13));
        float shade=clamp(pow(max(.001,value)*11.,.64),.28,2.55);
        vec3 fabricDye=mix(lower,upper,coat);
        diffuseColor.rgb=mix(diffuseColor.rgb,fabricDye*shade,mix(custom.y,custom.x,coat));
        #include <color_fragment>`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        // A worn leather jacket catches light on ridges and at stitched edges.
        // Only the upper garment changes finish. Denim retains its diffuse nap.
        float edgeWear=clamp(stitches.r+stitches.g,0.,1.);
        float sheen=clamp(.62-.10*shade-.07*edgeWear+.036*fine*ridges,.35,.64);
        roughnessFactor=mix(roughnessFactor,sheen,waxed*coat);`,
        );
  };
  return (profile) => {
    if (profile.jacket) {
      tint.upper.value.set(profile.jacket);
      tint.custom.value.x = 0.87;
    }
    if (profile.pants) {
      tint.lower.value.set(profile.pants);
      tint.custom.value.y = 0.94;
    }
    // Skin and hair stay individually textured. The four developer palette values
    // are relative to the neutral, illuminated midtone of the base character.
    if (profile.skin) {
      const tone = new T.Color(profile.skin);
      meshes[5].material.color.setRGB(tone.r / 0.68, tone.g / 0.42, tone.b / 0.29);
    }
    if (profile.hair) {
      const hair = new T.Color(profile.hair);
      meshes[3].material.color.setRGB(hair.r / 0.039, hair.g / 0.027, hair.b / 0.019);
    }
  };
}
