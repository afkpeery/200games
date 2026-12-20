import * as T from './three.js';

const { sin, cos, PI, abs, sign } = Math;
const up = new T.Vector3(0, 1, 0);
const zAxis = new T.Euler(PI / 2, 0, 0);
const black = 0x0a1016,
  rubber = 0x202732,
  cloth = 0x343f50;
const seam = 0x495368,
  plate = 0x28323e,
  ridge = 0x536071,
  steel = 0x93a5b4,
  white = 0xe0edeb;
const metallic = [0.39, 0.54, 0],
  matte = [0.84, 0, 0],
  polished = [0.24, 0.45, 0.04];
const stripe = [0.52, 0.03, 0.22],
  glass = [0.17, 0.37, 0.68];

// Rigid skinning lets separate pads, seams, fasteners and moving joints
// share a single indexed draw. All coordinates start in their joint's frame.
function tailor() {
  const points = [],
    colors = [],
    finish = [],
    index = [],
    joints = [],
    weights = [],
    bones = [];
  const p = new T.Vector3(),
    q = new T.Quaternion(),
    c = new T.Color();
  let joint;
  function bone(name) {
    const b = new T.Bone();
    b.name = name;
    joint = bones.push(b) - 1;
    return b;
  }
  function vertex(x, y, z, shade, surface) {
    c.set(shade);
    points.push(x, y, z);
    colors.push(c.r, c.g, c.b);
    finish.push(...surface);
    joints.push(joint, 0, 0, 0);
    weights.push(1, 0, 0, 0);
  }
  // Each ring describes height, two radii, an optional fore/aft bias
  // and optionally the colour to blend into the next panel.
  function shell(at, shade, rings, n = 12, squash = 1, surface = matte, rotate, arc) {
    if (rotate?.isEuler) q.setFromEuler(rotate);
    else if (rotate) q.copy(rotate);
    else q.identity();
    const base = points.length / 3;
    const stride = arc ? n + 1 : n;
    for (const [h, rx, rz, bias = 0, dye = shade] of rings) {
      for (let i = 0; i < stride; i++) {
        const angle = arc ? arc * ((2 * i) / n - 1) : (PI * 2 * i) / n;
        const x = sin(angle),
          z = cos(angle);
        p.set(rx * sign(x) * abs(x) ** squash, h, rz * sign(z) * abs(z) ** squash + bias).applyQuaternion(q);
        // Sweep the visor corners back toward the temples and scallop
        // the lower rim of the lens over the nose bridge.
        if (arc && !rotate) {
          p.y += 0.013 * x * x;
          if (h < 0) p.y += 0.021 * Math.max(0, 1 - abs(x) * 4) * Math.min(1, -h * 26);
        }
        vertex(p.x + at[0], p.y + at[1], p.z + at[2], dye, surface);
      }
    }
    for (let row = 1; row < rings.length; row++) {
      const next = base + row * stride;
      for (let i = 0; i < n; i++) {
        const a = next + i,
          b = next + ((i + 1) % stride);
        index.push(a - stride, b - stride, a, a, b - stride, b);
      }
    }
    if (arc) return;
    const top = base + (rings.length - 1) * n;
    for (let i = 1; i < n - 1; i++) {
      index.push(base, base + i + 1, base + i, top, top + i, top + i + 1);
    }
  }
  function panel(at, shade, w, h, d, rotate, surface = matte) {
    const b = Math.min(w, h, d) * 0.22;
    shell(
      at,
      shade,
      [
        [-h / 2, w / 2 - b, d / 2 - b],
        [-h / 2 + b, w / 2, d / 2],
        [h / 2 - b, w / 2, d / 2],
        [h / 2, w / 2 - b, d / 2 - b],
      ],
      8,
      0.35,
      surface,
      rotate,
    );
  }
  function rod(from, to, radius, shade, surface = metallic, n = 10) {
    const axis = new T.Vector3().fromArray(to).sub(new T.Vector3().fromArray(from));
    const length = axis.length();
    shell(
      from,
      shade,
      [
        [0, radius, radius],
        [length, radius, radius],
      ],
      n,
      1,
      surface,
      new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
    );
  }
  function build() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setAttribute('finish', new T.Float32BufferAttribute(finish, 3));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const material = new T.MeshStandardMaterial({ vertexColors: true });
    material.onBeforeCompile = (shader) => {
      const varying = 'varying vec3 gear, restPoint;\n';
      shader.vertexShader =
        'attribute vec3 finish;\n' +
        varying +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ngear = finish; restPoint = position;',
        );
      shader.fragmentShader =
        varying +
        shader.fragmentShader
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gear.r;')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gear.g;')
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gear.b * diffuseColor.rgb;')
          .replace(
            '#include <opaque_fragment>',
            `
          // Moving amber and cool strip reflections on the mirrored lens.
          // The wraparound surface turns the reflections toward the edges.
          vec3 ray = reflect(-normalize(vViewPosition),normal);
          float band = dot(ray,vec3(.14,.92,-.25));
          float lamp = 1.-smoothstep(.02,.085,abs(band-.29));
          float edge = 1.-smoothstep(.012,.069,abs(ray.x+.54*ray.z+.17));
          float light = lamp * (.48+.52*cos(ray.x*20.));
          float polished = 1.-smoothstep(.19,.75,roughnessFactor);
          outgoingLight += polished * (vec3(.87,.73,.51)*light + vec3(.41,.74,.92)*edge) * .31;
          if (gear.b > .6) {
            float horizon = smoothstep(-.46,.14,ray.y);
            float rim = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            outgoingLight *= .35 + .61*horizon;
            outgoingLight += vec3(1.,.83,.52)*light + vec3(.42,.72,1.)*(edge + rim*.56);
            outgoingLight += vec3(.07,.18,.28)*smoothstep(.08,.95,ray.y);
          } else {
            // Knit and diagonal seams in joint space stay glued to the jersey.
            vec2 weave = vec2(restPoint.x + restPoint.z*.73,restPoint.y)*101.;
            float vis = 1.-smoothstep(.26,.72,length(fwidth(weave)));
            float twill = sin(6.283*(weave.x+weave.y))*cos(6.283*(weave.x-weave.y));
            outgoingLight *= 1. + twill*vis*.24*(1.-polished);
          }
          #include <opaque_fragment>
        `,
          );
    };
    const mesh = new T.SkinnedMesh(geo, material);
    mesh.name = 'CHROMA / field kit';
    mesh.add(...bones);
    mesh.bind(new T.Skeleton(bones));
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.93, 0.08), 1.32);
    return mesh;
  }
  return { bone, shell, panel, rod, build };
}

