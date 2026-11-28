// Gilded: a wall of hammered gold leaf, laid tile by tile. Every tile has its own tilt, so
// as the cursor (the light) moves, the gold ripples with real specular highlights. Klimt-style
// robes of black-and-white rectangles and jewel-toned rings frame the room, spirals coil across
// the field, a flower meadow grows at the bottom, and loose flakes of gold leaf tumble in the air.
// Click to shake loose more flakes.
Scene.register('gilded', {
  label: 'Gilded',
  dprCap: 1.5,
  ui: {
    bg: '#1a1206', fg: '#fbefc8', muted: 'rgba(251,239,200,.66)', accent: '#e8c25a',
    panel: 'rgba(28,19,6,.84)', panelFg: '#fbefc8',
    font: '"Poiret One", "Cormorant Garamond", serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 2px 16px rgba(30,15,0,.9)', titleSpacing: '.04em', lightColor: '#fff0c0', sheen: 0.6, ambient: 0.88,
  },
  create(env) {
    const { ctx, U } = env;
    const T = 13;
    let cols, rows, tiles, buf, bufCtx, img, grout, motifs, flakes = [], glints = [];

    const RAMP = {
      gold: ['#3e2806', '#7a5512', '#b8862c', '#e3b955', '#f6dc8a', '#fff7d6'],
      copper: ['#3a1a08', '#7a3a14', '#b0602a', '#d98d4e', '#f2bd86', '#fff0de'],
      silver: ['#2a2a2a', '#5e5e5a', '#9a9a92', '#c9c8bf', '#e8e7df', '#ffffff'],
    };
    const LUT = {};
    for (const [k, stops] of Object.entries(RAMP)) {
      const lut = new Uint8ClampedArray(256 * 3);
      for (let i = 0; i < 256; i++) {
        const f = (i / 255) * (stops.length - 1), j = Math.min(stops.length - 2, Math.floor(f));
        const c = U.mix(stops[j], stops[j + 1], f - j);
        lut[i * 3] = c[0]; lut[i * 3 + 1] = c[1]; lut[i * 3 + 2] = c[2];
      }
      LUT[k] = lut;
    }

    function build() {
      const { w, h } = env;
      cols = Math.ceil(w / T) + 1; rows = Math.ceil(h / T) + 1;
      tiles = new Float32Array(cols * rows * 4); // nx, ny, base, metal(0 gold,1 copper,2 silver)
      for (let i = 0; i < cols * rows; i++) {
        const x = i % cols, y = (i / cols) | 0;
        const n = env.noise.n2(x * 0.08, y * 0.08);
        // neighbouring tiles lean together (hammered sheets), with a little individual wobble
        tiles[i * 4] = env.noise.n2(x * 0.05 + 30, y * 0.05) * 0.5 + U.rand(-0.22, 0.22);
        tiles[i * 4 + 1] = env.noise.n2(x * 0.05, y * 0.05 + 60) * 0.5 + U.rand(-0.22, 0.22);
        tiles[i * 4 + 2] = 0.35 + n * 0.15 + U.rand(-0.08, 0.08);
        tiles[i * 4 + 3] = Math.random() < 0.035 ? 1 : Math.random() < 0.02 ? 2 : 0;
      }
      buf = U.offscreen(cols, rows); bufCtx = buf.getContext('2d');
      img = bufCtx.createImageData(cols, rows);

      // grout lines between tiles, slightly irregular
      grout = U.offscreen(w, h); const g = grout.getContext('2d');
      g.strokeStyle = 'rgba(40,22,4,.55)'; g.lineWidth = 1;
      for (let x = 0; x <= cols; x++) { g.beginPath(); g.moveTo(x * T + U.rand(-0.6, 0.6), 0); g.lineTo(x * T + U.rand(-0.6, 0.6), h); g.stroke(); }
      for (let y = 0; y <= rows; y++) { g.beginPath(); g.moveTo(0, y * T + U.rand(-0.6, 0.6)); g.lineTo(w, y * T + U.rand(-0.6, 0.6)); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(255,240,200,.06)';
      for (let i = 0; i < cols * rows * 0.2; i++) g.fillRect(((Math.random() * cols) | 0) * T + 1, ((Math.random() * rows) | 0) * T + 1, T - 2, 1);

      paintMotifs();
      flakes = Array.from({ length: Math.round(60 + w / 30) }, () => newFlake(true));
    }

    function paintMotifs() {
      const { w, h } = env;
      motifs = U.offscreen(w, h); const c = motifs.getContext('2d');
      const colW = Math.max(110, w * 0.13);

      // left robe: black field with white & silver rectangles, gold separators
      c.save();
      c.beginPath(); c.moveTo(0, 0); c.lineTo(colW, 0); c.bezierCurveTo(colW * 1.25, h * 0.4, colW * 0.8, h * 0.7, colW * 1.1, h); c.lineTo(0, h); c.closePath();
      c.clip();
      c.fillStyle = 'rgba(16,12,8,.86)'; c.fillRect(0, 0, colW * 1.4, h);
      for (let y = 10; y < h; y += U.rand(40, 80)) {
        for (let x = 10; x < colW * 1.3; x += U.rand(26, 40)) {
          const rw = U.rand(10, 22), rh = U.rand(26, 64);
          c.fillStyle = Math.random() < 0.65 ? 'rgba(240,236,224,.9)' : 'rgba(170,170,165,.85)';
          c.fillRect(x, y, rw, rh);
          c.fillStyle = 'rgba(16,12,8,.95)';
          for (let k = 0; k < 3; k++) c.fillRect(x + 3, y + 5 + k * (rh / 3), rw - 6, rh / 7);
          c.strokeStyle = 'rgba(232,190,90,.7)'; c.lineWidth = 1.5; c.strokeRect(x - 2, y - 2, rw + 4, rh + 4);
        }
      }
      c.restore();
      c.strokeStyle = 'rgba(70,40,6,.8)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(colW, 0); c.bezierCurveTo(colW * 1.25, h * 0.4, colW * 0.8, h * 0.7, colW * 1.1, h); c.stroke();

      // right robe: jewel rings and ovals on deep ochre
      c.save();
      const rx = w - colW;
      c.beginPath(); c.moveTo(w, 0); c.lineTo(rx, 0); c.bezierCurveTo(rx - colW * 0.3, h * 0.35, rx + colW * 0.2, h * 0.7, rx - colW * 0.1, h); c.lineTo(w, h); c.closePath();
      c.clip();
      c.fillStyle = 'rgba(120,72,14,.55)'; c.fillRect(rx - colW * 0.4, 0, colW * 1.5, h);
      const JEWELS = [['#2f5aa8', '#9cc0e8'], ['#b8342a', '#f0a08a'], ['#3c7a4a', '#a8d4a0'], ['#6a3f8c', '#c9a6e4'], ['#d6d3c8', '#7a776e'], ['#e8a030', '#fff0b0']];
      for (let i = 0; i < h * colW / 2200; i++) {
        const x = rx - colW * 0.3 + Math.random() * colW * 1.4, y = Math.random() * h, r = U.rand(8, 26);
        const [a, b] = U.pick(JEWELS);
        for (let k = 4; k > 0; k--) { c.fillStyle = k % 2 ? a : b; c.beginPath(); c.arc(x, y, (r * k) / 4, 0, U.TAU); c.fill(); }
        c.strokeStyle = 'rgba(40,20,0,.6)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r, 0, U.TAU); c.stroke();
      }
      c.restore();

      // spirals coiling through the gold field
      const spiral = (x, y, R, turns, col, lw) => {
        c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round';
        c.beginPath();
        for (let a = 0; a < turns * U.TAU; a += 0.12) { const r = (a / (turns * U.TAU)) * R; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; a ? c.lineTo(px, py) : c.moveTo(px, py); }
        c.stroke();
      };
      for (let i = 0; i < Math.round(w * h / 60000); i++) {
        const x = U.rand(colW * 1.3, w - colW * 1.3), y = U.rand(0, h * 0.82), R = U.rand(14, 46);
        spiral(x, y, R, U.rand(2.5, 4), 'rgba(70,40,4,.55)', 3);
        spiral(x + 1, y - 1, R, 3, 'rgba(255,236,170,.25)', 1);
      }
      // small black squares with gold centres scattered like scattered tesserae
      for (let i = 0; i < Math.round(w / 9); i++) {
        const x = U.rand(colW * 1.2, w - colW * 1.2), y = U.rand(0, h * 0.8), s = U.rand(6, 14);
        c.fillStyle = 'rgba(20,14,6,.75)'; c.fillRect(x, y, s, s);
        c.fillStyle = 'rgba(240,200,100,.8)'; c.fillRect(x + s * 0.3, y + s * 0.3, s * 0.4, s * 0.4);
      }

      // flower meadow along the bottom
      const meadowTop = h * 0.84;
      const mg = c.createLinearGradient(0, meadowTop - 40, 0, h);
      mg.addColorStop(0, 'rgba(40,70,30,0)'); mg.addColorStop(0.3, 'rgba(46,80,36,.85)'); mg.addColorStop(1, 'rgba(22,40,18,.95)');
      c.fillStyle = mg; c.fillRect(0, meadowTop - 40, w, h - meadowTop + 40);
      for (let i = 0; i < w / 2.2; i++) {
        const x = Math.random() * w, y = meadowTop - 20 + Math.random() * (h - meadowTop + 20), r = U.rand(3, 9) * (0.6 + (y - meadowTop) / (h - meadowTop) * 0.8);
        if (Math.random() < 0.35) { c.fillStyle = U.pick(['#2f5a2a', '#4a7a36', '#5e8a3a']); c.beginPath(); c.ellipse(x, y, r * 0.5, r * 1.6, U.rand(-0.6, 0.6), 0, U.TAU); c.fill(); continue; }
        const petal = U.pick(['#7a5aa8', '#4a6ab8', '#f0e8f0', '#c8384a', '#e88aa8', '#f2c040', '#b088d0']);
        for (let p = 0; p < 6; p++) { const a = (p / 6) * U.TAU; c.fillStyle = petal; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, 0, U.TAU); c.fill(); }
        c.fillStyle = U.pick(['#f6d25a', '#2a1a0a', '#fff']); c.beginPath(); c.arc(x, y, r * 0.35, 0, U.TAU); c.fill();
      }
    }

    function newFlake(anywhere) {
      return { x: Math.random() * env.w, y: anywhere ? Math.random() * env.h : -20, s: U.rand(3, 11), rot: Math.random() * U.TAU, flip: Math.random() * U.TAU, vr: U.rand(-2, 2), vf: U.rand(1.5, 5), vy: U.rand(8, 30), vx: 0, z: U.rand(0.4, 1.2) };
    }

    build();

    return {
      resize: build,
      click(x, y) {
        for (let i = 0; i < 50; i++) { const f = newFlake(true); f.x = x + U.rand(-30, 30); f.y = y + U.rand(-30, 30); f.vx = U.rand(-120, 120); f.vy = U.rand(-140, 20); flakes.push(f); }
        if (flakes.length > 400) flakes.splice(0, flakes.length - 400);
      },
      frame(t, dt) {
        const { w, h, mouse } = env;
        const lx = mouse.x / T, ly = mouse.y / T, H = 22;
        const d = img.data;
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          let nx = tiles[i * 4], ny = tiles[i * 4 + 1];
          const base = tiles[i * 4 + 2], metal = tiles[i * 4 + 3];
          // light vector from tile to the cursor
          let Lx = lx - x, Ly = ly - y, Lz = H;
          const ll = Math.hypot(Lx, Ly, Lz); Lx /= ll; Ly /= ll; Lz /= ll;
          const nl = Math.hypot(nx, ny, 1);
          const dif = Math.max(0, (nx * Lx + ny * Ly + Lz) / nl);
          // view straight on: half-vector spec
          let hx = Lx, hy = Ly, hz = Lz + 1; const hl = Math.hypot(hx, hy, hz);
          const spec = Math.pow(Math.max(0, (nx * hx + ny * hy + hz) / (hl * nl)), 60);
          const shimmer = 0.04 * Math.sin(t * 2 + x * 0.7 + y * 0.3);
          const v = U.clamp(base * 0.55 + dif * dif * 0.35 + spec * 0.95 + shimmer, 0, 1);
          const lut = metal === 1 ? LUT.copper : metal === 2 ? LUT.silver : LUT.gold;
          const li = (v * 255) | 0;
          d[i * 4] = lut[li * 3]; d[i * 4 + 1] = lut[li * 3 + 1]; d[i * 4 + 2] = lut[li * 3 + 2]; d[i * 4 + 3] = 255;
          if (spec > 0.75 && Math.random() < 0.004) env.emit('glint', { x: x * T }), glints.push({ x: x * T + T / 2, y: y * T + T / 2, age: 0, life: U.rand(0.4, 0.9), s: U.rand(6, 14) });
        }
        bufCtx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(buf, 0, 0, cols * T, rows * T);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(grout, 0, 0, w, h);

        // painted motifs, with parallax so they feel layered over the leaf
        ctx.drawImage(motifs, -mouse.nx * 6, -mouse.ny * 4, w, h);

        // broad sheen sweeping across everything
        ctx.save();
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = U.radial(ctx, mouse.x, mouse.y, Math.max(w, h) * 0.45, [[0, 'rgba(255,245,200,.7)'], [0.4, 'rgba(255,220,140,.2)'], [1, 'rgba(60,30,0,.35)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        // tumbling gold flakes: bright when they face the light
        ctx.save();
        for (const f of flakes) {
          f.rot += f.vr * dt; f.flip += f.vf * dt;
          f.vx *= 0.98; f.vy += (20 - f.vy) * dt * 0.5;
          const dx = f.x - mouse.x, dy = f.y - mouse.y, dd = Math.hypot(dx, dy);
          if (dd < 140) { f.vx += (dx / dd) * 260 * dt + mouse.vx * 0.01; f.vy += (dy / dd) * 200 * dt; }
          f.x += (f.vx + Math.sin(t * 0.8 + f.rot) * 14) * dt; f.y += f.vy * dt * f.z;
          if (f.y > h + 20 || f.x < -30 || f.x > w + 30) Object.assign(f, newFlake(false));
          const face = Math.abs(Math.cos(f.flip));
          const br = Math.pow(face, 3);
          ctx.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
          ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.scale(Math.max(0.08, face), 1);
          ctx.fillStyle = U.rgba(U.mix('#7a5212', '#fff3c4', br));
          ctx.beginPath(); ctx.moveTo(-f.s, -f.s * 0.6); ctx.lineTo(f.s * 0.8, -f.s * 0.8); ctx.lineTo(f.s, f.s * 0.5); ctx.lineTo(-f.s * 0.7, f.s * 0.7); ctx.closePath(); ctx.fill();
        }
        ctx.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
        ctx.restore();

        // star glints on tiles caught at the perfect angle
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glints = glints.filter((g) => (g.age += dt) < g.life);
        if (glints.length > 120) glints.splice(0, glints.length - 120);
        for (const g of glints) {
          const a = Math.sin((g.age / g.life) * Math.PI), s = g.s * a;
          ctx.strokeStyle = `rgba(255,250,220,${a})`; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(g.x - s, g.y); ctx.lineTo(g.x + s, g.y); ctx.moveTo(g.x, g.y - s); ctx.lineTo(g.x, g.y + s); ctx.stroke();
          ctx.fillStyle = U.radial(ctx, g.x, g.y, s, [[0, `rgba(255,240,190,${a * 0.6})`], [1, 'rgba(255,240,190,0)']]);
          ctx.fillRect(g.x - s, g.y - s, s * 2, s * 2);
        }
        ctx.restore();

        // deep vignette so the painting glows from the centre
        ctx.fillStyle = U.radial(ctx, w / 2, h / 2, Math.max(w, h) * 0.75, [[0.45, 'rgba(20,10,0,0)'], [1, 'rgba(20,10,0,.65)']]);
        ctx.fillRect(0, 0, w, h);
        env.light.color = '#fff0c0';
      },
    };
  },
});
