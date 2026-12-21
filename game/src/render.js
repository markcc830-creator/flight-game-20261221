// Chase-view renderer: golden-hour sky, projected terrain mesh with a
// recognisable volcanic coast, runway, boat, rings, trees and village.
import { terrainHeight, groundKind, GROUND_COLORS, RUNWAY, BOAT, TREES, HOUSES, VOLCANO } from './world.js';

export class Camera {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.focal = h * 1.05;
    this.cx = w / 2;
    this.cy = h * 0.46;
  }
  place(plane) {
    const back = 46, up = 15;
    this.x = plane.x - Math.sin(plane.heading) * back;
    this.z = plane.z - Math.cos(plane.heading) * back;
    this.y = plane.y + up - plane.pitch * 22;
    this.heading = plane.heading;
    this.pitch = plane.pitch * 0.55;
    this.roll = plane.roll * 0.45;
  }
  // Returns [screenX, screenY, depth] or null when behind the camera.
  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading);
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    if (rz < 6) return null;
    let sx = this.cx + (rx / rz) * this.focal;
    let sy = this.cy - ((dy / rz) + this.pitch) * this.focal;
    // Camera roll rotates the whole frame around the centre.
    if (this.roll) {
      const ox = sx - this.cx, oy = sy - this.cy;
      const c = Math.cos(this.roll), s = Math.sin(this.roll);
      sx = this.cx + ox * c - oy * s;
      sy = this.cy + ox * s + oy * c;
    }
    return [sx, sy, rz];
  }
}