const rot = (x = 0, y = 0, z = 0) => new T.Euler(x, y, z);
const origin = [0, 0, 0];

// prettier-ignore
function mask({ bone, shell, panel, rod }, team, edge) {
  const head = bone('Vented shell');
  shell(origin, black, [
    [-.159,.086,.085,.018], [-.105,.123,.12,.007], [.034,.142,.153],
    [.115,.124,.14,-.01], [.149,.086,.096,-.02],
  ],16);
  // Matte high-cut helmet with a raised crown, temples and a visor lip.
  shell(origin, plate, [
    [.053,.147,.159,-.018], [.087,.154,.167,-.018,ridge],
    [.105,.151,.163,-.018,plate], [.154,.121,.132,-.019],
    [.18,.072,.082,-.02,cloth], [.186,.024,.036,-.02],
  ],16,.89);
  shell(origin, team, [[.065,.151,.165,-.019],[.082,.157,.169,-.019]],16,.88,stripe);
  panel([0,.086,.126],black,.256,.023,.114,rot(-.095));
  panel([0,.096,.147],ridge,.213,.01,.063,rot(-.095),metallic);
  panel([0,.122,.131],black,.085,.034,.028,rot(.42));
  for(let i=-1;i<=1;i++)panel([.018*i,.124,.145],team,.011,.023,.008,rot(.42,0,-.35),stripe);

  // Wraparound mirrored lens. Nested curves give a dark gasket, a sky
  // reflection, a narrow horizon highlight and a tinted lower edge.
  const lens = (shade, rings, surface) => shell(origin,shade,rings,24,1,surface,null,1.52);
  lens(black,[[-.058,.138,.152,.033],[-.034,.158,.171,.028],[.048,.16,.174,.025],[.074,.149,.157,.023]],matte);
  const tint = new T.Color(team);
  const horizon=tint.clone().lerp(new T.Color(0xfff6d5),.12);
  const low=tint.clone().multiplyScalar(.065);
  lens(team,[
    [-.04,.145,.157,.04,low],[-.031,.158,.17,.036,team],
    [-.022,.162,.175,.034,horizon],[-.014,.163,.177,.033,team],
    [.003,.163,.177,.033,team],[.041,.163,.176,.032,edge],[.056,.155,.17,.03,low],
  ],glass);
  // Faceted jaw guard with a central rib and slotted cheek vents.
  shell(origin,rubber,[
    [-.164,.065,.094,.072,black],[-.152,.095,.127,.063,ridge],
    [-.112,.125,.148,.053,plate],[-.071,.14,.154,.043],
    [-.047,.142,.145,.036,black],
  ],12,.79);
  panel([0,-.096,.2],black,.044,.115,.022,rot(.08));
  panel([0,-.079,.213],ridge,.013,.079,.012,rot(.08),metallic);
  panel([0,-.043,.209],rubber,.05,.028,.019,rot(.12));
  for(let i=0;i<3;i++)panel([(i-1)*.013,-.043,.22],team,.008,.019,.005,rot(0,0,-.34),stripe);
  panel([0,-.146,.194],team,.045,.012,.014,null,stripe);
  for (const s of [-1,1]) {
    for(let i=0;i<4;i++){
      panel([s*(.038+i*.022),-.1+i*.004,.204-i*.011],black,.012,.067-i*.004,.019,rot(.05,s*.42,-s*.34));
    }
    rod([s*.029,-.046,.207],[s*.095,-.060,.174],.006,seam);
    rod([s*.106,-.062,.164],[s*.159,-.037,.091],.012,plate);
    rod([s*.139,.097,.044],[s*.032,.153,.085],.018,rubber);
    rod([s*.089,.137,.089],[s*.039,.154,.086],.006,team,stripe);
    rod([s*.142,.121,.018],[s*.14,.122,-.035],.008,black);
    rod([s*.13,-.058,.111],[s*.049,-.051,.2],.009,team,stripe);
    rod([s*.119,-.064,.143],[s*.089,-.135,.163],.008,ridge);
    panel([s*.145,.002,-.023],black,.047,.156,.139,rot(.16));
    panel([s*.168,.003,-.024],cloth,.019,.126,.117,rot(.16));
    panel([s*.18,.022,-.016],team,.009,.032,.098,rot(.16),stripe);
    for(let i=0;i<3;i++)panel([s*.179,-.012-i*.012,-.027],black,.009,.006,.061,rot(.16));
    panel([s*.048,.184,-.019],black,.032,.012,.103,rot(0,-s*.1,-s*.17));
    rod([s*.047,.182,.031],[s*.048,.162,.089],.011,team,stripe);
    rod([s*.047,.182,.031],[s*.047,.187,-.07],.011,team,stripe);
  }
  return head;
}

