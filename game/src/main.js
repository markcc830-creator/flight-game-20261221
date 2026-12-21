// Cinder Coast Rescue — main loop, flight model, input and screens.
// Fly the orange rescue seaplane: thread the rings around the volcano,
// drop supplies to the boat, then land her home before the fuel runs out.
import { terrainHeight, RINGS, RUNWAY } from './world.js';
import { Camera, drawSky, drawTerrain, drawRunway, drawBoat, drawRing, drawTreesAndHouses, drawCrate } from './render.js';
import { drawSeaplane, drawPlaneShadow } from './aircraft.js';
import { drawCompass, drawSpeedTape, drawAltitudeTape, drawHorizon, drawGauges, drawMission, drawTargetMarker, drawBanner } from './hud.js';
import { newSortie, updateSortie, dropCrate, currentTarget, finishSortie, failSortie, PHASES } from './missions.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const cam = new Camera(W, H);
const audio = new FlightAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const KNOTS = 1.944; // m/s -> knots
const FEET = 3.281;

function freshPlane() {
  return {
    x: 300, y: 120, z: -420,
    heading: 0.18, pitch: 0.02, roll: 0,
    speed: 52, throttle: 0.62,
    vy: 0, fuel: 1, hull: 1, time: 0,
    landed: false, crashed: false,
  };
}

let plane = freshPlane();
let sortie = newSortie();
let screen = shotMode ? 'fly' : 'title';
let keys = {};
let mouseSteer = null;
let shake = 0;
let lastAlarm = 0;

function reset() {
  plane = freshPlane();
  sortie = newSortie();
  screen = 'fly';
  shake = 0;
}

// Deterministic poses for the entry screenshots (?shot=1..4).
function poseForShot(n) {
  reset();
  if (n === '1') {
    // Cover: island, volcano, runway lights and first ring ahead.
    plane.x = 210; plane.y = 165; plane.z = 60; plane.heading = 0.10;
    plane.speed = 58; plane.throttle = 0.72; plane.roll = -0.10;
  } else if (n === '2') {
    // Banking around the volcano toward a ring, mid-sortie.
    sortie.ringIndex = 2; sortie.score = 500; sortie.time = 74;
    plane.x = 150; plane.y = 335; plane.z = 900; plane.heading = -0.50;
    plane.speed = 63; plane.throttle = 0.8; plane.roll = -0.52; plane.pitch = 0.06;
    plane.fuel = 0.78;
  } else if (n === '3') {
    // Supply drop over the boat, crate under parachute.
    sortie.phase = 'drop'; sortie.ringIndex = RINGS.length; sortie.score = 1500; sortie.time = 168;
    plane.x = 830; plane.y = 165; plane.z = 1920; plane.heading = 0.74;
    plane.speed = 49; plane.throttle = 0.55; plane.roll = 0.18;
    plane.fuel = 0.52;
    sortie.crate = { x: 990, y: 82, z: 2080, vx: 0, vz: 0, vy: -6, landed: false, hit: false };
  } else if (n === '4') {
    // Final approach to the lit runway, low fuel, hull scuffed.
    sortie.phase = 'home'; sortie.ringIndex = RINGS.length; sortie.score = 2100; sortie.time = 246;
    plane.x = 109; plane.y = 132; plane.z = 97; plane.heading = RUNWAY.heading;
    plane.speed = 44; plane.throttle = 0.38; plane.pitch = -0.05; plane.roll = 0.03;
    plane.fuel = 0.23; plane.hull = 0.82;
  }
}
if (shotMode) poseForShot(shotMode);

addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) { audio.start(); reset(); }
  else if ((sortie.phase === 'done' || sortie.phase === 'failed') && e.code === 'KeyR') reset();
  else if (e.code === 'Space' && screen === 'fly') {
    if (dropCrate(sortie, plane)) audio.drop();
  }
  if (e.code === 'KeyM') audio.start();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', (e) => {
  audio.start();
  if (screen === 'title') { reset(); return; }
  mouseSteer = { x: e.offsetX, y: e.offsetY };
});
canvas.addEventListener('pointermove', (e) => {
  if (mouseSteer) { mouseSteer.x = e.offsetX; mouseSteer.y = e.offsetY; }
});
addEventListener('pointerup', () => { mouseSteer = null; });

