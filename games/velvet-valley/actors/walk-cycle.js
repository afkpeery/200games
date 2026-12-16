// CMU Graphics Lab 02_01, frames 135–266 at 120 Hz. Forward kinematics from
// 02.asf, resampled to 32 poses. See THIRD-PARTY-NOTICES.txt for the grant.
// Relative ankle Z, sole pitch, swing lift, shoulder, elbow, trunk twist,
// trunk roll and pelvis height, quantized in millimetres and milliradians.
// Retimed the stance phase to subtract exactly 39 mm of travel per sample.
const cycle = [
  [ 348, -216,    0,  350, -274,  109,  -16,  -21],
  [ 309, -184,    0,  332, -255,  120,  -15,  -27],
  [ 270,  -96,    0,  300, -233,  114,  -16,  -27],
  [ 231,  -39,    0,  256, -222,  102,  -22,  -26],
  [ 192,  -20,    0,  212, -238,   97,  -28,  -23],
  [ 153,  -13,    0,  181, -296,   92,  -27,  -18],
  [ 114,   -9,    0,  159, -392,   76,  -19,  -12],
  [  75,   -4,    0,  134, -492,   60,  -18,   -8],
  [  36,    0,    0,  102, -592,   37,   -8,   -4],
  [  -3,    5,    0,   72, -699,   14,    0,   -3],
  [ -42,    7,    0,   45, -812,  -13,    6,   -6],
  [ -81,    9,    0,   23, -916,  -38,   14,   -7],
  [-120,   20,    0,    6, -1014,  -55,   19,   -7],
  [-159,   32,    0,   -5, -1100,  -72,   21,   -6],
  [-198,   47,    0,  -10, -1165,  -91,   24,   -6],
  [-237,   72,    0,   -9, -1204, -102,   28,   -8],
  [-276,  112,    0,    8, -1228, -114,   33,  -12],
  [-315,  166,    0,   33, -1222, -123,   36,  -17],
  [-344,  249,    0,   64, -1187, -128,   38,  -19],
  [-357,  377,    0,   92, -1111, -129,   41,  -22],
  [-355,  549,    0,  113, -997, -121,   40,  -22],
  [-329,  687,    0,  116, -851, -117,   33,  -20],
  [-287,  710,    2,  106, -682, -105,   23,  -16],
  [-239,  704,   14,   90, -506,  -78,   13,  -12],
  [-183,  656,   18,   95, -372,  -47,    2,   -8],
  [-118,  542,   14,  115, -281,  -16,   -8,   -5],
  [ -45,  406,    9,  157, -243,    8,  -18,   -4],
  [  35,  256,    8,  210, -239,   21,  -24,   -3],
  [ 124,  104,   13,  260, -247,   30,  -27,   -1],
  [ 210,  -43,   15,  299, -256,   39,  -28,    1],
  [ 292, -161,   10,  319, -253,   54,  -29,    1],
  [ 336, -213,    0,  330, -252,   74,  -28,   -4],
];

export function sample(phase, out) {
  const time = ((phase % 1 + 1) % 1) * cycle.length;
  const i = Math.min(cycle.length-1,Math.floor(time));
  const a = cycle[i], b = cycle[(i + 1) % cycle.length];
  for (let k = 0; k < a.length; k++) out[k] = .001 * (a[k] + (time - i) * (b[k] - a[k]));
}

// Project the bind pose onto the sagittal plane after the hips turn inward.
// Each generated skeleton has its own proportions, heel height and shoe length.
// Cast members who share a rig also share shoe geometry and rest-pose ankles.
const supportCurves=new WeakMap();
export function legMetrics({hip,knee,foot,side}, shoe) {
  const { x,y,z } = knee.position;
  const thighY = -(Math.cos(hip.rotation.z)*y + Math.sin(hip.rotation.z)*x);
  const calfY = -foot.position.y;
  const ankleY = hip.parent.position.y + hip.position.y + knee.position.y + foot.position.y;
  const ankleZ = hip.parent.position.z + hip.position.z + z + foot.position.z;
  const vertices = shoe.attributes.position;
  // Precompute the support curve of each shoe. Rolling around the actual heel
  // and toe contours avoids the floating gap a rotated bounding box gives.
  if (!supportCurves.has(shoe)) supportCurves.set(shoe,new Map());
  const cache=supportCurves.get(shoe);
  if (!cache.has(side)) {
    const contact = new Float32Array(141);
    for (let i=0; i<contact.length; i++) {
      const angle = (i-54)/40;
      const c = Math.cos(angle), s = Math.sin(angle);
      for (let v=0; v<vertices.count; v++) {
        if (vertices.getX(v)*side < 0) continue;
        const offset = c*(ankleY-vertices.getY(v)) + s*(vertices.getZ(v)-ankleZ);
        contact[i] = Math.max(contact[i],offset);
      }
    }
    cache.set(side,contact);
  }
  const contact=cache.get(side);
  return {
    hip,knee,foot,contact,
    sole: hip.parent.position.y + hip.position.y - thighY - calfY,
    upper: Math.hypot(thighY,z),
    lower: Math.hypot(calfY,foot.position.z),
    thighRest: Math.atan2(-z,thighY),
    calfRest: Math.atan2(-foot.position.z,calfY),
    restingHeight: thighY + calfY,
    restingZ: z + foot.position.z,
    pose: new Float32Array(8)
  };
}

