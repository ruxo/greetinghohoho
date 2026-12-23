/* Light snowfall drawn on a canvas over the scene. */
(function (G) {
  "use strict";
  function start(canvas) {
    const ctx = canvas.getContext("2d");
    const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, raf = 0, flakes = [];
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.max(1, w * dpr); canvas.height = Math.max(1, h * dpr);
      const n = Math.round((w * h) / 9000);
      flakes = Array.from({ length: Math.min(n, 220) }, () => mk(true));
    }
    function mk(anyY) {
      return { x: Math.random() * w, y: anyY ? Math.random() * h : -8, r: 0.8 + Math.random() * 2.4, v: 0.25 + Math.random() * 0.8, ph: Math.random() * 6.28 };
    }
    function tick() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (const f of flakes) {
        if (!still) {
          f.y += f.v; f.ph += 0.01;
          f.x += Math.sin(f.ph) * 0.35;
          if (f.y > h + 8) Object.assign(f, mk(false));
        }
        ctx.globalAlpha = 0.35 + f.r / 5;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }
      raf = still ? 0 : requestAnimationFrame(tick);
    }
    const ro = new ResizeObserver(() => { resize(); if (still) tick(); });
    ro.observe(canvas);
    resize();
    tick();
    return { stop() { cancelAnimationFrame(raf); ro.disconnect(); } };
  }
  G.snow = { start };
})(window.Greeting = window.Greeting || {});
