// Samarkand: the citadel wall in June 1868, the setting of Vereshchagin's Turkestan series.
// A long sun-baked mud-brick wall with crenellations recedes into a haze of gunsmoke and dust,
// with the ribbed turquoise dome and a minaret of the city ghosting through it. The ground is a
// pale, trampled, stony glare, as bleached as the painting.
//
// The cursor parts the smoke around it, and the high sun shifts a little with it, swinging every
// stone's shadow and the light on the wall. Defenders fire from the crenels now and then: a
// flash, then a puff of white smoke that drifts off and joins the bank.
// Click to fire a ragged volley along the stretch of wall nearest your click.
Scene.register('samarkand', {
  label: 'Samarkand',
  dprCap: 1.3,
  ui: {
    bg: '#2b2620', fg: '#f7f0e2', muted: 'rgba(247,240,226,.7)', accent: '#c4553a',
    panel: 'rgba(42,36,30,.86)', panelFg: '#f7f0e2',
    font: '"Cormorant Garamond", Georgia, serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 2px 18px rgba(40,30,20,.85)', titleSpacing: '.02em',
    lightColor: '#fff1d6', sheen: 0.4, ambient: 0.9,
  },
  create(env) {
    const { ctx, U, noise } = env;
    const PI = Math.PI;
    let W, H, horizon, back, wallC, ground, grain, smokeC, sctx, SW, SH;
    let crenels = [], stones = [], blobs = [], puffs = [], flashes = [], dust = [];
    const sun = { x: 0, y: 0 };
    let wind = 1, nextShot = 2;

    // where the wall is, as a function of s = 0 (near, left) .. 1 (far, toward the haze)
    const wallTop = (s) => U.lerp(H * 0.1, H * 0.43, Math.pow(s, 0.85));
    const wallBase = (s) => U.lerp(H * 0.66, H * 0.545, s);
    const wallX = (s) => U.lerp(-W * 0.06, W * 0.7, s);

    function build() {
      W = env.w; H = env.h; horizon = H * 0.55;
      Object.assign(sun, { x: W * 0.15, y: -H * 0.1 });
      paintBack(); paintWall(); paintGround();
      grain = ctx.createPattern(U.grain(220, 0.08), 'repeat');
      SW = Math.ceil(W / 4); SH = Math.ceil(H / 4);
      smokeC = U.offscreen(SW, SH); sctx = smokeC.getContext('2d');
      blobs = Array.from({ length: 46 }, () => newBlob(true));
      stones = Array.from({ length: Math.round(W / 14) }, () => {
        const y = U.lerp(horizon + 8, H, Math.pow(Math.random(), 0.7));
        const k = (y - horizon) / (H - horizon);
        return { x: Math.random() * W, y, r: U.rand(1.2, 3.5) * (0.4 + k * 1.6), tone: U.rand(0.6, 1) };
      });
      dust = Array.from({ length: 120 }, () => newDust(true));
      puffs = []; flashes = [];
    }

    function newBlob(anywhere) {
      const y = U.rand(H * 0.18, H * 0.82);
      return { x: anywhere ? U.rand(-W * 0.2, W * 1.1) : -W * 0.25, y, r: U.rand(H * 0.09, H * 0.24), a: U.rand(0.16, 0.42), z: U.rand(0.5, 1.3), p: Math.random() * 10 };
    }
    function newDust(anywhere) {
      return { x: anywhere ? Math.random() * W : -10, y: U.rand(horizon, H), vy: 0, a: U.rand(0.1, 0.35), s: U.rand(0.6, 2) };
    }

    // ---------- sky, the far city ghosting through the haze ----------
    function paintBack() {
      back = U.offscreen(W + 80, H); const c = back.getContext('2d');
      const sky = c.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, '#7f9fbf'); sky.addColorStop(0.35, '#a9bccb'); sky.addColorStop(0.75, '#ddd8cb'); sky.addColorStop(1, '#ece2cf');
      c.fillStyle = sky; c.fillRect(0, 0, back.width, horizon + 4);
      // high thin cloud
      for (let i = 0; i < 26; i++) {
        const x = Math.random() * back.width, y = Math.random() * H * 0.3, r = U.rand(60, 200);
        c.save(); c.translate(x, y); c.scale(1, 0.25);
        c.fillStyle = U.radial(c, 0, 0, r, [[0, 'rgba(255,252,244,.22)'], [1, 'rgba(255,252,244,0)']]); c.fillRect(-r, -r, r * 2, r * 2); c.restore();
      }
      // Gur-e-Amir style ribbed dome on its drum, and a minaret, far off to the right
      const dx = W * 0.8, base = horizon - H * 0.005, dr = Math.min(W, H) * 0.06;
      c.globalAlpha = 0.5;
      c.fillStyle = '#c9bca6'; c.fillRect(dx - dr * 1.4, base - dr * 1.1, dr * 2.8, dr * 1.1); // portal block
      c.fillStyle = '#bfb39d'; c.fillRect(dx - dr * 0.85, base - dr * 2.2, dr * 1.7, dr * 1.2); // drum
      c.fillStyle = '#7fb2b0';
      c.beginPath(); c.moveTo(dx - dr * 0.95, base - dr * 2.2);
      c.bezierCurveTo(dx - dr * 1.25, base - dr * 3.6, dx - dr * 0.2, base - dr * 4.1, dx, base - dr * 4.2);
      c.bezierCurveTo(dx + dr * 0.2, base - dr * 4.1, dx + dr * 1.25, base - dr * 3.6, dx + dr * 0.95, base - dr * 2.2); c.fill();
      c.strokeStyle = 'rgba(60,110,112,.5)'; c.lineWidth = 1;
      for (let k = -5; k <= 5; k++) { // ribs
        c.beginPath(); c.moveTo(dx + k * dr * 0.17, base - dr * 2.2); c.quadraticCurveTo(dx + k * dr * 0.2, base - dr * 3.6, dx, base - dr * 4.2); c.stroke();
      }
      c.fillStyle = '#c2b59e'; c.fillRect(dx + dr * 2.1, base - dr * 4.8, dr * 0.42, dr * 4.8); // minaret
      c.fillRect(dx + dr * 2.0, base - dr * 4.9, dr * 0.62, dr * 0.2);
      c.fillStyle = '#86b4b0'; c.fillRect(dx + dr * 2.1, base - dr * 3.6, dr * 0.42, dr * 0.12);
      c.globalAlpha = 1;
      // the whole far city drowned in haze
      const haze = c.createLinearGradient(0, horizon - H * 0.3, 0, horizon);
      haze.addColorStop(0, 'rgba(232,226,212,0)'); haze.addColorStop(1, 'rgba(236,228,212,.75)');
      c.fillStyle = haze; c.fillRect(0, horizon - H * 0.3, back.width, H * 0.3 + 4);
    }

    // ---------- the citadel wall: mud brick, crenellated, receding ----------
    function paintWall() {
      wallC = U.offscreen(W, H); const c = wallC.getContext('2d');
      const N = 80;
      // the face
      c.beginPath(); c.moveTo(wallX(0), wallTop(0));
      for (let i = 1; i <= N; i++) c.lineTo(wallX(i / N), wallTop(i / N));
      for (let i = N; i >= 0; i--) c.lineTo(wallX(i / N), wallBase(i / N));
      c.closePath();
      const g = c.createLinearGradient(wallX(0), 0, wallX(1), 0);
      g.addColorStop(0, '#dca06c'); g.addColorStop(0.5, '#e2b688'); g.addColorStop(1, '#e6d3b8');
      c.fillStyle = g; c.fill();
      c.save(); c.clip();
      // brick courses and mud texture, scaled with perspective
      for (let i = 0; i < 2600; i++) {
        const s = Math.random(), t = Math.random();
        const x = wallX(s) + U.rand(-4, 4), y = U.lerp(wallTop(s), wallBase(s), t);
        c.fillStyle = `rgba(${Math.random() < 0.6 ? '150,90,50' : '255,240,215'},${U.rand(0.04, 0.14) * (1 - s * 0.6)})`;
        c.fillRect(x, y, U.rand(2, 9) * (1 - s * 0.7), U.rand(1, 3) * (1 - s * 0.7));
      }
      for (let r = 1; r < 14; r++) {
        c.strokeStyle = 'rgba(140,85,50,.12)'; c.lineWidth = 1; c.beginPath();
        for (let i = 0; i <= N; i++) { const s = i / N; const y = U.lerp(wallTop(s), wallBase(s), r / 14); i ? c.lineTo(wallX(s), y) : c.moveTo(wallX(s), y); }
        c.stroke();
      }
      // erosion streaks running down from the crenels
      for (let i = 0; i < 70; i++) {
        const s = Math.random(), x = wallX(s), y0 = wallTop(s), len = (wallBase(s) - y0) * U.rand(0.2, 0.8);
        const sg = c.createLinearGradient(0, y0, 0, y0 + len);
        sg.addColorStop(0, 'rgba(120,70,40,.16)'); sg.addColorStop(1, 'rgba(120,70,40,0)');
        c.fillStyle = sg; c.fillRect(x, y0, U.rand(1, 4) * (1 - s * 0.7), len);
      }
      // the haze eats the far end
      const hz = c.createLinearGradient(wallX(0.25), 0, wallX(1), 0);
      hz.addColorStop(0, 'rgba(238,230,214,0)'); hz.addColorStop(1, 'rgba(238,230,214,.7)');
      c.fillStyle = hz; c.fillRect(0, 0, W, H);
      c.restore();
      // crenellations (merlons) along the top, with loopholes between
      crenels = [];
      let s = 0;
      while (s < 1) {
        const k = 1 - s * 0.82, mw = W * 0.028 * k, mh = H * 0.05 * k;
        const x = wallX(s), y = wallTop(s);
        const fade = U.clamp(1 - (s - 0.25) / 0.85, 0.15, 1);
        c.fillStyle = `rgba(232,186,140,${fade})`;
        c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x, y - mh * 0.75); c.quadraticCurveTo(x + mw / 2, y - mh * 1.05, x + mw, y - mh * 0.75); c.lineTo(x + mw, y + 1); c.fill();
        c.fillStyle = `rgba(150,92,56,${0.35 * fade})`; c.fillRect(x + mw * 0.72, y - mh * 0.75, mw * 0.28, mh * 0.75); // shaded side
        crenels.push({ x: x + mw * 1.3, y: y - mh * 0.25, k, s });
        // advance by one merlon plus a gap, measured along the wall
        const step = (mw * 2.1) / (wallX(1) - wallX(0));
        s += step;
      }
    }

    // ---------- bleached, trampled ground ----------
    function paintGround() {
      ground = U.offscreen(W, H - horizon + 20); const c = ground.getContext('2d'), gh = ground.height;
      const g = c.createLinearGradient(0, 0, 0, gh);
      g.addColorStop(0, '#e6dccb'); g.addColorStop(0.4, '#ddd0ba'); g.addColorStop(1, '#cbb99c');
      c.fillStyle = g; c.fillRect(0, 0, W, gh);
      for (let i = 0; i < W * gh / 30; i++) {
        const y = Math.random() * gh, k = y / gh;
        c.fillStyle = `rgba(${Math.random() < 0.55 ? '120,95,70' : '255,250,238'},${U.rand(0.03, 0.12)})`;
        c.fillRect(Math.random() * W, y, U.rand(1, 5) * (0.4 + k), U.rand(0.5, 2) * (0.4 + k));
      }
      // scuffed tracks and trampled patches
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * W, y = Math.random() * gh, r = U.rand(20, 90) * (0.4 + y / gh);
        c.save(); c.translate(x, y); c.scale(1, 0.25);
        c.fillStyle = U.radial(c, 0, 0, r, [[0, `rgba(150,120,90,${U.rand(0.05, 0.14)})`], [1, 'rgba(150,120,90,0)']]); c.fillRect(-r, -r, r * 2, r * 2); c.restore();
      }
      // fine cracks
      c.strokeStyle = 'rgba(120,95,70,.18)'; c.lineWidth = 0.8;
      for (let i = 0; i < 30; i++) {
        let x = Math.random() * W, y = U.rand(gh * 0.3, gh); c.beginPath(); c.moveTo(x, y);
        for (let j = 0; j < 6; j++) { x += U.rand(-14, 14); y += U.rand(-4, 4); c.lineTo(x, y); }
        c.stroke();
      }
    }

    function fire(cr, delay, loud) {
      flashes.push({ x: cr.x, y: cr.y, k: cr.k, age: -delay, life: 0.12 });
      puffs.push({ x: cr.x, y: cr.y, r: 4 * cr.k, age: -delay, life: U.rand(6, 10), vx: U.rand(12, 30), vy: U.rand(-8, -3), k: cr.k, emitted: false, loud });
    }

    build();
    return {
      resize: build,
      click(x) {
        // a ragged volley from the stretch of wall nearest the click
        const near = crenels.slice().sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).slice(0, 7);
        near.forEach((cr, i) => fire(cr, i * U.rand(0.05, 0.16), true));
      },
      frame(t, dt) {
        const { mouse } = env;
        wind += ((1 + U.clamp(mouse.vx * 0.003, -2, 2)) - wind) * Math.min(1, dt * 1.2);
        // high summer sun, up and to the left as in the painting, nudged by the cursor
        sun.x += ((W * 0.18 + mouse.nx * W * 0.14) - sun.x) * Math.min(1, dt * 1.5);
        sun.y += ((-H * 0.12 + mouse.ny * H * 0.05) - sun.y) * Math.min(1, dt * 1.5);
        const px = -mouse.nx, py = -mouse.ny;

        // sky and far city (slow parallax)
        ctx.drawImage(back, -40 + px * 12, py * 4);
        // the sun's glare through the haze
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, Math.max(W, H) * 0.9, [[0, 'rgba(255,250,232,.6)'], [0.25, 'rgba(255,240,214,.2)'], [1, 'rgba(255,240,214,0)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        // ground with its own parallax
        ctx.drawImage(ground, px * 18, horizon - 10 + py * 6, W + 40, ground.height);

        // the wall; its sunlit face warms as the sun swings left
        ctx.save(); ctx.translate(px * 24, py * 8);
        ctx.drawImage(wallC, 0, 0);
        ctx.globalCompositeOperation = 'soft-light';
        const lit = U.clamp(0.55 - mouse.nx * 0.35, 0.1, 0.95);
        ctx.fillStyle = `rgba(255,214,160,${lit})`;
        ctx.beginPath(); ctx.moveTo(wallX(0), wallTop(0) - H * 0.06); ctx.lineTo(wallX(1), wallTop(1) - H * 0.02); ctx.lineTo(wallX(1), wallBase(1)); ctx.lineTo(wallX(0), wallBase(0)); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        // the wall's long shadow on the ground, falling away from the sun
        const shLen = H * (0.05 + (1 - lit) * 0.06);
        const sg = ctx.createLinearGradient(0, wallBase(0), 0, wallBase(0) + shLen);
        sg.addColorStop(0, 'rgba(120,96,80,.22)'); sg.addColorStop(1, 'rgba(110,90,80,0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.moveTo(wallX(0), wallBase(0)); ctx.lineTo(wallX(1), wallBase(1)); ctx.lineTo(wallX(1), wallBase(1) + shLen * 0.2); ctx.lineTo(wallX(0), wallBase(0) + shLen); ctx.fill();
        // muzzle flashes at the crenels
        ctx.globalCompositeOperation = 'lighter';
        flashes = flashes.filter((f) => (f.age += dt) < f.life);
        for (const f of flashes) {
          if (f.age < 0) continue;
          const a = 1 - f.age / f.life, r = 26 * f.k + 6;
          ctx.fillStyle = U.radial(ctx, f.x, f.y, r, [[0, `rgba(255,250,220,${a})`], [0.3, `rgba(255,200,110,${a * 0.8})`], [1, 'rgba(255,140,60,0)']]);
          ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2);
        }
        ctx.restore();

        // occasional shots from the wall
        nextShot -= dt;
        if (nextShot <= 0 && crenels.length) {
          nextShot = U.rand(0.8, 3.2);
          const cr = crenels[Math.floor(Math.pow(Math.random(), 1.4) * crenels.length)];
          fire(cr, 0, false);
        }

        // stones and their shadows, cast away from the sun
        const sdx = (W * 0.5 - sun.x) / W, shadowAng = Math.atan2(1, sdx * 2.2);
        ctx.save(); ctx.translate(px * 18, py * 6);
        for (const s of stones) {
          const L = s.r * 3.2;
          ctx.fillStyle = 'rgba(96,78,64,.28)';
          ctx.beginPath(); ctx.ellipse(s.x + Math.cos(shadowAng) * L * 0.5, s.y + s.r * 0.4, L * 0.6, s.r * 0.45, shadowAng * 0.15, 0, PI * 2); ctx.fill();
          ctx.fillStyle = U.rgba(U.mix([150, 130, 112], [236, 226, 208], s.tone * 0.8));
          ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.7, 0, 0, PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,252,240,.5)';
          ctx.beginPath(); ctx.ellipse(s.x - s.r * 0.3, s.y - s.r * 0.25, s.r * 0.45, s.r * 0.3, 0, 0, PI * 2); ctx.fill();
        }
        ctx.restore();

        // ---- the smoke: rendered small and soft, then laid over the scene ----
        sctx.clearRect(0, 0, SW, SH);
        const mx = mouse.x / 4, my = mouse.y / 4, clearR = Math.min(W, H) * 0.22 / 4;
        for (const b of blobs) {
          b.x += (8 + wind * 14) * b.z * dt; b.y += Math.sin(t * 0.2 + b.p) * 2 * dt;
          if (b.x - b.r > W * 1.1) Object.assign(b, newBlob(false));
          let bx = b.x / 4, by = b.y / 4; const br = b.r / 4;
          // the cursor pushes smoke aside
          const dx = bx - mx, dy = by - my, d = Math.hypot(dx, dy) || 1;
          const push = Math.max(0, 1 - d / (clearR + br)) * (clearR * 0.9);
          bx += (dx / d) * push; by += (dy / d) * push;
          const thin = 1 - 0.75 * Math.max(0, 1 - d / (clearR * 1.4));
          const a = b.a * (0.75 + 0.25 * Math.sin(t * 0.3 + b.p)) * thin;
          // shadowed underside, then sunlit top toward the sun
          sctx.fillStyle = U.radial(sctx, bx + br * 0.15, by + br * 0.2, br, [[0, `rgba(176,166,154,${a * 0.7})`], [1, 'rgba(176,166,154,0)']]);
          sctx.fillRect(bx - br * 1.2, by - br * 1.2, br * 2.6, br * 2.6);
          const lx = bx - br * 0.25, ly = by - br * 0.25;
          sctx.fillStyle = U.radial(sctx, lx, ly, br * 0.85, [[0, `rgba(250,246,236,${a * 0.85})`], [1, 'rgba(250,246,236,0)']]);
          sctx.fillRect(lx - br, ly - br, br * 2, br * 2);
        }
        // fresh musket smoke from the wall, thick and white, spreading as it drifts
        puffs = puffs.filter((p) => (p.age += dt) < p.life);
        for (const p of puffs) {
          if (p.age < 0) continue;
          if (!p.emitted) { p.emitted = true; env.emit('shot', { x: p.x, k: p.k, loud: p.loud }); }
          const u = p.age / p.life;
          p.x += (p.vx * (1 - u) + wind * 10) * dt; p.y += p.vy * dt * (1 - u);
          const r = (p.r + 70 * Math.sqrt(u) * p.k) / 4, a = Math.min(1, p.age * 8) * (1 - u) * 0.9;
          let bx = p.x / 4 + px * 6, by = p.y / 4 + py * 2;
          const dx = bx - mx, dy = by - my, d = Math.hypot(dx, dy) || 1;
          const push = Math.max(0, 1 - d / (clearR + r)) * clearR * 0.6; bx += (dx / d) * push; by += (dy / d) * push;
          sctx.fillStyle = U.radial(sctx, bx, by, r, [[0, `rgba(252,250,244,${a})`], [0.6, `rgba(236,232,224,${a * 0.6})`], [1, 'rgba(236,232,224,0)']]);
          sctx.fillRect(bx - r, by - r, r * 2, r * 2);
        }
        ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(smokeC, 0, 0, W, H); ctx.restore();

        // sun shafts slanting through the smoke
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < 6; i++) {
          const ang = 0.9 + i * 0.12 + Math.sin(t * 0.05 + i) * 0.03 + mouse.nx * 0.08, len = Math.hypot(W, H) * 1.2, wdt = 40 + i * 18;
          const a = 0.05 + 0.04 * Math.sin(t * 0.17 + i * 2);
          ctx.save(); ctx.translate(sun.x, sun.y); ctx.rotate(ang - PI / 2);
          const g = ctx.createLinearGradient(0, 0, 0, len);
          g.addColorStop(0, `rgba(255,246,222,${a})`); g.addColorStop(0.7, `rgba(255,246,222,${a * 0.4})`); g.addColorStop(1, 'rgba(255,246,222,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-wdt * 0.2, 0); ctx.lineTo(wdt * 0.2, 0); ctx.lineTo(wdt, len); ctx.lineTo(-wdt, len); ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // low dust kicked along the ground, stirred by fast moves near it
        ctx.save();
        for (const d of dust) {
          const near = Math.exp(-((d.x - mouse.x) ** 2 + (d.y - mouse.y) ** 2) / (2 * 160 * 160));
          d.x += (12 + wind * 22 + near * Math.abs(mouse.vx) * 0.25) * d.s * dt;
          d.vy += (-near * Math.min(1, mouse.speed / 900) * 60 + (horizon + (H - horizon) * 0.6 - d.y) * 0.02) * dt; d.vy *= 0.96; d.y += d.vy * dt;
          if (d.x > W + 10) Object.assign(d, newDust(false));
          ctx.fillStyle = `rgba(226,212,188,${d.a * (0.7 + near)})`; ctx.fillRect(d.x, d.y, d.s * 2, d.s * 1.2);
        }
        ctx.restore();

        // bleached glare, a faint warm vignette, canvas grain
        ctx.save();
        ctx.fillStyle = U.radial(ctx, W * 0.5, H * 0.5, Math.max(W, H) * 0.75, [[0.55, 'rgba(60,44,30,0)'], [1, 'rgba(60,44,30,.38)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = grain; ctx.fillRect(0, 0, W, H);
        ctx.restore();

        env.state.wind = wind; env.state.smoke = puffs.length;
        env.light.x = sun.x; env.light.y = Math.max(0, sun.y); env.light.color = '#fff1d6';
      },
    };
  },
});
