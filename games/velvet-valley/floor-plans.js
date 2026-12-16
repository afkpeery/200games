// Plans are in the same local coordinates as the ground-floor shops. Furniture,
// collision, actor marks and map symbols all use these dimensions.
export const landing = { x: -4.75, z: 7.7, yaw: -0.17 };
export const lobbyLanding = { x: -4.9, z: 9, yaw: -0.31 };
export const upstairs = {
  club: ['The Satin Room', 'Green Room'],
  studio: ['Cutting Room'],
  bank: ['Records Office'],
  motel: ['Suite 12'],
  range: ['Costume Loft'],
};

const furnishings = {
  // Model name, centre, width, depth and clockwise quarter turns.
  club2: [
    ['stage', 0, -7.46, 16.6, 6.12],
    ['runway', 0, -1.01, 4.4, 6.8],
    ['apron', 0, 2.37, 4.4, 2.06],
    ['console', 0, 6.22, 2.66, 1.05],
    ['bar', 7.63, 8.4, 8.3, 1.29],
    ['shelves', 7.63, 12.15, 8.45, 1.11, 2],
    ['booth', -10.44, -0.78, 5.2, 2.15, 1],
    ['cabaret', -7.87, -0.78, 1.96, 1.96],
    ['booth', -10.44, 5.06, 5.2, 2.15, 1],
    ['cabaret', -7.87, 5.06, 1.96, 1.96],
    ['booth', 10.44, -0.78, 5.2, 2.15, -1],
    ['cabaret', 7.87, -0.78, 1.96, 1.96],
    ['booth', 10.44, 4.67, 4.85, 2.15, -1],
    ['cabaret', 7.87, 4.67, 1.96, 1.96],
    ['palm', -11.03, 10.95, 1.48, 1.48],
  ],
  club3: [
    ['vanity', -6.7, -10.53, 7.36, 2.02],
    ['vanity', 6.7, -10.53, 7.36, 2.02],
    ['vanity', -10.94, 0, 6.97, 2.02, 1],
    ['lockers', 10.99, -0.39, 7, 2.32, -1],
    ['rack', 0, -6.43, 5.18, 1.53],
    ['sofa', 6.36, 8.9, 7.16, 2.51, 2],
    ['coffee', 6.36, 5.44, 4.68, 1.96],
    ['palm', -10.74, 9.63, 1.48, 1.48],
    ['palm', 11.09, 9.63, 1.48, 1.48],
  ],
  studio2: [
    ['editor', -5.4, -2.24, 6.31, 2.38],
    ['viewer', 5.08, -2.71, 5.3, 2.53],
    ['archive', -11.58, -6.54, 9.26, 1.41, 1],
    ['archive', 11.58, -6.54, 9.26, 1.41, -1],
    ['sofa', 6.12, 7.39, 7.5, 2.51, 2],
    ['coffee', 6.12, 3.85, 4.68, 1.96],
    ['palm', -10.74, 9.63, 1.48, 1.48],
  ],
  bank2: [
    ['accounts', -5.7, -2.31, 6.72, 2.36],
    ['ledger', 5.91, -2.31, 6.72, 2.36],
    ['files', -7.12, -10.99, 8.5, 2],
    ['files', 7.12, -10.99, 8.5, 2],
    ['files', 11.18, 5.92, 8.5, 2, -1],
    ['files', -11.18, 5.92, 8.5, 2, 1],
    ['sofa', 4.17, 9.93, 7.5, 2.51, 2],
    ['palm', 1.47, -9.78, 1.48, 1.48],
  ],
  motel2: [
    ['bed', 5.31, -7.56, 7.23, 8.15],
    ['nightstand', 0.12, -10.21, 2.13, 1.91],
    ['nightstand', 10.51, -10.21, 2.13, 1.91],
    ['phone', -7.02, -3.14, 5.77, 2.05],
    ['tv', -11.09, -8.21, 4.5, 2.41, 1],
    ['sofa', -10.33, 3.44, 7.5, 2.51, 1],
    ['coffee', -6.97, 3.44, 4.68, 1.96, 1],
    ['palm', -10.82, 9.7, 1.48, 1.48],
    ['luggage', 7.66, 3.92, 3.8, 2.22],
    ['palm', 10.93, 9.7, 1.48, 1.48],
  ],
  range2: [
    ['sewing', -5.83, -1.88, 6.87, 2.47],
    ['rack', 6.08, -1.88, 7.95, 1.73],
    ['bolts', -6.1, -11.04, 9.24, 1.62],
    ['bolts', 6.1, -11.04, 9.24, 1.62],
    ['rack', 11.16, 6.34, 7.76, 1.77, -1],
    ['rack', -11.16, 5.94, 7.76, 1.77, 1],
    ['mannequin', 3.54, 6.22, 1.7, 1.7],
    ['mannequin', 6.7, 6.22, 1.7, 1.7],
  ],
};