export function walkCycle({limbs,top},stepScale=1) {
  const pelvis = top.parent;
  const rig = pelvis.parent;
  const shoe = rig.children.filter(child => child.isSkinnedMesh)[1].geometry;
  const legs = limbs.map(limb => legMetrics(limb,shoe));
  const bindHeight = pelvis.position.y;
  const scale = legs[0].restingHeight / .8;
  const strideLength = stepScale * .039 * cycle.length * scale * rig.scale.y;

  const walk = (metres, amount, crouch) => {
    const phase = metres / (strideLength*(1-.34*crouch));
    let height = 0;
    for (const [i,leg] of legs.entries()) {
      sample(phase + i * .5,leg.pose);
      const [z, pitch, lift, shoulder, elbow] = leg.pose;
      const limb = limbs[i];
      limb.arm.rotation.x = (shoulder - .13) * amount;
      limb.elbow.rotation.x = .49 + .67 * (elbow + .22) * amount;
      leg.pitch = pitch * amount;
      leg.z = leg.restingZ + amount * (z * scale * stepScale * (1-.34*crouch) - leg.restingZ);
      // Roll over the heel on arrival, then push off from the toe. Lower
      // the shared pelvis enough for both ankle targets to stay reachable.
      const curve = leg.pitch*40 + 54;
      const k = Math.floor(curve);
      const contact = leg.contact[k] + (curve-k)*(leg.contact[k+1]-leg.contact[k]);
      leg.lift = contact - leg.sole + amount * lift * scale;
      const reach = leg.upper + leg.lower - .001;
      height = Math.min(height,Math.sqrt(reach * reach - leg.z * leg.z) + leg.lift - leg.restingHeight);
    }
    const pose = legs[0].pose;
    height = Math.min(height, (pose[7] - .008) * amount * scale);
    height -= crouch*.305*bindHeight;
    pelvis.position.y = bindHeight + height;
    for (const leg of legs) {
      const {upper,lower,hip,knee,foot,z} = leg;
      const drop = leg.restingHeight + height - leg.lift;
      const cosKnee = (drop * drop + z * z - upper * upper - lower * lower) / (2 * upper * lower);
      const bend = Math.acos(Math.max(-1,Math.min(1,cosKnee)));
      hip.rotation.x = Math.atan2(-z,drop) - Math.atan2(lower * Math.sin(bend),upper + lower * Math.cos(bend)) - leg.thighRest;
      knee.rotation.x = bend - leg.calfRest + leg.thighRest;
      foot.rotation.x = leg.pitch - hip.rotation.x - knee.rotation.x;
    }
    top.rotation.y = amount * pose[5];
    top.rotation.z = amount * pose[6];
  };

  // Preserve heel and toe contact in the planted part of the running cycle.
  walk.support = () => {
    for (const leg of legs) {
      const {hip,knee,foot,thighRest,calfRest,upper,lower,contact}=leg;
      const thigh=hip.rotation.x,shin=thigh+knee.rotation.x;
      const curve=Math.min(139.99,Math.max(0,54+40*(shin+foot.rotation.x)));
      const i=Math.floor(curve);
      const drop=upper*Math.cos(thigh+thighRest)+lower*Math.cos(shin+calfRest);
      const sole=contact[i]+(curve-i)*(contact[i+1]-contact[i]);
      pelvis.position.y=Math.max(pelvis.position.y,drop+sole-hip.position.y);
    }
  };
  return walk;
}
