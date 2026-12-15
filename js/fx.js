// Small visual helpers: confetti and number count-up.
let parts = [], raf = 0;
export function confetti(ms = 3500, power = 1) {
  const cv = document.getElementById('confetti'); if (!cv) return;
  cv.width = innerWidth; cv.height = innerHeight;
  const g = cv.getContext('2d');
  const colors = ['#ffd34a', '#ff7a2a', '#6bff8a', '#57f0ff', '#c79aff', '#ff5a8a'];
  const n = Math.round(160 * power);
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0;
    parts.push({ x: left ? -10 : cv.width + 10, y: cv.height * (0.5 + Math.random() * 0.3), vx: (left ? 1 : -1) * (6 + Math.random() * 12), vy: -(8 + Math.random() * 16), w: 6 + Math.random() * 7, h: 4 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[i % colors.length], life: 1 });
  }
  const end = performance.now() + ms;
  cancelAnimationFrame(raf);
  const tick = () => {
    g.clearRect(0, 0, cv.width, cv.height);
    parts.forEach((p) => {
      p.vy += 0.38; p.vx *= 0.992; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      if (performance.now() > end) p.life -= 0.03;
      g.save(); g.globalAlpha = Math.max(0, p.life); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
    });
    parts = parts.filter((p) => p.life > 0 && p.y < cv.height + 40);
    if (parts.length) raf = requestAnimationFrame(tick); else g.clearRect(0, 0, cv.width, cv.height);
  };
  tick();
}

/** animate an element's text from a to b (integers or formatter) */
export function countUp(el, to, ms = 700, fmt = (v) => String(Math.round(v))) {
  const t0 = performance.now();
  const f = (t) => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(to * e);
    if (k < 1) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}