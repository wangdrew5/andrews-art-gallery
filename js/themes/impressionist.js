// Impressionist: the surface of a lily pond, painted in broken dabs of colour. The water
// shimmers and wobbles, sun glints dance across it, willow fronds sway at the top edge, lily
// pads drift away from the cursor, and moving the cursor leaves expanding ripples. A dragonfly
// follows you around. Click to drop a pebble.
Scene.register('impressionist', {
  label: 'Lily Pond',
  dprCap: 1.25,
  ui: {
    bg: '#2d4a4a', fg: '#fbf6ea', muted: 'rgba(251,246,234,.7)', accent: '#e9a6b8',
    panel: 'rgba(32,56,58,.78)', panelFg: '#fbf6ea',
    font: '"Cormorant Garamond", Georgia, serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 2px 14px rgba(10,30,30,.8)', lightColor: '#fff4dc', sheen: 0.45, ambient: 0.95,
  },
  create(env) {
    const { ctx, U, noise } = env;
    let water, willow, grain, pads = [], ripples = [], glints = [], lastRipple = 0;
    const fly = { x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0, wing: 0 };

    function dab(c, x, y, col, len, wid, a, alpha) {
      c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = alpha;
      c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, len, wid, 0, 0, U.TAU); c.fill();
      c.restore();
    }

    function build() {
      const { w, h } = env;
      water = U.offscreen(w, h); const c = water.getContext('2d');
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#6f8fa0'); g.addColorStop(0.35, '#5a8584'); g.addColorStop(0.7, '#2f5a5a'); g.addColorStop(1, '#1d3c40');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      // reflected sky, clouds and willow in broken colour
      const count = Math.round(w * h / 55);
      for (let i = 0; i < count; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const n = noise.fbm2(x * 0.0025, y * 0.004, 3);
        const v = y / h;
        let col;
        if (n > 0.28 && v < 0.75) col = U.pick(['#e8e0ec', '#f4d8d8', '#d8e4f0', '#f6efd8', '#c8d6e8']); // cloud reflection
        else if (n < -0.22) col = U.pick(['#1e4a3a', '#2a5c40', '#3b6a3a', '#183a34', '#4c7a48']); // willow reflection
        else col = U.pick(v < 0.5 ? ['#7aa0b4', '#8eb0c0', '#9cb8c8', '#6c94a8', '#a8a6c8', '#b4a0c0'] : ['#3a7070', '#2f6060', '#4a7c7a', '#5a8a84', '#305a64', '#6a6a9a']);
        dab(c, x, y, col, U.rand(4, 11), U.rand(1.4, 3), U.rand(-0.25, 0.25), U.rand(0.35, 0.7));
      }
      // vertical willow streaks
      for (let i = 0; i < w / 6; i++) {
        const x = Math.random() * w, y = Math.random() * h * 0.8;
        if (noise.n2(x * 0.004, 3) < 0.1) continue;
        dab(c, x, y, U.pick(['#264a34', '#35603c', '#1a3a30']), U.rand(12, 30), U.rand(1, 2), Math.PI / 2 + U.rand(-0.1, 0.1), 0.35);
      }

      // willow fronds hanging from the top
      willow = U.offscreen(w, h * 0.42); const wc = willow.getContext('2d');
      for (let i = 0; i < w / 4; i++) {
        const x = Math.random() * w, len = U.rand(60, h * 0.38) * (0.6 + 0.4 * Math.abs(noise.n2(x * 0.003, 9)));
        wc.strokeStyle = U.pick(['#2e5a2a', '#4a7a34', '#6a9a44', '#1f4426', '#8ab060']); wc.globalAlpha = U.rand(0.35, 0.75); wc.lineWidth = U.rand(1, 3);
        wc.beginPath(); wc.moveTo(x, -5);
        wc.bezierCurveTo(x + U.rand(-10, 10), len * 0.3, x + U.rand(-16, 16), len * 0.7, x + U.rand(-12, 12), len); wc.stroke();
        for (let k = 0; k < len / 9; k++) dab(wc, x + U.rand(-6, 6), (k / (len / 9)) * len, U.pick(['#5a8a3a', '#8ab45a', '#3a6a2c', '#a8c870']), U.rand(3, 6), U.rand(1, 1.8), Math.PI / 2 + U.rand(-0.5, 0.5), 0.6);
      }

      pads = [];
      const n = Math.round(w * h / 32000);
      for (let i = 0; i < n; i++) pads.push(makePad());
      pads.sort((a, b) => a.y - b.y);
      grain = ctx.createPattern(U.grain(220, 0.07), 'repeat');
      Object.assign(fly, { x: w * 0.7, y: h * 0.3, hx: w * 0.7, hy: h * 0.3 });
    }

    function makePad() {
      const { w, h } = env;
      const y = U.rand(0.25, 1.02) * h, persp = 0.45 + (y / h) * 0.75;
      const r = U.rand(18, 46) * persp;
      const sprite = U.offscreen(r * 2.4, r * 2.4), c = sprite.getContext('2d');
      c.translate(r * 1.2, r * 1.2); c.scale(1, 0.55);
      const notch = U.rand(0, U.TAU);
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, notch + 0.22, notch + U.TAU - 0.22); c.closePath();
      c.fillStyle = U.pick(['#3f6a32', '#4f7a3a', '#5a8a44', '#365e2e']); c.fill();
      c.save(); c.clip();
      for (let k = 0; k < r * 3; k++) dab(c, U.rand(-r, r), U.rand(-r, r), U.pick(['#7aa05a', '#a8c070', '#2c4f28', '#6a9a4a', '#c8c880', '#8a6a9a']), U.rand(2, 5), U.rand(1, 2), Math.random() * 3, 0.5);
      c.restore();
      const flower = Math.random() < 0.38;
      if (flower) {
        const pc = U.pick([['#f6d0dc', '#e88aa8'], ['#fbf4ec', '#f0d4c8'], ['#f8c0c8', '#d8607a']]);
        c.setTransform(1, 0, 0, 1, r * 1.2 + U.rand(-r * 0.3, r * 0.3), r * 1.2 - r * 0.15);
        for (let p = 0; p < 12; p++) { const a = (p / 12) * U.TAU; c.save(); c.rotate(a); c.fillStyle = p % 2 ? pc[0] : pc[1]; c.beginPath(); c.ellipse(0, -r * 0.18, r * 0.09, r * 0.22, 0, 0, U.TAU); c.fill(); c.restore(); }
        c.fillStyle = '#f6d25a'; c.beginPath(); c.arc(0, 0, r * 0.08, 0, U.TAU); c.fill();
      }
      return { x: Math.random() * w, y, r, sprite, vx: 0, vy: 0, rot: U.rand(-0.2, 0.2), vr: 0, bob: Math.random() * 10 };
    }

    build();

    function addRipple(x, y, strength) { env.emit('ripple', { x, y, s: strength }); ripples.push({ x, y, r: 2, age: 0, life: 2.6 + strength, s: strength }); if (ripples.length > 40) ripples.shift(); }

    return {
      resize: build,
      click(x, y) { addRipple(x, y, 2.2); setTimeout(() => addRipple(x, y, 1.2), 220); },
      frame(t, dt) {
        const { w, h, mouse } = env;
        // shimmering water: horizontal strips wobble independently
        const strip = 5;
        for (let y = 0; y < h; y += strip) {
          let off = Math.sin(y * 0.045 + t * 1.3) * 2.2 + Math.sin(y * 0.013 - t * 0.6) * 1.6;
          for (const r of ripples) {
            const dy = (y - r.y) / 0.45, inside = r.r * r.r - dy * dy;
            if (inside > 0) off += Math.sin(Math.sqrt(inside) * 0.18 - r.age * 7) * 3.2 * r.s * (1 - r.age / r.life);
          }
          ctx.drawImage(water, 0, y, w, strip, off, y, w, strip);
        }

        // sun glints
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (glints.length < 90) glints.push({ x: Math.random() * w, y: Math.random() * h, age: 0, life: U.rand(0.6, 2), s: U.rand(2, 6) });
        glints = glints.filter((g) => (g.age += dt) < g.life);
        for (const g of glints) {
          const near = Math.exp(-((g.x - mouse.x) ** 2 + (g.y - mouse.y) ** 2) / (2 * 260 * 260));
          const a = Math.sin((g.age / g.life) * Math.PI) * (0.25 + near * 0.75);
          ctx.fillStyle = `rgba(255,248,220,${a})`;
          ctx.beginPath(); ctx.ellipse(g.x + Math.sin(t + g.y) * 3, g.y, g.s * 1.8, g.s * 0.45, 0, 0, U.TAU); ctx.fill();
        }
        ctx.restore();

        // ripples trailing the cursor
        if (mouse.speed > 80 && t - lastRipple > 0.12) { addRipple(mouse.x, mouse.y, Math.min(1.4, mouse.speed / 900)); lastRipple = t; }
        ripples = ripples.filter((r) => (r.age += dt) < r.life);
        ctx.save();
        for (const r of ripples) {
          r.r += dt * 90;
          const a = (1 - r.age / r.life) * 0.6;
          for (let k = 0; k < 3; k++) {
            const rr = r.r - k * 14; if (rr <= 0) continue;
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = `rgba(240,248,250,${a * (1 - k * 0.3)})`;
            ctx.beginPath(); ctx.ellipse(r.x, r.y, rr, rr * 0.45, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
            ctx.strokeStyle = `rgba(10,40,45,${a * 0.6 * (1 - k * 0.3)})`;
            ctx.beginPath(); ctx.ellipse(r.x, r.y + 2, rr, rr * 0.45, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
          }
        }
        ctx.restore();

        // lily pads drifting, pushed by the cursor and the ripples
        for (const p of pads) {
          const dx = p.x - mouse.x, dy = (p.y - mouse.y) / 0.55, d = Math.hypot(dx, dy);
          if (d < 180) { const f = (1 - d / 180) * 60; p.vx += (dx / d) * f * dt; p.vy += (dy / d) * f * dt * 0.5; p.vr += (Math.random() - 0.5) * dt; }
          for (const r of ripples) { const rd = Math.hypot(p.x - r.x, (p.y - r.y) / 0.55); if (Math.abs(rd - r.r) < 20) { p.vx += ((p.x - r.x) / rd) * 8 * dt * r.s; p.vy += ((p.y - r.y) / rd) * 4 * dt * r.s; } }
          p.vx += noise.n2(p.bob, t * 0.05) * 2 * dt + 1.2 * dt; p.vx *= 0.985; p.vy *= 0.985; p.vr *= 0.97;
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
          if (p.x > w + 60) p.x = -60; if (p.x < -60) p.x = w + 60;
          p.y = U.clamp(p.y, h * 0.22, h * 1.03);
          const bob = Math.sin(t * 1.4 + p.bob) * 1.2;
          // shadow on the water, then the pad
          ctx.save();
          ctx.translate(p.x + 4, p.y + 5 + bob); ctx.rotate(p.rot);
          ctx.globalAlpha = 0.25; ctx.filter = 'none';
          ctx.fillStyle = '#0c2224'; ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, U.TAU); ctx.fill();
          ctx.restore();
          ctx.save(); ctx.translate(p.x, p.y + bob); ctx.rotate(p.rot);
          ctx.drawImage(p.sprite, -p.sprite.width / 2, -p.sprite.height / 2);
          ctx.restore();
        }

        // willow curtain with wind from the cursor
        ctx.save();
        const sway = Math.sin(t * 0.5) * 0.02 + mouse.nx * 0.025;
        ctx.transform(1, 0, sway, 1, 0, 0);
        ctx.drawImage(willow, -mouse.nx * 18, -6, w, willow.height);
        ctx.restore();

        // dragonfly, hovering near the cursor
        fly.wing += dt * 60;
        if (Math.random() < dt * 0.9 || Math.hypot(fly.hx - mouse.x, fly.hy - mouse.y) > 260) { fly.hx = mouse.x + U.rand(-120, 120); fly.hy = mouse.y + U.rand(-90, 60); }
        fly.vx += ((fly.hx - fly.x) * 4 - fly.vx * 2.2) * dt; fly.vy += ((fly.hy - fly.y) * 4 - fly.vy * 2.2) * dt;
        fly.x += fly.vx * dt; fly.y += fly.vy * dt;
        const ang = Math.atan2(fly.vy, fly.vx) * 0.25 + (fly.vx < 0 ? Math.PI : 0);
        ctx.save();
        ctx.globalAlpha = 0.25; ctx.fillStyle = '#0a2224';
        ctx.beginPath(); ctx.ellipse(fly.x + 22, fly.y + 46, 20, 4, ang, 0, U.TAU); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.translate(fly.x, fly.y); ctx.rotate(ang);
        const wf = 0.6 + 0.4 * Math.abs(Math.sin(fly.wing));
        ctx.fillStyle = 'rgba(220,240,255,.45)'; ctx.strokeStyle = 'rgba(40,70,80,.4)'; ctx.lineWidth = 0.6;
        for (const [ox, sy] of [[-2, -1], [-2, 1], [4, -1], [4, 1]]) { ctx.beginPath(); ctx.ellipse(ox, sy * 9 * wf, 13, 3.4, sy * 0.25, 0, U.TAU); ctx.fill(); ctx.stroke(); }
        ctx.strokeStyle = '#1d5a6a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(10, 0); ctx.stroke();
        ctx.fillStyle = '#2a7a8a'; ctx.beginPath(); ctx.arc(11, 0, 3.2, 0, U.TAU); ctx.fill();
        ctx.restore();

        // warm afternoon light around the cursor + grain
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = U.radial(ctx, mouse.x, mouse.y, Math.max(w, h) * 0.55, [[0, 'rgba(255,240,200,.75)'], [1, 'rgba(255,240,200,0)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, w, h);
        ctx.restore();
        ctx.fillStyle = U.radial(ctx, w / 2, h / 2, Math.max(w, h) * 0.8, [[0.55, 'rgba(10,30,32,0)'], [1, 'rgba(10,30,32,.55)']]);
        ctx.fillRect(0, 0, w, h);
      },
    };
  },
});
