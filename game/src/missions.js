// Sortie structure: thread the rescue rings, drop supplies to the boat,
// then bring the seaplane home and land. Fuel and hull make it a decision,
// not a sightseeing tour.
import { RINGS, BOAT, RUNWAY } from './world.js';

export const PHASES = {
  rings: {
    title: 'Thread the rescue rings',
    detail: (s) => `Ring ${Math.min(s.ringIndex + 1, RINGS.length)} of ${RINGS.length} — fly through the glowing hoop`,
  },
  drop: {
    title: 'Drop supplies to the boat',
    detail: () => 'Line up over the boat and press SPACE to release the crate',
  },
  home: {
    title: 'Bring her home',
    detail: () => 'Land on the lit runway, slow and level — or splash down gently',
  },
  done: {
    title: 'Sortie complete',
    detail: () => 'The coast crew is safe. Press R to fly again',
  },
  failed: {
    title: 'Sortie lost',
    detail: (s) => s.failReason + ' Press R to try again',
  },
};

export function newSortie() {
  return {
    phase: 'rings',
    ringIndex: 0,
    crate: null, // {x,y,z,vy,landed,hit}
    score: 0,
    time: 0,
    failReason: '',
    message: '',
    messageUntil: 0,
  };
}

export function currentTarget(sortie) {
  if (sortie.phase === 'rings') {
    const r = RINGS[sortie.ringIndex];
    return r ? { x: r.x, y: r.y, z: r.z, label: 'RING ' + (sortie.ringIndex + 1) } : null;
  }
  if (sortie.phase === 'drop') return { x: BOAT.x, y: 12, z: BOAT.z, label: 'BOAT' };
  if (sortie.phase === 'home') return { x: RUNWAY.x, y: RUNWAY.elevation + 6, z: RUNWAY.z, label: 'RUNWAY' };
  return null;
}

function say(sortie, text, seconds = 3.2) {
  sortie.message = text;
  sortie.messageUntil = sortie.time + seconds;
}

// Advance mission logic. `plane` carries position/speed; `events` collects
// one-shot cues for audio and scoring. Returns nothing, mutates sortie.
export function updateSortie(sortie, plane, dt, events) {
  if (sortie.phase === 'done' || sortie.phase === 'failed') return;
  sortie.time += dt;

  if (sortie.phase === 'rings') {
    const ring = RINGS[sortie.ringIndex];
    if (ring) {
      const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
      if (d < ring.r * 0.92) {
        sortie.ringIndex += 1;
        sortie.score += 250;
        events.push('ring');
        if (sortie.ringIndex >= RINGS.length) {
          sortie.phase = 'drop';
          say(sortie, 'All rings threaded. The boat is waiting east of the volcano.');
        } else {
          say(sortie, `Ring ${sortie.ringIndex} clear. +250`);
        }
      }
    }
  }

  if (sortie.crate && !sortie.crate.landed) {
    const c = sortie.crate;
    c.vy -= 22 * dt;
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    c.y += c.vy * dt;
    if (c.y <= 2) {
      c.y = 2;
      c.landed = true;
      const dBoat = Math.hypot(c.x - BOAT.x, c.z - BOAT.z);
      c.hit = dBoat < 120;
      events.push('splash');
      if (c.hit) {
        sortie.score += dBoat < 45 ? 600 : 400;
        sortie.phase = 'home';
        say(sortie, dBoat < 45 ? 'Direct hit — supplies aboard. +600' : 'Close enough — they can row to it. +400');
      } else {
        say(sortie, 'Crate missed the boat. One spare crate aboard — try again.');
        sortie.crate = null;
      }
    }
  }
}

export function dropCrate(sortie, plane) {
  if (sortie.phase !== 'drop' || sortie.crate) return false;
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  sortie.crate = {
    x: plane.x, y: plane.y - 4, z: plane.z,
    vx: fx * plane.speed * 0.55, vz: fz * plane.speed * 0.55,
    vy: 0, landed: false, hit: false,
  };
  return true;
}

export function finishSortie(sortie, plane, events) {
  const timeBonus = Math.max(0, Math.round(900 - sortie.time * 3));
  const fuelBonus = Math.round(plane.fuel * 400);
  const hullBonus = Math.round(plane.hull * 400);
  sortie.score += 500 + timeBonus + fuelBonus + hullBonus;
  sortie.phase = 'done';
  sortie.breakdown = { landing: 500, timeBonus, fuelBonus, hullBonus };
  events.push('fanfare');
}

export function failSortie(sortie, reason) {
  sortie.phase = 'failed';
  sortie.failReason = reason;
}
