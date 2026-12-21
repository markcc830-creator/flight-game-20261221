// The rescue seaplane, drawn from behind in chase view: orange fuselage,
// high wing, twin floats, spinning prop blur, lit nav lights.
export function drawSeaplane(ctx, cx, cy, scale, roll, pitchVis, throttle, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll);
  const s = scale;

  // Propeller blur disc at the nose, seen edge-on from behind as a shimmer.
  const blur = 0.10 + throttle * 0.16;
  ctx.fillStyle = `rgba(230,235,240,${blur})`;
  ctx.beginPath();
  ctx.ellipse(0, -6 * s, 52 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail fin and stabiliser (nearest the camera).
  ctx.fillStyle = '#c94f1e';
  ctx.beginPath();
  ctx.moveTo(-4 * s, 26 * s); ctx.lineTo(0, -34 * s); ctx.lineTo(5 * s, 26 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e2d6';
  ctx.beginPath();
  ctx.moveTo(-52 * s, 30 * s); ctx.lineTo(52 * s, 30 * s);
  ctx.lineTo(44 * s, 40 * s); ctx.lineTo(-44 * s, 40 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c94f1e';
  ctx.fillRect(-52 * s, 30 * s, 12 * s, 7 * s);
  ctx.fillRect(40 * s, 30 * s, 12 * s, 7 * s);

  // Main wing with orange tips and a white rescue stripe.
  const wingY = -14 * s + pitchVis * 6 * s;
  ctx.fillStyle = '#f2ede1';
  ctx.beginPath();
  ctx.moveTo(-148 * s, wingY + 8 * s);
  ctx.lineTo(-118 * s, wingY - 6 * s);
  ctx.lineTo(118 * s, wingY - 6 * s);
  ctx.lineTo(148 * s, wingY + 8 * s);
  ctx.lineTo(140 * s, wingY + 18 * s);
  ctx.lineTo(-140 * s, wingY + 18 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8641f';
  ctx.beginPath();
  ctx.moveTo(-148 * s, wingY + 8 * s); ctx.lineTo(-118 * s, wingY - 6 * s);
  ctx.lineTo(-96 * s, wingY - 6 * s); ctx.lineTo(-104 * s, wingY + 16 * s);
  ctx.lineTo(-140 * s, wingY + 18 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(148 * s, wingY + 8 * s); ctx.lineTo(118 * s, wingY - 6 * s);
  ctx.lineTo(96 * s, wingY - 6 * s); ctx.lineTo(104 * s, wingY + 16 * s);
  ctx.lineTo(140 * s, wingY + 18 * s); ctx.closePath(); ctx.fill();
  // Wing struts down to the floats.
  ctx.strokeStyle = 'rgba(60,50,45,0.85)';
  ctx.lineWidth = 3 * s;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 34 * s, 26 * s); ctx.lineTo(dir * 86 * s, wingY + 12 * s);
    ctx.moveTo(dir * 30 * s, 44 * s); ctx.lineTo(dir * 70 * s, wingY + 14 * s);
    ctx.stroke();
  }

  // Fuselage: tapered body from tail cone to engine cowling.
  const body = ctx.createLinearGradient(-20 * s, 0, 20 * s, 0);
  body.addColorStop(0, '#d95d22');
  body.addColorStop(0.45, '#f07c33');
  body.addColorStop(0.62, '#f6a05c');
  body.addColorStop(1, '#c94f1e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -30 * s);
  ctx.bezierCurveTo(17 * s, -26 * s, 21 * s, -4 * s, 19 * s, 22 * s);
  ctx.bezierCurveTo(17 * s, 44 * s, 9 * s, 58 * s, 0, 62 * s);
  ctx.bezierCurveTo(-9 * s, 58 * s, -17 * s, 44 * s, -19 * s, 22 * s);
  ctx.bezierCurveTo(-21 * s, -4 * s, -17 * s, -26 * s, 0, -30 * s);
  ctx.fill();
  // White cheatline and cabin windows.
  ctx.fillStyle = '#f7f2e6';
  ctx.beginPath();
  ctx.ellipse(0, 4 * s, 19.5 * s, 7 * s, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#22344a';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dir * 11 * s, -12 * s, 6.5 * s, 8 * s, dir * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,220,240,0.75)';
    ctx.beginPath();
    ctx.ellipse(dir * 10 * s, -15 * s, 3 * s, 3.6 * s, dir * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22344a';
  }
  // Engine cowling face.
  ctx.fillStyle = '#8f3c16';
  ctx.beginPath();
  ctx.ellipse(0, -27 * s, 13 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twin floats with orange tops.
  for (const dir of [-1, 1]) {
    const fx = dir * 42 * s;
    ctx.strokeStyle = 'rgba(60,50,45,0.9)';
    ctx.lineWidth = 3.4 * s;
    ctx.beginPath();
    ctx.moveTo(dir * 12 * s, 34 * s); ctx.lineTo(fx, 52 * s);
    ctx.moveTo(dir * 10 * s, 52 * s); ctx.lineTo(fx, 58 * s);
    ctx.stroke();
    const fg = ctx.createLinearGradient(fx - 10 * s, 0, fx + 10 * s, 0);
    fg.addColorStop(0, '#b9b2a4'); fg.addColorStop(0.5, '#efe9da'); fg.addColorStop(1, '#a89f8e');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(fx - 9 * s, 50 * s);
    ctx.lineTo(fx + 9 * s, 50 * s);
    ctx.lineTo(fx + 7 * s, 74 * s);
    ctx.quadraticCurveTo(fx, 82 * s, fx - 7 * s, 74 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8641f';
    ctx.fillRect(fx - 9 * s, 50 * s, 18 * s, 6 * s);
  }

  // Nav lights: red left, green right, white tail strobe.
  const strobe = (time % 1.1) < 0.07;
  const glow = (x, y, color, r) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  glow(-146 * s, wingY + 10 * s, 'rgba(255,60,50,0.9)', 16 * s);
  glow(146 * s, wingY + 10 * s, 'rgba(60,255,130,0.9)', 16 * s);
  if (strobe) glow(0, 34 * s, 'rgba(255,255,255,0.95)', 22 * s);

  ctx.restore();
}

// Soft shadow blob projected on the ground under the aircraft.
export function drawPlaneShadow(ctx, x, y, size, alpha) {
  ctx.save();
  ctx.fillStyle = `rgba(10,16,24,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, size * 1.5, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