// prettier-ignore
function vest({ bone, shell, panel, rod }, team, edge) {
  const torso = bone('Jersey and harness');
  shell(origin,cloth,[
    [-.07,.174,.113], [.026,.197,.135], [.092,.182,.12], [.138,.173,.112],
    [.18,.184,.117], [.26,.19,.13,0,edge], [.4,.233,.138,0,team],
    [.494,.257,.127,0,edge], [.548,.237,.114,0,team], [.574,.113,.093,0,cloth],
  ],16,.86);
  shell(origin,rubber,[[.54,.11,.093],[.575,.116,.096],[.625,.09,.088],[.704,.09,.086]],12);
  shell(origin,black,[[.56,.123,.112],[.573,.137,.118],[.608,.128,.119],[.626,.104,.104]],12);
  shell(origin,team,[[.583,.137,.121],[.592,.135,.122]],12,1,stripe);
  for(let i=0;i<3;i++)panel([(i-1)*.017,.605,.118],white,.011,.022,.011,rot(0,0,-.36));
  shell(origin,black,[[.024,.201,.143],[.092,.198,.14]],12,.76);
  panel([0,.06,.146],ridge,.109,.058,.027,null,metallic);
  panel([0,.06,.16],black,.071,.029,.016);
  panel([0,.06,.169],edge,.033,.013,.006,null,stripe);
  shell(origin,plate,[
    [.122,.17,.129],[.165,.193,.15],[.34,.215,.156],[.44,.217,.148],[.499,.177,.126],
  ],12,.72);
  // Segmented padding, abrasion strips, shoulder straps and buckles.
  for(let i=0;i<3;i++)panel([0,.17+.048*i,.153],i===2?cloth:rubber,.259,.043,.032);
  panel([0,.382,.145],black,.324,.177,.047);
  panel([0,.387,.162],cloth,.299,.152,.028);
  panel([0,.319,.177],edge,.266,.013,.012,null,stripe);
  for(const s of [-1,1]){
    panel([s*.143,.483,.106],black,.064,.214,.062,rot(-.65,0,-s*.21));
    panel([s*.136,.469,.139],seam,.047,.112,.037,rot(-.47,0,-s*.21));
    panel([s*.138,.448,.163],steel,.068,.038,.017,rot(-.28,0,-s*.21),metallic);
    panel([s*.138,.448,.176],black,.047,.018,.008,rot(-.28,0,-s*.21));
    panel([s*.166,.237,.12],rubber,.066,.189,.052,rot(0,s*.5,-s*.14));
    panel([s*.171,.27,.147],ridge,.068,.046,.025,rot(0,s*.5,-s*.14));
    panel([s*.189,.086,.03],black,.066,.091,.138);
    // Belt-mounted paint pods.
    for(let i=0;i<2;i++){
      const x=s*(.052+i*.086), z=-.173+i*.015;
      rod([x,.043,z],[x,.275,z],.045,black);
      rod([x,.234,z],[x,.266,z],.048,team,stripe);
      rod([x,.078,z],[x,.177,z],.048,cloth,matte);
    }
    panel([s*.12,.468,-.137],black,.056,.225,.055,rot(.55,0,s*.12));
    panel([s*.121,.421,-.17],cloth,.054,.127,.017,rot(.1,0,s*.12));
  }
  // Jersey numbers 01 and 02 distinguish both teams even without hue.
  panel([0,.382,-.164],rubber,.209,.189,.02);
  panel([.046,.38,-.179],team,.073,.144,.012,rot(0,0,-.13),stripe);
  panel([.046,.38,-.188],black,.033,.103,.008,rot(0,0,-.13));
  if (team.r > team.g) {
    for(let i=-1;i<=1;i++)panel([-.046+i*.008,.38+i*.062,-.179],team,.074,.021,.012,null,stripe);
    for(let s of [-1,1])panel([-.046-s*.023,.38+s*.03,-.179],team,.021,.062,.012,rot(0,0,-.13),stripe);
  } else {
    panel([-.048,.38,-.179],team,.029,.144,.012,rot(0,0,-.13),stripe);
    panel([-.023,.436,-.179],team,.042,.024,.012,rot(0,0,.25),stripe);
  }
  // Three slashes repeat on the marker and sleeve.
  for(let i=-1;i<=1;i++)panel([i*.048,.391,.181],team,.033,.088,.011,rot(0,0,-.39),stripe);
  return torso;
}

