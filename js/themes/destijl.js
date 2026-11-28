// De Stijl: a living pastel Mondrian wall. The grid swells toward the cursor like a lens,
// cells you pass over flush to full primary colour and slowly fade back, sunlight falls
// through a window across the wall, and loose squares float in front with real cast shadows.
// Click a cell to split it.
Scene.register('destijl', {
  label: 'De Stijl',
  ui: {
    bg: '#f3efe6', fg: '#18181a', muted: 'rgba(24,24,26,.58)', accent: '#d8432f',
    panel: 'rgba(250,247,240,.88)', panelFg: '#18181a',
    font: '"Jost", system-ui, sans-serif', bodyFont: '"Jost", system-ui, sans-serif', bodySize: '17px',
    captionShadow: '0 1px 0 rgba(255,255,255,.6)', titleCase: 'uppercase', titleSpacing: '.06em',
    lightColor: '#fffaf0', sheen: 0.3, ambient: 1,
  },
  create(env) {
    const { ctx, U, noise } = env;
    const LINE = '#1a1a1c';
    const WHITES = ['#f8f4ec', '#f2ede2', '#fbf9f4', '#ece6d9', '#f5f0e4'];
    const PASTEL = { red: '#f3b7ad', blue: '#aec6ea', yellow: '#f7df8e', grey: '#d9d6cf' };
    const PRIMARY = { red: '#d93f2b', blue: '#2a56a6', yellow: '#f2c12c', grey: '#2b2b2e' };
    const WHITE_HEAT = ['red', 'blue', 'yellow'];
    let root, leaves = [], floaters = [], grain, scale = 1;

    function makeNode(x0, y0, x1, y1, depth) {
      const node = { x0, y0, x1, y1, heat: 0, kids: null };
      const wpx = (x1 - x0) * env.w, hpx = (y1 - y0) * env.h;
      const area = wpx * hpx;
      const stop = depth > 1 && (area < 26000 * scale * scale || Math.random() < 0.14 + depth * 0.05);
      if (stop || depth > 7) return colorLeaf(node, area);
      splitNode(node, depth, false);
      return node;
    }
    function colorLeaf(node, area) {
      const r = Math.random();
      if (r < 0.58) { node.base = U.pick(WHITES); node.hue = U.pick(WHITE_HEAT); }
      else if (r < 0.9) { node.hue = U.pick(['red', 'blue', 'yellow', 'red', 'blue', 'yellow', 'grey']); node.base = PASTEL[node.hue]; }
      else if (area < 60000 * scale * scale) { node.hue = U.pick(['red', 'blue', 'yellow']); node.base = PRIMARY[node.hue]; }
      else { node.base = U.pick(WHITES); node.hue = 'yellow'; }
      return node;
    }
    function splitNode(node, depth, animate) {
      const wpx = (node.x1 - node.x0) * env.w, hpx = (node.y1 - node.y0) * env.h;
      const asp = wpx / hpx;
      const dir = asp > 1.35 ? 'v' : asp < 0.74 ? 'h' : Math.random() < 0.5 ? 'v' : 'h';
      const r = U.pick([0.25, 0.33, 0.38, 0.5, 0.62, 0.67, 0.75, 0.3, 0.7]) + U.rand(-0.04, 0.04);
      const t = U.pick([6, 8, 8, 10, 12, 14]) * scale;
      node.split = { dir, r, cur: animate ? 0.001 : r, t, phase: Math.random() * 100, speed: U.rand(0.05, 0.12) };
      const [a0, a1, b0, b1] = dir === 'v'
        ? [[node.x0, node.y0], [node.x0 + (node.x1 - node.x0) * r, node.y1], [node.x0 + (node.x1 - node.x0) * r, node.y0], [node.x1, node.y1]]
        : [[node.x0, node.y0], [node.x1, node.y0 + (node.y1 - node.y0) * r], [node.x0, node.y0 + (node.y1 - node.y0) * r], [node.x1, node.y1]];
      if (animate) {
        node.kids = [colorLeaf({ ...a0Obj(a0, a1) }, 0), { ...a0Obj(b0, b1), base: node.base, hue: node.hue, heat: node.heat }];
        node.kids[0].heat = 1;
      } else {
        node.kids = [makeNode(a0[0], a0[1], a1[0], a1[1], depth + 1), makeNode(b0[0], b0[1], b1[0], b1[1], depth + 1)];
      }
      delete node.base;
    }
    const a0Obj = (p, q) => ({ x0: p[0], y0: p[1], x1: q[0], y1: q[1], heat: 0, kids: null });

    // lens warp: lines slide away from the cursor so cells under it swell
    function warp(v, m, sigma, k) { const d = v - m; return v + k * d * Math.exp(-(d * d) / (2 * sigma * sigma)); }

    function layout(node, x0, y0, x1, y1, eL, eT, eR, eB, t) {
      if (!node.kids) { leaves.push({ node, x0, y0, x1, y1, eL, eT, eR, eB }); return; }
      const s = node.split;
      s.cur += (s.r - s.cur) * 0.06;
      const r = s.cur + 0.012 * Math.sin(t * s.speed * 6 + s.phase);
      if (s.dir === 'v') {
        const xm = x0 + (x1 - x0) * r;
        layout(node.kids[0], x0, y0, xm, y1, eL, eT, s.t, eB, t);
        layout(node.kids[1], xm, y0, x1, y1, s.t, eT, eR, eB, t);
      } else {
        const ym = y0 + (y1 - y0) * r;
        layout(node.kids[0], x0, y0, x1, ym, eL, eT, eR, s.t, t);
        layout(node.kids[1], x0, ym, x1, y1, eL, s.t, eR, eB, t);
      }
    }

    function build() {
      scale = Math.max(0.6, Math.min(1.4, Math.min(env.w, env.h) / 900));
      root = makeNode(-0.02, -0.02, 1.02, 1.02, 0);
      grain = ctx.createPattern(U.grain(256, 0.07), 'repeat');
      floaters = Array.from({ length: Math.round(14 + env.w / 120) }, () => newFloater(true));
    }
    function newFloater(anywhere) {
      const depth = U.rand(0.25, 1);
      const sq = Math.random() < 0.5;
      const base = U.rand(16, 70) * depth * scale;
      const hue = U.pick(['red', 'blue', 'yellow', 'white', 'white', 'red', 'blue']);
      return {
        x: Math.random(), y: anywhere ? Math.random() : 1.1, depth,
        w: base * (sq ? 1 : U.rand(1.4, 2.6)), h: base * (sq ? 1 : U.rand(0.5, 0.9)),
        vy: -U.rand(0.004, 0.014) * depth, sway: Math.random() * 10,
        color: hue === 'white' ? U.pick(WHITES) : Math.random() < 0.55 ? PASTEL[hue] : PRIMARY[hue],
        t: Math.max(2, base * 0.12),
      };
    }

    // soft cast shadow, blurred once per block and reused every frame
    function shadowSprite(f) {
      const blur = 8 + 26 * f.depth, pad = blur * 2;
      const c = U.offscreen(f.w + pad * 2, f.h + pad * 2), x = c.getContext('2d');
      x.shadowColor = `rgba(40,30,20,${0.18 + 0.22 * f.depth})`;
      x.shadowBlur = blur;
      x.shadowOffsetX = 10000;
      x.fillRect(pad - 10000, pad, f.w, f.h);
      return c;
    }

    function findLeaf(x, y) { return leaves.find((l) => x >= l.px0 && x <= l.px1 && y >= l.py0 && y <= l.py1); }

    build();

    return {
      resize: build,
      click(x, y) {
        const l = findLeaf(x, y);
        if (!l) return;
        const n = l.node;
        if ((l.px1 - l.px0) * (l.py1 - l.py0) < 2500) return;
        splitNode(n, 9, true);
        env.emit('split', { x, y });
      },
      frame(t, dt) {
        const { w, h, mouse } = env;
        const mx = mouse.x / w, my = mouse.y / h;
        const k = 0.55 + 0.25 * Math.sin(t * 0.4);
        leaves = [];
        layout(root, root.x0, root.y0, root.x1, root.y1, 0, 0, 0, 0, t);

        ctx.fillStyle = LINE;
        ctx.fillRect(0, 0, w, h);

        // cells
        for (const l of leaves) {
          const n = l.node;
          const px0 = warp(l.x0, mx, 0.16, k) * w + l.eL / 2, px1 = warp(l.x1, mx, 0.16, k) * w - l.eR / 2;
          const py0 = warp(l.y0, my, 0.18, k) * h + l.eT / 2, py1 = warp(l.y1, my, 0.18, k) * h - l.eB / 2;
          l.px0 = px0; l.px1 = px1; l.py0 = py0; l.py1 = py1;
          if (px1 <= px0 || py1 <= py0) continue;
          const inside = mouse.x >= px0 && mouse.x <= px1 && mouse.y >= py0 && mouse.y <= py1;
          if (inside && n !== env.state.cell && mouse.idle < 4) { env.state.cell = n; env.emit('cell', { hue: n.hue, x: mouse.x, y: mouse.y }); }
          n.heat = inside ? Math.min(1, n.heat + dt * 2.6) : Math.max(0, n.heat - dt * 0.22);
          const target = PRIMARY[n.hue] || PRIMARY.red;
          const heat = U.smooth(n.heat) * 0.88;
          const c = heat > 0.001 ? U.mix(n.base, target, heat) : U.hex(n.base);
          // soft painterly gradient: light falls from the cursor
          const cx = (px0 + px1) / 2, cy = (py0 + py1) / 2;
          const dx = (mouse.x - cx) / w, dy = (mouse.y - cy) / h;
          const g = ctx.createLinearGradient(cx + dx * 200, cy + dy * 200, cx - dx * 200, cy - dy * 200);
          g.addColorStop(0, U.rgba(U.mix(c, [255, 255, 250], 0.1)));
          g.addColorStop(1, U.rgba(U.mix(c, [60, 50, 40], 0.07)));
          ctx.fillStyle = g;
          ctx.fillRect(px0, py0, px1 - px0, py1 - py0);
          // paint ridge along the edge facing the light
          ctx.fillStyle = 'rgba(255,255,255,.28)';
          if (dx < 0) ctx.fillRect(px0, py0, 2, py1 - py0); else ctx.fillRect(px1 - 2, py0, 2, py1 - py0);
          if (dy < 0) ctx.fillRect(px0, py0, px1 - px0, 2); else ctx.fillRect(px0, py1 - 2, px1 - px0, 2);
          ctx.fillStyle = 'rgba(0,0,0,.08)';
          if (dx < 0) ctx.fillRect(px1 - 3, py0, 3, py1 - py0); else ctx.fillRect(px0, py0, 3, py1 - py0);
        }

        // sunlight through a window, moving with the light
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        const sx = w * 0.15 + (mouse.x - w / 2) * 0.35, sy = h * 0.08 + (mouse.y - h / 2) * 0.25;
        ctx.translate(sx, sy);
        ctx.transform(1, 0.12, -0.38, 1, 0, 0);
        const pw = w * 0.17, ph = h * 0.3, gap = 14 * scale;
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
          const gx = i * (pw + gap), gy = j * (ph + gap);
          const gr = ctx.createLinearGradient(gx, gy, gx + pw, gy + ph);
          gr.addColorStop(0, 'rgba(255,250,232,.85)'); gr.addColorStop(1, 'rgba(255,240,210,.35)');
          ctx.fillStyle = gr;
          ctx.fillRect(gx, gy, pw, ph);
        }
        ctx.restore();

        // a warm pool of light at the cursor + gallery vignette
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = U.radial(ctx, mouse.x, mouse.y, Math.max(w, h) * 0.5, [[0, 'rgba(255,248,230,.9)'], [1, 'rgba(255,248,230,0)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = U.radial(ctx, w / 2, h / 2, Math.max(w, h) * 0.75, [[0.45, 'rgba(255,255,255,1)'], [1, 'rgba(150,140,125,1)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        // floating blocks with cast shadows
        floaters.sort((a, b) => a.depth - b.depth);
        for (const f of floaters) {
          f.y += f.vy * dt * 3;
          if (f.y < -0.15) Object.assign(f, newFloater(false));
          const fx = f.x * w - mouse.nx * 70 * f.depth + Math.sin(t * 0.3 + f.sway) * 10 * f.depth;
          const fy = f.y * h - mouse.ny * 40 * f.depth;
          const near = Math.hypot(fx - mouse.x, fy - mouse.y);
          if (near < 140 * scale) { f.x += ((fx - mouse.x) / (near + 1)) * dt * 0.05; f.y += ((fy - mouse.y) / (near + 1)) * dt * 0.05; }
          const shx = (fx - mouse.x) * 0.05 * f.depth, shy = (fy - mouse.y) * 0.05 * f.depth + 6 * f.depth;
          if (!f.shadow) f.shadow = shadowSprite(f);
          ctx.drawImage(f.shadow, fx - f.shadow.width / 2 + shx, fy - f.shadow.height / 2 + shy);
          ctx.fillStyle = LINE;
          ctx.fillRect(fx - f.w / 2, fy - f.h / 2, f.w, f.h);
          ctx.fillStyle = f.color;
          ctx.fillRect(fx - f.w / 2 + f.t, fy - f.h / 2 + f.t, f.w - f.t * 2, f.h - f.t * 2);
          ctx.fillStyle = 'rgba(255,255,255,.22)';
          ctx.fillRect(fx - f.w / 2 + f.t, fy - f.h / 2 + f.t, f.w - f.t * 2, Math.max(1, f.t * 0.5));
        }

        // canvas grain
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = grain;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      },
    };
  },
});
