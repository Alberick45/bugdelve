// Pure basketball physics for the bonus court (no rendering, so it can be tested in Node).
export const G = 9.8;
export const BALL_R = 0.15;
export const RIM_R = 0.45;
export const RIM_Y = 3.05;
export const START = { x: 0, y: 1.35, z: 0.6 };
export const ANGLE = (54 * Math.PI) / 180;
export const V_MIN = 6, V_RANGE = 8; // launch speed = V_MIN + V_RANGE * power (power 0..1)

/** launch speed needed to drop through the rim centre for a hoop at (hx, D metres away) */
export function idealSpeed(hx, hz) {
  const dx = hx - START.x, dz = hz - START.z;
  const d = Math.hypot(dx, dz), dy = RIM_Y - START.y;
  const c = Math.cos(ANGLE), s = Math.sin(ANGLE);
  const den = 2 * c * c * (d * (s / c) - dy);
  return den > 0 ? Math.sqrt((G * d * d) / den) : 99;
}
export const idealPower = (hx, hz) => (idealSpeed(hx, hz) - V_MIN) / V_RANGE;

export function launch(power, heading) {
  const v = V_MIN + V_RANGE * Math.max(0, Math.min(1, power));
  const h = v * Math.cos(ANGLE);
  return { x: START.x, y: START.y, z: START.z, vx: Math.sin(heading) * h, vy: v * Math.sin(ANGLE), vz: -Math.cos(heading) * h, t: 0, bounces: 0, rim: 0, board: false, scored: false, swish: false, dead: false, ev: [] };
}

const RIM_PTS = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2), Math.sin((i / 16) * Math.PI * 2)]);

/** advance the ball by dt; pushes event names ('rim','board','floor','score') into b.ev */
export function step(b, hoop, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
  for (let k = 0; k < n && !b.dead; k++) sub(b, hoop, h);
}

function sub(b, hoop, dt) {
  b.t += dt;
  const py = b.y;
  b.vy -= G * dt;
  // air drag + net drag
  const inNet = b.scored && b.y < hoop.y + 0.1 && b.y > hoop.y - 0.7 && Math.hypot(b.x - hoop.x, b.z - hoop.z) < RIM_R;
  const drag = inNet ? 0.97 : 1;
  b.vx *= drag; b.vz *= drag; if (inNet) b.vy *= 0.97;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;

  // backboard (behind the rim, away from the shooter)
  const bz = hoop.z - RIM_R - 0.16;
  if (b.vz < 0 && b.z - BALL_R < bz && b.z > bz - 0.3 && Math.abs(b.x - hoop.x) < 0.95 && b.y > hoop.y - 0.2 && b.y < hoop.y + 0.95) {
    b.z = bz + BALL_R; b.vz = -b.vz * 0.55; b.vx *= 0.9; b.vy *= 0.92; b.board = true; b.ev.push('board');
  }
  // rim
  for (const [cx, cz] of RIM_PTS) {
    const px = hoop.x + cx * RIM_R, pz = hoop.z + cz * RIM_R;
    const dx = b.x - px, dy = b.y - hoop.y, dz = b.z - pz;
    const d = Math.hypot(dx, dy, dz), min = BALL_R + 0.03;
    if (d < min && d > 1e-6) {
      const nx = dx / d, ny = dy / d, nz = dz / d;
      const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn < 0) {
        const e = 1.5; // restitution 0.5
        b.vx -= e * vn * nx; b.vy -= e * vn * ny; b.vz -= e * vn * nz;
        b.rim++; if (!b.scored) b.ev.push('rim');
      }
      b.x = px + nx * min; b.y = hoop.y + ny * min; b.z = pz + nz * min;
    }
  }
  // score: centre drops through the rim plane
  if (!b.scored && py > hoop.y && b.y <= hoop.y && b.vy < 0 && Math.hypot(b.x - hoop.x, b.z - hoop.z) < RIM_R - 0.05) {
    b.scored = true; b.swish = b.rim === 0 && !b.board; b.ev.push('score');
  }
  // floor, walls
  if (b.y < BALL_R) {
    b.y = BALL_R;
    if (Math.abs(b.vy) > 0.8) { b.vy = -b.vy * 0.62; b.vx *= 0.85; b.vz *= 0.85; b.bounces++; b.ev.push('floor'); } else b.vy = 0;
  }
  if (Math.abs(b.x) > 6) { b.x = Math.sign(b.x) * 6; b.vx = -b.vx * 0.6; }
  if (b.z < -14) { b.z = -14; b.vz = -b.vz * 0.5; }
  if (b.z > 3) { b.z = 3; b.vz = -b.vz * 0.5; }
  if (b.bounces >= 2 || b.t > 4.5 || (b.scored && b.y <= BALL_R + 0.01 && b.t > 0.8)) b.dead = true;
}