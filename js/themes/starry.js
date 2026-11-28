// Starry: a night sky painted live in thick, swirling strokes. Thousands of brushstrokes ride a
// flow field of curling wind; stars burn with rotating halos; the cursor stirs a vortex into the
// sky and makes nearby stars flare. A cypress sways over a sleeping village with lit windows.
// Click to send a shooting star.
Scene.register('starry', {
  label: 'Starry Night',
  dprCap: 1.25,
  ui: {
    bg: '#0a1633', fg: '#f4ecc8', muted: 'rgba(244,236,200,.62)', accent: '#f2cf4a',
    panel: 'rgba(10,22,54,.82)', panelFg: '#f4ecc8',
    font: '"Cormorant Garamond", Georgia, serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 2px 16px rgba(0,0,20,.85)', lightColor: '#ffe9a6', sheen: 0.5, ambient: 0.82,
  },
  create(env) {
    const { ctx, U, noise } = env;
    let sky, skyCtx, land, cypress, grain;
    let parts = [], stars = [], meteors = [], horizon;
    const SKY = ['#14306e', '#1d4590', '#2a5aa8', '#3f74bd', '#6b9bd1', '#9cc3df', '#cfe0dc'];
    const GLOW = ['#f7e48a', '#f2cf4a', '#fff4bd', '#e8b83a'];

    function build() {
      const { w, h } = env;
      horizon = h * 0.72;
      sky = U.offscreen(w, h); skyCtx = sky.getContext('2d');
      const g = skyCtx.createLinearGradient(0, 0, 0, horizon);
      g.addColorStop(0, '#0b1d4a'); g.addColorStop(0.6, '#163a7e'); g.addColorStop(1, '#2b5aa0');
      skyCtx.fillStyle = g; skyCtx.fillRect(0, 0, w, h);
      stars = [];
      const n = Math.round(9 + w / 220);
      for (let i = 0; i < n; i++) {
        stars.push({ x: U.rand(0.04, 0.96) * w, y: U.rand(0.05, 0.6) * horizon, r: U.rand(6, 16) * (Math.random() < 0.2 ? 1.6 : 1), p: Math.random() * 10, flare: 0 });
      }
      stars.push({ x: w * 0.86, y: h * 0.12, r: 34, p: 0, moon: true, flare: 0 });
      // underpainting: a first pass of strokes so it never looks bare
      for (let i = 0; i < 9000; i++) {
        const x = Math.random() * w, y = Math.random() * horizon;
        const a = angleAt(x, y, 0);
        stroke(skyCtx, x, y, a, U.rand(8, 18), U.rand(2, 4.5), colorAt(x, y), 0.55);
      }
      parts = Array.from({ length: Math.round(Math.min(2400, w * h / 900)) }, () => spawn({}));
      paintLand(); paintCypress();
      grain = ctx.createPattern(U.grain(200, 0.09), 'repeat');
    }

    // two big rolling swirls in the middle of the sky plus everything the cursor adds
    function angleAt(x, y, t) {
      const { w, mouse } = env;
      let a = noise.n3(x * 0.0016, y * 0.0022, t * 0.04) * 2.4 + 0.15;
      const vort = [[w * 0.38, horizon * 0.36, 260, 1], [w * 0.6, horizon * 0.44, 200, -1]];
      let vx = Math.cos(a), vy = Math.sin(a) * 0.5;
      for (const [cx, cy, R, dir] of vort) {
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
        const f = Math.exp(-(d * d) / (2 * R * R)) * 2.2;
        vx += (-dy / (d + 1)) * f * dir; vy += (dx / (d + 1)) * f * dir;
      }
      if (t) {
        const dx = x - mouse.x, dy = y - mouse.y, d = Math.hypot(dx, dy);
        const f = Math.exp(-(d * d) / (2 * 170 * 170)) * (1.6 + Math.min(3, mouse.speed * 0.004));
        vx += (-dy / (d + 1)) * f; vy += (dx / (d + 1)) * f;
        for (const s of stars) {
          const ex = x - s.x, ey = y - s.y, ed = Math.hypot(ex, ey), R = s.r * 5;
          if (ed < R * 2.2) { const k = Math.exp(-(ed * ed) / (2 * R * R)) * 2.5; vx += (-ey / (ed + 1)) * k; vy += (ex / (ed + 1)) * k; }
        }
      }
      return Math.atan2(vy, vx);
    }
    function colorAt(x, y) {
      let best = 1e9;
      for (const s of stars) best = Math.min(best, Math.hypot(x - s.x, y - s.y) / (s.r * 4));
      if (best < 1.2 && Math.random() < 0.75) return U.pick(best < 0.6 ? GLOW : ['#cfe0dc', '#f4eab0', '#9cc3df']);
      const n = noise.n2(x * 0.004, y * 0.004) * 0.5 + 0.5;
      const band = U.clamp((1 - y / horizon) * 0.55 + n * 0.6, 0, 0.999);
      return SKY[Math.floor((1 - band) * SKY.length)] || SKY[0];
    }
    function stroke(c, x, y, a, len, wid, col, alpha) {
      c.strokeStyle = col; c.globalAlpha = alpha; c.lineWidth = wid; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); c.stroke();
      c.globalAlpha = 1;
    }
    function spawn(p) {
      p.x = Math.random() * env.w; p.y = Math.random() * horizon;
      p.life = U.rand(0.6, 2.4); p.age = 0; p.len = U.rand(5, 13); p.wid = U.rand(1.8, 4);
      p.col = colorAt(p.x, p.y);
      return p;
    }

    function paintLand() {
      const { w, h } = env;
      land = U.offscreen(w, h); const c = land.getContext('2d');
      // rolling hills
      const ridge = (base, amp, freq, cols, seed) => {
        c.beginPath(); c.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) c.lineTo(x, base + noise.fbm2(x * freq, seed, 3) * amp);
        c.lineTo(w, h); c.closePath();
        const g = c.createLinearGradient(0, base - amp, 0, h);
        cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
        c.fillStyle = g; c.fill();
        c.save(); c.clip();
        for (let i = 0; i < w * 0.9; i++) {
          const x = Math.random() * w, y = base - amp + Math.random() * (h - base + amp);
          const a = Math.sin(x * 0.01 + seed) * 0.4;
          stroke(c, x, y, a, U.rand(8, 16), U.rand(2, 4), U.pick(['#1d3a5c', '#2b4f6e', '#16304a', '#3a6a7a', '#24425a']), 0.5);
        }
        c.restore();
      };
      ridge(horizon - 20, 70, 0.0022, ['#3a6a92', '#1f3c5e'], 3);
      ridge(horizon + 30, 50, 0.003, ['#22405e', '#0d1e33'], 7);
      // village
      const vy = horizon + 60;
      for (let i = 0; i < 26; i++) {
        const hx = w * 0.25 + Math.random() * w * 0.55, hw = U.rand(26, 52), hh = U.rand(18, 34), by = vy + Math.random() * 60;
        c.fillStyle = U.pick(['#1b2a44', '#22324d', '#162238']);
        c.fillRect(hx, by - hh, hw, hh);
        c.beginPath(); c.moveTo(hx - 4, by - hh); c.lineTo(hx + hw / 2, by - hh - U.rand(10, 20)); c.lineTo(hx + hw + 4, by - hh); c.fillStyle = U.pick(['#2c3e5e', '#3b4c6a', '#0f1a2c']); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 2; c.strokeRect(hx, by - hh, hw, hh);
      }
      // church spire
      const sx = w * 0.55, sy = vy + 20;
      c.fillStyle = '#16233a'; c.fillRect(sx, sy - 60, 22, 60);
      c.beginPath(); c.moveTo(sx - 2, sy - 60); c.lineTo(sx + 11, sy - 150); c.lineTo(sx + 24, sy - 60); c.fill();
      c.strokeStyle = '#05080f'; c.lineWidth = 2.5; c.stroke();
      // foreground meadow
      ridge(h - 60, 40, 0.004, ['#1b3346', '#0a1520'], 11);
      env.windows = [];
      for (let i = 0; i < 34; i++) env.windows.push({ x: w * 0.25 + Math.random() * w * 0.55, y: vy + Math.random() * 60 - U.rand(6, 20), p: Math.random() * 10 });
    }

    function paintCypress() {
      const { h } = env;
      const cw = Math.max(160, env.w * 0.12), ch = h * 0.92;
      cypress = U.offscreen(cw, ch); const c = cypress.getContext('2d');
      const tongues = 9;
      for (let i = 0; i < tongues; i++) {
        const off = (i / tongues - 0.5) * cw * 0.55;
        const top = ch * U.rand(0.0, 0.18);
        c.beginPath(); c.moveTo(cw / 2 + off * 1.3, ch);
        const steps = 14;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps, y = ch - u * (ch - top);
          const widthHere = (1 - u) * cw * 0.12 + 4;
          const x = cw / 2 + off * (1 - u * 0.85) + Math.sin(u * 9 + i) * widthHere;
          c.lineTo(x, y);
        }
        c.lineTo(cw / 2 + off * 0.2, top); c.closePath();
        c.fillStyle = U.pick(['#132a1c', '#1d3a22', '#0b1a10', '#243e1f', '#2c2a18']); c.fill();
        for (let k = 0; k < 90; k++) {
          const u = Math.random(), y = ch - u * (ch - top);
          const x = cw / 2 + off * (1 - u * 0.85) + U.rand(-8, 8);
          stroke(c, x, y, -Math.PI / 2 + Math.sin(u * 9 + i) * 0.6, U.rand(10, 22), U.rand(2, 4), U.pick(['#3f5a2a', '#526a31', '#1b2f16', '#6b5a2a', '#2e4a2a']), 0.7);
        }
      }
    }

    build();

    return {
      resize: build,
      click(x, y) {
        meteors.push({ x: x - 40, y: y - 40, vx: U.rand(500, 800) * (Math.random() < 0.5 ? -1 : 1), vy: U.rand(160, 300), age: 0, life: 1.4, trail: [] });
        for (const s of stars) if (Math.hypot(s.x - x, s.y - y) < 260) s.flare = 1;
      },
      frame(t, dt) {
        const { w, h, mouse } = env;
        // slowly re-varnish so old strokes fade under new ones
        skyCtx.globalAlpha = 0.018; skyCtx.fillStyle = '#163a7e'; skyCtx.fillRect(0, 0, w, horizon); skyCtx.globalAlpha = 1;
        for (const p of parts) {
          p.age += dt;
          if (p.age > p.life || p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > horizon + 10) { spawn(p); continue; }
          const a = angleAt(p.x, p.y, t);
          const sp = 60 + 40 * noise.n2(p.x * 0.01, t * 0.2);
          const nx = p.x + Math.cos(a) * sp * dt, ny = p.y + Math.sin(a) * sp * dt;
          const fade = Math.sin((p.age / p.life) * Math.PI);
          skyCtx.strokeStyle = p.col; skyCtx.globalAlpha = 0.5 * fade; skyCtx.lineWidth = p.wid; skyCtx.lineCap = 'round';
          skyCtx.beginPath(); skyCtx.moveTo(p.x, p.y); skyCtx.lineTo(nx + Math.cos(a) * p.len * 0.3, ny + Math.sin(a) * p.len * 0.3); skyCtx.stroke();
          p.x = nx; p.y = ny;
        }
        skyCtx.globalAlpha = 1;
        ctx.drawImage(sky, 0, 0, w, h);

        // stars and moon with turning halos
        ctx.save();
        for (const s of stars) {
          const d = Math.hypot(mouse.x - s.x, mouse.y - s.y);
          const near = Math.exp(-(d * d) / (2 * 220 * 220));
          s.flare = Math.max(0, s.flare - dt * 0.6);
          const pulse = 1 + 0.12 * Math.sin(t * 1.7 + s.p) + near * 0.5 + s.flare * 0.8;
          const R = s.r * pulse;
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = U.radial(ctx, s.x, s.y, R * 6, [[0, s.moon ? 'rgba(255,214,90,.55)' : 'rgba(255,240,170,.5)'], [0.3, 'rgba(240,210,90,.16)'], [1, 'rgba(120,160,220,0)']]);
          ctx.fillRect(s.x - R * 6, s.y - R * 6, R * 12, R * 12);
          ctx.globalCompositeOperation = 'source-over';
          for (let ring = 1; ring <= 3; ring++) {
            const rr = R * (1.3 + ring * 0.75), segs = 10 + ring * 6;
            ctx.lineWidth = 3.2 - ring * 0.6; ctx.lineCap = 'round';
            for (let k = 0; k < segs; k++) {
              const a0 = (k / segs) * U.TAU + t * (0.25 / ring) * (ring % 2 ? 1 : -1) + s.p;
              ctx.strokeStyle = ring === 1 ? 'rgba(255,242,170,.75)' : ring === 2 ? 'rgba(220,230,190,.45)' : 'rgba(170,205,225,.3)';
              ctx.beginPath(); ctx.arc(s.x, s.y, rr, a0, a0 + (U.TAU / segs) * 0.6); ctx.stroke();
            }
          }
          if (s.moon) {
            ctx.fillStyle = '#f6c443';
            ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, U.TAU); ctx.fill();
            ctx.fillStyle = '#e08a1f';
            ctx.beginPath(); ctx.arc(s.x + R * 0.38, s.y - R * 0.18, R * 0.82, 0, U.TAU); ctx.fill();
            ctx.fillStyle = '#f9d867';
            ctx.beginPath(); ctx.arc(s.x - R * 0.1, s.y + R * 0.05, R * 0.6, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
          } else {
            ctx.fillStyle = '#fff8d6';
            ctx.beginPath(); ctx.arc(s.x, s.y, R * 0.75, 0, U.TAU); ctx.fill();
            ctx.fillStyle = '#f2cf4a';
            ctx.beginPath(); ctx.arc(s.x, s.y, R * 0.45, 0, U.TAU); ctx.fill();
          }
        }
        ctx.restore();

        // shooting stars
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        meteors = meteors.filter((m) => (m.age += dt) < m.life);
        for (const m of meteors) {
          m.x += m.vx * dt; m.y += m.vy * dt; m.trail.push([m.x, m.y]); if (m.trail.length > 24) m.trail.shift();
          for (let i = 1; i < m.trail.length; i++) {
            ctx.strokeStyle = `rgba(255,240,180,${(i / m.trail.length) * (1 - m.age / m.life)})`; ctx.lineWidth = (i / m.trail.length) * 4;
            ctx.beginPath(); ctx.moveTo(...m.trail[i - 1]); ctx.lineTo(...m.trail[i]); ctx.stroke();
          }
        }
        ctx.restore();

        // land, with parallax
        ctx.drawImage(land, -mouse.nx * 10, -mouse.ny * 4, w, h);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const win of env.windows) {
          const f = 0.65 + 0.35 * Math.sin(t * (1 + win.p * 0.2) + win.p);
          ctx.fillStyle = `rgba(255,214,90,${0.9 * f})`;
          ctx.fillRect(win.x - mouse.nx * 10, win.y - mouse.ny * 4, 5, 6);
          ctx.fillStyle = U.radial(ctx, win.x + 2 - mouse.nx * 10, win.y + 3 - mouse.ny * 4, 16, [[0, `rgba(255,190,70,${0.35 * f})`], [1, 'rgba(255,190,70,0)']]);
          ctx.fillRect(win.x - 16 - mouse.nx * 10, win.y - 16 - mouse.ny * 4, 36, 36);
        }
        ctx.restore();

        // the cypress, swaying, nearest to us
        ctx.save();
        const cx = Math.max(20, w * 0.05) - mouse.nx * 30;
        ctx.translate(cx + cypress.width / 2, h);
        ctx.transform(1, 0, Math.sin(t * 0.6) * 0.03 + mouse.nx * 0.02, 1, 0, 0);
        ctx.drawImage(cypress, -cypress.width / 2, -cypress.height);
        ctx.restore();

        // soft glow around the cursor like a lantern, then grain
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = U.radial(ctx, mouse.x, mouse.y, 380, [[0, 'rgba(255,230,140,.55)'], [1, 'rgba(255,230,140,0)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, w, h);
        ctx.restore();
        env.light.color = '#ffe4a0';
      },
    };
  },
});
