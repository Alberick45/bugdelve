// Touch controls: floating joystick (left), drag-to-look (right), run toggle, menu button.
// Also layout helpers (visual viewport tracking so the on-screen keyboard never hides inputs).
export const isTouch =
  (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) ||
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

export const touch = { x: 0, y: 0, sprint: false, active: false };

const $ = (id) => document.getElementById(id);

/** onLook(dx, dy): raw pixel deltas of the look finger. onTap(x, y): a short tap that did not move (picks creatures). */
export function initTouch({ onLook, onMenu, onTap }) {
  document.body.classList.toggle('touch', isTouch);
  if (!isTouch) return;
  const moveZone = $('move-zone'), lookZone = $('look-zone'), joy = $('joy'), knob = $('joy-knob');
  const R = 56;
  let movePid = null, origin = null, lookPid = null, last = null;
  const taps = new Map(); // pointerId -> { x, y, t, moved }

  const tapStart = (e) => taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), moved: false });
  const tapMove = (e) => { const s = taps.get(e.pointerId); if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 12) s.moved = true; };
  const tapEnd = (e) => {
    const s = taps.get(e.pointerId);
    taps.delete(e.pointerId);
    if (e.type === 'pointerup' && s && !s.moved && performance.now() - s.t < 350 && onTap) onTap(e.clientX, e.clientY);
  };

  const setKnob = (dx, dy) => {
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, len / R);
    const nx = (dx / len) * k, ny = (dy / len) * k;
    knob.style.transform = `translate(${nx * R}px, ${ny * R}px)`;
    touch.x = nx; touch.y = ny;
  };
  const stopMove = () => { movePid = null; touch.x = touch.y = 0; knob.style.transform = ''; joy.classList.remove('on'); joy.style.left = joy.style.top = ''; };

  moveZone.addEventListener('pointerdown', (e) => {
    tapStart(e);
    if (movePid !== null) return;
    movePid = e.pointerId;
    origin = { x: e.clientX, y: e.clientY };
    moveZone.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  moveZone.addEventListener('pointermove', (e) => {
    tapMove(e);
    if (e.pointerId !== movePid) return;
    if (!joy.classList.contains('on')) {
      // only show/start the joystick once the finger really drags (so plain taps stay taps)
      if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 10) return;
      joy.style.left = `${origin.x}px`; joy.style.top = `${origin.y}px`; joy.classList.add('on');
    }
    setKnob(e.clientX - origin.x, e.clientY - origin.y);
  });
  ['pointerup', 'pointercancel'].forEach((ev) => moveZone.addEventListener(ev, (e) => { tapEnd(e); if (e.pointerId === movePid) stopMove(); }));

  lookZone.addEventListener('pointerdown', (e) => {
    tapStart(e);
    if (lookPid !== null) return;
    lookPid = e.pointerId; last = { x: e.clientX, y: e.clientY };
    lookZone.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  lookZone.addEventListener('pointermove', (e) => {
    tapMove(e);
    if (e.pointerId !== lookPid) return;
    onLook(e.clientX - last.x, e.clientY - last.y);
    last = { x: e.clientX, y: e.clientY };
  });
  ['pointerup', 'pointercancel'].forEach((ev) => lookZone.addEventListener(ev, (e) => { tapEnd(e); if (e.pointerId === lookPid) lookPid = null; }));

  const run = $('tb-sprint');
  run.addEventListener('click', () => { touch.sprint = !touch.sprint; run.classList.toggle('on', touch.sprint); });
  $('tb-menu').addEventListener('click', onMenu);
  $('tb-chat').addEventListener('click', () => document.dispatchEvent(new CustomEvent('open-chat')));
  // block long-press menus / text selection / pull-to-refresh on the game surface
  document.addEventListener('contextmenu', (e) => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}
/**
 * Keep CSS vars in sync with the *visual* viewport (shrinks when the on-screen keyboard opens).
 * --vvh / --vvt are used by the editor, waiting-room panel and dialogs.
 */
export function initViewport() {
  const root = document.documentElement;
  const update = () => {
    const vv = window.visualViewport;
    const h = vv ? vv.height : innerHeight;
    root.style.setProperty('--vvh', `${Math.round(h)}px`);
    root.style.setProperty('--vvt', `${Math.round(vv ? vv.offsetTop : 0)}px`);
    const kb = isTouch && vv && vv.height < innerHeight * 0.78;
    document.body.classList.toggle('kb', !!kb);
    const compact = isTouch || innerWidth < 900 || innerHeight < 520;
    document.body.classList.toggle('compact', compact);
    document.body.classList.toggle('portrait', innerHeight > innerWidth);
    window.scrollTo(0, 0);
  };
  update();
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', () => setTimeout(update, 250));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', update);
    window.visualViewport.addEventListener('scroll', update);
  }
}