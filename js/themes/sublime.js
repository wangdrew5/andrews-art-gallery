// Sublime: standing on a crag above a sea of fog at dawn. Ridge after ridge of mountains fade
// into the haze and shift in deep parallax with the cursor. Banks of fog roll between them and
// part around the pointer; the low sun follows your hand and throws god-rays through the mist.
// A flock of birds crosses far off. Click to send a gust that clears the fog.
Scene.register('sublime', {
  label: 'Sea of Fog',
  dprCap: 1.25,
  ui: {
    bg: '#9aa6ae', fg: '#fbf8f1', muted: 'rgba(251,248,241,.72)', accent: '#e8c89a',
    panel: 'rgba(40,47,55,.82)', panelFg: '#f6f2ea',
    font: '"Cormorant Garamond", Georgia, serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 2px 18px rgba(20,25,30,.75)', titleCase: 'uppercase', titleSpacing: '.12em',
    lightColor: '#ffe8c8', sheen: 0.45, ambient: 0.9,
  },
  create(env) {
    const { ctx, U, noise } = env;
    let ridges = [], fogTex, fogLayer, fogCtx, crag, grain, birds = [], gust = 0;
    const sun = { x: 0, y: 0 };

    function build() {
      const { w, h } = env;
      // mountain ridges, far to near
      const specs = [
        { base: 0.5, amp: 0.14, f: 0.0018, col: '#b6bfc6', depth: 0.1 },
        { base: 0.56, amp: 0.16, f: 0.0024, col: '#97a3ad', depth: 0.2 },
        { base: 0.63, amp: 0.15, f: 0.003, col: '#7b8994', depth: 0.35 },
        { base: 0.72, amp: 0.14, f: 0.0036, col: '#5d6c78', depth: 0.55 },
        { base: 0.82, amp: 0.12, f: 0.0045, col: '#435260', depth: 0.75 },
      ];
      ridges = specs.map((s, i) => {
        const cv = U.offscreen(w + 200, h), c = cv.getContext('2d');
        c.beginPath(); c.moveTo(0, h);
        const pts = [];
        for (let x = 0; x <= w + 200; x += 4) {
          const n = noise.fbm2(x * s.f + i * 10, i * 3.3, 5);
          const ridge = 1 - Math.abs(noise.n2(x * s.f * 0.7 + i * 7, i)); // sharp peaks
          const y = h * (s.base - s.amp * (0.5 * n + 0.6 * ridge * ridge));
          pts.push([x, y]); c.lineTo(x, y);
        }
        c.lineTo(w + 200, h); c.closePath();
        const g = c.createLinearGradient(0, h * (s.base - s.amp), 0, h);
        g.addColorStop(0, s.col); g.addColorStop(1, U.rgba(U.mix(s.col, '#e8e6e0', 0.5)));
        c.fillStyle = g; c.fill();
        // rocky texture and snow on the far peaks
        c.save(); c.clip();
        for (let k = 0; k < (w / 3) * (i + 1); k++) {
          const p = pts[(Math.random() * pts.length) | 0], y = p[1] + Math.random() * h * 0.15;
          c.fillStyle = `rgba(${Math.random() < 0.5 ? '20,25,30' : '230,232,235'},${0.04 + i * 0.012})`;
          c.fillRect(p[0] + U.rand(-4, 4), y, U.rand(1, 4), U.rand(2, 10));
        }
        if (i < 2) for (const [x, y] of pts) if (y < h * (s.base - s.amp * 0.75) && Math.random() < 0.6) { c.fillStyle = 'rgba(250,250,252,.5)'; c.fillRect(x, y, 4, U.rand(3, 14)); }
        c.restore();
        return { cv, ...s };
      });

      // soft fog texture, tileable horizontally
      const fw = 1024, fh = 256;
      fogTex = U.offscreen(fw, fh); const f = fogTex.getContext('2d');
      for (let k = 0; k < 140; k++) {
        const r = U.rand(36, 110), x = Math.random() * fw, y = fh * 0.5 + U.rand(-1, 1) * (fh * 0.5 - r - 2);
        for (const ox of [-fw, 0, fw]) {
          f.fillStyle = U.radial(f, x + ox, y, r, [[0, 'rgba(255,255,255,.22)'], [1, 'rgba(255,255,255,0)']]);
          f.fillRect(x + ox - r, y - r, r * 2, r * 2);
        }
      }
      // fog is soft, so it is composited at half resolution
      fogLayer = U.offscreen(w / 2, h / 2); fogCtx = fogLayer.getContext('2d'); fogCtx.scale(0.5, 0.5);

      // the crag we stand on
      crag = U.offscreen(w, h); const c = crag.getContext('2d');
      const rock = (x0, x1, top) => {
        c.beginPath(); c.moveTo(x0, h);
        for (let x = x0; x <= x1; x += 6) {
          const u = (x - x0) / (x1 - x0);
          const y = h - (h - top) * Math.sin(u * Math.PI) ** 0.6 + noise.fbm2(x * 0.02, 50, 4) * 40;
          c.lineTo(x, y);
        }
        c.lineTo(x1, h); c.closePath();
        const g = c.createLinearGradient(0, top, 0, h);
        g.addColorStop(0, '#2d2a28'); g.addColorStop(1, '#0f0e0e'); c.fillStyle = g; c.fill();
        c.save(); c.clip();
        for (let k = 0; k < (x1 - x0) * 2; k++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '120,110,100'},${U.rand(0.05, 0.18)})`; c.fillRect(U.rand(x0, x1), U.rand(top - 40, h), U.rand(2, 10), U.rand(1, 4)); }
        c.restore();
      };
      rock(-40, w * 0.28, h * 0.84);
      rock(w * 0.74, w + 40, h * 0.88);

      birds = Array.from({ length: 9 }, (_, i) => ({ ox: (i % 3) * 22 + U.rand(-6, 6), oy: Math.floor(i / 3) * 14 + Math.abs((i % 3) - 1) * 8, p: Math.random() * 10 }));
      birds.x = -100; birds.y = h * 0.22;
      grain = ctx.createPattern(U.grain(220, 0.07), 'repeat');
      Object.assign(sun, { x: w * 0.5, y: h * 0.3 });
    }

    build();

    function drawFog(t, y, height, speed, alpha, offX) {
      const { w } = env;
      const scroll = ((t * speed + offX) % fogTex.width + fogTex.width) % fogTex.width;
      fogCtx.globalAlpha = alpha;
      for (let x = -scroll; x < w; x += fogTex.width) fogCtx.drawImage(fogTex, x, y, fogTex.width, height);
      fogCtx.globalAlpha = 1;
    }

    return {
      resize: build,
      click() { gust = 1; },
      frame(t, dt) {
        const { w, h, mouse } = env;
        gust = Math.max(0, gust - dt * 0.35);
        // the sun eases toward the cursor but stays in the sky
        sun.x += (mouse.x - sun.x) * dt * 1.2; sun.y += (U.clamp(mouse.y, h * 0.08, h * 0.55) - sun.y) * dt * 1.2;

        // dawn sky
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.75);
        sky.addColorStop(0, '#7d8ea0'); sky.addColorStop(0.45, '#b9bec2'); sky.addColorStop(0.8, '#ead9c2'); sky.addColorStop(1, '#f3e6d2');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, Math.max(w, h) * 0.55, [[0, 'rgba(255,236,200,.75)'], [0.15, 'rgba(255,214,170,.35)'], [1, 'rgba(255,200,160,0)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, 50, [[0, 'rgba(255,252,240,1)'], [1, 'rgba(255,240,210,0)']]);
        ctx.fillRect(sun.x - 50, sun.y - 50, 100, 100);
        ctx.restore();

        // high cloud streaks
        ctx.save(); ctx.globalAlpha = 0.35;
        for (let i = 0; i < 5; i++) {
          const y = h * (0.08 + i * 0.07), x = ((t * (4 + i)) % (w + 600)) - 300 - mouse.nx * 8;
          ctx.fillStyle = U.radial(ctx, x + 300, y, 300, [[0, 'rgba(255,250,244,.7)'], [1, 'rgba(255,250,244,0)']]);
          ctx.save(); ctx.translate(x + 300, y); ctx.scale(1, 0.12); ctx.translate(-x - 300, -y); ctx.fillRect(x, y - 300, 600, 600); ctx.restore();
        }
        ctx.restore();

        // birds, far away
        birds.x += dt * 22; if (birds.x > w + 120) { birds.x = -120; birds.y = h * U.rand(0.15, 0.35); }
        ctx.strokeStyle = 'rgba(50,55,62,.7)'; ctx.lineWidth = 1.3;
        for (const b of birds) {
          const bx = birds.x + b.ox - mouse.nx * 6, by = birds.y + b.oy + Math.sin(t * 2 + b.p) * 3, fl = Math.sin(t * 9 + b.p) * 3;
          ctx.beginPath(); ctx.moveTo(bx - 6, by - fl); ctx.quadraticCurveTo(bx - 3, by - 3, bx, by); ctx.quadraticCurveTo(bx + 3, by - 3, bx + 6, by - fl); ctx.stroke();
        }

        // ridges and fog, interleaved, each with its own parallax
        ridges.forEach((r, i) => {
          const ox = -100 - mouse.nx * 90 * r.depth, oy = -mouse.ny * 30 * r.depth;
          ctx.drawImage(r.cv, ox, oy);
          // rim light on the ridge from the sun
          fogCtx.clearRect(0, 0, w, h);
          const thick = h * (0.1 + i * 0.03);
          drawFog(t, h * (r.base - 0.06) + oy, thick, 6 + i * 5, 0.9 - gust * 0.6, mouse.nx * 60 * r.depth);
          drawFog(t * 0.7, h * (r.base - 0.02) + oy, thick * 0.8, -(4 + i * 3), 0.7 - gust * 0.5, 300);
          // part the fog around the cursor
          fogCtx.globalCompositeOperation = 'destination-out';
          fogCtx.fillStyle = U.radial(fogCtx, mouse.x, mouse.y, 220 + i * 30, [[0, 'rgba(0,0,0,.85)'], [1, 'rgba(0,0,0,0)']]);
          fogCtx.fillRect(0, 0, w, h);
          fogCtx.globalCompositeOperation = 'source-over';
          ctx.drawImage(fogLayer, 0, 0, w, h);
        });

        // god rays through the haze
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 9; i++) {
          const a = Math.PI / 2 + (i - 4) * 0.16 + Math.sin(t * 0.1 + i) * 0.04;
          const len = h * 1.2, spread = 0.025 + (i % 3) * 0.012;
          const g = ctx.createLinearGradient(sun.x, sun.y, sun.x + Math.cos(a) * len, sun.y + Math.sin(a) * len);
          g.addColorStop(0, `rgba(255,236,200,${0.09 + 0.03 * Math.sin(t * 0.5 + i)})`); g.addColorStop(1, 'rgba(255,236,200,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(sun.x, sun.y);
          ctx.lineTo(sun.x + Math.cos(a - spread) * len, sun.y + Math.sin(a - spread) * len);
          ctx.lineTo(sun.x + Math.cos(a + spread) * len, sun.y + Math.sin(a + spread) * len);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();

        // the crag in the foreground, rim-lit
        ctx.drawImage(crag, -mouse.nx * 120, -mouse.ny * 40 + 10, w, h);
        ctx.save(); ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, Math.max(w, h) * 0.7, [[0, 'rgba(255,230,190,.6)'], [1, 'rgba(255,230,190,0)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, w, h);
        ctx.restore();
        ctx.fillStyle = U.radial(ctx, w / 2, h * 0.55, Math.max(w, h) * 0.8, [[0.5, 'rgba(30,36,44,0)'], [1, 'rgba(30,36,44,.5)']]);
        ctx.fillRect(0, 0, w, h);

        env.light.x = sun.x; env.light.y = sun.y; env.light.color = '#ffe2bc';
      },
    };
  },
});