export function drawSky(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, cam.h);
  g.addColorStop(0, '#2b3a63');
  g.addColorStop(0.34, '#6d5a7e');
  g.addColorStop(0.52, '#c97a5a');
  g.addColorStop(0.62, '#eda763');
  g.addColorStop(0.72, '#7d6a72');
  g.addColorStop(1, '#33455c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cam.w, cam.h);

  // Low sun ahead-left, with a warm halo.
  const sun = cam.project(cam.x + Math.sin(cam.heading - 0.55) * 6000, 420, cam.z + Math.cos(cam.heading - 0.55) * 6000);
  if (sun) {
    const halo = ctx.createRadialGradient(sun[0], sun[1], 0, sun[0], sun[1], 340);
    halo.addColorStop(0, 'rgba(255,214,150,0.85)');
    halo.addColorStop(0.25, 'rgba(255,170,100,0.38)');
    halo.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sun[0] - 340, sun[1] - 340, 680, 680);
    ctx.fillStyle = '#ffe9bf';
    ctx.beginPath(); ctx.arc(sun[0], sun[1], 34, 0, Math.PI * 2); ctx.fill();
  }

  // Sea base below the horizon so frame edges never show sky under the mesh.
  ctx.fillStyle = '#1d5f7a';
  ctx.fillRect(0, cam.cy + 26, cam.w, cam.h - cam.cy);
  const seaGlow = ctx.createLinearGradient(0, cam.cy, 0, cam.h);
  seaGlow.addColorStop(0, 'rgba(237,167,99,0.35)');
  seaGlow.addColorStop(0.4, 'rgba(237,167,99,0.05)');
  seaGlow.addColorStop(1, 'rgba(10,30,50,0.25)');
  ctx.fillStyle = seaGlow;
  ctx.fillRect(0, cam.cy + 26, cam.w, cam.h - cam.cy);

  // Drifting cloud bands, parallaxed by heading.
  ctx.fillStyle = 'rgba(255,205,180,0.20)';
  for (let i = 0; i < 9; i++) {
    const seed = i * 137.5;
    const ang = seed + cam.heading * 0.6;
    const cx = cam.cx + Math.sin(ang) * cam.w * 0.62;
    const cy = 60 + (i % 4) * 52 + Math.sin(time * 0.05 + i) * 4;
    const w = 190 + (i % 3) * 90;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, 13 + (i % 3) * 5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w * 0.4, cy + 8, w * 0.6, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// Terrain as a projected mesh in front of the camera, far rows first.
export function drawTerrain(ctx, cam, plane) {
  const rows = 34, cols = 30;
  const fx = Math.sin(cam.heading), fz = Math.cos(cam.heading);
  const rx = Math.cos(cam.heading), rz = -Math.sin(cam.heading);
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const dist = 4 + Math.pow(r / rows, 1.65) * 4200;
    const halfWidth = 90 + dist * 1.35;
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const lat = (c / cols - 0.5) * 2 * halfWidth;
      const x = cam.x + fx * dist + rx * lat;
      const z = cam.z + fz * dist + rz * lat;
      const h = Math.max(terrainHeight(x, z), 0);
      row.push({ x, z, h, p: cam.project(x, h, z) });
    }
    grid.push(row);
  }
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const midH = (a.h + b.h + d.h + e.h) / 4;
      const kind = groundKind((a.x + d.x) / 2, (a.z + d.z) / 2, midH);
      const palette = GROUND_COLORS[kind];
      const base = palette[(r * 7 + c * 3) % palette.length];
      // Slope shading: faces tilted toward the low sun catch the light.
      const slope = (e.h - a.h) / 90 + (b.h - a.h) / 140;
      const fog = Math.min(0.62, r / rows * 0.72);
      ctx.fillStyle = shade(base, Math.max(0.55, Math.min(1.28, 1 + slope * 0.35)) * (1 - fog * 0.35));
      ctx.beginPath();
      ctx.moveTo(a.p[0], a.p[1]);
      ctx.lineTo(b.p[0], b.p[1]);
      ctx.lineTo(d.p[0], d.p[1]);
      ctx.lineTo(e.p[0], e.p[1]);
      ctx.closePath();
      ctx.fill();
      if (kind === 'sea' && (r + c) % 5 === 0) {
        ctx.fillStyle = 'rgba(255,190,130,0.16)';
        ctx.fill();
      }
    }
  }
  // Volcano smoke plume.
  const top = cam.project(VOLCANO.x, VOLCANO.height + 26, VOLCANO.z);
  if (top) {
    for (let i = 0; i < 7; i++) {
      const px = top[0] + i * 16 + Math.sin(plane.time * 0.4 + i) * 5;
      const py = top[1] - i * 15;
      const rad = (14 + i * 9) * (900 / Math.max(300, top[2]));
      ctx.fillStyle = `rgba(235,225,220,${0.34 - i * 0.04})`;
      ctx.beginPath(); ctx.arc(px, py, Math.max(3, rad), 0, Math.PI * 2); ctx.fill();
    }
    // Lava glow in the crater.
    ctx.fillStyle = 'rgba(255,110,40,0.85)';
    ctx.beginPath();
    ctx.ellipse(top[0], top[1] + 4, Math.max(2, 9000 / top[2]), Math.max(1, 2600 / top[2]), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function quad(ctx, pts, fill) {
  if (pts.some((p) => !p)) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

export function drawRunway(ctx, cam, time) {
  const fx = Math.sin(RUNWAY.heading), fz = Math.cos(RUNWAY.heading);
  const rx = Math.cos(RUNWAY.heading), rz = -Math.sin(RUNWAY.heading);
  const y = RUNWAY.elevation + 1.2;
  const corner = (along, across) => cam.project(
    RUNWAY.x + fx * along + rx * across, y, RUNWAY.z + fz * along + rz * across);
  const L = RUNWAY.length / 2, W = RUNWAY.width / 2;
  quad(ctx, [corner(-L, -W), corner(-L, W), corner(L, W), corner(L, -W)], '#3c4148');
  quad(ctx, [corner(-L, -W - 3), corner(-L, -W), corner(L, -W), corner(L, -W - 3)], '#e8e2d2');
  quad(ctx, [corner(-L, W), corner(-L, W + 3), corner(L, W + 3), corner(L, W)], '#e8e2d2');
  // Centreline dashes and threshold bars.
  for (let a = -L + 26; a < L - 20; a += 44) {
    quad(ctx, [corner(a, -1.6), corner(a, 1.6), corner(a + 24, 1.6), corner(a + 24, -1.6)], '#f4f0e2');
  }
  for (let i = -3; i <= 3; i++) {
    quad(ctx, [corner(-L + 6, i * 6 - 1.8), corner(-L + 6, i * 6 + 1.8),
      corner(-L + 34, i * 6 + 1.8), corner(-L + 34, i * 6 - 1.8)], '#f4f0e2');
  }
  // Edge lights, lit amber, chasing toward the threshold.
  for (let a = -L; a <= L; a += 38) {
    for (const side of [-W - 5, W + 5]) {
      const p = corner(a, side);
      if (!p) continue;
      const chase = ((a / 38 + Math.floor(time * 3)) % 6 === 0);
      const r = Math.max(1.6, 2600 / p[2]);
      ctx.fillStyle = chase ? '#ffe9a8' : '#ffb347';
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Approach lights leading in over the water.
  for (let i = 1; i <= 5; i++) {
    const p = corner(-L - i * 42, 0);
    if (!p) continue;
    ctx.fillStyle = '#bfe8ff';
    ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.6, 2400 / p[2]), 0, Math.PI * 2); ctx.fill();
  }
}

export function drawBoat(ctx, cam, time) {
  const bob = Math.sin(time * 1.3) * 1.1;
  const fx = Math.sin(BOAT.heading), fz = Math.cos(BOAT.heading);
  const rx = Math.cos(BOAT.heading), rz = -Math.sin(BOAT.heading);
  const pt = (along, across, up) => cam.project(
    BOAT.x + fx * along + rx * across, up + bob, BOAT.z + fz * along + rz * across);
  // Wake.
  quad(ctx, [pt(-90, -16, 0.4), pt(-90, 16, 0.4), pt(-8, 7, 0.4), pt(-8, -7, 0.4)], 'rgba(230,245,250,0.35)');
  // Hull, cabin, mast.
  quad(ctx, [pt(-34, -8, 2), pt(26, -8, 2), pt(40, 0, 5), pt(26, 8, 2), pt(-34, 8, 2)], '#274b63');
  quad(ctx, [pt(-34, -8, 8), pt(24, -8, 8), pt(36, 0, 10), pt(24, 8, 8), pt(-34, 8, 8)], '#e8e2d2');
  quad(ctx, [pt(-14, -6, 8), pt(8, -6, 8), pt(8, -6, 17), pt(-14, -6, 17)], '#f2ede1');
  quad(ctx, [pt(-14, 6, 8), pt(8, 6, 8), pt(8, 6, 17), pt(-14, 6, 17)], '#ddd5c2');
  quad(ctx, [pt(-14, -6, 17), pt(8, -6, 17), pt(8, 6, 17), pt(-14, 6, 17)], '#c94f1e');
  const mastTop = pt(14, 0, 34), mastBase = pt(14, 0, 8);
  if (mastTop && mastBase) {
    ctx.strokeStyle = '#4a3a2c';
    ctx.lineWidth = Math.max(1, 1400 / mastTop[2]);
    ctx.beginPath(); ctx.moveTo(mastBase[0], mastBase[1]); ctx.lineTo(mastTop[0], mastTop[1]); ctx.stroke();
    // Distress flare glow above the mast.
    const flare = 0.65 + Math.sin(time * 5) * 0.35;
    const g = ctx.createRadialGradient(mastTop[0], mastTop[1], 0, mastTop[0], mastTop[1], 46);
    g.addColorStop(0, `rgba(255,90,60,${0.75 * flare})`);
    g.addColorStop(1, 'rgba(255,90,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(mastTop[0], mastTop[1], 46, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawRing(ctx, cam, ring, state, time) {
  const centre = cam.project(ring.x, ring.y, ring.z);
  if (!centre) return null;
  const rPx = (ring.r / centre[2]) * cam.focal;
  if (rPx < 3) return centre;
  const colors = { next: '#ffd257', later: 'rgba(160,220,255,0.55)', done: 'rgba(93,242,160,0.22)' };
  ctx.save();
  ctx.translate(centre[0], centre[1]);
  ctx.lineWidth = Math.max(2.5, rPx * 0.09);
  ctx.strokeStyle = colors[state];
  ctx.shadowColor = colors[state];
  ctx.shadowBlur = state === 'next' ? 22 : 6;
  ctx.beginPath();
  ctx.ellipse(0, 0, rPx, rPx * 0.94, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Rotating chevrons on the active ring.
  if (state === 'next') {
    ctx.fillStyle = '#fff3c4';
    for (let i = 0; i < 4; i++) {
      const a = time * 1.6 + (i * Math.PI) / 2;
      const x = Math.cos(a) * rPx, y = Math.sin(a) * rPx * 0.94;
      ctx.beginPath(); ctx.arc(x, y, Math.max(2.4, rPx * 0.07), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  return centre;
}

export function drawTreesAndHouses(ctx, cam) {
  const items = [];
  for (const t of TREES) {
    const p = cam.project(t.x, t.h, t.z);
    if (p && p[2] < 2600) items.push({ p, t });
  }
  items.sort((a, b) => b.p[2] - a.p[2]);
  for (const { p, t } of items) {
    const size = (t.pine ? 17 : 13) * t.s * cam.focal / p[2];
    if (size < 2) continue;
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = Math.max(1, size * 0.12);
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - size * 0.55); ctx.stroke();
    ctx.fillStyle = t.pine ? '#2f5d3a' : '#3f7a3e';
    ctx.beginPath();
    if (t.pine) {
      ctx.moveTo(p[0] - size * 0.42, p[1] - size * 0.4);
      ctx.lineTo(p[0], p[1] - size * 1.5);
      ctx.lineTo(p[0] + size * 0.42, p[1] - size * 0.4);
    } else {
      ctx.ellipse(p[0], p[1] - size * 0.85, size * 0.55, size * 0.42, 0, 0, Math.PI * 2);
    }
    ctx.closePath(); ctx.fill();
  }
  for (const house of HOUSES) {
    const p = cam.project(house.x, house.h, house.z);
    if (!p || p[2] > 2200) continue;
    const w = house.w * cam.focal / p[2];
    if (w < 3) continue;
    ctx.fillStyle = '#efe6d4';
    ctx.fillRect(p[0] - w / 2, p[1] - w * 0.55, w, w * 0.55);
    ctx.fillStyle = '#a34a2e';
    ctx.beginPath();
    ctx.moveTo(p[0] - w * 0.62, p[1] - w * 0.55);
    ctx.lineTo(p[0], p[1] - w * 0.95);
    ctx.lineTo(p[0] + w * 0.62, p[1] - w * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(p[0] - w * 0.12, p[1] - w * 0.38, w * 0.24, w * 0.24);
  }
}

export function drawCrate(ctx, cam, crate) {
  if (!crate) return;
  const p = cam.project(crate.x, crate.y, crate.z);
  if (!p) return;
  const size = Math.max(3, 7 * cam.focal / p[2]);
  // Parachute canopy while falling.
  if (!crate.landed) {
    ctx.fillStyle = '#e8641f';
    ctx.beginPath();
    ctx.ellipse(p[0], p[1] - size * 1.7, size * 1.5, size * 0.62, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,240,240,0.8)';
    ctx.lineWidth = 1;
    for (const dir of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(p[0] + dir * size * 1.4, p[1] - size * 1.7);
      ctx.lineTo(p[0], p[1] - size * 0.4);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(p[0] - size / 2, p[1] - size / 2, size, size);
  ctx.strokeStyle = '#5f472a';
  ctx.strokeRect(p[0] - size / 2, p[1] - size / 2, size, size);
}