const marks = {
  club2: [
    ['booker', -6.08, 0.92, 'Sal Russo', 'banker', '#84613e'],
    ['bartender', 6.72, 10.06, 'Della Park', 'edie', '#462a39', Math.PI],
    ['console', 0, 6.22, 'Show console'],
  ],
  club3: [
    ['ruby', -6.7, -7.49, 'Ruby Vale', 'nia', '#a00728'],
    ['pearl', 6.7, -7.49, 'Pearl West', 'edie', '#ffebce'],
    ['kit', -7.76, 0.51, 'Kit Lane', 'kit', '#074bb5', 0.93],
    ['locker', 9.84, -0.39, 'Locker'],
  ],
  studio2: [
    ['editor', -7.03, -4.28, 'Ivy Rusk', 'kit', '#9a6336'],
    ['viewer', 5.08, -1.85, 'Film viewer'],
  ],
  bank2: [
    ['accountant', -7.33, -4.4, 'Nell Vance', 'edie', '#335347'],
    ['ledger', 5.91, -1.74, 'Ledger'],
  ],
  motel2: [
    ['resident', 3.25, 1.53, 'Lou Benton', 'sol', '#785340'],
    ['phone', -7.02, -2.8, 'Telephone'],
  ],
  range2: [
    ['tailor', -7.46, -3.98, 'Bess Delgado', 'nia', '#40596b'],
    ['rack', 6.08, -1.88, 'Costume rack'],
  ],
};

export function floorPlan(type, floor) {
  if (!upstairs[type] || !Number.isInteger(floor) || floor < 1 || floor > upstairs[type].length + 1)
    return null;
  const key = type + floor;
  const blocks = [{ x: -6, z: 12.32, w: 2.75, d: 0.15 }];
  const targets = [{ id: 'lift', label: 'Elevator', x: -6, z: 9.4 }];
  const pieces = (furnishings[key] || []).map(([kind, x, z, width, depth, q = 0]) => {
    const quarter = Math.abs(q) % 2;
    blocks.push({ x, z, w: (quarter ? depth : width) / 2, d: (quarter ? width : depth) / 2, kind });
    return { kind, x, z, width, depth, yaw: (q * Math.PI) / 2 };
  });
  for (const [id, x, z, label, cast, jacket, yaw = 0] of marks[key] || []) {
    targets.push({ id, x, z, label, cast, jacket, yaw });
    if (cast) blocks.push({ x, z, w: 0.47, d: 0.47, kind: 'actor' });
  }
  return {
    key,
    type,
    floor,
    name: floor === 1 ? 'Lobby' : upstairs[type][floor - 2],
    blocks,
    targets,
    pieces,
  };
}

export function occupied(plan, p, r = 0.51) {
  return plan.blocks.some((b) => Math.abs(p.x - b.x) < b.w + r && Math.abs(p.z - b.z) < b.d + r);
}
