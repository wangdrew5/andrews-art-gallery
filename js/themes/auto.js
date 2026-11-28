// Auto: the scene for anything Andrew hangs later, built entirely from the painting itself.
//
// The painting is analysed when the room opens: its colours, how bright and warm it is, how busy
// its detail is, and which way its brushwork and edges run. The wall then becomes a living,
// hand-painted extension of the picture: thousands of strokes, each in the painting's own colour
// at that spot, flow along the painting's own contours and keep repainting the room. The cursor
// stirs the paint, and raking light picks out each stroke's ridge.
//
// The lighting is chosen from the painting's mood:
//   nocturne    (dark works)   spotlit room, darkness carved by a beam that follows the cursor, dust in the light
//   luminous    (bright works) dappled sunlight, drifting petals in the painting's accents, a soft lens flare
//   atmospheric (in between)   rolling mist in the painting's colours and god-rays from the cursor
// Click to burst fresh paint outward.
Scene.register('auto', {
  label: 'Auto',
  dprCap: 1.25,
  ui: {
    bg: '#121110', fg: '#f4efe6', muted: 'rgba(244,239,230,.62)', accent: '#d9b46a',
    panel: 'rgba(18,17,16,.82)', panelFg: '#f4efe6',
    font: '"Cormorant Garamond", Georgia, serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 2px 16px rgba(0,0,0,.8)', lightColor: '#fff4e0', sheen: 0.5, ambient: 0.86,
  },
  create(env) {
    const { ctx, U, noise } = env;
    const PI = Math.PI;
    const A = analyse(env.img) || synthetic(env.palette);
    const pal = (env.palette && env.palette.length >= 3) ? env.palette : A.palette;
    const byLum = [...pal].sort((a, b) => lum(a) - lum(b));
    const darkest = byLum[0], brightest = byLum[byLum.length - 1];
    const accents = pal.filter((c) => sat(c) > 0.25);
    const brights = accents.length >= 2 ? accents : pal.slice(1);
    const accent = [...pal].sort((a, b) => sat(b) * (0.4 + lum(b)) - sat(a) * (0.4 + lum(a)))[0];
    const mode = A.avgL < 0.38 ? 'nocturne' : A.avgL > 0.56 ? 'luminous' : 'atmospheric';
    env.state.mode = mode;
    const warm = A.warmth > 0.03;
    const lightRGB = U.mix(warm ? '#ffd6a0' : '#e4eeff', U.mix(brightest, [255, 255, 255], 0.5), 0.35);
    const lightHex = '#' + lightRGB.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

    // ---------- dress the UI in the painting's colours ----------
    const css = (k, v) => document.documentElement.style.setProperty(k, v);
    const deep = U.mix(darkest, [6, 6, 8], 0.55);
    if (mode === 'luminous') {
      const paper = U.mix(brightest, [250, 248, 242], 0.6);
      const ink = U.mix(darkest, [10, 10, 12], 0.5);
      css('--panel', U.rgba(paper, 0.86)); css('--panel-fg', U.rgba(ink)); css('--fg', U.rgba(ink));
      css('--muted', U.rgba(ink, 0.62)); css('--caption-shadow', '0 1px 0 rgba(255,255,255,.5)');
      css('--accent', U.rgba(U.mix(accent, ink, 0.25)));
      css('--bg', U.rgba(paper)); document.body.style.background = U.rgba(paper);
    } else {
      css('--panel', U.rgba(U.mix(deep, [0, 0, 0], 0.15), 0.82));
      css('--accent', U.rgba(U.mix(accent, [255, 240, 210], 0.3)));
      css('--bg', U.rgba(deep)); document.body.style.background = U.rgba(deep);
    }

    const M = 40; // paint layer overhang, so parallax never shows an edge
    let PW, PH, paint, pc, base, scale, ox, oy, grain, dark, dc, mist;
    let parts = [], bursts = [], rings = [], bokeh = [], motes = [], petals = [], dapples = [];
    let strokeW = 4, sizeK = 1;

    // ---------- analysis ----------
    function lum(c) { return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
    function sat(c) { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; }

    function analyse(img) {
      try {
        const iw = img.naturalWidth, ih = img.naturalHeight;
        if (!iw || !ih) return null;
        const k = Math.min(1, 220 / Math.max(iw, ih));
        const W = Math.max(16, Math.round(iw * k)), H = Math.max(16, Math.round(ih * k)), N = W * H;
        const c = U.offscreen(W, H), x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0, W, H);
        const d = x.getImageData(0, 0, W, H).data; // throws if the host blocked cross-origin reads
        const rgb = new Uint8ClampedArray(N * 3), L = new Float32Array(N);
        let sL = 0, sS = 0, sW = 0, sL2 = 0;
        for (let i = 0; i < N; i++) {
          const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
          rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b;
          const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          L[i] = l; sL += l; sL2 += l * l; sW += (r - b) / 255;
          const mx = Math.max(r, g, b); sS += mx ? (mx - Math.min(r, g, b)) / mx : 0;
        }
        // structure tensor: which way the painting's edges and strokes run
        const jxx = new Float32Array(N), jyy = new Float32Array(N), jxy = new Float32Array(N);
        let sMag = 0;
        for (let y = 1; y < H - 1; y++) for (let xx = 1; xx < W - 1; xx++) {
          const i = y * W + xx;
          const gx = (L[i - W + 1] + 2 * L[i + 1] + L[i + W + 1]) - (L[i - W - 1] + 2 * L[i - 1] + L[i + W - 1]);
          const gy = (L[i + W - 1] + 2 * L[i + W] + L[i + W + 1]) - (L[i - W - 1] + 2 * L[i - W] + L[i - W + 1]);
          jxx[i] = gx * gx; jyy[i] = gy * gy; jxy[i] = gx * gy; sMag += Math.hypot(gx, gy);
        }
        for (const arr of [jxx, jyy, jxy]) { blur(arr, W, H, 3); blur(arr, W, H, 3); }
        const ang = new Float32Array(N), coh = new Float32Array(N);
        for (let i = 0; i < N; i++) {
          const a = jxx[i], b = jyy[i], cc = jxy[i];
          ang[i] = 0.5 * Math.atan2(2 * cc, a - b) + PI / 2;
          coh[i] = Math.sqrt((a - b) * (a - b) + 4 * cc * cc) / (a + b + 1e-6);
        }
        const avgL = sL / N;
        return {
          W, H, rgb, ang, coh, canvas: c, avgL, avgSat: sS / N, warmth: sW / N,
          edge: sMag / N, contrast: Math.sqrt(Math.max(0, sL2 / N - avgL * avgL)), palette: null,
        };
      } catch { return null; }
    }
    function blur(a, W, H, r) {
      const t = new Float32Array(a.length);
      for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * W + U.clamp(x, 0, W - 1)]; for (let x = 0; x < W; x++) { t[y * W + x] = s / (2 * r + 1); s += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)]; } }
      for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[U.clamp(y, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { a[y * W + x] = s / (2 * r + 1); s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
    }
    // when the image host won't let us read pixels, paint a field from the palette instead
    function synthetic(p) {
      const palette = (p && p.length >= 3) ? p : [[40, 34, 30], [96, 70, 52], [150, 120, 84], [196, 168, 120], [110, 130, 150]];
      const W = 96, H = 96, N = W * H, rgb = new Uint8ClampedArray(N * 3), ang = new Float32Array(N), coh = new Float32Array(N);
      const c = U.offscreen(W, H), x = c.getContext('2d'), id = x.createImageData(W, H);
      let sL = 0, sW = 0;
      for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
        const i = y * W + xx, n = (noise.fbm2(xx * 0.03, y * 0.03, 3) * 0.5 + 0.5) * (palette.length - 1);
        const j = U.clamp(Math.floor(n), 0, palette.length - 2), col = U.mix(palette[j], palette[j + 1], n - j);
        rgb[i * 3] = col[0]; rgb[i * 3 + 1] = col[1]; rgb[i * 3 + 2] = col[2];
        id.data.set([col[0], col[1], col[2], 255], i * 4);
        ang[i] = noise.n2(xx * 0.02 + 5, y * 0.02) * PI; coh[i] = 0.35;
        sL += lum(col); sW += (col[0] - col[2]) / 255;
      }
      x.putImageData(id, 0, 0);
      return { W, H, rgb, ang, coh, canvas: c, avgL: sL / N, avgSat: 0.3, warmth: sW / N, edge: 0.15, contrast: 0.2, palette };
    }

    // ---------- building the room ----------
    function idx(px, py) {
      const u = U.clamp(((px - ox) / scale) | 0, 0, A.W - 1), v = U.clamp(((py - oy) / scale) | 0, 0, A.H - 1);
      return v * A.W + u;
    }
    function colorAt(i, jitter) {
      const k = 1 + jitter;
      return `rgb(${Math.min(255, A.rgb[i * 3] * k) | 0},${Math.min(255, A.rgb[i * 3 + 1] * k) | 0},${Math.min(255, A.rgb[i * 3 + 2] * k) | 0})`;
    }

    function build() {
      const { w, h } = env;
      PW = w + M * 2; PH = h + M * 2;
      scale = Math.max(PW / A.W, PH / A.H);
      ox = (PW - A.W * scale) / 2; oy = (PH - A.H * scale) / 2;
      sizeK = U.clamp(Math.min(w, h) / 900, 0.6, 1.5);
      strokeW = U.clamp(6.2 - A.edge * 9, 2.4, 6) * sizeK;

      // underlayer: the painting blown up and softened to pure colour and light
      base = U.offscreen(PW, PH);
      const b = base.getContext('2d');
      const tiny = U.offscreen(Math.max(4, Math.round(A.W / 9)), Math.max(4, Math.round(A.H / 9)));
      tiny.getContext('2d').drawImage(A.canvas, 0, 0, tiny.width, tiny.height);
      b.imageSmoothingQuality = 'high';
      b.drawImage(tiny, ox, oy, A.W * scale, A.H * scale);
      b.fillStyle = mode === 'nocturne' ? 'rgba(0,0,0,.35)' : mode === 'luminous' ? 'rgba(255,252,245,.12)' : 'rgba(0,0,0,.12)';
      b.fillRect(0, 0, PW, PH);

      paint = U.offscreen(PW, PH); pc = paint.getContext('2d');
      pc.drawImage(base, 0, 0); pc.lineCap = 'round';
      // underpainting: the whole wall gets brushed in before you arrive
      const count = Math.round(PW * PH / 70);
      for (let n = 0; n < count; n++) {
        const x = Math.random() * PW, y = Math.random() * PH, i = idx(x, y);
        const a = A.ang[i] + (1 - Math.min(1, A.coh[i] * 1.5)) * noise.n2(x * 0.004, y * 0.004) * 1.4;
        const wd = strokeW * U.rand(0.6, 1.4), len = wd * U.rand(2.2, 4.5);
        stroke(pc, x, y, a, len, wd, colorAt(i, U.rand(-0.08, 0.1)), U.rand(0.35, 0.75), n % 3 === 0);
      }

      parts = Array.from({ length: Math.round(U.clamp(w * h / 800, 600, 1800)) }, () => spawn({}));
      grain = ctx.createPattern(U.grain(220, 0.08), 'repeat');
      dark = U.offscreen(Math.ceil(w / 2), Math.ceil(h / 2)); dc = dark.getContext('2d'); dc.scale(0.5, 0.5);
      bokeh = Array.from({ length: 46 }, () => ({ x: Math.random() * w, y: Math.random() * h, z: U.rand(0.2, 1), col: U.pick(brights), p: Math.random() * 10, vx: 0, vy: 0 }));
      motes = Array.from({ length: 220 }, () => ({ x: Math.random() * w, y: Math.random() * h, p: Math.random() * 100, s: U.rand(0.6, 1.8) }));
      petals = Array.from({ length: mode === 'luminous' ? 46 : 0 }, () => newPetal(true));
      dapples = Array.from({ length: 16 }, (_, i) => ({ p: i * 7.1, r: U.rand(60, 180) * sizeK }));
      if (mode === 'atmospheric') buildMist();
    }

    function buildMist() {
      const fw = 1024, fh = 300;
      mist = U.offscreen(fw, fh); const m = mist.getContext('2d');
      const tints = brights.length ? brights : pal;
      for (let k = 0; k < 120; k++) {
        const r = U.rand(40, 120), x = Math.random() * fw, y = fh / 2 + U.rand(-1, 1) * (fh / 2 - r - 2);
        const col = U.mix(U.pick(tints), [255, 255, 255], 0.55);
        for (const o of [-fw, 0, fw]) { m.fillStyle = U.radial(m, x + o, y, r, [[0, U.rgba(col, 0.2)], [1, U.rgba(col, 0)]]); m.fillRect(x + o - r, y - r, r * 2, r * 2); }
      }
    }

    function stroke(c, x, y, a, len, wd, col, alpha, ridge) {
      const dx = Math.cos(a) * len * 0.5, dy = Math.sin(a) * len * 0.5;
      c.globalAlpha = alpha; c.strokeStyle = col; c.lineWidth = wd;
      c.beginPath(); c.moveTo(x - dx, y - dy); c.lineTo(x + dx, y + dy); c.stroke();
      if (ridge) {
        // the lit ridge of thick paint, on the side facing the light
        const lx = env.mouse.x + M - x, ly = env.mouse.y + M - y, ll = Math.hypot(lx, ly) + 1;
        const nx = (-Math.sin(a)), ny = Math.cos(a), side = (nx * lx + ny * ly) / ll > 0 ? 1 : -1;
        const off = wd * 0.3 * side;
        c.globalAlpha = alpha * 0.3; c.strokeStyle = 'rgba(255,250,240,.85)'; c.lineWidth = Math.max(0.6, wd * 0.22);
        c.beginPath(); c.moveTo(x - dx * 0.8 + nx * off, y - dy * 0.8 + ny * off); c.lineTo(x + dx * 0.8 + nx * off, y + dy * 0.8 + ny * off); c.stroke();
        c.globalAlpha = alpha * 0.35; c.strokeStyle = 'rgba(0,0,0,.8)';
        c.beginPath(); c.moveTo(x - dx * 0.8 - nx * off, y - dy * 0.8 - ny * off); c.lineTo(x + dx * 0.8 - nx * off, y + dy * 0.8 - ny * off); c.stroke();
      }
      c.globalAlpha = 1;
    }

    function spawn(p) {
      p.x = Math.random() * PW; p.y = Math.random() * PH; p.age = 0; p.life = U.rand(0.8, 2.6);
      p.dir = Math.random() * PI * 2; p.wd = strokeW * U.rand(0.5, 1.2); p.ridge = Math.random() < 0.35;
      p.jit = U.rand(-0.1, 0.12);
      return p;
    }
    function newPetal(anywhere) {
      return { x: Math.random() * env.w, y: anywhere ? Math.random() * env.h : -20, r: U.rand(4, 9) * sizeK, rot: Math.random() * 6, vr: U.rand(-1.5, 1.5), flip: Math.random() * 6, vy: U.rand(14, 34), vx: U.rand(8, 24), col: U.pick(brights.length ? brights : pal) };
    }

    build();

    // ---------- one frame ----------
    return {
      resize: build,
      click(x, y) {
        for (let k = 0; k < 70; k++) {
          const a = (k / 70) * PI * 2 + U.rand(-0.05, 0.05);
          bursts.push({ x: x + M, y: y + M, dir: a, sp: U.rand(120, 320), age: 0, life: U.rand(0.5, 1.1), wd: strokeW * U.rand(0.7, 1.4) });
        }
        rings.push({ x, y, r: 10, age: 0 });
        for (const b of bokeh) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) + 1; b.vx += (dx / d) * 420 * b.z; b.vy += (dy / d) * 420 * b.z; }
      },
      frame(t, dt) {
        const { w, h, mouse, paint: pr } = env;
        const mx = mouse.x + M, my = mouse.y + M;

        // slowly re-glaze with the underlayer so the wall keeps evolving instead of saturating
        pc.globalAlpha = 0.012; pc.drawImage(base, 0, 0); pc.globalAlpha = 1;

        // live brushwork following the painting's own contours
        for (const p of parts) {
          p.age += dt;
          if (p.age > p.life || p.x < 0 || p.x > PW || p.y < 0 || p.y > PH) { spawn(p); continue; }
          const i = idx(p.x, p.y);
          let a = A.ang[i];
          if (Math.cos(a - p.dir) < 0) a += PI; // contours have no arrow, keep going the same way
          const na = noise.n3(p.x * 0.0018, p.y * 0.0018, t * 0.04) * PI * 2;
          const wgt = U.clamp(A.coh[i] * 1.7, 0.15, 0.95);
          let vx = Math.cos(a) * wgt + Math.cos(na) * (1 - wgt), vy = Math.sin(a) * wgt + Math.sin(na) * (1 - wgt);
          // the cursor stirs the paint
          const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy, R = 190 * sizeK;
          const f = Math.exp(-d2 / (2 * R * R)) * (1.4 + Math.min(3, mouse.speed * 0.004));
          const dd = Math.sqrt(d2) + 1;
          vx += (-dy / dd) * f; vy += (dx / dd) * f;
          p.dir = Math.atan2(vy, vx);
          const sp = 55 * sizeK, nx = p.x + Math.cos(p.dir) * sp * dt, ny = p.y + Math.sin(p.dir) * sp * dt;
          const fade = Math.sin((p.age / p.life) * PI);
          stroke(pc, (p.x + nx) / 2, (p.y + ny) / 2, p.dir, p.wd * 2.2, p.wd, colorAt(i, p.jit), 0.5 * fade, p.ridge);
          p.x = nx; p.y = ny;
        }
        bursts = bursts.filter((b) => (b.age += dt) < b.life);
        for (const b of bursts) {
          const i = idx(b.x, b.y), nx = b.x + Math.cos(b.dir) * b.sp * dt, ny = b.y + Math.sin(b.dir) * b.sp * dt;
          b.sp *= 0.97; b.dir += noise.n2(b.x * 0.01, t) * 0.08;
          stroke(pc, (b.x + nx) / 2, (b.y + ny) / 2, b.dir, b.wd * 2.6, b.wd, colorAt(i, 0.12), 0.7 * (1 - b.age / b.life), true);
          b.x = nx; b.y = ny;
        }

        ctx.drawImage(paint, -M - mouse.nx * M * 0.6, -M - mouse.ny * M * 0.4, PW, PH);

        // the painting's light spills onto the wall around it
        ctx.save();
        ctx.globalCompositeOperation = mode === 'luminous' ? 'soft-light' : 'screen';
        const avg = U.mix(brightest, pal[Math.floor(pal.length / 2)], 0.5);
        ctx.fillStyle = U.radial(ctx, pr.cx, pr.cy, Math.max(pr.w, pr.h) * 1.1, [[0.3, U.rgba(avg, 0.28)], [1, U.rgba(avg, 0)]]);
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        if (mode === 'nocturne') nocturne(t, dt);
        else if (mode === 'luminous') luminous(t, dt);
        else atmospheric(t, dt);

        // bokeh floating at different depths
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        for (const b of bokeh) {
          b.vx *= 0.96; b.vy *= 0.96;
          b.x += (b.vx + noise.n2(b.p, t * 0.08) * 12 * b.z) * dt; b.y += (b.vy - 7 * b.z) * dt;
          if (b.y < -60) { b.y = h + 60; b.x = Math.random() * w; } if (b.y > h + 60) b.y = -60;
          if (b.x < -60) b.x = w + 60; if (b.x > w + 60) b.x = -60;
          const px = b.x - mouse.nx * 70 * b.z, py = b.y - mouse.ny * 45 * b.z;
          const r = (6 + b.z * 24) * sizeK, near = Math.exp(-((px - mouse.x) ** 2 + (py - mouse.y) ** 2) / (2 * 300 * 300));
          const a = (0.08 + 0.2 * (1 - b.z)) * (0.6 + 0.4 * Math.sin(t + b.p)) + near * 0.15;
          ctx.fillStyle = U.radial(ctx, px, py, r, [[0, U.rgba(U.mix(b.col, [255, 255, 255], 0.35), a)], [0.75, U.rgba(b.col, a * 0.6)], [1, U.rgba(b.col, 0)]]);
          ctx.beginPath(); ctx.arc(px, py, r, 0, PI * 2); ctx.fill();
        }
        // click rings
        rings = rings.filter((r) => (r.age += dt) < 1.4);
        for (const r of rings) {
          r.r += dt * 420;
          ctx.strokeStyle = U.rgba(lightRGB, 0.5 * (1 - r.age / 1.4)); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, PI * 2); ctx.stroke();
        }
        ctx.restore();

        // vignette and grain
        ctx.save();
        ctx.fillStyle = U.radial(ctx, w / 2, h / 2, Math.max(w, h) * 0.78, [[0.45, U.rgba(deep, 0)], [1, U.rgba(deep, mode === 'luminous' ? 0.35 : 0.6)]]);
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, w, h);
        ctx.restore();

        env.light.color = lightHex;
      },
    };

    // ---------- moods ----------
    function nocturne(t, dt) {
      const { w, h, mouse } = env;
      const flick = 0.94 + 0.06 * noise.n2(t * 2.2, 3);
      const R = Math.max(w, h) * 0.4 * flick;
      // darkness, carved by the beam and a little glow around the painting
      dc.globalCompositeOperation = 'source-over';
      dc.clearRect(0, 0, w, h);
      dc.fillStyle = U.rgba(U.mix(deep, [0, 0, 0], 0.4), 0.84); dc.fillRect(0, 0, w, h);
      dc.globalCompositeOperation = 'destination-out';
      dc.fillStyle = U.radial(dc, mouse.x, mouse.y, R, [[0, 'rgba(0,0,0,1)'], [0.35, 'rgba(0,0,0,.75)'], [1, 'rgba(0,0,0,0)']]);
      dc.fillRect(0, 0, w, h);
      const pr = env.paint;
      dc.fillStyle = U.radial(dc, pr.cx, pr.cy, Math.max(pr.w, pr.h) * 0.95, [[0.4, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']]);
      dc.fillRect(0, 0, w, h);
      // the cone of the gallery spot from the ceiling
      const sx = w / 2 + (mouse.x - w / 2) * 0.55;
      const g = dc.createLinearGradient(sx, 0, mouse.x, mouse.y);
      g.addColorStop(0, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,.15)');
      dc.fillStyle = g;
      dc.beginPath(); dc.moveTo(sx - 26, -10); dc.lineTo(sx + 26, -10); dc.lineTo(mouse.x + R * 0.45, mouse.y); dc.lineTo(mouse.x - R * 0.45, mouse.y); dc.closePath(); dc.fill();
      ctx.drawImage(dark, 0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = U.radial(ctx, mouse.x, mouse.y, R * 1.1, [[0, U.rgba(lightRGB, 0.85)], [1, U.rgba(lightRGB, 0)]]);
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        m.x += (noise.n2(m.p, t * 0.06) * 9 + mouse.vx * 0.003) * dt; m.y += (noise.n2(m.p + 50, t * 0.06) * 7 + 3) * dt;
        if (m.y > h) m.y = 0; if (m.x < 0) m.x = w; if (m.x > w) m.x = 0;
        const near = Math.max(0, 1 - Math.hypot(m.x - mouse.x, m.y - mouse.y) / (R * 0.7));
        if (near <= 0) continue;
        ctx.fillStyle = U.rgba(lightRGB, near * 0.75 * (0.5 + 0.5 * Math.sin(t * 2 + m.p)));
        ctx.beginPath(); ctx.arc(m.x, m.y, m.s, 0, PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    function luminous(t, dt) {
      const { w, h, mouse } = env;
      ctx.save();
      // broad daylight from the cursor
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = U.radial(ctx, mouse.x, mouse.y, Math.max(w, h) * 0.6, [[0, 'rgba(255,253,245,.85)'], [1, 'rgba(255,253,245,0)']]);
      ctx.fillRect(0, 0, w, h);
      // dappled light through unseen leaves
      ctx.globalCompositeOperation = 'lighter';
      for (const d of dapples) {
        const x = w * (0.5 + 0.55 * noise.n2(d.p, t * 0.03)) + (mouse.x - w / 2) * 0.15;
        const y = h * (0.5 + 0.55 * noise.n2(d.p + 30, t * 0.03)) + (mouse.y - h / 2) * 0.1;
        const a = 0.05 + 0.05 * Math.sin(t * 0.7 + d.p);
        ctx.fillStyle = U.radial(ctx, x, y, d.r, [[0, U.rgba(lightRGB, a)], [0.6, U.rgba(lightRGB, a * 0.6)], [1, U.rgba(lightRGB, 0)]]);
        ctx.beginPath(); ctx.ellipse(x, y, d.r, d.r * 0.7, d.p, 0, PI * 2); ctx.fill();
      }
      // soft lens flare from the light through the centre of the room
      const cx = w / 2, cy = h / 2, fx = cx - mouse.x, fy = cy - mouse.y;
      [[0.4, 26, 0.07], [0.8, 60, 0.05], [1.3, 18, 0.08], [1.7, 90, 0.04]].forEach(([k, r, a], i) => {
        const col = i % 2 ? lightRGB : (brights[i % brights.length] || lightRGB);
        ctx.fillStyle = U.radial(ctx, mouse.x + fx * k, mouse.y + fy * k, r * sizeK, [[0, U.rgba(col, a)], [0.7, U.rgba(col, a * 0.5)], [1, U.rgba(col, 0)]]);
        ctx.beginPath(); ctx.arc(mouse.x + fx * k, mouse.y + fy * k, r * sizeK, 0, PI * 2); ctx.fill();
      });
      ctx.restore();
      // petals in the painting's accent colours, drifting on the breeze
      for (const p of petals) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy) + 1;
        if (d < 150) { p.x += (dx / d) * 90 * dt; p.y += (dy / d) * 60 * dt; }
        p.x += (p.vx + Math.sin(t * 0.8 + p.rot) * 16 + mouse.vx * 0.01) * dt; p.y += p.vy * dt;
        p.rot += p.vr * dt; p.flip += dt * 2.2;
        if (p.y > h + 20 || p.x > w + 30) Object.assign(p, newPetal(false), { x: Math.random() * w * 0.8 - w * 0.1 });
        const face = Math.abs(Math.cos(p.flip));
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(Math.max(0.15, face), 1);
        ctx.fillStyle = U.rgba(U.mix(p.col, [255, 255, 255], 0.2 + 0.3 * face), 0.85);
        ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath(); ctx.ellipse(-p.r * 0.2, -p.r * 0.15, p.r * 0.4, p.r * 0.18, 0, 0, PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    function atmospheric(t, dt) {
      const { w, h, mouse } = env;
      ctx.save();
      // rolling mist in the painting's colours, parting around the cursor
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 4; i++) {
        const y = h * (0.15 + i * 0.24) - mouse.ny * 14 * (i + 1), bh = h * 0.32;
        const scroll = (((t * (5 + i * 4) + i * 300 + mouse.nx * 40 * (i + 1)) % mist.width) + mist.width) % mist.width;
        ctx.globalAlpha = 0.55 + 0.15 * Math.sin(t * 0.2 + i);
        for (let x = -scroll; x < w; x += mist.width) ctx.drawImage(mist, x, y - bh / 2, mist.width, bh);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = U.radial(ctx, mouse.x, mouse.y, Math.max(w, h) * 0.5, [[0, U.rgba(lightRGB, 0.8)], [1, U.rgba(lightRGB, 0)]]);
      ctx.fillRect(0, 0, w, h);
      // god-rays fanning out from the light
      ctx.globalCompositeOperation = 'lighter';
      const len = Math.max(w, h) * 1.2;
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * PI * 2 + t * 0.02 + Math.sin(t * 0.13 + i) * 0.05, spread = 0.03 + (i % 3) * 0.015;
        const g = ctx.createLinearGradient(mouse.x, mouse.y, mouse.x + Math.cos(a) * len, mouse.y + Math.sin(a) * len);
        g.addColorStop(0, U.rgba(lightRGB, 0.07 + 0.03 * Math.sin(t * 0.5 + i))); g.addColorStop(1, U.rgba(lightRGB, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y);
        ctx.lineTo(mouse.x + Math.cos(a - spread) * len, mouse.y + Math.sin(a - spread) * len);
        ctx.lineTo(mouse.x + Math.cos(a + spread) * len, mouse.y + Math.sin(a + spread) * len);
        ctx.closePath(); ctx.fill();
      }
      for (const m of motes) {
        m.x += (noise.n2(m.p, t * 0.05) * 10) * dt; m.y += (noise.n2(m.p + 50, t * 0.05) * 6 - 2) * dt;
        if (m.y < 0) m.y = h; if (m.x < 0) m.x = w; if (m.x > w) m.x = 0;
        const near = Math.max(0, 1 - Math.hypot(m.x - mouse.x, m.y - mouse.y) / 420);
        if (near <= 0) continue;
        ctx.fillStyle = U.rgba(lightRGB, near * 0.6);
        ctx.fillRect(m.x, m.y, m.s, m.s);
      }
      ctx.restore();
    }
  },
});
