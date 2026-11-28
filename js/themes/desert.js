// Desert: the Giza plateau at sunset, 1798, as Gérôme imagined Bonaparte facing the Sphinx.
// The painting is set between sandstone temple pillars carved with hieroglyphs under a winged
// sun disk. Beyond: the pyramids, a green ribbon of palms along the Nile, and dunes rolling to
// the foreground under a sky going from amber to indigo, where the first stars come out.
//
// The low sun follows the cursor along the horizon, so the lit and shadowed faces of every
// pyramid, dune and carving swing with it. Heat haze shimmers on the horizon, sand streams off
// the dune crests in the wind you make, and a camel caravan crosses the far dunes.
// Move fast to whip up a dust devil; click to raise one where you click.
Scene.register('desert', {
  label: 'Desert',
  dprCap: 1.3,
  ui: {
    bg: '#2a1a12', fg: '#f8ead2', muted: 'rgba(248,234,210,.68)', accent: '#e0a24a',
    panel: 'rgba(40,24,16,.84)', panelFg: '#f8ead2',
    font: '"Marcellus", "Cormorant Garamond", serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 2px 16px rgba(30,14,6,.85)', titleSpacing: '.04em',
    lightColor: '#ffc98a', sheen: 0.55, ambient: 0.82,
  },
  create(env) {
    const { ctx, U, noise } = env;
    const PI = Math.PI;
    let W, H, horizon, far, farCtx, sandTex, dunes = [], pillars, stars = [], sand = [], devils = [], caravan, grain;
    const sun = { x: 0, y: 0 };
    let windX = 1;

    function build() {
      W = env.w; H = env.h; horizon = H * 0.62;
      Object.assign(sun, { x: W * 0.3, y: horizon - H * 0.06 });
      far = U.offscreen(W + 120, H); farCtx = far.getContext('2d');
      dunes = [0, 1, 2, 3].map((i) => {
        const base = horizon + H * (0.07 + i * 0.1), amp = H * (0.05 + i * 0.035), f = 0.0022 - i * 0.0003;
        const pts = [];
        for (let x = -80; x <= W + 80; x += 6) {
          const ridge = 1 - Math.abs(noise.n2(x * f + i * 9, i * 3.7)); // sharp knife-edge crests
          pts.push([x, base - amp * (0.25 + 0.75 * ridge * ridge) - amp * 0.2 * noise.fbm2(x * f * 3, i, 3)]);
        }
        return { pts, base, amp, depth: 0.2 + i * 0.27, col: [[220, 168, 110], [226, 162, 98], [210, 142, 84], [194, 124, 72]][i] };
      });
      sandTex = ctx.createPattern((() => {
        const c = U.offscreen(180, 180), x = c.getContext('2d');
        for (let k = 0; k < 2200; k++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '120,70,30' : '255,236,200'},${U.rand(0.05, 0.22)})`; x.fillRect(Math.random() * 180, Math.random() * 180, U.rand(0.6, 1.6), U.rand(0.6, 1.6)); }
        return c;
      })(), 'repeat');
      stars = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.32, r: U.rand(0.5, 1.6), p: Math.random() * 10 }));
      sand = Array.from({ length: 260 }, () => newGrain(true));
      caravan = { u: Math.random(), n: 6 };
      paintPillars();
      grain = ctx.createPattern(U.grain(220, 0.09), 'repeat');
    }

    function newGrain(anywhere) {
      return { x: anywhere ? Math.random() * W : -10, y: horizon + Math.random() * (H - horizon), l: U.rand(4, 14), a: U.rand(0.15, 0.5), z: U.rand(0.4, 1.2) };
    }

    // ---------- sandstone pillars with hieroglyphs, and the winged sun above ----------
    function glyph(c, kind, x, y, s) {
      c.beginPath();
      switch (kind) {
        case 0: c.arc(x, y - s * 0.55, s * 0.25, 0, PI * 2); c.moveTo(x, y - s * 0.3); c.lineTo(x, y + s * 0.6); c.moveTo(x - s * 0.35, y - s * 0.12); c.lineTo(x + s * 0.35, y - s * 0.12); break; // ankh
        case 1: c.ellipse(x, y, s * 0.45, s * 0.22, 0, 0, PI * 2); c.moveTo(x + s * 0.1, y); c.arc(x, y, s * 0.1, 0, PI * 2); c.moveTo(x - s * 0.2, y + s * 0.2); c.lineTo(x - s * 0.3, y + s * 0.55); break; // eye
        case 2: for (let k = 0; k < 3; k++) { c.moveTo(x - s * 0.45, y - s * 0.3 + k * s * 0.3); for (let j = 0; j <= 6; j++) c.lineTo(x - s * 0.45 + j * s * 0.15, y - s * 0.3 + k * s * 0.3 + (j % 2 ? -s * 0.08 : s * 0.08)); } break; // water
        case 3: c.moveTo(x - s * 0.4, y + s * 0.5); c.quadraticCurveTo(x - s * 0.2, y - s * 0.4, x + s * 0.2, y - s * 0.45); c.lineTo(x + s * 0.4, y - s * 0.35); c.moveTo(x - s * 0.1, y); c.lineTo(x + s * 0.35, y + s * 0.15); c.moveTo(x - s * 0.15, y + s * 0.2); c.lineTo(x - s * 0.15, y + s * 0.55); break; // bird
        case 4: c.moveTo(x, y + s * 0.55); c.lineTo(x, y - s * 0.55); c.moveTo(x, y - s * 0.2); c.quadraticCurveTo(x + s * 0.4, y - s * 0.5, x + s * 0.2, y - s * 0.6); break; // reed
        case 5: c.arc(x, y, s * 0.3, 0, PI * 2); c.moveTo(x + s * 0.12, y); c.arc(x, y, s * 0.12, 0, PI * 2); break; // sun
        default: c.moveTo(x - s * 0.4, y + s * 0.4); c.lineTo(x, y - s * 0.45); c.lineTo(x + s * 0.4, y + s * 0.4); c.closePath(); // pyramid
      }
      c.stroke();
    }

    function paintPillars() {
      pillars = U.offscreen(W, H); const c = pillars.getContext('2d');
      const pw = Math.max(64, W * 0.075), lintelH = Math.max(46, H * 0.08);
      const stone = (x0, y0, w0, h0, flip) => {
        const g = c.createLinearGradient(x0, 0, x0 + w0, 0);
        const a = ['#7a5434', '#c99a62', '#b0814e', '#5e3e24'];
        (flip ? a.reverse() : a).forEach((col, i) => g.addColorStop(i / 3, col));
        c.fillStyle = g; c.fillRect(x0, y0, w0, h0);
        for (let i = 0; i < w0 * h0 / 40; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '60,30,10' : '255,230,190'},${U.rand(0.03, 0.1)})`; c.fillRect(x0 + Math.random() * w0, y0 + Math.random() * h0, U.rand(1, 3), U.rand(1, 3)); }
        for (let y = y0 + 60; y < y0 + h0; y += 60) { c.strokeStyle = 'rgba(60,34,14,.4)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w0, y); c.stroke(); } // block courses
      };
      for (const [x0, flip] of [[0, false], [W - pw, true]]) {
        stone(x0, 0, pw, H, flip);
        // two columns of carved glyphs inside incised borders
        c.strokeStyle = 'rgba(50,26,10,.55)'; c.lineWidth = 1.5;
        c.strokeRect(x0 + pw * 0.12, lintelH + 20, pw * 0.76, H - lintelH - 60);
        c.beginPath(); c.moveTo(x0 + pw * 0.5, lintelH + 20); c.lineTo(x0 + pw * 0.5, H - 40); c.stroke();
        const s = pw * 0.26;
        let k = flip ? 3 : 0;
        for (let y = lintelH + 20 + s; y < H - 40 - s * 0.6; y += s * 1.4) {
          for (const col of [0.31, 0.69]) {
            c.strokeStyle = 'rgba(50,26,10,.6)'; c.lineWidth = 1.8; glyph(c, k % 7, x0 + pw * col + 1, y + 1, s);
            c.strokeStyle = 'rgba(255,226,176,.35)'; c.lineWidth = 1; glyph(c, k % 7, x0 + pw * col - 0.5, y - 0.5, s);
            k += 3;
          }
        }
      }
      // lintel with the winged sun disk
      stone(0, 0, W, lintelH, false);
      c.fillStyle = 'rgba(40,20,8,.5)'; c.fillRect(0, lintelH - 6, W, 6);
      const cx = W / 2, cy = lintelH * 0.5, r = lintelH * 0.28;
      for (const d of [-1, 1]) {
        for (let f = 0; f < 4; f++) {
          c.fillStyle = ['#2f5a8a', '#b8432c', '#2f7a5a', '#d8a84a'][f];
          c.beginPath();
          c.moveTo(cx + d * r * 1.1, cy - r * 0.7 + f * r * 0.42);
          c.quadraticCurveTo(cx + d * W * 0.1, cy - r * 1.1 + f * r * 0.42, cx + d * W * (0.16 - f * 0.02), cy - r * 0.5 + f * r * 0.5);
          c.lineTo(cx + d * W * (0.15 - f * 0.02), cy - r * 0.2 + f * r * 0.5);
          c.quadraticCurveTo(cx + d * W * 0.09, cy - r * 0.6 + f * r * 0.42, cx + d * r * 1.1, cy - r * 0.3 + f * r * 0.42);
          c.closePath(); c.fill();
        }
        // uraeus cobras either side of the disk
        c.strokeStyle = '#d8a84a'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(cx + d * r * 1.05, cy + r * 0.9); c.quadraticCurveTo(cx + d * r * 1.6, cy, cx + d * r * 1.15, cy - r * 0.6); c.stroke();
      }
      const g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r);
      g.addColorStop(0, '#ffd27a'); g.addColorStop(1, '#c0501e');
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, PI * 2); c.fill();
    }

    build();

    function paintFar(t) {
      // everything on the horizon, redrawn each frame so the shading follows the sun
      const f = farCtx;
      f.clearRect(0, 0, far.width, H);
      const shift = 60;
      // the Nile: a glint of water and a ribbon of palms
      f.fillStyle = 'rgba(150,120,90,.35)'; f.fillRect(0, horizon - 4, far.width, 6);
      f.fillStyle = U.rgba([255, 200, 140], 0.5); f.fillRect(0, horizon - 2, far.width, 1.5);
      for (let i = 0; i < far.width / 14; i++) {
        const x = i * 14 + Math.sin(i * 7.3) * 5, h0 = 10 + Math.abs(Math.sin(i * 3.1)) * 16;
        f.strokeStyle = '#4a4228'; f.lineWidth = 1.4;
        f.beginPath(); f.moveTo(x, horizon); f.quadraticCurveTo(x + 2, horizon - h0 * 0.5, x + 1, horizon - h0); f.stroke();
        f.fillStyle = '#3e4a2a';
        for (let k = 0; k < 5; k++) { const a = -PI / 2 + (k - 2) * 0.6 + Math.sin(t + i) * 0.05; f.beginPath(); f.ellipse(x + 1 + Math.cos(a) * 5, horizon - h0 + Math.sin(a) * 3 + 2, 6, 1.6, a, 0, PI * 2); f.fill(); }
      }
      // three pyramids, each face lit or shaded by where the sun is
      const pyr = [[0.16, 0.2], [0.27, 0.15], [0.86, 0.13]];
      for (const [px, ps] of pyr) {
        const cx = px * W + shift, base = horizon + 2, hw = ps * H * 0.9, top = base - hw * 0.95;
        const sunSide = sun.x < cx ? -1 : 1, lit = Math.min(1, Math.abs(sun.x - cx) / (W * 0.4) + 0.3);
        const light = U.mix([214, 170, 116], [255, 214, 150], lit), dark = U.mix([150, 100, 70], [96, 60, 50], lit);
        f.fillStyle = U.rgba(sunSide < 0 ? light : dark);
        f.beginPath(); f.moveTo(cx - hw, base); f.lineTo(cx, top); f.lineTo(cx + hw * 0.18, base); f.closePath(); f.fill();
        f.fillStyle = U.rgba(sunSide < 0 ? dark : light);
        f.beginPath(); f.moveTo(cx + hw * 0.18, base); f.lineTo(cx, top); f.lineTo(cx + hw, base); f.closePath(); f.fill();
        f.strokeStyle = 'rgba(80,50,30,.12)'; f.lineWidth = 1;
        for (let k = 1; k < 14; k++) { const y = top + (base - top) * k / 14, s = hw * k / 14; f.beginPath(); f.moveTo(cx - s, y); f.lineTo(cx + s, y); f.stroke(); }
        if (ps > 0.18) { f.fillStyle = 'rgba(240,225,200,.6)'; f.beginPath(); f.moveTo(cx - hw * 0.08, top + hw * 0.08); f.lineTo(cx, top); f.lineTo(cx + hw * 0.08, top + hw * 0.08); f.fill(); } // casing stones at the tip
      }
    }

    function duneShade(d) {
      // crest ridges: the slope facing the sun is bright, the other in violet shadow
      const pts = d.pts;
      ctx.beginPath(); ctx.moveTo(pts[0][0], H + 10);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(pts[pts.length - 1][0], H + 10); ctx.closePath();
      const g = ctx.createLinearGradient(0, d.base - H * 0.08, 0, H);
      g.addColorStop(0, U.rgba(U.mix(d.col, [255, 214, 160], 0.25))); g.addColorStop(1, U.rgba(U.mix(d.col, [80, 40, 30], 0.35)));
      ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip();
      // sun / shadow flanks as one continuous gradient along the dune, from the smoothed slope
      const n = pts.length, x0 = pts[0][0], span = pts[n - 1][0] - x0;
      const sg = ctx.createLinearGradient(x0, 0, pts[n - 1][0], 0);
      for (let i = 0; i < n; i += 3) {
        const p0 = pts[Math.max(0, i - 6)], p1 = pts[Math.min(n - 1, i + 6)];
        const v = U.clamp((p1[1] - p0[1]) / 22, -1, 1) * (sun.x < pts[i][0] ? 1 : -1); // + faces the sun
        sg.addColorStop(U.clamp((pts[i][0] - x0) / span, 0, 1), v < 0 ? `rgba(88,40,74,${-v * 0.55})` : `rgba(255,230,182,${v * 0.42})`);
      }
      for (const [k, alpha] of [[0.9, 1], [1.8, 0.5]]) {
        ctx.globalAlpha = alpha; ctx.fillStyle = sg;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (const [x, y] of pts) ctx.lineTo(x, y);
        for (let i = n - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1] + d.amp * k);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = sandTex; ctx.fillRect(-100, d.base - d.amp * 2, W + 200, H);
      // bright rim along the crest where the low sun catches it
      ctx.strokeStyle = 'rgba(255,232,190,.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 1) : ctx.moveTo(x, y + 1))); ctx.stroke();
      // wind ripples
      ctx.strokeStyle = 'rgba(120,70,40,.1)'; ctx.lineWidth = 1;
      for (let k = 0; k < 7; k++) {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 2) { const [x, y] = pts[i]; const yy = y + 12 + k * (7 + d.depth * 12) + Math.sin(x * 0.03 + k * 1.7) * 3 + Math.sin(x * 0.011 + k) * 4; i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }
        ctx.stroke();
      }
      ctx.restore();
    }

    return {
      resize: build,
      click(x, y) { devils.push({ x, y: Math.max(y, horizon + 20), age: 0, life: 4.5, vx: U.rand(-20, 20) + windX * 30, r: U.rand(30, 60) }); },
      frame(t, dt) {
        const { mouse } = env;
        windX += ((1 + U.clamp(mouse.vx * 0.004, -3, 3)) - windX) * Math.min(1, dt * 1.5);
        sun.x += ((U.clamp(mouse.x, W * 0.08, W * 0.92)) - sun.x) * Math.min(1, dt * 1.4);
        sun.y += ((horizon - H * 0.04 - (1 - mouse.y / H) * H * 0.12) - sun.y) * Math.min(1, dt * 1.4);

        // sky: amber at the horizon to indigo overhead
        const sky = ctx.createLinearGradient(0, 0, 0, horizon);
        sky.addColorStop(0, '#1e2350'); sky.addColorStop(0.45, '#7a4a6a'); sky.addColorStop(0.75, '#e2875a'); sky.addColorStop(1, '#ffd08a');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 30);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const s of stars) {
          const a = Math.max(0, 1 - s.y / (H * 0.32)) * (0.5 + 0.5 * Math.sin(t * 1.5 + s.p));
          ctx.fillStyle = `rgba(255,245,220,${a * 0.9})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, PI * 2); ctx.fill();
        }
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, H * 0.75, [[0, 'rgba(255,214,140,.75)'], [0.18, 'rgba(255,160,90,.3)'], [1, 'rgba(255,120,60,0)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, 40, [[0, 'rgba(255,248,220,1)'], [0.7, 'rgba(255,190,110,.9)'], [1, 'rgba(255,150,80,0)']]);
        ctx.fillRect(sun.x - 50, sun.y - 50, 100, 100);
        ctx.restore();
        // long thin sunset clouds
        for (let i = 0; i < 5; i++) {
          const cy = H * (0.1 + i * 0.07), cx = ((t * (3 + i)) % (W + 600)) - 300 + i * 200 - mouse.nx * 8;
          ctx.fillStyle = U.radial(ctx, cx, cy, 260, [[0, 'rgba(255,170,130,.45)'], [1, 'rgba(255,140,120,0)']]);
          ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.06); ctx.translate(-cx, -cy); ctx.fillRect(cx - 260, cy - 260, 520, 520); ctx.restore();
        }

        // horizon with heat haze: drawn in thin strips that waver
        paintFar(t);
        const ox = -60 - mouse.nx * 14, top = horizon - H * 0.25;
        for (let y = top; y < horizon + 8; y += 3) {
          const k = (y - top) / (horizon + 8 - top);
          const off = Math.sin(y * 0.3 + t * 6) * 1.6 * k + Math.sin(y * 0.11 - t * 3) * 1.2 * k;
          ctx.drawImage(far, 0, y, far.width, 3, ox + off, y, far.width, 3);
        }

        // caravan along the farthest dune crest
        caravan.u = (caravan.u + dt * 0.006) % 1.15;
        const d0 = dunes[0];
        for (let i = 0; i < caravan.n; i++) {
          const x = (caravan.u - i * 0.022) * W, idx = U.clamp(Math.round((x + 80) / 8), 0, d0.pts.length - 1);
          const y = d0.pts[idx][1] - mouse.ny * 6 * d0.depth, sx = x - mouse.nx * 30 * d0.depth, step = Math.sin(t * 4 + i) * 1.2;
          ctx.fillStyle = 'rgba(70,40,40,.85)';
          ctx.beginPath(); ctx.ellipse(sx, y - 9, 7, 4, 0, 0, PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(sx - 1, y - 13, 3, 0, PI * 2); ctx.fill(); // hump
          ctx.fillRect(sx + 5, y - 15, 2, 7); ctx.fillRect(sx + 5, y - 16, 5, 2.5);
          ctx.fillRect(sx - 5 + step, y - 6, 1.4, 6); ctx.fillRect(sx + 4 - step, y - 6, 1.4, 6);
          if (i % 2 === 0) { ctx.fillRect(sx - 2, y - 21, 2.4, 6); ctx.beginPath(); ctx.arc(sx - 0.8, y - 22, 1.8, 0, PI * 2); ctx.fill(); } // rider
        }

        // dunes, back to front, each with parallax and sun-facing shading
        for (const d of dunes) {
          ctx.save(); ctx.translate(-mouse.nx * 60 * d.depth, -mouse.ny * 10 * d.depth);
          duneShade(d);
          ctx.restore();
        }

        // sand streaming in the wind, thickest near the cursor
        ctx.save(); ctx.lineCap = 'round';
        for (const g of sand) {
          const near = Math.exp(-((g.x - mouse.x) ** 2 + (g.y - mouse.y) ** 2) / (2 * 220 * 220));
          g.x += (60 + windX * 90 + near * Math.abs(mouse.vx) * 0.4) * g.z * dt * Math.sign(windX || 1);
          g.y += (noise.n2(g.x * 0.01, t) * 10 - 4) * dt;
          if (g.x > W + 20) Object.assign(g, newGrain(false));
          if (g.x < -20) { Object.assign(g, newGrain(false)); g.x = W + 10; }
          ctx.strokeStyle = `rgba(240,200,150,${g.a * (0.6 + near)})`; ctx.lineWidth = g.z;
          ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x - g.l * Math.sign(windX || 1) * (1 + Math.abs(windX) * 0.3), g.y); ctx.stroke();
        }
        ctx.restore();

        // dust devils from fast moves or clicks
        if (mouse.speed > 1400 && mouse.y > horizon && Math.random() < dt * 3 && devils.length < 3) devils.push({ x: mouse.x, y: mouse.y, age: 0, life: 3.5, vx: mouse.vx * 0.1, r: U.rand(26, 46) });
        devils = devils.filter((d) => (d.age += dt) < d.life);
        env.state.wind = windX; env.state.devils = devils.length;
        for (const d of devils) {
          d.x += d.vx * dt;
          const a = Math.sin((d.age / d.life) * PI);
          for (let k = 0; k < 26; k++) {
            const u = k / 26, ang = t * 9 + k * 0.9, rr = d.r * (0.25 + u * 1.1);
            const px = d.x + Math.cos(ang) * rr + Math.sin(t * 2 + u * 4) * 8 * u, py = d.y - u * d.r * 4.5;
            ctx.fillStyle = U.radial(ctx, px, py, 16 + u * 22, [[0, `rgba(226,180,128,${0.18 * a})`], [1, 'rgba(226,180,128,0)']]);
            ctx.fillRect(px - 40, py - 40, 80, 80);
          }
        }

        // the temple pillars, raked by the low sun from whichever side it's on
        ctx.drawImage(pillars, 0, 0, W, H);
        ctx.save(); ctx.globalCompositeOperation = 'soft-light';
        const pw = Math.max(64, W * 0.075);
        for (const [x0, side] of [[0, -1], [W - pw, 1]]) {
          const lit = (sun.x < W / 2 ? -1 : 1) === side ? 0.35 : 0.85;
          const g = ctx.createLinearGradient(x0, 0, x0 + pw, 0);
          g.addColorStop(sun.x < x0 + pw / 2 ? 0 : 1, `rgba(255,200,130,${lit})`); g.addColorStop(sun.x < x0 + pw / 2 ? 1 : 0, 'rgba(40,10,0,.6)');
          ctx.fillStyle = g; ctx.fillRect(x0, 0, pw, H);
        }
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, Math.max(W, H) * 0.75, [[0, 'rgba(255,200,130,.6)'], [1, 'rgba(40,16,30,.45)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, W, H);
        ctx.restore();

        env.light.x = sun.x; env.light.y = sun.y; env.light.color = '#ffc98a';
      },
    };
  },
});
