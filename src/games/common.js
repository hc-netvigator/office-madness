/* Shared helpers for mini games: fitted canvas, game loop, pointer mapping. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  OM.games = OM.games || {};

  /* A canvas with a fixed logical size (w×h) scaled to fit `host`. */
  function fitCanvas(host, w, h) {
    const cv = document.createElement('canvas');
    cv.className = 'gcanvas';
    host.appendChild(cv);
    const ctx = cv.getContext('2d');
    const view = { w, h, scale: 1, cv, ctx };
    function resize() {
      const r = host.getBoundingClientRect();
      const scale = Math.max(0.2, Math.min(r.width / w, r.height / h));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.style.width = w * scale + 'px';
      cv.style.height = h * scale + 'px';
      cv.width = Math.round(w * scale * dpr);
      cv.height = Math.round(h * scale * dpr);
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
      view.scale = scale;
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    view.toLocal = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: ((e.clientX - r.left) * w) / r.width, y: ((e.clientY - r.top) * h) / r.height };
    };
    view.destroy = () => ro.disconnect();
    return view;
  }

  /* rAF loop; dt in seconds, clamped so a background tab can't teleport things */
  function loop(fn) {
    let last = performance.now(), id = 0, alive = true;
    const step = (now) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden && document.querySelector('#menu').hidden) fn(dt);
      if (alive) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => { alive = false; cancelAnimationFrame(id); };
  }

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  OM.g = { fitCanvas, loop, rand, pick, shuffle, roundRect };
  OM.debug = OM.debug || {};
})(typeof window !== 'undefined' ? window : globalThis);
