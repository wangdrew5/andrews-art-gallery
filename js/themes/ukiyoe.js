// Ukiyo-e: a woodblock sea on washi paper. Layered Prussian-blue swells roll at different speeds
// and shift with the cursor in parallax; the sea heaves up beneath the pointer, crests curl into
// white claws, and moving fast throws spray. A tiny boat rides the swell under a distant snowy peak.
// Click for a burst of spray.
Scene.register('ukiyoe', {
  label: 'Ukiyo-e',
  dprCap: 1.5,
  ui: {
    bg: '#e9dcc0', fg: '#1b2a4a', muted: 'rgba(27,42,74,.62)', accent: '#b8382c',
    panel: 'rgba(242,233,212,.9)', panelFg: '#1b2a4a',
    font: '"Shippori Mincho", Georgia, serif', bodyFont: '"Shippori Mincho", Georgia, serif', bodySize: '17px',
    captionShadow: '0 1px 0 rgba(255,250,235,.7)', lightColor: '#fff6e2', sheen: 0.3, ambient: 1,
  },
  create(env) {
    const { ctx, U, noise } = env;
    let paper, seal, grain, layers = [], spray = [], flecks = [];
    const BLUES = [['#8eaac2', '#6f8fae'], ['#5f86ad', '#3d6593'], ['#3f6c9c', '#244c7d'], ['#2d5a8c', '#173a6a'], ['#1f4a80', '#0e2a55']];
    const boat = { x: 0.3, layer: 2 };

    function build() {
      const { w, h } = env;
      paper = U.offscreen(w, h); const c = paper.getContext('2d');
      c.fillStyle = '#ecdfc3'; c.fillRect(0, 0, w, h);
      // bokashi: graded ink at the top of the sky
      const g = c.createLinearGradient(0, 0, 0, h * 0.45);
      g.addColorStop(0, 'rgba(40,62,98,.55)'); g.addColorStop(0.35, 'rgba(70,90,120,.18)'); g.addColorStop(1, 'rgba(70,90,120,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h * 0.45);
      // fibres
      for (let i = 0; i < w * h / 900; i++) {
        c.strokeStyle = `rgba(${Math.random() < 0.5 ? '120,95,60' : '255,250,235'},${U.rand(0.05, 0.16)})`; c.lineWidth = U.rand(0.4, 1.1);
        const x = Math.random() * w, y = Math.random() * h, a = Math.random() * U.TAU, l = U.rand(6, 26);
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + 1) * l * 0.5, y + Math.sin(a + 1) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
      }
      // faint seigaiha (overlapping wave scales) in the upper sky
      c.save(); c.globalAlpha = 0.07; c.strokeStyle = '#1b2a4a'; c.lineWidth = 1.2;
      const R = 34;
      for (let row = 0; row * R * 0.5 < h * 0.38; row++) for (let col = -1; col * R * 2 < w + R * 2; col++) {
        const x = col * R * 2 + (row % 2 ? R : 0), y = row * R * 0.5;
        for (let k = 4; k > 0; k--) { c.beginPath(); c.arc(x, y + R, (R * k) / 4, Math.PI, 0); c.stroke(); }
      }
      c.restore();
      // the mountain, far away
      const mx = w * 0.13, my = h * 0.6, mw = Math.min(w * 0.14, 260);
      c.beginPath(); c.moveTo(mx - mw, my); c.quadraticCurveTo(mx - mw * 0.35, my - mw * 0.22, mx - mw * 0.12, my - mw * 0.42); c.lineTo(mx + mw * 0.12, my - mw * 0.42); c.quadraticCurveTo(mx + mw * 0.35, my - mw * 0.22, mx + mw, my); c.closePath();
      c.fillStyle = '#41577a'; c.fill();
      c.beginPath(); c.moveTo(mx - mw * 0.2, my - mw * 0.33); c.lineTo(mx - mw * 0.12, my - mw * 0.42); c.lineTo(mx + mw * 0.12, my - mw * 0.42); c.lineTo(mx + mw * 0.21, my - mw * 0.32);
      for (let i = 0; i <= 8; i++) c.lineTo(mx + mw * 0.21 - (i / 8) * mw * 0.41, my - mw * (0.32 - (i % 2 ? 0.05 : 0)));
      c.closePath(); c.fillStyle = '#f6f1e2'; c.fill();
      // red seal
      seal = U.offscreen(64, 64); const s = seal.getContext('2d');
      s.fillStyle = '#b8382c'; s.fillRect(2, 2, 60, 60);
      s.strokeStyle = '#f3e6cc'; s.lineWidth = 4; s.lineCap = 'square';
      s.beginPath(); s.moveTo(14, 16); s.lineTo(50, 16); s.moveTo(32, 16); s.lineTo(32, 50); s.moveTo(14, 34); s.lineTo(26, 34); s.moveTo(38, 34); s.lineTo(50, 34); s.moveTo(14, 50); s.lineTo(50, 50); s.stroke();
      s.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 70; i++) { s.fillStyle = `rgba(0,0,0,${U.rand(0.2, 0.7)})`; s.fillRect(Math.random() * 64, Math.random() * 64, U.rand(1, 3), U.rand(1, 3)); }
      grain = ctx.createPattern(U.grain(256, 0.06), 'repeat');

      layers = BLUES.map((cols, i) => ({
        base: h * (0.5 + i * 0.105), amp: 16 + i * 17, k: 0.006 - i * 0.0007, speed: 0.25 + i * 0.18,
        par: 0.15 + i * 0.25, cols, seed: i * 17.3, swell: 0,
      }));
      flecks = Array.from({ length: 90 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: U.rand(1, 3), v: U.rand(6, 20), p: Math.random() * 10 }));
    }

    function crestY(L, x, t) {
      const { mouse } = env;
      const ph = t * L.speed;
      let y = L.base
        + Math.sin(x * L.k + ph + L.seed) * L.amp
        + Math.sin(x * L.k * 2.3 - ph * 1.3 + L.seed) * L.amp * 0.35
        + noise.n2(x * 0.004 + L.seed, t * 0.15) * L.amp * 0.6;
      const d = x - mouse.x;
      y -= Math.exp(-(d * d) / (2 * 150 * 150)) * L.swell;
      return y;
    }

    function drawLayer(L, t, offX) {
      const { w, h } = env;
      const step = 6, pts = [];
      for (let x = -40; x <= w + 40; x += step) pts.push([x, crestY(L, x - offX, t)]);
      // body
      ctx.beginPath(); ctx.moveTo(pts[0][0], h + 10);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(w + 40, h + 10); ctx.closePath();
      const g = ctx.createLinearGradient(0, L.base - L.amp * 2, 0, h);
      g.addColorStop(0, L.cols[0]); g.addColorStop(0.35, L.cols[1]); g.addColorStop(1, '#0b1f40');
      ctx.fillStyle = g; ctx.fill();
      // carved inner lines that follow the swell
      ctx.save(); ctx.clip();
      ctx.lineWidth = 1.4;
      for (let k = 1; k <= 5; k++) {
        ctx.strokeStyle = `rgba(220,232,240,${0.32 - k * 0.045})`;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const [x, y] = pts[i];
          const yy = y + k * (7 + L.amp * 0.12) + Math.sin(x * 0.03 + k) * 1.5;
          i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
        }
        ctx.stroke();
      }
      ctx.restore();
      // crest line
      ctx.strokeStyle = '#f4efe2'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = 'rgba(15,35,70,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 2.5) : ctx.moveTo(x, y + 2.5))); ctx.stroke();
      // foam claws at the peaks
      for (let i = 2; i < pts.length - 2; i++) {
        const [x, y] = pts[i];
        if (y < pts[i - 1][1] && y <= pts[i + 1][1] && y < pts[i - 2][1] && y <= pts[i + 2][1]) {
          const size = 10 + L.amp * 0.45 + L.swell * 0.3;
          // a lip of foam folding forward, breaking into claw-like fingers
          ctx.fillStyle = '#f6f2e6';
          ctx.beginPath();
          ctx.moveTo(x - size * 1.2, y + size * 0.15);
          ctx.quadraticCurveTo(x - size * 0.2, y - size * 0.9, x + size * 0.9, y - size * 0.35);
          ctx.quadraticCurveTo(x + size * 0.4, y - size * 0.1, x + size * 0.2, y + size * 0.3);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(20,45,85,.75)'; ctx.lineWidth = 1.1; ctx.stroke();
          ctx.lineCap = 'round';
          for (let f = 0; f < 7; f++) {
            const u = f / 6, bx = x - size * 0.6 + u * size * 1.5, by = y - size * (0.55 - Math.abs(u - 0.55) * 0.6);
            const len = size * (0.35 + 0.25 * Math.sin(u * Math.PI));
            ctx.strokeStyle = '#f6f2e6'; ctx.lineWidth = Math.max(2, size * 0.13);
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + len * 0.9, by - len * 0.3, bx + len * 0.7, by + len * 0.6); ctx.stroke();
            ctx.strokeStyle = 'rgba(20,45,85,.55)'; ctx.lineWidth = 0.9;
            ctx.beginPath(); ctx.moveTo(bx + len * 0.05, by + 1.5); ctx.quadraticCurveTo(bx + len * 0.85, by - len * 0.15, bx + len * 0.66, by + len * 0.66); ctx.stroke();
          }
          for (let k = 0; k < 6; k++) { // spray beads above the lip
            ctx.fillStyle = 'rgba(248,244,234,.95)';
            const sx = Math.sin(k * 12.9 + L.seed) * size, sy = 0.7 + 0.35 * (1 + Math.sin(k * 7.3 + t * 2 + L.seed));
            ctx.beginPath(); ctx.arc(x + sx, y - size * sy, 1.2 + (k % 3) * 0.6, 0, U.TAU); ctx.fill();
          }
        }
      }
      return pts;
    }

    build();

    return {
      resize: build,
      click(x, y) {
        for (let i = 0; i < 90; i++) {
          const a = -Math.PI / 2 + U.rand(-1.1, 1.1), sp = U.rand(120, 520);
          spray.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: U.rand(1.5, 4.5), age: 0, life: U.rand(1, 2.2) });
        }
        layers.forEach((L) => { L.swell += 40; });
      },
      frame(t, dt) {
        const { w, h, mouse } = env;
        ctx.drawImage(paper, 0, 0, w, h);

        // kasumi mist bands drifting across the sky
        for (let i = 0; i < 4; i++) {
          const y = h * (0.12 + i * 0.12) - mouse.ny * 6 * (i + 1);
          const x = ((t * (8 + i * 4) + i * 400) % (w + 900)) - 450 - mouse.nx * 14 * (i + 1);
          ctx.fillStyle = i % 2 ? 'rgba(232,196,180,.55)' : 'rgba(250,240,220,.6)';
          const bw = 360 + i * 120, bh = 22 + i * 4;
          ctx.beginPath(); ctx.roundRect(x, y, bw, bh, bh / 2); ctx.fill();
          ctx.beginPath(); ctx.roundRect(x + bw * 0.4, y + bh * 0.9, bw * 0.7, bh * 0.8, bh / 2); ctx.fill();
        }

        // the sea, back to front
        let boatPts = null;
        layers.forEach((L, i) => {
          const targetSwell = (24 + Math.min(70, mouse.speed * 0.06)) * (0.4 + i * 0.25) * (mouse.y > L.base - 260 ? 1 : 0.35);
          L.swell += (targetSwell - L.swell) * Math.min(1, dt * 2.2);
          const offX = -mouse.nx * 50 * L.par;
          ctx.save(); ctx.translate(0, -mouse.ny * 14 * L.par);
          const pts = drawLayer(L, t, offX);
          if (i === boat.layer) boatPts = { pts, offY: -mouse.ny * 14 * L.par };
          // spray thrown off crests near a fast-moving cursor
          if (mouse.speed > 220 && Math.random() < dt * 30 * (i + 1) * 0.3) {
            const x = mouse.x + U.rand(-120, 120), y = crestY(L, x - offX, t) - mouse.ny * 14 * L.par;
            for (let k = 0; k < 4; k++) spray.push({ x, y, vx: U.rand(-60, 60) + mouse.vx * 0.15, vy: U.rand(-260, -120), r: U.rand(1.2, 3.5), age: 0, life: U.rand(0.8, 1.6) });
          }
          ctx.restore();

          if (i === boat.layer && boatPts) {
            boat.x = (boat.x + dt * 0.012) % 1.2;
            const bx = boat.x * w - 60;
            const idx = Math.max(1, Math.min(boatPts.pts.length - 2, Math.round((bx + 40) / 6)));
            const [px, py] = boatPts.pts[idx];
            const slope = Math.atan2(boatPts.pts[idx + 1][1] - boatPts.pts[idx - 1][1], 12);
            ctx.save(); ctx.translate(px, py + boatPts.offY + 6); ctx.rotate(slope);
            ctx.fillStyle = '#d8c08a'; ctx.strokeStyle = '#3a2a14'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(-60, -2); ctx.quadraticCurveTo(0, 10, 66, -10); ctx.lineTo(62, -4); ctx.quadraticCurveTo(0, 16, -58, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#1b2a4a';
            for (let r = -44; r < 50; r += 9) { ctx.beginPath(); ctx.arc(r, -3 + r * -0.04, 2.6, 0, U.TAU); ctx.fill(); }
            ctx.restore();
          }
        });

        // spray and drifting foam flecks
        spray = spray.filter((p) => (p.age += dt) < p.life);
        for (const p of spray) {
          p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          const a = 1 - p.age / p.life;
          ctx.fillStyle = `rgba(246,242,230,${a})`; ctx.strokeStyle = `rgba(30,60,100,${a * 0.6})`; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, U.TAU); ctx.fill(); ctx.stroke();
        }
        for (const f of flecks) {
          f.y += f.v * dt; f.x += Math.sin(t + f.p) * 8 * dt - mouse.vx * 0.002;
          if (f.y > h) { f.y = -5; f.x = Math.random() * w; }
          ctx.fillStyle = 'rgba(250,246,236,.85)';
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, U.TAU); ctx.fill();
        }

        // seal, soft daylight, paper grain
        ctx.drawImage(seal, w - 96, h - 104, 54, 54);
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = U.radial(ctx, mouse.x, mouse.y, Math.max(w, h) * 0.5, [[0, 'rgba(255,250,235,.6)'], [1, 'rgba(255,250,235,0)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, w, h);
        ctx.restore();
      },
    };
  },
});