function stepFlight(dt) {
  const p = plane;
  p.time += dt;
  const flying = !p.landed && !p.crashed;

  // Controls: arrows / WASD pitch and roll, Shift/Ctrl throttle, mouse drag steers.
  let rollIn = 0, pitchIn = 0;
  if (keys.ArrowLeft || keys.KeyA) rollIn -= 1;
  if (keys.ArrowRight || keys.KeyD) rollIn += 1;
  if (keys.ArrowUp || keys.KeyW) pitchIn -= 1; // push nose down
  if (keys.ArrowDown || keys.KeyS) pitchIn += 1; // pull nose up
  if (mouseSteer) {
    rollIn += Math.max(-1, Math.min(1, (mouseSteer.x - W / 2) / 260));
    pitchIn += Math.max(-1, Math.min(1, (H / 2 - mouseSteer.y) / 220));
  }
  if (keys.ShiftLeft || keys.ShiftRight) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (keys.ControlLeft || keys.ControlRight) p.throttle = Math.max(0, p.throttle - dt * 0.55);
  if (keys.KeyF) p.throttle = Math.min(1, p.throttle + dt * 0.8);
  if (keys.KeyV) p.throttle = Math.max(0, p.throttle - dt * 0.8);

  if (flying) {
    const targetRoll = rollIn * 0.95;
    p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.2);
    p.pitch += pitchIn * dt * 0.55;
    p.pitch += (0 - p.pitch) * dt * 0.35; // gentle stability
    p.pitch = Math.max(-0.42, Math.min(0.45, p.pitch));
    p.heading += Math.sin(p.roll) * dt * 0.62 * Math.min(1.4, 46 / Math.max(20, p.speed));

    // Energy: throttle pushes, climb and drag bleed speed, stall drops the nose.
    const thrust = p.throttle * 26;
    const drag = 0.0038 * p.speed * p.speed + Math.abs(p.roll) * 3.2;
    p.speed += (thrust - drag - Math.sin(p.pitch) * 22) * dt;
    p.speed = Math.max(12, Math.min(96, p.speed));
    const stall = p.speed < 30;
    p.vy = Math.sin(p.pitch) * p.speed - (stall ? (30 - p.speed) * 0.55 : 0) + (p.speed > 62 ? 1.2 : 0);
    if (stall) p.pitch -= dt * 0.5;

    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z += Math.cos(p.heading) * p.speed * dt;
    p.y += p.vy * dt;
    p.y = Math.min(p.y, 900);

    if (p.fuel > 0) p.fuel = Math.max(0, p.fuel - dt * (0.0016 + p.throttle * 0.0038));
    else p.throttle = Math.max(0, p.throttle - dt * 0.4);
  }

  // Ground and water contact.
  const ground = terrainHeight(p.x, p.z);
  const surface = Math.max(ground, 0);
  if (!p.crashed && p.y <= surface + 3) {
    const onRunway = Math.hypot(p.x - RUNWAY.x, p.z - RUNWAY.z) < RUNWAY.length * 0.52 && ground > 10;
    const onWater = ground < 1.5;
    const gentle = p.vy > -7 && Math.abs(p.roll) < 0.42;
    const slowEnough = p.speed < 58;
    if (gentle && slowEnough && (onRunway || onWater)) {
      p.y = surface + 3;
      p.vy = 0;
      p.speed = Math.max(0, p.speed - dt * 16);
      p.roll *= 0.9;
      p.pitch *= 0.9;
      if (!p.landed) {
        p.landed = true;
        shake = Math.max(shake, 0.35);
        audio.thump();
        if (sortie.phase === 'home') finishSortie(sortie, p, pendingEvents);
        else if (sortie.phase !== 'done') {
          sortie.message = onWater ? 'Splashed down. Throttle up to take off again.' : 'Down on the strip. Throttle up to take off again.';
          sortie.messageUntil = sortie.time + 3.5;
        }
      }
      if (p.throttle > 0.72 && p.speed > 34) { p.landed = false; p.y += 2; }
    } else if (!p.landed) {
      p.crashed = true;
      p.hull = Math.max(0, p.hull - 0.65);
      shake = 1;
      audio.thump();
      failSortie(sortie, p.vy <= -7 ? 'Came down too hard.' : 'Hit the ground too fast or banked.');
    }
  } else if (p.y > surface + 14) {
    p.landed = false;
  }

  // Hard knocks without a full crash: scraping a ridge.
  if (flying && p.y < surface + 9 && ground > 40 && Math.abs(p.roll) > 0.7) {
    p.hull = Math.max(0, p.hull - dt * 0.25);
    shake = Math.max(shake, 0.4);
  }
  if (p.hull <= 0 && !p.crashed) {
    p.crashed = true;
    failSortie(sortie, 'The hull gave out.');
  }
  if (p.fuel <= 0 && p.landed && sortie.phase !== 'done' && sortie.phase !== 'failed') {
    failSortie(sortie, 'Out of fuel, short of home.');
  }
}

