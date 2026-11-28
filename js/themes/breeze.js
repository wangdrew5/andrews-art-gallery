// Breeze: the hilltop at Argenteuil, summer 1875, the day Monet painted Camille and Jean on a
// windy rise. Big white clouds race across a bright sky, their shadows rolling over the meadow
// below. Thousands of grass blades and wildflowers lean in gusts you can watch travel across the
// hill. The cursor is the wind: sweep it and the gusts follow, grass bends, seeds and petals
// fly. A silk veil sometimes lifts away on the breeze. Click for a big gust.
Scene.register('breeze', {
  label: 'Breeze',
  dprCap: 1.3,
  ui: {
    bg: '#cfe0ea', fg: '#1f3340', muted: 'rgba(31,51,64,.64)', accent: '#4f8a5b',
    panel: 'rgba(246,248,244,.86)', panelFg: '#1f3340',
    font: '"Italiana", "Cormorant Garamond", serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 1px 0 rgba(255,255,255,.6)', titleSpacing: '.04em',
    lightColor: '#fffbea', sheen: 0.45, ambient: 0.97,
  },
  create(env) {
    const { ctx, U, noise } = env;
    const PI = Math.PI;
    let W, H, crest, sky, hill, clouds = [], blades = [], flowers = [], seeds = [], veils = [], grain;
    let wind = 1, gust = 0;
    const sun = { x: 0, y: 0 };
    const GRASS = ['#7fa14a', '#9cb85a', '#5f8a3e', '#b8c86a', '#6e9648', '#d2d47c', '#4c7a3a'];

    function dab(c, x, y, col, l, w, a, alpha) {
      c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = alpha; c.fillStyle = col;
      c.beginPath(); c.ellipse(0, 0, l, w, 0, 0, PI * 2); c.fill(); c.restore();
    }
    const crestAt = (x) => H * (0.66 + 0.07 * Math.sin(x / W * PI * 1.1 + 0.4) + 0.025 * noise.n2(x * 0.004, 2));

    function build() {
      W = env.w; H = env.h;
      Object.assign(sun, { x: W * 0.3, y: H * 0.14 });
      // sky in broken strokes: cerulean overhead, milky at the horizon
      sky = U.offscreen(W, H); const s = sky.getContext('2d');
      const g = s.createLinearGradient(0, 0, 0, H * 0.8);
      g.addColorStop(0, '#6f9fd0'); g.addColorStop(0.55, '#a9c8e4'); g.addColorStop(1, '#e6eef0');
      s.fillStyle = g; s.fillRect(0, 0, W, H);
      for (let i = 0; i < W * H / 120; i++) {
        const x = Math.random() * W, y = Math.random() * H * 0.85, v = y / (H * 0.85);
        dab(s, x, y, U.pick(v < 0.4 ? ['#6a99cc', '#7eaad6', '#5b8cc2', '#8fb6dc'] : ['#a6c4e0', '#c3d7ea', '#dfe8ee', '#b5cde4', '#e9e2d6']), U.rand(5, 12), U.rand(1.5, 3), -0.35 + U.rand(-0.2, 0.2), U.rand(0.3, 0.6));
      }
      // painted cloud sprites
      clouds = Array.from({ length: 7 }, (_, i) => makeCloud(i));
      // the hill, painted once; blades and flowers are animated on top
      hill = U.offscreen(W, H); const h = hill.getContext('2d');
      h.beginPath(); h.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) h.lineTo(x, crestAt(x));
      h.lineTo(W, H); h.closePath();
      const hg = h.createLinearGradient(0, H * 0.6, 0, H);
      hg.addColorStop(0, '#a9bd62'); hg.addColorStop(0.4, '#7c9c48'); hg.addColorStop(1, '#4f7436');
      h.fillStyle = hg; h.fill();
      h.save(); h.clip();
      for (let i = 0; i < W * H / 90; i++) {
        const x = Math.random() * W, y = crestAt(x) + Math.random() * (H - crestAt(x));
        dab(h, x, y, U.pick(['#9cb85a', '#6e9648', '#c3c872', '#56803c', '#87a852', '#e0d890']), U.rand(3, 9), U.rand(1, 2.5), -PI / 2 + U.rand(-0.5, 0.5), U.rand(0.3, 0.6));
      }
      h.restore();

      // grass blades, sorted far to near, grouped into colour batches when drawn
      blades = [];
      const n = Math.round(U.clamp(W * H / 300, 2500, 6000));
      for (let i = 0; i < n; i++) {
        const x = Math.random() * W, top = crestAt(x), y = top + Math.pow(Math.random(), 1.4) * (H - top + 20);
        const depth = (y - top) / (H - top + 20);
        blades.push({ x, y, len: U.rand(10, 26) * (0.5 + depth * 2.4) * (H / 900), w: 0.8 + depth * 2.6, col: (Math.random() * GRASS.length) | 0, p: Math.random() * 6, stiff: U.rand(0.6, 1.2) });
      }
      blades.sort((a, b) => a.y - b.y);
      flowers = [];
      for (let i = 0; i < n / 9; i++) {
        const x = Math.random() * W, top = crestAt(x), y = top + Math.pow(Math.random(), 1.2) * (H - top);
        const depth = (y - top) / (H - top);
        flowers.push({ x, y, r: (1.2 + depth * 4.5) * (H / 900), col: U.pick(['#f6e27a', '#fbfaf2', '#e8583e', '#f2c94c', '#d9a1c9', '#fff6d6']), h: U.rand(14, 30) * (0.5 + depth * 2) * (H / 900), p: Math.random() * 6 });
      }
      seeds = Array.from({ length: 70 }, () => newSeed(true));
      grain = ctx.createPattern(U.grain(220, 0.07), 'repeat');
    }

    function makeCloud(i) {
      const cw = U.rand(260, 520) * (W / 1440 + 0.4), ch = cw * U.rand(0.35, 0.5);
      const c = U.offscreen(cw, ch), x = c.getContext('2d');
      for (let k = 0; k < cw * 1.4; k++) {
        const u = Math.random(), v = Math.random();
        const inside = Math.pow((u - 0.5) * 2, 2) + Math.pow((v - 0.62) * 2.3, 2) < 1 - 0.3 * Math.abs(noise.n2(u * 4 + i, v * 3));
        if (!inside) continue;
        const col = v > 0.66 ? U.pick(['#c9d4e2', '#b8c6d8', '#d8dfe8']) : U.pick(['#ffffff', '#fbf8f0', '#f4f1ea', '#fffdf6']);
        dab(x, u * cw, v * ch, col, U.rand(6, 16), U.rand(3, 7), U.rand(-0.4, 0.4), U.rand(0.45, 0.8));
      }
      return { c, x: Math.random() * (W + cw) - cw, y: H * U.rand(0.04, 0.38), z: U.rand(0.5, 1.2) };
    }
    function newSeed(anywhere) {
      return { x: anywhere ? Math.random() * W : -20, y: H * U.rand(0.2, 0.95), vx: 0, vy: 0, r: U.rand(2, 5), kind: Math.random() < 0.6 ? 'seed' : 'petal', col: U.pick(['#fffdf4', '#f6e27a', '#f2b8c4', '#ffffff']), rot: Math.random() * 6, p: Math.random() * 10 };
    }
    function newVeil(x, y) {
      const pts = Array.from({ length: 14 }, (_, i) => ({ x: x - i * 8, y, px: x - i * 8, py: y }));
      return { pts, age: 0, life: 9 };
    }

    build();

    return {
      resize: build,
      click(x, y) {
        gust = 2.4;
        for (let i = 0; i < 40; i++) { const sd = newSeed(true); sd.x = x + U.rand(-40, 40); sd.y = y + U.rand(-40, 40); sd.vx = U.rand(80, 260); sd.vy = U.rand(-120, 40); seeds.push(sd); }
        if (seeds.length > 260) seeds.splice(0, seeds.length - 260);
        veils.push(newVeil(x, y));
      },
      frame(t, dt) {
        const { mouse } = env;
        // the wind follows the cursor's sweep
        const target = 1 + U.clamp(mouse.vx * 0.004, -2.5, 2.5);
        wind += (target - wind) * Math.min(1, dt * 1.6);
        gust = Math.max(0, gust - dt * 0.9);
        const W1 = wind + gust * Math.sign(wind || 1);
        env.state.wind = W1;
        sun.x += ((W * 0.3 + (mouse.x - W / 2) * 0.25) - sun.x) * dt; sun.y += ((H * 0.13 + (mouse.y - H / 2) * 0.08) - sun.y) * dt;

        ctx.drawImage(sky, 0, 0, W, H);
        // brilliant backlight
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, H * 0.7, [[0, 'rgba(255,252,232,.75)'], [0.25, 'rgba(255,248,225,.25)'], [1, 'rgba(255,248,225,0)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        // racing clouds
        for (const c of clouds) {
          c.x += (14 + W1 * 26) * c.z * dt;
          if (c.x > W + 40) { Object.assign(c, makeCloud(Math.random() * 9)); c.x = -c.c.width; }
          if (c.x < -c.c.width - 60) c.x = W;
          ctx.drawImage(c.c, c.x - mouse.nx * 20 * c.z, c.y - mouse.ny * 8 * c.z);
        }

        ctx.drawImage(hill, -mouse.nx * 6, 0, W, H);
        // cloud shadows sliding over the meadow
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        for (const c of clouds) {
          const sx = c.x + c.c.width / 2 + (c.x - sun.x) * 0.25, sy = H * 0.84 + (c.y - H * 0.2) * 0.5;
          ctx.fillStyle = U.radial(ctx, sx, sy, c.c.width * 0.55, [[0, 'rgba(90,110,130,.4)'], [1, 'rgba(90,110,130,0)']]);
          ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.3); ctx.translate(-sx, -sy);
          ctx.fillRect(sx - c.c.width, sy - c.c.width, c.c.width * 2, c.c.width * 2); ctx.restore();
        }
        ctx.restore();

        // grass: gust waves travel across the hill in the wind's direction
        const gw = (x, y) => {
          const n = noise.n2(x * 0.0024 - t * 0.55 * W1, y * 0.004);
          const dm = Math.hypot(x - mouse.x, y - mouse.y);
          return W1 * (0.55 + 0.45 * n) + Math.exp(-(dm * dm) / (2 * 160 * 160)) * mouse.vx * 0.003;
        };
        ctx.lineCap = 'round';
        const batch = GRASS.map(() => []);
        for (const b of blades) {
          const bend = gw(b.x, b.y) / b.stiff + Math.sin(t * 2.2 + b.p) * 0.12;
          const a = -PI / 2 + U.clamp(bend, -1.3, 1.3) * 0.75;
          const tx = b.x + Math.cos(a) * b.len, ty = b.y + Math.sin(a) * b.len;
          batch[b.col].push(b.x, b.y, (b.x + tx) / 2 + Math.cos(a) * 2, (b.y + ty) / 2, tx, ty, b.w, bend);
        }
        for (let c = 0; c < GRASS.length; c++) {
          const arr = batch[c];
          ctx.strokeStyle = GRASS[c];
          // thin and thick blades in two passes so near grass reads heavier
          for (const thick of [false, true]) {
            ctx.lineWidth = thick ? 2.6 : 1.2;
            ctx.beginPath();
            for (let i = 0; i < arr.length; i += 8) {
              if ((arr[i + 6] > 2) !== thick) continue;
              ctx.moveTo(arr[i], arr[i + 1]); ctx.quadraticCurveTo(arr[i + 2], arr[i + 3], arr[i + 4], arr[i + 5]);
            }
            ctx.stroke();
          }
        }
        // the lighter undersides flash where gusts press the grass flat
        ctx.save(); ctx.globalCompositeOperation = 'soft-light';
        for (let i = 0; i < 6; i++) {
          const gx = ((t * 120 * Math.abs(W1) + i * W / 3) % (W * 1.6)) - W * 0.3, gy = H * (0.75 + 0.04 * Math.sin(i));
          ctx.fillStyle = U.radial(ctx, gx, gy, W * 0.2, [[0, `rgba(255,250,220,${0.25 + gust * 0.1})`], [1, 'rgba(255,250,220,0)']]);
          ctx.save(); ctx.translate(gx, gy); ctx.scale(1.8, 0.5); ctx.translate(-gx, -gy); ctx.fillRect(gx - W * 0.2, gy - W * 0.2, W * 0.4, W * 0.4); ctx.restore();
        }
        ctx.restore();
        // wildflowers nodding on their stems
        for (const f of flowers) {
          const bend = U.clamp(gw(f.x, f.y), -1.3, 1.3) * 0.6 + Math.sin(t * 2 + f.p) * 0.08;
          const fx = f.x + Math.sin(bend) * f.h, fy = f.y - Math.cos(bend) * f.h;
          ctx.strokeStyle = '#5f8a3e'; ctx.lineWidth = Math.max(0.6, f.r * 0.25);
          ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(fx, fy); ctx.stroke();
          ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(fx, fy, f.r, 0, PI * 2); ctx.fill();
        }

        // seeds and petals carried on the wind
        for (const sd of seeds) {
          const dx = sd.x - mouse.x, dy = sd.y - mouse.y, d = Math.hypot(dx, dy) + 1;
          if (d < 160) { sd.vx += mouse.vx * 0.6 * dt + (dx / d) * 60 * dt; sd.vy += mouse.vy * 0.6 * dt + (dy / d) * 60 * dt; }
          sd.vx += ((30 + W1 * 60) - sd.vx) * dt * 0.8;
          sd.vy += (noise.n2(sd.p, t * 0.4) * 40 - sd.vy) * dt * 0.8;
          sd.x += sd.vx * dt; sd.y += sd.vy * dt; sd.rot += dt * (2 + Math.abs(sd.vx) * 0.02);
          if (sd.x > W + 30) Object.assign(sd, newSeed(false));
          if (sd.x < -40) sd.x = W + 20;
          if (sd.y < -20) sd.y = H; if (sd.y > H + 20) sd.y = H * 0.2;
          ctx.save(); ctx.translate(sd.x, sd.y); ctx.rotate(sd.rot);
          if (sd.kind === 'seed') {
            ctx.strokeStyle = 'rgba(255,255,250,.85)'; ctx.lineWidth = 0.7;
            for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * sd.r * 1.4, Math.sin(a) * sd.r * 1.4); ctx.stroke(); }
            ctx.fillStyle = '#8a7a5a'; ctx.fillRect(-0.6, 0, 1.2, sd.r * 1.4);
          } else {
            ctx.fillStyle = sd.col; ctx.globalAlpha = 0.9;
            ctx.beginPath(); ctx.ellipse(0, 0, sd.r * 1.3, sd.r * 0.6 * Math.abs(Math.cos(sd.rot * 1.7)) + 0.4, 0, 0, PI * 2); ctx.fill();
          }
          ctx.restore();
        }

        // a silk veil lifted away by the breeze (verlet ribbon)
        veils = veils.filter((v) => (v.age += dt) < v.life);
        if (veils.length === 0 && Math.random() < dt * 0.04) veils.push(newVeil(-20, H * U.rand(0.3, 0.6)));
        for (const v of veils) {
          const head = v.pts[0];
          head.px = head.x; head.py = head.y;
          head.x += (40 + W1 * 70) * dt; head.y += Math.sin(v.age * 1.3) * 30 * dt + noise.n2(v.age, 3) * 40 * dt;
          for (let i = 1; i < v.pts.length; i++) {
            const p = v.pts[i], vx = (p.x - p.px) * 0.96, vy = (p.y - p.py) * 0.96;
            p.px = p.x; p.py = p.y; p.x += vx + W1 * 0.3; p.y += vy + Math.sin(t * 4 + i * 0.6) * 0.4 + 0.15;
            const q = v.pts[i - 1], dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1, k = (d - 9) / d;
            p.x -= dx * k; p.y -= dy * k;
          }
          const a = Math.min(1, v.age) * Math.min(1, (v.life - v.age) / 1.5);
          ctx.strokeStyle = `rgba(255,255,255,${0.55 * a})`; ctx.lineWidth = 10; ctx.lineJoin = 'round';
          ctx.beginPath(); v.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
          ctx.strokeStyle = `rgba(200,215,230,${0.4 * a})`; ctx.lineWidth = 2;
          ctx.beginPath(); v.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + 4) : ctx.moveTo(p.x, p.y + 4))); ctx.stroke();
        }

        // summer haze, glare and canvas grain
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, Math.max(W, H) * 0.8, [[0, 'rgba(255,250,230,.7)'], [1, 'rgba(60,80,90,.25)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, W, H);
        ctx.restore();

        env.light.x = sun.x; env.light.y = sun.y; env.light.color = '#fffbea';
      },
    };
  },
});
