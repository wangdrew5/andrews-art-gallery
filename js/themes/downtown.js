// Downtown: a Lower East Side wall in 1983, the world Basquiat painted out of. Rough plywood
// panels bolted side by side, blocked in with flat fields of yellow, green, black, salmon and
// white, then covered in paint-stick scrawl: crowns, copyright signs, arrows, window grids,
// numbers and words, some of them crossed out. A bare bulb on a cord hangs above.
//
// The cursor is a paint stick. Wherever you linger, new marks draw themselves onto the wall,
// stroke by stroke. Move fast and you drag a thick navy overpaint smear across it, like the
// ones over the painting, and the wall slowly weathers back underneath.
// The bulb swings toward the cursor. Click to cross out the nearest word and crown the spot.
Scene.register('downtown', {
  label: 'Downtown',
  dprCap: 1.3,
  ui: {
    bg: '#14120f', fg: '#f7f3e8', muted: 'rgba(247,243,232,.7)', accent: '#e7c22f',
    panel: 'rgba(20,18,15,.88)', panelFg: '#f7f3e8',
    font: '"Permanent Marker", "Jost", system-ui, sans-serif', bodyFont: '"Jost", system-ui, sans-serif', bodySize: '16px',
    captionShadow: '0 2px 14px rgba(0,0,0,.8)', titleCase: 'uppercase', titleSpacing: '.04em',
    lightColor: '#fff0c8', sheen: 0.3, ambient: 0.8,
  },
  create(env) {
    const { ctx, U, noise } = env;
    const PI = Math.PI;
    const FIELDS = ['#efe9da', '#e8c52c', '#2f6a3e', '#1b1a18', '#e9a98f', '#f2eee4', '#2d4f8a', '#d9cdb4'];
    const INKS = { '#efe9da': ['#1b1a18', '#c8331f'], '#f2eee4': ['#1b1a18', '#c8331f'], '#d9cdb4': ['#1b1a18', '#c8331f'],
      '#e8c52c': ['#1b1a18', '#c8331f'], '#e9a98f': ['#1b1a18', '#7a1d12'], '#2f6a3e': ['#f2eee4', '#f2eee4', '#e8c52c'],
      '#1b1a18': ['#f2eee4', '#e8c52c', '#c8331f'], '#2d4f8a': ['#f2eee4', '#e8c52c'] };
    const WORDS = ['TAR', 'PETROL', 'COWS', 'OIL', 'SUGAR', 'TEXAS', 'ASBESTOS', 'SALT', 'TIN', 'CORN', 'COTTON', 'ROME', 'VENUS',
      'HEAD', 'TOBACCO', 'PAWN', 'BLUE', 'KING', 'HORNS', 'BEBOP', 'GOLD', 'NO.', 'TEETH', 'MILK', 'IRON'];
    let W, H, base, wall, wctx, panels = [], words = [], grain, active = [], smear = null, last = { x: 0, y: 0 }, cool = 0;
    const bulb = { a: 0, v: 0 };

    // ---------- hand-drawn marks as jittery polylines ----------
    const jit = (v, j) => v + U.rand(-j, j);
    function crown(s) {
      const pts = [[-0.5, 0.3], [-0.55, -0.35], [-0.25, 0], [0, -0.5], [0.25, 0], [0.55, -0.35], [0.5, 0.3], [-0.5, 0.3]];
      return [pts.map(([x, y]) => [jit(x * s, s * 0.04), jit(y * s, s * 0.04)])];
    }
    function copyright(s) {
      const c = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * PI * 2.1; c.push([Math.cos(a) * s * 0.5 + U.rand(-1, 1), Math.sin(a) * s * 0.5 + U.rand(-1, 1)]); }
      const ci = []; for (let i = 0; i <= 12; i++) { const a = 0.7 + (i / 12) * PI * 1.6; ci.push([Math.cos(a) * s * 0.22, Math.sin(a) * s * 0.22]); }
      return [c, ci];
    }
    function arrow(s) {
      const d = Math.random() < 0.5 ? 1 : -1;
      return [[[0, -s * 0.6 * d], [jit(0, 2), s * 0.6 * d]], [[-s * 0.2, s * 0.35 * d], [0, s * 0.62 * d], [s * 0.2, s * 0.35 * d]]];
    }
    function grid(s) { // a building's windows
      const out = [], n = 3, m = 3, w = s * 0.9, h = s * 1.1;
      out.push([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]].map(([x, y]) => [jit(x, 2), jit(y, 2)]));
      for (let i = 1; i < n; i++) out.push([[-w / 2 + (w * i) / n, -h / 2], [jit(-w / 2 + (w * i) / n, 3), h / 2]]);
      for (let j = 1; j < m; j++) out.push([[-w / 2, -h / 2 + (h * j) / m], [w / 2, jit(-h / 2 + (h * j) / m, 3)]]);
      return out;
    }
    function head(s) { // a skull-like mask with teeth
      const o = []; const c = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * PI * 2; c.push([Math.cos(a) * s * 0.42 + U.rand(-2, 2), Math.sin(a) * s * 0.5 + U.rand(-2, 2)]); } o.push(c);
      o.push([[-s * 0.22, -s * 0.12], [-s * 0.08, -s * 0.12], [-s * 0.08, 0], [-s * 0.22, 0], [-s * 0.22, -s * 0.12]]);
      o.push([[s * 0.08, -s * 0.12], [s * 0.22, -s * 0.12], [s * 0.22, 0], [s * 0.08, 0], [s * 0.08, -s * 0.12]]);
      const t = [[-s * 0.25, s * 0.22]]; for (let i = 0; i <= 8; i++) t.push([-s * 0.25 + (i * s * 0.5) / 8, s * 0.22 + (i % 2 ? s * 0.1 : 0)]); o.push(t);
      o.push([[-s * 0.25, s * 0.22], [s * 0.25, s * 0.22]]);
      return o;
    }
    function hatch(s) { const o = []; for (let i = 0; i < 6; i++) o.push([[-s * 0.5 + i * s * 0.18, -s * 0.3], [jit(-s * 0.3 + i * s * 0.18, 3), s * 0.3]]); return o; }

    function fieldAt(x, y) {
      for (const p of panels) if (x >= p.x && x < p.x + p.w) { for (const b of p.blocks) if (y >= b.y && y < b.y + b.h) return b.col; return p.blocks[0].col; }
      return FIELDS[0];
    }
    function inkFor(x, y) { return U.pick(INKS[fieldAt(x, y)] || ['#1b1a18']); }

    // a mark that draws itself over time onto the wall layer
    function spawnMark(x, y, kind) {
      const s = U.rand(36, 80) * Math.min(1.4, Math.max(0.7, H / 800));
      const col = inkFor(x, y), lw = U.rand(2.2, 4);
      if (kind === 'word' || (!kind && Math.random() < 0.38)) {
        const text = U.pick(WORDS), size = U.rand(22, 40) * Math.min(1.3, Math.max(0.7, H / 800));
        const wd = { x, y, text, size, col, rot: U.rand(-0.06, 0.06), crossed: false, w: 0 };
        active.push({ word: wd, prog: 0, speed: U.rand(1.2, 2.2) });
        env.emit('scrawl', { x, kind: 'word' });
        return;
      }
      const gen = kind || U.pick([crown, crown, copyright, arrow, grid, head, hatch]);
      const paths = gen(s).map((p) => p.map(([px, py]) => [x + px, y + py]));
      const len = paths.reduce((a, p) => a + p.reduce((b, q, i) => (i ? b + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), 0);
      active.push({ paths, col, lw, prog: 0, len, speed: U.rand(260, 420) });
      env.emit('scrawl', { x, kind: gen.name });
    }

    function drawWord(c, wd, frac) {
      c.save(); c.translate(wd.x, wd.y); c.rotate(wd.rot);
      c.font = `${wd.size}px "Permanent Marker", "Jost", sans-serif`; c.textBaseline = 'middle';
      wd.w = c.measureText(wd.text).width;
      c.beginPath(); c.rect(-4, -wd.size, (wd.w + 8) * frac, wd.size * 2); c.clip();
      c.fillStyle = wd.col; c.fillText(wd.text, 0, 0);
      c.restore();
    }

    function paintBase() {
      base = U.offscreen(W, H); const c = base.getContext('2d');
      c.fillStyle = '#2a241d'; c.fillRect(0, 0, W, H);
      panels = []; words = [];
      let x = -U.rand(0, 40);
      while (x < W) {
        const pw = U.rand(Math.max(150, W * 0.13), Math.max(220, W * 0.22));
        const blocks = []; let y = 0;
        while (y < H) { const bh = Math.random() < 0.3 ? H - y : U.rand(H * 0.15, H * 0.55); blocks.push({ y, h: Math.min(bh, H - y), col: U.pick(FIELDS) }); y += bh; }
        panels.push({ x: x + 3, w: pw - 6, blocks });
        x += pw;
      }
      for (const p of panels) {
        for (const b of p.blocks) {
          c.fillStyle = b.col; c.fillRect(p.x, b.y, p.w, b.h);
          // brushy edges where one field meets the next
          c.fillStyle = b.col;
          for (let i = 0; i < p.w / 6; i++) c.fillRect(p.x + i * 6, b.y - U.rand(0, 8), 6, U.rand(4, 10));
          // drips running down from the field
          for (let i = 0; i < 3; i++) if (Math.random() < 0.6) { const dx = p.x + U.rand(4, p.w - 4); c.fillRect(dx, b.y + b.h - 2, U.rand(2, 4), U.rand(10, 60)); }
        }
        // plywood grain showing through, and the bolts
        for (let i = 0; i < p.w * H / 90; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '60,40,20' : '255,250,235'},${U.rand(0.02, 0.07)})`; c.fillRect(p.x + Math.random() * p.w, Math.random() * H, U.rand(1, 3), U.rand(6, 30)); }
        c.fillStyle = 'rgba(40,36,30,.8)';
        for (const yy of [H * 0.06, H * 0.5, H * 0.94]) { c.beginPath(); c.arc(p.x + p.w - 10, yy, 3.5, 0, PI * 2); c.fill(); c.beginPath(); c.arc(p.x + 10, yy, 3.5, 0, PI * 2); c.fill(); }
      }
      // pre-existing scrawl
      const n = Math.round((W * H) / 52000);
      for (let i = 0; i < n; i++) {
        const x0 = U.rand(30, W - 30), y0 = U.rand(30, H - 30), col = inkFor(x0, y0);
        if (Math.random() < 0.45) {
          const wd = { x: x0, y: y0, text: U.pick(WORDS), size: U.rand(18, 38), col, rot: U.rand(-0.06, 0.06), crossed: false, w: 0 };
          drawWord(c, wd, 1); words.push(wd);
          if (Math.random() < 0.18) strike(c, wd);
        } else {
          const gen = U.pick([crown, crown, copyright, arrow, grid, head, hatch]);
          const s = U.rand(30, 80);
          c.strokeStyle = col; c.lineWidth = U.rand(2, 3.5); c.lineCap = c.lineJoin = 'round';
          for (const p of gen(s)) { c.beginPath(); p.forEach(([px, py], k) => (k ? c.lineTo(x0 + px, y0 + py) : c.moveTo(x0 + px, y0 + py))); c.stroke(); }
        }
      }
      wall = U.offscreen(W, H); wctx = wall.getContext('2d'); wctx.drawImage(base, 0, 0);
    }

    function strike(c, wd) {
      wd.crossed = true;
      c.save(); c.translate(wd.x, wd.y); c.rotate(wd.rot);
      c.strokeStyle = wd.col; c.lineWidth = Math.max(2, wd.size * 0.09); c.lineCap = 'round';
      c.beginPath(); c.moveTo(-6, U.rand(-3, 3)); c.lineTo(wd.w + 6, U.rand(-3, 3)); c.stroke();
      if (Math.random() < 0.5) { c.beginPath(); c.moveTo(-4, wd.size * 0.15); c.lineTo(wd.w + 4, -wd.size * 0.1); c.stroke(); }
      c.restore();
    }

    function build() {
      W = env.w; H = env.h; active = []; smear = null;
      paintBase();
      grain = ctx.createPattern(U.grain(220, 0.1), 'repeat');
      last = { x: env.mouse.x, y: env.mouse.y };
    }

    build();
    return {
      resize: build,
      click(x, y) {
        // cross out the nearest word and crown the spot
        let best = null, bd = 1e9;
        for (const wd of words) { if (wd.crossed) continue; const d = Math.hypot(wd.x + wd.w / 2 - x, wd.y - y); if (d < bd) { bd = d; best = wd; } }
        if (best && bd < Math.max(W, H) * 0.35) { strike(wctx, best); env.emit('cross', { x: best.x }); }
        spawnMark(x, y - 20, crown);
      },
      frame(t, dt) {
        const { mouse } = env;
        // the wall slowly weathers back to its base
        wctx.save(); wctx.globalAlpha = Math.min(1, dt * 0.05); wctx.drawImage(base, 0, 0); wctx.restore();

        // new marks where the paint stick lingers
        cool -= dt;
        if (mouse.speed < 260 && cool <= 0 && active.length < 4) {
          cool = U.rand(0.7, 1.5);
          spawnMark(U.clamp(mouse.x + U.rand(-120, 120), 30, W - 60), U.clamp(mouse.y + U.rand(-90, 90), 30, H - 30));
        }
        // draw active marks a bit further each frame
        active = active.filter((m) => {
          if (m.word) {
            m.prog = Math.min(1, m.prog + dt * m.speed);
            if (m.prog >= 1) { drawWord(wctx, m.word, 1); words.push(m.word); if (words.length > 160) words.shift(); return false; }
            return true;
          }
          const was = m.prog; m.prog = Math.min(m.len, m.prog + dt * m.speed);
          wctx.strokeStyle = m.col; wctx.lineWidth = m.lw; wctx.lineCap = wctx.lineJoin = 'round';
          let acc = 0;
          for (const p of m.paths) {
            for (let i = 1; i < p.length; i++) {
              const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
              const s0 = Math.max(was, acc), s1 = Math.min(m.prog, acc + L);
              if (s1 > s0 && L > 0) {
                const u0 = (s0 - acc) / L, u1 = (s1 - acc) / L;
                wctx.beginPath(); wctx.moveTo(U.lerp(a[0], b[0], u0), U.lerp(a[1], b[1], u0)); wctx.lineTo(U.lerp(a[0], b[0], u1), U.lerp(a[1], b[1], u1)); wctx.stroke();
              }
              acc += L;
            }
          }
          return m.prog < m.len;
        });

        // fast moves drag a thick, bristly navy overpaint smear
        const fast = mouse.speed > 900 && mouse.idle < 1;
        if (fast) {
          const w0 = U.clamp(mouse.speed / 30, 30, 90);
          const dx = mouse.x - last.x, dy = mouse.y - last.y, d = Math.hypot(dx, dy);
          if (d > 0 && d < 400) {
            const nx = -dy / d, ny = dx / d;
            wctx.save(); wctx.lineCap = 'round';
            for (let k = 0; k < 14; k++) {
              const o = (k / 13 - 0.5) * w0, dryness = Math.random();
              wctx.strokeStyle = `rgba(${U.pick(['28,36,92', '22,30,80', '34,44,110'])},${0.5 + 0.4 * (1 - dryness)})`;
              wctx.lineWidth = U.rand(3, 8);
              wctx.beginPath(); wctx.moveTo(last.x + nx * o, last.y + ny * o); wctx.lineTo(mouse.x + nx * o + U.rand(-2, 2), mouse.y + ny * o + U.rand(-2, 2)); wctx.stroke();
            }
            wctx.restore();
          }
          if (!smear) { smear = true; env.emit('smear', { x: mouse.x }); }
        } else smear = null;
        env.state.smear = fast ? Math.min(1, mouse.speed / 2500) : 0;
        last = { x: mouse.x, y: mouse.y };

        // the wall, with a touch of parallax
        ctx.drawImage(wall, -mouse.nx * 6, -mouse.ny * 4);

        // a bare bulb on a cord, swinging toward the cursor
        const target = U.clamp((mouse.x - W / 2) / W, -0.5, 0.5) * 0.7;
        bulb.v += ((target - bulb.a) * 6 - bulb.v * 2.2) * dt; bulb.a += bulb.v * dt;
        const L = H * 0.22, bx = W / 2 + Math.sin(bulb.a) * L, by = Math.cos(bulb.a) * L;
        const flick = 0.9 + 0.1 * Math.sin(t * 37) * Math.sin(t * 13) + (Math.random() < 0.004 ? -0.4 : 0);
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = U.radial(ctx, bx, by + H * 0.25, Math.max(W, H) * 0.85, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(190,175,150,1)'], [1, 'rgba(60,52,44,1)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = U.radial(ctx, bx, by, Math.max(W, H) * 0.5, [[0, `rgba(255,226,160,${0.35 * flick})`], [1, 'rgba(255,226,160,0)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(bx, by); ctx.stroke();
        ctx.fillStyle = '#222'; ctx.fillRect(bx - 5, by - 8, 10, 10);
        ctx.fillStyle = U.radial(ctx, bx, by + 8, 30, [[0, `rgba(255,250,225,${flick})`], [0.3, `rgba(255,220,150,${0.7 * flick})`], [1, 'rgba(255,200,120,0)']]);
        ctx.fillRect(bx - 30, by - 22, 60, 60);

        // paint-stick tip at the cursor
        ctx.fillStyle = 'rgba(20,18,15,.55)'; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 3, 0, PI * 2); ctx.fill();

        ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = grain; ctx.fillRect(0, 0, W, H); ctx.restore();
        env.light.x = bx; env.light.y = by; env.light.color = '#ffe2a0';
      },
    };
  },
});