const pendingEvents = [];

function drawScene() {
  cam.place(plane);
  ctx.save();
  if (shake > 0.01) {
    ctx.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 10);
  }
  drawSky(ctx, cam, plane.time);
  drawTerrain(ctx, cam, plane);
  drawRunway(ctx, cam, plane.time);
  drawBoat(ctx, cam, plane.time);
  drawTreesAndHouses(ctx, cam);
  drawCrate(ctx, cam, sortie.crate);

  // Rings far to near so nearer hoops overlap correctly.
  const ringViews = RINGS.map((ring, i) => ({
    ring, i,
    d: Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z),
  })).sort((a, b) => b.d - a.d);
  let nextRingScreen = null;
  for (const { ring, i } of ringViews) {
    const state = i < sortie.ringIndex ? 'done' : i === sortie.ringIndex && sortie.phase === 'rings' ? 'next' : 'later';
    const p = drawRing(ctx, cam, ring, state, plane.time);
    if (state === 'next') nextRingScreen = p;
  }

  // Ground shadow sells altitude.
  const ground = Math.max(terrainHeight(plane.x, plane.z), 0);
  const shadowP = cam.project(plane.x, ground + 1, plane.z);
  if (shadowP) {
    const agl = plane.y - ground;
    drawPlaneShadow(ctx, shadowP[0], shadowP[1], Math.max(8, 3200 / shadowP[2]), Math.max(0.05, 0.4 - agl / 900));
  }

  // The aircraft herself, lower centre, banking with the turn.
  const bobY = Math.sin(plane.time * 2.1) * 3;
  drawSeaplane(ctx, W / 2, H * 0.66 + bobY, 1.06, plane.roll * 0.82, plane.pitch, plane.throttle, plane.time);
  ctx.restore();

  // Target marker, clamped to the screen edge when off-view.
  const target = currentTarget(sortie);
  if (target && screen === 'fly') {
    const dist = Math.hypot(plane.x - target.x, plane.y - target.y, plane.z - target.z);
    let p = sortie.phase === 'rings' ? nextRingScreen : cam.project(target.x, target.y, target.z);
    if (!p) {
      const bearing = Math.atan2(target.x - plane.x, target.z - plane.z);
      let rel = bearing - plane.heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      p = [W / 2 + Math.max(-1, Math.min(1, rel / 1.1)) * (W / 2 - 130), H * 0.4, dist];
    }
    const mx = Math.max(120, Math.min(W - 120, p[0]));
    const my = Math.max(120, Math.min(H - 190, p[1]));
    drawTargetMarker(ctx, mx, my, dist, target.label);
  }
}