// prettier-ignore
function marker({ bone, shell, panel, rod }, team, edge) {
  const gun = bone('Marker');
  // Carbon bottle rests against the shoulder. Forward air regulator
  // doubles as a grip under the long, ported barrel.
  shell(origin,black,[
    [.015,.042,.04,.043], [.042,.072,.069,.043],[.133,.073,.068,.043,rubber],
    [.184,.058,.055,.04],[.205,.028,.027,.04],
  ],14,1,matte,zAxis);
  rod([0,-.043,.068],[0,-.043,.103],.074,edge,stripe,14);
  rod([0,-.04,.19],[0,-.04,.291],.025,steel);
  shell(origin,plate,[
    [.208,.032,.03], [.242,.046,.044], [.427,.042,.047], [.503,.032,.029],
  ],12,.63,metallic,zAxis);
  panel([0,.039,.358],team,.079,.022,.229,rot(.04),stripe);
  panel([0,-.09,.295],black,.055,.153,.066,rot(.17));
  panel([0,-.068,.453],plate,.053,.141,.061,rot(-.04));
  rod([0,0,.487],[0,0,.859],.021,black,polished,14);
  rod([0,0,.505],[0,0,.637],.028,team,stripe,14);
  for(const z of [.527,.546,.565,.628,.803,.852])rod([0,0,z],[0,0,z+.009],.029,rubber);
  rod([0,0,.848],[0,0,.879],.026,steel);
  rod([0,0,.865],[0,0,.882],.022,black);
  rod([0,0,.874],[0,0,.883],.013,0x020304,matte);
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++)panel([s*.045,.004,.31+i*.022],team,.006,.042,.014,rot(-.32),stripe);
    for(let i=0;i<5;i++)rod([s*.017,.007,.718+i*.018],[s*.022,.009,.718+i*.018],.005,ridge,metallic,6);
  }
  // Side-feed loader leaves the shooter's line of sight open.
  rod([0,.032,.391],[-.065,.127,.391],.027,plate);
  rod([-.052,.092,.391],[-.069,.121,.391],.032,team,stripe);
  const loader=[-.095,.158,.388];
  shell(loader,rubber,[
    [-.149,.04,.045],[-.118,.078,.066],[-.05,.088,.071],
    [.072,.083,.063],[.138,.053,.038,.009],[.151,.023,.021,.008],
  ],12,.78,matte,zAxis);
  shell(loader,team,[
    [-.125,.076,.062],[-.096,.084,.073],[-.046,.091,.074],
    [.042,.087,.07],[.113,.074,.052,.007],[.142,.052,.031,.009],
  ],12,.8,stripe,rot(PI/2,PI,0),1.24);
  panel([-.095,.226,.379],ridge,.105,.021,.181,rot(.04));
  panel([-.095,.232,.377],black,.085,.018,.151,rot(.04));
  for(const s of [-1,1]){
    panel([-.095+s*.087,.158,.367],plate,.019,.042,.119,rot(-.08));
  }
  // Padded gloves fixed to the two grips. Arm IK terminates at each cuff.
  for(const s of [-1,1]){
    const z=s<0?.294:.46, x=s*.027;
    panel([x,-.089,z],black,.089,.114,.11,rot(.04,0,-s*.16));
    panel([s*.069,-.082,z],cloth,.02,.079,.086,rot(.04,0,-s*.16));
    panel([s*.079,-.101,z],team,.011,.014,.061,null,stripe);
    for(let i=0;i<4;i++)panel([s*.009,-.054-i*.022,z+.047],rubber,.073,.019,.023);
  }
  return gun;
}

