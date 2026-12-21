// Cinder Coast world: a volcanic island in open ocean, golden hour.
// World units are metres. x = east, z = north, y = up. Sea level is y = 0.

export const VOLCANO = { x: -260, z: 1500, height: 430, radius: 780 };
export const ISLAND = { x: 120, z: 1050, radius: 1050, height: 95 };
export const RUNWAY = { x: 330, z: 760, heading: 0.32, length: 460, width: 46, elevation: 26 };
export const BOAT = { x: 1080, z: 2180, heading: -0.5 };

function gauss(dx, dz, radius) {
  const d2 = (dx * dx + dz * dz) / (radius * radius);
  return Math.exp(-d2 * 2.2);
}

// Deterministic ridge noise so the coast reads as rock, not a smooth dome.
function ridge(x, z) {
  return (
    Math.sin(x * 0.011 + z * 0.017) * 9 +
    Math.sin(x * 0.031 - z * 0.023) * 5 +
    Math.sin((x + z) * 0.055) * 2.4
  );
}

export function terrainHeight(x, z) {
  let h = -14; // ocean floor
  h += ISLAND.height * gauss(x - ISLAND.x, z - ISLAND.z, ISLAND.radius);
  const v = gauss(x - VOLCANO.x, z - VOLCANO.z, VOLCANO.radius);
  h += VOLCANO.height * Math.pow(v, 1.35);
  // A second, smaller cone east of the main peak for a recognisable skyline.
  h += 190 * Math.pow(gauss(x - 520, z - 1780, 430), 1.4);
  if (h > 2) h += ridge(x, z) * Math.min(1, h / 90);
  // Flatten the runway bench so a landing strip can sit on the south shore.
  const rx = x - RUNWAY.x, rz = z - RUNWAY.z;
  const along = rx * Math.sin(RUNWAY.heading) + rz * Math.cos(RUNWAY.heading);
  const across = rx * Math.cos(RUNWAY.heading) - rz * Math.sin(RUNWAY.heading);
  const bench = gauss(along, across * 2.4, RUNWAY.length * 0.62);
  if (bench > 0.02) h = h * (1 - bench) + RUNWAY.elevation * bench;
  return h;
}

export function groundKind(x, z, h) {
  if (h < 1.5) return 'sea';
  if (h < 7) return 'sand';
  const dv = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  if (h > 330) return 'ash';
  if (h > 210) return 'rock';
  if (dv < 620 && h > 120) return 'cinder';
  if (h > 70) return 'scrub';
  return 'grass';
}

export const GROUND_COLORS = {
  sea:    ['#256b84', '#286f88', '#22667e'],
  sand:   ['#e6c98f', '#dec084', '#ecd29a'],
  grass:  ['#5d8a4a', '#679452', '#548044'],
  scrub:  ['#7a8a4e', '#849357', '#6f7f45'],
  cinder: ['#6e5648', '#775e4e', '#63503f'],
  rock:   ['#7d7268', '#877b70', '#71655c'],
  ash:    ['#9a8f88', '#a39992', '#8d827b'],
};

// Rescue rings: a climbing line around the volcano, then down to the boat.
export const RINGS = [
  { x: 180, y: 150, z: 620, r: 34 },
  { x: 60, y: 210, z: 980, r: 32 },
  { x: -160, y: 300, z: 1280, r: 32 },
  { x: -420, y: 380, z: 1620, r: 34 },
  { x: -80, y: 330, z: 1980, r: 32 },
  { x: 420, y: 230, z: 2050, r: 32 },
];

// Palm and pine positions scattered on the low island, fixed by a seeded walk.
export const TREES = (() => {
  const trees = [];
  let s = 1234567;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 260 && trees.length < 150; i++) {
    const x = ISLAND.x + (rnd() - 0.5) * 1900;
    const z = ISLAND.z + (rnd() - 0.5) * 1900;
    const h = terrainHeight(x, z);
    if (h > 6 && h < 130) trees.push({ x, z, h, s: 0.8 + rnd() * 0.9, pine: h > 65 });
  }
  return trees;
})();

// Village lights on the south shore, near the runway.
export const HOUSES = (() => {
  const houses = [];
  let s = 987654;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 26; i++) {
    const x = 90 + rnd() * 420;
    const z = 470 + rnd() * 260;
    const h = terrainHeight(x, z);
    if (h > 4 && h < 60) houses.push({ x, z, h, w: 14 + rnd() * 12, rot: rnd() * Math.PI });
  }
  return houses;
})();