function drawHud() {
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  const ground = Math.max(terrainHeight(plane.x, plane.z), 0);
  drawCompass(ctx, W / 2, headingDeg);
  drawSpeedTape(ctx, 18, 150, plane.speed * KNOTS);
  drawAltitudeTape(ctx, W - 104, 150, plane.y * FEET, (plane.y - ground) * FEET);
  drawHorizon(ctx, 168, H - 108, 62, plane.roll, plane.pitch * 57.3);
  drawGauges(ctx, W - 268, H - 128, plane.fuel, plane.hull, plane.throttle);
  const phase = PHASES[sortie.phase];
  const mins = Math.floor(sortie.time / 60);
  const secs = Math.floor(sortie.time % 60);
  drawMission(ctx, 18, 14, phase.title, phase.detail(sortie), sortie.score,
    `${mins}:${String(secs).padStart(2, '0')}`);

  if (sortie.message && sortie.time < sortie.messageUntil) {
    drawBanner(ctx, W / 2, 128, sortie.message, '', '#ffe9a8');
  }
  if (plane.fuel < 0.2 && sortie.phase !== 'done' && sortie.phase !== 'failed') {
    const blink = Math.floor(plane.time * 2) % 2 === 0;
    if (blink) drawBanner(ctx, W / 2, H - 176, 'LOW FUEL', '', '#ff6a5e');
  }
  if (plane.speed * KNOTS < 62 && !plane.landed && screen === 'fly') {
    drawBanner(ctx, W / 2, H - 140, 'STALL', '', '#ffc357');
  }
}

function drawTitle() {
  ctx.fillStyle = 'rgba(8,14,26,0.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc357';
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('C I N D E R   C O A S T   A I R   R E S C U E', W / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 76px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Cinder Coast Rescue', W / 2, 222);
  ctx.font = '500 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(230,242,252,0.92)';
  ctx.fillText('Thread the rings around the volcano, drop supplies to the boat,', W / 2, 272);
  ctx.fillText('then land her home before the tanks run dry.', W / 2, 302);
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#bfe3f5';
  ctx.fillText('← → / A D  bank      ↑ ↓ / W S  pitch      SHIFT / CTRL  throttle', W / 2, 372);
  ctx.fillText('SPACE  drop supplies      drag mouse to steer      R  restart', W / 2, 402);
  const pulse = 0.72 + Math.sin(performance.now() / 380) * 0.28;
  ctx.fillStyle = `rgba(255,195,87,${pulse})`;
  ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press ENTER to take off', W / 2, 478);
}

function drawEndCard() {
  ctx.fillStyle = 'rgba(8,14,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  if (sortie.phase === 'done' && sortie.breakdown) {
    const b = sortie.breakdown;
    drawBanner(ctx, W / 2, 238, 'Sortie complete', 'The boat crew is safe, and she is home in one piece.', '#5df2a0');
    ctx.font = '600 21px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaf6ff';
    ctx.textAlign = 'center';
    ctx.fillText(`Landing ${b.landing}    Time bonus ${b.timeBonus}    Fuel ${b.fuelBonus}    Hull ${b.hullBonus}`, W / 2, 356);
    ctx.font = '800 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffc357';
    ctx.fillText('SCORE ' + sortie.score, W / 2, 420);
  } else if (sortie.phase === 'failed') {
    drawBanner(ctx, W / 2, 258, 'Sortie lost', sortie.failReason, '#ff6a5e');
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffc357';
    ctx.textAlign = 'center';
    ctx.fillText('SCORE ' + sortie.score, W / 2, 392);
  }
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to fly again', W / 2, 486);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shotMode) dt = 0; // frozen pose for screenshots

  if (screen === 'fly' && dt > 0) {
    stepFlight(dt);
    updateSortie(sortie, plane, dt, pendingEvents);
    for (const ev of pendingEvents.splice(0)) {
      if (audio[ev]) audio[ev]();
    }
    if (plane.fuel < 0.2 && plane.time - lastAlarm > 2.4 && sortie.phase !== 'done') {
      lastAlarm = plane.time;
      audio.alarm();
    }
    audio.update(plane.throttle, plane.speed * KNOTS, !plane.landed);
    shake = Math.max(0, shake - dt * 1.8);
  }

  drawScene();
  if (screen === 'title') drawTitle();
  else {
    drawHud();
    if (sortie.phase === 'done' || sortie.phase === 'failed') drawEndCard();
  }
}
requestAnimationFrame(frame);
