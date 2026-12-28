// Phone vibration. Best-effort only (unsupported on iOS Safari). Never required for gameplay.
let enabled = true;
let reduced = false;
export function configure({ enabled: e, reducedMotion }) {
  if (typeof e === 'boolean') enabled = e;
  if (typeof reducedMotion === 'boolean') reduced = reducedMotion;
}
export function canVibrate() {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}
function vib(pattern) {
  if (!enabled || reduced || !canVibrate()) return false;
  try { return navigator.vibrate(pattern); } catch { return false; }
}
export const haptics = {
  configure,
  canVibrate,
  bugFixed() { vib(18); },
  submitFail() { vib([20, 40, 20]); },
  wraithHit() { vib([35, 30, 60]); },
  bossDefeated() { vib([30, 40, 30, 40, 80]); },
  raceStart() { vib([25, 25, 25]); },
};
