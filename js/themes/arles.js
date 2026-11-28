// Arles, September 1888: the Place du Forum at night. The painting hangs at the end of a street
// that recedes into it, painted in broken strokes of ultramarine, violet and chrome yellow.
// On the left the café's great yellow awning glows over its terrace tables; on the right the
// shuttered houses sleep with a few lit windows. Flower-like stars bloom in the strip of sky.
//
// Every cobblestone is lit individually: warm gold near the café and near the cursor (you carry
// a lantern), cooling to blue and violet in the dark. The café's hanging gas lamp swings when
// you move quickly, and its pool of light swings with it. Moths circle the light, and night
// walkers pass with long shadows. Click a window to switch its light on or off.
Scene.register('arles', {
  label: 'Arles at Night',
  dprCap: 1.3,
  ui: {
    bg: '#0f1a3a', fg: '#fbf1cf', muted: 'rgba(251,241,207,.66)', accent: '#f2c230',
    panel: 'rgba(16,26,62,.84)', panelFg: '#fbf1cf',
    font: '"DM Serif Display", "Cormorant Garamond", serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 2px 16px rgba(5,10,30,.9)', lightColor: '#ffd27a', sheen: 0.55, ambient: 0.84,
  },
  create(env) {
    const { ctx, U, noise } = env;
    const PI = Math.PI;
    let W, H, vp, sky, left, right, terrace, grain, cobbles = [], stars = [], windows = [], moths = [], walkers = [];
    const lamp = { ax: 0, ay: 0, len: 0, ang: 0, vel: 0 };

    // geometry of the street, converging on a vanishing point behind the painting
    function geom() {
      W = env.w; H = env.h;
      vp = { x: W * 0.52, y: H * 0.5 };
      return {
        lTop: (x) => U.lerp(H * 0.16, vp.y - H * 0.14, x / vp.x),   // left roofline at screen x
        lBot: (x) => U.lerp(H * 0.82, vp.y + H * 0.05, x / vp.x),   // left wall foot
        rTop: (x) => U.lerp(vp.y - H * 0.15, H * 0.12, (x - vp.x) / (W - vp.x)),
        rBot: (x) => U.lerp(vp.y + H * 0.05, H * 0.84, (x - vp.x) / (W - vp.x)),
      };
    }
    let G;

    function dabs(c, n, area, cols, ang, len, wid, alpha) {
      for (let i = 0; i < n; i++) {
        const [x, y] = area();
        const a = typeof ang === 'function' ? ang(x, y) : ang;
        c.strokeStyle = U.pick(cols); c.globalAlpha = alpha * U.rand(0.6, 1); c.lineWidth = wid * U.rand(0.7, 1.3); c.lineCap = 'round';
        const l = len * U.rand(0.6, 1.3);
        c.beginPath(); c.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2); c.lineTo(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2); c.stroke();
      }
      c.globalAlpha = 1;
    }

    function build() {
      G = geom();
      // ---- sky: deep ultramarine in short strokes
      sky = U.offscreen(W, H); const s = sky.getContext('2d');
      const sg = s.createLinearGradient(0, 0, 0, vp.y);
      sg.addColorStop(0, '#0b1740'); sg.addColorStop(1, '#1c3a86');
      s.fillStyle = sg; s.fillRect(0, 0, W, H);
      dabs(s, W * H / 260, () => [Math.random() * W, Math.random() * vp.y * 1.1], ['#1b3478', '#26489a', '#142a66', '#2f56a8', '#3a5fb0', '#19307a'], (x, y) => noise.n2(x * 0.003, y * 0.003) * 0.7, 14, 3.4, 0.6);

      // ---- left: the café facade, awning and terrace, lit by gas
      left = U.offscreen(W, H); const l = left.getContext('2d');
      const lx1 = vp.x - W * 0.04;
      l.beginPath(); l.moveTo(0, G.lTop(0)); l.lineTo(lx1, G.lTop(lx1)); l.lineTo(lx1, G.lBot(lx1)); l.lineTo(0, G.lBot(0)); l.closePath();
      l.save(); l.clip();
      const lg = l.createLinearGradient(0, 0, lx1, 0);
      lg.addColorStop(0, '#f0a92a'); lg.addColorStop(0.55, '#e48c22'); lg.addColorStop(1, '#8a5a3a');
      l.fillStyle = lg; l.fillRect(0, 0, lx1, H);
      dabs(l, W * H / 500, () => [Math.random() * lx1, Math.random() * H], ['#f7c23a', '#f2a52c', '#e9932a', '#fbd468', '#d97e24', '#c96d22'], (x) => Math.atan2(G.lBot(x + 1) - G.lBot(x), 1) * 0.3 + PI / 2, 12, 3.2, 0.55);
      // upper storeys in shadow: blue-violet above the awning
      l.beginPath(); l.moveTo(0, G.lTop(0)); l.lineTo(lx1, G.lTop(lx1)); l.lineTo(lx1, U.lerp(G.lTop(lx1), G.lBot(lx1), 0.42)); l.lineTo(0, U.lerp(G.lTop(0), G.lBot(0), 0.36)); l.closePath();
      l.fillStyle = '#2a3c7a'; l.fill();
      dabs(l, W * H / 900, () => { const x = Math.random() * lx1; return [x, U.lerp(G.lTop(x), G.lBot(x), Math.random() * 0.38)]; }, ['#34488a', '#24346e', '#3f5698', '#5a4a8a'], (x) => Math.atan2(G.lTop(x + 1) - G.lTop(x), 1), 12, 3, 0.6);
      // shuttered upper windows on the café building
      for (let i = 0; i < 6; i++) {
        const x = (i + 0.5) / 6 * lx1 * 0.9, t0 = G.lTop(x), b0 = G.lBot(x), sc = (b0 - t0) / H;
        const y = U.lerp(t0, b0, 0.15), ww = 26 * sc * 1.6, wh = 42 * sc * 1.6;
        l.fillStyle = '#1a2450'; l.fillRect(x, y, ww, wh);
        l.fillStyle = '#3f8a6a'; l.fillRect(x - ww * 0.45, y, ww * 0.42, wh); l.fillRect(x + ww * 1.03, y, ww * 0.42, wh);
      }
      // the awning: a great slab of chrome yellow
      const aTop = (x) => U.lerp(G.lTop(x), G.lBot(x), 0.38), aBot = (x) => U.lerp(G.lTop(x), G.lBot(x), 0.5);
      l.beginPath(); l.moveTo(0, aTop(0) - H * 0.02); l.lineTo(lx1, aTop(lx1)); l.lineTo(lx1, aBot(lx1)); l.lineTo(0, aBot(0) + H * 0.06); l.closePath();
      l.fillStyle = '#f6c52e'; l.fill();
      l.save(); l.clip();
      dabs(l, W * 6, () => { const x = Math.random() * lx1; return [x, U.lerp(aTop(x), aBot(x) + H * 0.04, Math.random())]; }, ['#fbe06a', '#f6c52e', '#efb024', '#fff0a0', '#e89a22'], (x) => Math.atan2(aTop(x + 1) - aTop(x), 1), 16, 3.6, 0.7);
      l.restore();
      l.fillStyle = 'rgba(160,90,20,.55)'; // awning valance shadow
      l.beginPath(); l.moveTo(0, aBot(0) + H * 0.06); l.lineTo(lx1, aBot(lx1)); l.lineTo(lx1, aBot(lx1) + 6); l.lineTo(0, aBot(0) + H * 0.06 + 14); l.fill();
      // café ground floor: glowing windows and an open door under the awning
      for (let i = 0; i < 5; i++) {
        const u = (i + 0.35) / 5, x = u * lx1 * 0.95, t0 = aBot(x) + 10, b0 = G.lBot(x), hh = b0 - t0, ww = hh * 0.32;
        const g2 = l.createLinearGradient(0, t0, 0, b0);
        g2.addColorStop(0, '#fff0b0'); g2.addColorStop(1, '#e99a2a');
        l.fillStyle = i === 2 ? '#3a2410' : g2;
        l.fillRect(x, t0 + hh * 0.12, ww, hh * 0.8);
        l.strokeStyle = '#5a3416'; l.lineWidth = Math.max(1.5, ww * 0.06); l.strokeRect(x, t0 + hh * 0.12, ww, hh * 0.8);
        if (i !== 2) { l.beginPath(); l.moveTo(x + ww / 2, t0 + hh * 0.12); l.lineTo(x + ww / 2, t0 + hh * 0.92); l.moveTo(x, t0 + hh * 0.45); l.lineTo(x + ww, t0 + hh * 0.45); l.stroke(); }
        else { l.fillStyle = 'rgba(255,200,90,.55)'; l.fillRect(x + ww * 0.15, t0 + hh * 0.2, ww * 0.7, hh * 0.65); }
      }
      l.restore();
      // terrace floor glow spilling from under the awning
      const tf = l.createLinearGradient(0, H * 0.7, lx1, H * 0.6);
      tf.addColorStop(0, 'rgba(250,190,70,.5)'); tf.addColorStop(1, 'rgba(250,190,70,0)');
      l.fillStyle = tf;
      l.beginPath(); l.moveTo(0, G.lBot(0)); l.lineTo(lx1, G.lBot(lx1)); l.lineTo(vp.x, vp.y + H * 0.08); l.lineTo(W * 0.15, H); l.lineTo(0, H); l.fill();

      // terrace: tables and chairs, on their own layer so they stand on top of the cobbles
      terrace = U.offscreen(W, H); const tr = terrace.getContext('2d');
      for (let i = 0; i < 9; i++) {
        const u = Math.pow(i / 9, 0.8), x = U.lerp(W * 0.02, lx1 * 0.92, u);
        const foot = G.lBot(x), sc = (foot - G.lTop(x)) / H;
        const ty = foot + H * 0.05 * sc * 1.6, r = 34 * sc * 1.5;
        tr.strokeStyle = '#5a3a1a'; tr.lineWidth = 2 * sc + 1;
        tr.beginPath(); tr.moveTo(x, ty); tr.lineTo(x, ty + r * 1.1); tr.stroke();
        tr.fillStyle = '#fbefc8'; tr.beginPath(); tr.ellipse(x, ty, r, r * 0.32, 0, 0, PI * 2); tr.fill();
        tr.strokeStyle = 'rgba(140,90,40,.6)'; tr.lineWidth = 1; tr.stroke();
        tr.strokeStyle = '#3a2a1a'; tr.lineWidth = 1.6 * sc + 0.6;
        for (const d of [-1, 1]) { const cx = x + d * r * 1.2; tr.beginPath(); tr.moveTo(cx, ty - r * 0.6); tr.lineTo(cx, ty + r * 0.9); tr.moveTo(cx, ty + r * 0.2); tr.lineTo(cx + d * r * 0.4, ty + r * 0.2); tr.lineTo(cx + d * r * 0.4, ty + r * 0.9); tr.stroke(); }
      }

      // ---- right: sleeping houses in blue and violet
      right = U.offscreen(W, H); const r = right.getContext('2d');
      const rx0 = vp.x + W * 0.04;
      r.beginPath(); r.moveTo(rx0, G.rTop(rx0)); r.lineTo(W, G.rTop(W)); r.lineTo(W, G.rBot(W)); r.lineTo(rx0, G.rBot(rx0)); r.closePath();
      r.save(); r.clip();
      r.fillStyle = '#25306a'; r.fillRect(rx0, 0, W - rx0, H);
      dabs(r, W * H / 600, () => [rx0 + Math.random() * (W - rx0), Math.random() * H], ['#2c3a7c', '#1f2a5e', '#3b3f86', '#4a3e80', '#263c78', '#1a2452'], PI / 2, 14, 3.4, 0.6);
      // house divisions and shop fronts at street level
      for (let k = 1; k < 4; k++) {
        const x = U.lerp(rx0, W, Math.pow(k / 4, 1.4));
        r.strokeStyle = 'rgba(10,14,40,.7)'; r.lineWidth = 3; r.beginPath(); r.moveTo(x, G.rTop(x)); r.lineTo(x, G.rBot(x)); r.stroke();
      }
      r.restore();
      windows = [];
      const cols = 7, rowsN = 3;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rowsN; j++) {
        const u = Math.pow((i + 0.5) / cols, 1.25), x = U.lerp(rx0 + 10, W - 20, u);
        const t0 = G.rTop(x), b0 = G.rBot(x), hh = b0 - t0;
        const ww = hh * 0.07, wh = hh * 0.13, y = t0 + hh * (0.12 + j * 0.25);
        windows.push({ x, y, w: ww, h: wh, on: Math.random() < 0.3, glow: 0, p: Math.random() * 10 });
      }
      // stars: flower-like clusters in the slot of sky between the roofs
      stars = [];
      for (let i = 0; i < 26; i++) {
        let x, y, tries = 0;
        do { x = Math.random() * W; y = Math.random() * vp.y; tries++; } while (tries < 40 && (y > (x < vp.x ? G.lTop(x) : G.rTop(x)) - 12));
        stars.push({ x, y, r: U.rand(5, 13), p: Math.random() * 10, petals: 7 + ((Math.random() * 5) | 0) });
      }
      // cobbles in perspective, from the vanishing point to the bottom edge
      cobbles = [];
      const rowsC = 46;
      for (let k = 0; k < rowsC; k++) {
        const u0 = Math.pow(k / rowsC, 1.9), u1 = Math.pow((k + 1) / rowsC, 1.9);
        const y0 = U.lerp(vp.y + H * 0.05, H + 10, u0), y1 = U.lerp(vp.y + H * 0.05, H + 10, u1);
        const span = U.lerp(W * 0.1, W * 1.6, u0), size = Math.max(2, span / 42);
        const n = Math.ceil(span / size);
        for (let i = 0; i < n; i++) {
          const x = vp.x - span / 2 + (i + (k % 2) * 0.5 + U.rand(-0.1, 0.1)) * size;
          cobbles.push({ x, y: (y0 + y1) / 2 + U.rand(-1, 1), rx: size * U.rand(0.36, 0.46), ry: (y1 - y0) * U.rand(0.34, 0.46), rot: U.rand(-0.25, 0.25), base: U.pick([[92, 74, 150], [70, 82, 160], [120, 84, 150], [60, 70, 130], [140, 100, 150], [86, 110, 170]]), j: U.rand(0.85, 1.15) });
        }
      }
      // the café's hanging lamp
      const ax = lx1 * 0.48; // out where you can see it swing
      Object.assign(lamp, { ax, ay: aBot(ax) + 4, len: Math.max(40, H * 0.06), ang: 0, vel: 0 });
      moths = Array.from({ length: 12 }, () => ({ x: lamp.ax, y: lamp.ay + 60, vx: 0, vy: 0, p: Math.random() * 10 }));
      walkers = Array.from({ length: 3 }, (_, i) => ({ u: Math.random(), dir: i % 2 ? 1 : -1, side: i === 0 ? -0.22 : i === 1 ? 0.28 : 0.05, speed: U.rand(0.018, 0.03), p: Math.random() * 10, kind: i % 2 }));
      grain = ctx.createPattern(U.grain(220, 0.08), 'repeat');
    }

    build();

    function lampPos() {
      return { x: lamp.ax + Math.sin(lamp.ang) * lamp.len, y: lamp.ay + Math.cos(lamp.ang) * lamp.len };
    }

    return {
      resize: build,
      click(x, y) {
        let best = null, bd = 1e9;
        for (const w0 of windows) { const d = Math.hypot(w0.x + w0.w / 2 - x, w0.y + w0.h / 2 - y); if (d < bd) { bd = d; best = w0; } }
        if (best && bd < 160) { best.on = !best.on; env.emit('window', { x: best.x, on: best.on }); }
        for (const m of moths) { m.vx += U.rand(-300, 300); m.vy += U.rand(-300, 300); }
      },
      frame(t, dt) {
        const { mouse } = env;
        // pendulum: the cursor's motion is the breeze
        lamp.vel += (-Math.sin(lamp.ang) * 9 + mouse.vx * 0.004 * (Math.abs(mouse.x - lamp.ax) < W * 0.5 ? 1 : 0.3)) * dt;
        lamp.vel *= 0.985; lamp.ang += lamp.vel * dt; lamp.ang = U.clamp(lamp.ang, -0.9, 0.9);
        const L = lampPos();

        ctx.drawImage(sky, 0, 0, W, H);
        // flower stars, blooming near the cursor
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const s of stars) {
          const near = Math.exp(-((s.x - mouse.x) ** 2 + (s.y - mouse.y) ** 2) / (2 * 220 * 220));
          const R = s.r * (1 + 0.15 * Math.sin(t * 1.6 + s.p) + near * 0.6);
          ctx.fillStyle = U.radial(ctx, s.x, s.y, R * 4, [[0, 'rgba(255,240,170,.45)'], [0.35, 'rgba(200,220,190,.12)'], [1, 'rgba(120,150,220,0)']]);
          ctx.fillRect(s.x - R * 4, s.y - R * 4, R * 8, R * 8);
          for (let k = 0; k < s.petals; k++) {
            const a = (k / s.petals) * PI * 2 + t * 0.15 + s.p;
            ctx.fillStyle = k % 2 ? 'rgba(255,248,210,.85)' : 'rgba(200,230,210,.7)';
            ctx.beginPath(); ctx.ellipse(s.x + Math.cos(a) * R * 0.75, s.y + Math.sin(a) * R * 0.75, R * 0.42, R * 0.2, a, 0, PI * 2); ctx.fill();
          }
          ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(s.x, s.y, R * 0.38, 0, PI * 2); ctx.fill();
        }
        ctx.restore();

        // the buildings, with a touch of parallax
        ctx.drawImage(right, -mouse.nx * 10, -mouse.ny * 4, W, H);
        // windows: lit ones glow and flicker
        for (const w0 of windows) {
          w0.glow += ((w0.on ? 1 : 0) - w0.glow) * Math.min(1, dt * 4);
          const x = w0.x - mouse.nx * 10, y = w0.y - mouse.ny * 4;
          ctx.fillStyle = U.rgba(U.mix([20, 26, 60], [255, 196, 80], w0.glow * (0.85 + 0.15 * Math.sin(t * 3 + w0.p))));
          ctx.fillRect(x, y, w0.w, w0.h);
          ctx.fillStyle = '#2f7a5e'; ctx.fillRect(x - w0.w * 0.42, y, w0.w * 0.38, w0.h); ctx.fillRect(x + w0.w * 1.04, y, w0.w * 0.38, w0.h);
          ctx.strokeStyle = 'rgba(10,14,40,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + w0.w / 2, y); ctx.lineTo(x + w0.w / 2, y + w0.h); ctx.stroke();
          if (w0.glow > 0.05) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = U.radial(ctx, x + w0.w / 2, y + w0.h / 2, w0.h * 1.6, [[0, `rgba(255,190,80,${0.35 * w0.glow})`], [1, 'rgba(255,190,80,0)']]);
            ctx.fillRect(x - w0.h * 2, y - w0.h * 2, w0.w + w0.h * 4, w0.h * 5);
            ctx.restore();
          }
        }
        ctx.drawImage(left, -mouse.nx * 14, -mouse.ny * 5, W, H);

        // the street bed (mortar) under the cobbles
        ctx.fillStyle = '#1c1f48';
        ctx.beginPath(); ctx.moveTo(vp.x - W * 0.05, vp.y + H * 0.05); ctx.lineTo(vp.x + W * 0.05, vp.y + H * 0.05); ctx.lineTo(W * 1.4, H + 10); ctx.lineTo(-W * 0.4, H + 10); ctx.closePath(); ctx.fill();
        // cobblestones, each lit by the café lamp and by your lantern
        for (const c of cobbles) {
          const dl = Math.hypot((c.x - L.x) * 0.8, (c.y - L.y - H * 0.25) * 1.6);
          const lampK = Math.exp(-(dl * dl) / (2 * (W * 0.22) ** 2)) * 0.95;
          const dm = Math.hypot(c.x - mouse.x, (c.y - mouse.y) * 1.3);
          const mouseK = Math.exp(-(dm * dm) / (2 * 190 * 190)) * 0.85;
          const k = Math.min(1, lampK + mouseK);
          const col = U.mix(c.base.map((v) => v * c.j), [250, 196, 96], k * 0.85);
          ctx.fillStyle = U.rgba(col);
          ctx.beginPath(); ctx.ellipse(c.x, c.y, c.rx, c.ry, c.rot, 0, PI * 2); ctx.fill();
          if (c.rx > 5) { ctx.fillStyle = U.rgba([255, 240, 200], 0.12 + k * 0.35); ctx.beginPath(); ctx.ellipse(c.x - c.rx * 0.2, c.y - c.ry * 0.35, c.rx * 0.5, c.ry * 0.28, 0, 0, PI * 2); ctx.fill(); }
        }

        ctx.drawImage(terrace, -mouse.nx * 14, -mouse.ny * 5, W, H);

        // night walkers, scaled by distance, with shadows thrown away from the café light
        for (const wk of walkers) {
          wk.u += wk.dir * wk.speed * dt;
          if (wk.u > 1.05) wk.u = 0; if (wk.u < 0) wk.u = 1.05;
          const depth = Math.pow(wk.u, 1.9), y = U.lerp(vp.y + H * 0.05, H * 1.02, depth), span = U.lerp(W * 0.1, W * 1.6, depth);
          const x = vp.x + wk.side * span, sc = U.lerp(0.12, 1.2, depth) * (H / 900);
          const step = Math.sin(t * 5 + wk.p);
          ctx.save(); ctx.translate(x, y);
          // shadow
          ctx.fillStyle = 'rgba(10,12,40,.35)'; ctx.beginPath(); ctx.ellipse((x - L.x) * 0.15 * sc + 20 * sc, 4 * sc, 60 * sc, 9 * sc, 0, 0, PI * 2); ctx.fill();
          ctx.scale(sc, sc);
          ctx.fillStyle = '#141a3a';
          ctx.fillRect(-9 + step * 3, -40, 6, 40); ctx.fillRect(3 - step * 3, -40, 6, 40);
          if (wk.kind) { ctx.beginPath(); ctx.moveTo(-18, -32); ctx.lineTo(18, -32); ctx.lineTo(12, -100); ctx.lineTo(-12, -100); ctx.fill(); }
          else { ctx.fillRect(-14, -105, 28, 70); }
          ctx.beginPath(); ctx.arc(0, -115, 11, 0, PI * 2); ctx.fill();
          ctx.fillRect(-15, -124, 30, 4); ctx.fillRect(-9, -136, 18, 13);
          ctx.restore();
        }

        // the gas lamp, its chain and glow
        ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(lamp.ax, lamp.ay); ctx.lineTo(L.x, L.y); ctx.stroke();
        ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(-lamp.ang);
        ctx.fillStyle = '#2a2014'; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(8, -8); ctx.lineTo(-8, -8); ctx.fill();
        ctx.fillStyle = '#fff3c0'; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.lineTo(8, 26); ctx.lineTo(-8, 26); ctx.fill();
        ctx.strokeStyle = '#2a2014'; ctx.lineWidth = 2; ctx.strokeRect(-9, 0, 18, 26);
        ctx.restore();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const flick = 0.92 + 0.08 * noise.n2(t * 5, 1);
        ctx.fillStyle = U.radial(ctx, L.x, L.y + 14, W * 0.32 * flick, [[0, 'rgba(255,214,120,.55)'], [0.15, 'rgba(255,190,80,.22)'], [1, 'rgba(255,160,60,0)']]);
        ctx.fillRect(0, 0, W, H);
        // your lantern
        ctx.fillStyle = U.radial(ctx, mouse.x, mouse.y, 240, [[0, 'rgba(255,210,120,.28)'], [1, 'rgba(255,170,70,0)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        // moths dancing between the lamp and the cursor
        ctx.fillStyle = 'rgba(255,240,200,.85)';
        for (const m of moths) {
          const tgt = (Math.sin(t * 0.3 + m.p) > 0) ? L : { x: mouse.x, y: mouse.y };
          m.vx += ((tgt.x - m.x) * 3 + noise.n2(m.p, t * 2) * 400) * dt; m.vy += ((tgt.y + 10 - m.y) * 3 + noise.n2(m.p + 7, t * 2) * 400) * dt;
          m.vx *= 0.94; m.vy *= 0.94; m.x += m.vx * dt; m.y += m.vy * dt;
          const fl = Math.abs(Math.sin(t * 30 + m.p)) * 3 + 1;
          ctx.beginPath(); ctx.ellipse(m.x, m.y, fl, 1.6, Math.atan2(m.vy, m.vx), 0, PI * 2); ctx.fill();
        }

        // night grade, vignette, canvas grain
        ctx.save();
        ctx.fillStyle = U.radial(ctx, W * 0.45, H * 0.55, Math.max(W, H) * 0.8, [[0.45, 'rgba(6,10,34,0)'], [1, 'rgba(6,10,34,.6)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, W, H);
        ctx.restore();

        env.light.x = mouse.x; env.light.y = mouse.y; env.light.color = '#ffd27a';
      },
    };
  },
});
