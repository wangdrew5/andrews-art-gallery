// Scene engine for the viewing room. Each theme in js/themes/ registers itself here.
//
// Scene.register(name, {
//   label, ui: { bg, fg, muted, accent, panel, panelFg, font, bodyFont, ambient, lightColor, sheen },
//   dprCap,                                   // optional max device-pixel-ratio for heavy scenes
//   create(env) -> { resize?(), frame(t, dt), click?(x, y) }
// })
//
// env gives every theme: canvas, ctx, w, h, dpr, mouse (smoothed), art, img, palette,
// paint (the painting's on-screen rect), light (theme may move it), noise helpers and utilities.
(function () {
  // ---------- simplex noise (Gustavson), seeded ----------
  function makeNoise(seed = 1) {
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    let s = seed >>> 0 || 1;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    const perm = new Uint8Array(512), pm12 = new Uint8Array(512);
    for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; pm12[i] = perm[i] % 12; }
    const g3 = new Float32Array([1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1]);
    const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6, F3 = 1 / 3, G3 = 1 / 6;

    function n2(xin, yin) {
      let n0 = 0, n1 = 0, n2v = 0;
      const s2 = (xin + yin) * F2, i = Math.floor(xin + s2), j = Math.floor(yin + s2);
      const t = (i + j) * G2, x0 = xin - (i - t), y0 = yin - (j - t);
      const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
      const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
      const ii = i & 255, jj = j & 255;
      let t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 > 0) { const g = pm12[ii + perm[jj]] * 3; t0 *= t0; n0 = t0 * t0 * (g3[g] * x0 + g3[g + 1] * y0); }
      let t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 > 0) { const g = pm12[ii + i1 + perm[jj + j1]] * 3; t1 *= t1; n1 = t1 * t1 * (g3[g] * x1 + g3[g + 1] * y1); }
      let t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 > 0) { const g = pm12[ii + 1 + perm[jj + 1]] * 3; t2 *= t2; n2v = t2 * t2 * (g3[g] * x2 + g3[g + 1] * y2); }
      return 70 * (n0 + n1 + n2v);
    }
    function n3(xin, yin, zin) {
      let n0, n1, n2v, n3v;
      const s3 = (xin + yin + zin) * F3, i = Math.floor(xin + s3), j = Math.floor(yin + s3), k = Math.floor(zin + s3);
      const t = (i + j + k) * G3, x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
      let i1, j1, k1, i2, j2, k2;
      if (x0 >= y0) {
        if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
        else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
        else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
      } else {
        if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
        else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
        else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      }
      const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
      const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
      const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
      const ii = i & 255, jj = j & 255, kk = k & 255;
      const c = (tt, g, x, y, z) => { if (tt < 0) return 0; tt *= tt; return tt * tt * (g3[g] * x + g3[g + 1] * y + g3[g + 2] * z); };
      n0 = c(0.6 - x0 * x0 - y0 * y0 - z0 * z0, pm12[ii + perm[jj + perm[kk]]] * 3, x0, y0, z0);
      n1 = c(0.6 - x1 * x1 - y1 * y1 - z1 * z1, pm12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3, x1, y1, z1);
      n2v = c(0.6 - x2 * x2 - y2 * y2 - z2 * z2, pm12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3, x2, y2, z2);
      n3v = c(0.6 - x3 * x3 - y3 * y3 - z3 * z3, pm12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3, x3, y3, z3);
      return 32 * (n0 + n1 + n2v + n3v);
    }
    function fbm2(x, y, oct = 4) { let a = 0.5, f = 1, s = 0; for (let i = 0; i < oct; i++) { s += a * n2(x * f, y * f); f *= 2; a *= 0.5; } return s; }
    return { n2, n3, fbm2, rnd };
  }

  // ---------- small utilities ----------
  const U = {
    lerp: (a, b, t) => a + (b - a) * t,
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    smooth: (t) => t * t * (3 - 2 * t),
    TAU: Math.PI * 2,
    rand: (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)),
    pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
    hex(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; },
    rgba(c, a = 1) { const [r, g, b] = typeof c === 'string' ? U.hex(c) : c; return `rgba(${r | 0},${g | 0},${b | 0},${a})`; },
    mix(c1, c2, t) { const a = typeof c1 === 'string' ? U.hex(c1) : c1, b = typeof c2 === 'string' ? U.hex(c2) : c2; return [U.lerp(a[0], b[0], t), U.lerp(a[1], b[1], t), U.lerp(a[2], b[2], t)]; },
    offscreen(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; },
    // film grain tile, drawn once and reused as a pattern
    grain(size = 220, alpha = 0.08, tone = 0) {
      const c = U.offscreen(size, size), x = c.getContext('2d'), d = x.createImageData(size, size);
      for (let i = 0; i < d.data.length; i += 4) {
        const v = Math.random() * 255;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = tone ? tone : v;
        d.data[i + 3] = Math.random() * 255 * alpha;
      }
      x.putImageData(d, 0, 0);
      return c;
    },
    radial(ctx, x, y, r, stops) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
      stops.forEach(([o, c]) => g.addColorStop(o, c));
      return g;
    },
  };

  // ---------- palette extraction for the "auto" theme ----------
  function extractPalette(img) {
    try {
      const S = 64, c = U.offscreen(S, S), x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, S, S);
      const d = x.getImageData(0, 0, S, S).data, buckets = new Map();
      for (let i = 0; i < d.length; i += 4) {
        const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
        const b = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
        b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; b.n++;
        buckets.set(key, b);
      }
      const cols = [...buckets.values()].map((b) => ({ c: [b.r / b.n, b.g / b.n, b.b / b.n], n: b.n }))
        .map((o) => { const [r, g, b] = o.c, mx = Math.max(r, g, b), mn = Math.min(r, g, b); o.sat = mx ? (mx - mn) / mx : 0; o.lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255; o.score = o.n * (0.4 + o.sat); return o; })
        .sort((a, b) => b.score - a.score);
      const out = [];
      for (const o of cols) {
        if (out.every((p) => Math.hypot(p.c[0] - o.c[0], p.c[1] - o.c[1], p.c[2] - o.c[2]) > 60)) out.push(o);
        if (out.length >= 6) break;
      }
      out.sort((a, b) => a.lum - b.lum);
      return out.map((o) => o.c);
    } catch { return null; }
  }

  const themes = {};
  const Scene = { themes, U, makeNoise, extractPalette, register(name, def) { themes[name] = def; } };

  // ---------- runner ----------
  Scene.run = function ({ canvas, art, img, theme, getPaintRect, onLight }) {
    const def = themes[theme] || themes.auto;
    const ctx = canvas.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mouse = { x: innerWidth / 2, y: innerHeight * 0.45, tx: innerWidth / 2, ty: innerHeight * 0.45, nx: 0, ny: 0, vx: 0, vy: 0, speed: 0, active: false, down: false, idle: 99 };
    const env = {
      canvas, ctx, art, img, mouse, U, def,
      noise: makeNoise((art.id || 'x').split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)),
      palette: extractPalette(img),
      paint: { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0 },
      light: { x: mouse.x, y: mouse.y, color: def.ui?.lightColor || '#fff3dc', intensity: 1 },
      w: 0, h: 0, dpr: 1, time: 0, state: {},
      emit: (type, data) => { if (window.Sound) Sound.emit(type, data); },
    };
    let inst, quality = 1;

    function sizeCanvas() {
      env.dpr = Math.max(0.5, Math.min(window.devicePixelRatio || 1, def.dprCap || 1.5) * quality);
      env.w = innerWidth; env.h = innerHeight;
      canvas.width = Math.round(env.w * env.dpr); canvas.height = Math.round(env.h * env.dpr);
      canvas.style.width = env.w + 'px'; canvas.style.height = env.h + 'px';
      ctx.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
    }
    function resize() {
      sizeCanvas();
      Object.assign(env.paint, getPaintRect());
      inst && inst.resize && inst.resize();
    }

    const onMove = (x, y) => { mouse.tx = x; mouse.ty = y; mouse.active = true; mouse.idle = 0; };
    addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY), { passive: true });
    addEventListener('pointerdown', (e) => { mouse.down = true; onMove(e.clientX, e.clientY); });
    addEventListener('pointerup', () => { mouse.down = false; });
    document.addEventListener('pointerleave', () => { mouse.active = false; });
    canvas.addEventListener('click', (e) => { inst && inst.click && inst.click(e.clientX, e.clientY); if (window.Sound) Sound.click(e.clientX, e.clientY); });

    resize();
    inst = def.create(env);
    let rt;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });

    let last = performance.now(), slowAvg = 1 / 60, frames = 0;
    function loop(now) {
      if (Scene.paused) { last = now; requestAnimationFrame(loop); return; } // background switched off
      const raw = (now - last) / 1000;
      // rAF timestamps can land slightly before performance.now() at start-up: never step backwards
      let dt = Math.max(0, Math.min(0.05, raw)); last = Math.max(last, now);
      // adaptive quality: if this machine can't hold ~40fps, render at a lower resolution
      if (raw < 0.25 && document.visibilityState === 'visible') {
        slowAvg += (raw - slowAvg) * 0.05;
        if (++frames > 90 && slowAvg > 1 / 40 && quality > 0.55) { quality *= 0.8; frames = 0; slowAvg = 1 / 60; sizeCanvas(); }
      }
      if (reduce) dt *= 0.35;
      env.time += dt;
      mouse.idle += dt;
      // when nobody is moving the mouse, let an invisible visitor wander so the room stays alive
      if (mouse.idle > 4) {
        const t = env.time * 0.18;
        mouse.tx = env.w * (0.5 + 0.34 * Math.sin(t * 1.3) * Math.cos(t * 0.7));
        mouse.ty = env.h * (0.45 + 0.28 * Math.sin(t * 0.9 + 1.2));
      }
      const px = mouse.x, py = mouse.y, k = 1 - Math.pow(0.0009, dt);
      mouse.x += (mouse.tx - mouse.x) * k; mouse.y += (mouse.ty - mouse.y) * k;
      mouse.vx = (mouse.x - px) / Math.max(dt, 1e-3); mouse.vy = (mouse.y - py) / Math.max(dt, 1e-3);
      mouse.speed = Math.hypot(mouse.vx, mouse.vy);
      mouse.nx = env.w ? (mouse.x / env.w) * 2 - 1 : 0; mouse.ny = env.h ? (mouse.y / env.h) * 2 - 1 : 0; // a hidden tab can briefly be 0 px wide
      env.light.x = mouse.x; env.light.y = mouse.y;

      if (!Number.isFinite(mouse.x) || !Number.isFinite(mouse.y)) Object.assign(mouse, { x: env.w / 2, y: env.h / 2, tx: env.w / 2, ty: env.h / 2, vx: 0, vy: 0, speed: 0 });
      // one bad frame must never stop the room
      try { inst.frame(env.time, dt); } catch (e) { if (!loop.warned) { console.warn('scene frame error', e); loop.warned = true; } }
      onLight && onLight(env.light, mouse);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    Scene.current = { env, get inst() { return inst; } }; // handy for debugging in the console
    return { env, resize };
  };

  window.Scene = Scene;
})();
