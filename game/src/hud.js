// Lit instrument HUD: compass tape, speed and altitude tapes, artificial
// horizon, fuel and hull gauges, mission banner and target marker.
const INK = '#eaf6ff';
const DIM = 'rgba(210,235,250,0.72)';
const PANEL = 'rgba(10,22,36,0.58)';
const EDGE = 'rgba(140,210,240,0.55)';
const AMBER = '#ffc357';
const GREEN = '#5df2a0';
const RED = '#ff6a5e';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill(); ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = 'center', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawCompass(ctx, cx, headingDeg) {
  const w = 430, x = cx - w / 2, y = 14;
  panel(ctx, x, y, w, 44);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 4, w - 12, 36); ctx.clip();
  const pxPerDeg = 3.4;
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const off = (deg - headingDeg + 540) % 360 - 180;
    const tx = cx + off * pxPerDeg;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? INK : DIM;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(tx, y + (major ? 26 : 32));
    ctx.lineTo(tx, y + 40);
    ctx.stroke();
    if (major) {
      const names = { 0: 'N', 30: '03', 60: '06', 90: 'E', 120: '12', 150: '15', 180: 'S', 210: '21', 240: '24', 270: 'W', 300: '30', 330: '33' };
      label(ctx, names[deg], tx, y + 15, deg % 90 === 0 ? 17 : 13, deg === 0 ? AMBER : INK);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 2); ctx.lineTo(cx + 7, y + 2); ctx.lineTo(cx, y + 13);
  ctx.closePath(); ctx.fill();
  label(ctx, String(Math.round(headingDeg)).padStart(3, '0') + '°', cx, y + 58, 15, AMBER);
}

function tape(ctx, x, y, h, value, step, unit, title, dangerBelow) {
  panel(ctx, x, y, 86, h);
  label(ctx, title, x + 43, y + 16, 12, DIM);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 28, 78, h - 58); ctx.clip();
  const midY = y + h / 2;
  const pxPerUnit = (h - 70) / (step * 4);
  const base = Math.round(value / step) * step;
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    if (v < 0) continue;
    const ty = midY + (value - v) * pxPerUnit;
    ctx.strokeStyle = DIM; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 58, ty); ctx.lineTo(x + 76, ty); ctx.stroke();
    label(ctx, String(v), x + 30, ty, 14, INK);
  }
  ctx.restore();
  const danger = dangerBelow !== null && value < dangerBelow;
  ctx.fillStyle = danger ? 'rgba(120,20,14,0.85)' : 'rgba(14,60,44,0.88)';
  ctx.strokeStyle = danger ? RED : GREEN;
  ctx.beginPath(); ctx.roundRect(x + 8, y + h / 2 - 17, 70, 34, 6); ctx.fill(); ctx.stroke();
  label(ctx, String(Math.round(value)), x + 43, y + h / 2 - 2, 21, '#ffffff');
  label(ctx, unit, x + 43, y + h - 14, 11, DIM);
}

export function drawSpeedTape(ctx, x, y, knots) {
  tape(ctx, x, y, 300, knots, 20, 'KNOTS', 'AIRSPEED', 52);
}

export function drawAltitudeTape(ctx, x, y, feet, aglFeet) {
  tape(ctx, x, y, 300, feet, 200, 'FEET MSL', 'ALTITUDE', null);
  const warn = aglFeet < 220;
  label(ctx, `AGL ${Math.max(0, Math.round(aglFeet))}`, x + 43, y + 322, 14, warn ? RED : DIM);
}

export function drawHorizon(ctx, cx, cy, r, roll, pitchDeg) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-roll);
  const pitchPx = pitchDeg * 1.7;
  ctx.fillStyle = '#2e6ea8';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.4;
  for (const p of [-20, -10, 10, 20]) {
    const wHalf = p % 20 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath();
    ctx.moveTo(-wHalf, pitchPx + p * 1.7);
    ctx.lineTo(wHalf, pitchPx + p * 1.7);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol and bezel.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy); ctx.lineTo(cx - r * 0.24, cy); ctx.lineTo(cx - r * 0.24, cy + 7);
  ctx.moveTo(cx + r * 0.72, cy); ctx.lineTo(cx + r * 0.24, cy); ctx.lineTo(cx + r * 0.24, cy + 7);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  label(ctx, 'ATTITUDE', cx, cy + r + 14, 11, DIM);
}

function gauge(ctx, x, y, w, title, frac, color, text) {
  label(ctx, title, x, y, 12, DIM, 'left');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y + 10, w, 13, 6); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    ctx.beginPath(); ctx.roundRect(x, y + 10, Math.max(10, w * Math.min(1, frac)), 13, 6); ctx.fill();
  }
  label(ctx, text, x + w + 8, y + 16, 13, INK, 'left');
}

export function drawGauges(ctx, x, y, fuel, hull, throttle) {
  panel(ctx, x - 12, y - 26, 252, 118);
  gauge(ctx, x, y, 150, 'FUEL', fuel, fuel < 0.22 ? RED : AMBER, Math.round(fuel * 100) + '%');
  gauge(ctx, x, y + 38, 150, 'HULL', hull, hull < 0.35 ? RED : GREEN, Math.round(hull * 100) + '%');
  gauge(ctx, x, y + 76, 150, 'THROTTLE', throttle, '#6fc3ff', Math.round(throttle * 100) + '%');
}

export function drawMission(ctx, x, y, title, detail, score, timeText) {
  panel(ctx, x, y, 342, 86);
  label(ctx, 'RESCUE SORTIE', x + 16, y + 18, 11, AMBER, 'left');
  label(ctx, title, x + 16, y + 42, 19, '#ffffff', 'left');
  label(ctx, detail, x + 16, y + 66, 14, DIM, 'left', 500);
  label(ctx, `SCORE ${score}`, x + 326, y + 20, 14, GREEN, 'right');
  label(ctx, timeText, x + 326, y + 42, 14, DIM, 'right', 500);
}

export function drawTargetMarker(ctx, x, y, distM, labelText, color = AMBER) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = color; ctx.lineWidth = 2.6;
  ctx.strokeRect(-11, -11, 22, 22);
  ctx.restore();
  label(ctx, labelText, x, y - 30, 13, color);
  label(ctx, distM >= 1000 ? (distM / 1000).toFixed(1) + ' km' : Math.round(distM) + ' m', x, y + 30, 13, INK);
}

export function drawBanner(ctx, cx, cy, big, small, color = '#ffffff') {
  label(ctx, big, cx, cy, 44, color);
  if (small) label(ctx, small, cx, cy + 42, 18, DIM, 'center', 500);
}