// prettier-ignore
function limbs({ bone, shell, panel, rod }, team, edge, side) {
  const sleeve = bone('Padded jersey');
  shell(origin,team,[
    [-.033,.06,.07,0,rubber], [.026,.079,.082,0,cloth], [.092,.094,.092,0,edge],
    [.173,.101,.103], [.234,.109,.113], [.302,.102,.109], [.359,.071,.074], [.381,.03,.036],
  ],12,.91);
  shell(origin,black,[[.099,.096,.096],[.13,.099,.099]],12,.91);
  shell(origin,white,[[.139,.101,.102],[.15,.103,.104]],12,.91);
  panel([side*.092,.273,0],plate,.049,.148,.174,rot(0,0,side*.12));
  for(let i=0;i<3;i++)panel([side*(.112+i*.003),.296-i*.028,.002],team,.014,.018,.124,rot(-.26),stripe);

  const arm = bone('Elbow guard');
  shell(origin,cloth,[
    [-.064,.037,.048],[-.023,.074,.076],[.032,.084,.085],[.123,.075,.076],
    [.212,.054,.06],[.293,.046,.052],
  ],10);
  shell(origin,plate,[[.034,.09,.088],[.084,.088,.084],[.169,.07,.076]],10,.74);
  panel([side*.068,.073,0],rubber,.045,.197,.125,rot(0,0,side*.073));
  shell(origin,team,[[.157,.074,.077],[.191,.067,.069]],10,1,stripe);
  shell(origin,black,[[.217,.062,.066],[.286,.062,.065]],10);
  shell(origin,edge,[[.244,.064,.068],[.254,.064,.067]],10,1,stripe);

  const thigh = bone('Ripstop pants');
  shell(origin,cloth,[
    [-.045,.069,.081], [.028,.093,.104], [.063,.099,.099], [.082,.094,.101],
    [.13,.105,.116], [.256,.117,.126], [.358,.117,.122], [.428,.098,.103], [.471,.068,.076],
  ],12,.84);
  panel([side*.092,.236,.047],team,.034,.271,.08,rot(-.16,0,-side*.094),stripe);
  panel([side*.113,.25,-.033],rubber,.042,.213,.103,rot(.05,0,-side*.071));
  panel([side*.128,.307,-.033],seam,.032,.048,.118,rot(.05,0,-side*.071));
  shell(origin,rubber,[[.083,.101,.106],[.12,.106,.116]],12,.82);
  shell(origin,edge,[[.111,.108,.115],[.122,.108,.117]],12,.82,stripe);

  const shin = bone('Knee protection');
  shell(origin,cloth,[
    [.004,.052,.055],[.094,.065,.064],[.131,.067,.069],
    [.16,.073,.08,-.006],[.232,.084,.096,-.01],[.273,.076,.087,-.006],
    [.31,.081,.085],[.381,.091,.089],[.425,.073,.078],
  ],12);
  shell(origin,black,[[.037,.065,.063],[.102,.073,.075]],12);
  shell(origin,team,[[.097,.075,.078],[.119,.075,.077]],12,1,stripe);
  shell(origin,rubber,[[.259,.085,.098],[.293,.087,.096]],12);
  panel([0,.373,.076],black,.164,.206,.093,rot(.12));
  panel([0,.383,.111],ridge,.147,.171,.066,rot(.12),metallic);
  panel([0,.384,.13],plate,.141,.15,.059,rot(.12));
  panel([0,.417,.16],team,.098,.016,.01,rot(.12),stripe);
  for(let i=0;i<3;i++)panel([0,.378-i*.019,.158-i*.003],black,.088-i*.009,.008,.009,rot(.12));

  const foot = bone('Turf shoe');
  shell(origin,black,[
    [0,.065,.139,.05],[.015,.079,.154,.05],[.036,.078,.156,.054],
    [.048,.075,.15,.054,steel],[.056,.075,.148,.053,rubber],
    [.08,.073,.135,.042],[.128,.067,.099,.012],[.166,.063,.074],
  ],12,.76);
  for(let i=0;i<4;i++)panel([0,.083+i*.013,.128-i*.022],seam,.101,.012,.017,rot(.48));
  for(const s of [-1,1])rod([s*.074,.063,-.028],[s*.07,.083,.083],.009,team,stripe);
  return { side, sleeve, arm, thigh, shin, foot };
}

export function makeKit(color) {
  const parts = tailor();
  const team = new T.Color(color);
  // Counter the desaturating shoulder of the arena's ACES curve.
  if (team.r > team.g) team.g *= 0.68;
  else team.r *= 0.82;
  team.b *= 0.64;
  const edge = team.clone().multiplyScalar(0.49);
  const torso = vest(parts, team, edge);
  const head = mask(parts, team, edge);
  const gun = marker(parts, team, edge);
  const pair = [-1, 1].map((side) => limbs(parts, team, edge, side));
  return { torso, head, gun, pair, mesh: parts.build() };
}
