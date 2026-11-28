// Florence, 1529: Pontormo's halberdier stood guard during the siege of the city. Here the
// painting hangs in a pietra-serena loggia with a Della Robbia roundel, looking out over the
// walls, the Duomo, Giotto's campanile and the Palazzo Vecchio, with Tuscan hills beyond where
// the besieging army's campfires smoke.
//
// The cursor is the sun. Raise it for bright noon; lower it toward the horizon and the whole day
// turns to dusk: the sky burns orange then violet, torches flare on the walls, windows light up
// across the city, and the columns' shadows stretch across the terracotta floor. Banners snap in
// the wind you make, and swallows wheel round the towers, scattering from the cursor.
// Click to fire a cannon from the walls.
Scene.register('florence', {
  label: 'Florence',
  dprCap: 1.3,
  ui: {
    bg: '#2a2622', fg: '#f6efe2', muted: 'rgba(246,239,226,.68)', accent: '#d8796f',
    panel: 'rgba(42,38,36,.84)', panelFg: '#f6efe2',
    font: '"Cinzel", "Cormorant Garamond", serif', bodyFont: '"Cormorant Garamond", Georgia, serif',
    captionShadow: '0 2px 14px rgba(20,14,10,.8)', titleSpacing: '.05em',
    lightColor: '#ffe2b0', sheen: 0.5, ambient: 0.8,
  },
  create(env) {
    const { ctx, U, noise } = env;
    const PI = Math.PI;
    let W, H, horizon, wallY, floorY, colL, colR, colW, archTop, springY;
    let far, city, walls, loggia, floorTiles, grain;
    let windows = [], torches = [], banners = [], birds = [], smoke = [], flashes = [], motes = [];
    const sun = { x: 0, y: 0 };
    let dusk = 0.3;

    // ---------- painting the static layers ----------
    function build() {
      W = env.w; H = env.h;
      horizon = H * 0.6; wallY = H * 0.68; floorY = H * 0.8;
      colW = Math.max(46, W * 0.05);
      colL = W * 0.06; colR = W * 0.94 - colW;
      springY = H * 0.3; archTop = H * 0.05;
      far = paintHills(); city = paintCity(); walls = paintWalls(); loggia = paintLoggia(); floorTiles = paintFloor();
      grain = ctx.createPattern(U.grain(220, 0.08), 'repeat');
      birds = Array.from({ length: 16 }, () => ({ x: U.rand(0.1, 0.9) * W, y: U.rand(0.25, 0.55) * H, vx: U.rand(-60, 60), vy: U.rand(-20, 20), p: Math.random() * 10 }));
      motes = Array.from({ length: 140 }, () => ({ x: Math.random() * W, y: U.rand(0.3, 1) * H, p: Math.random() * 100, s: U.rand(0.6, 1.8) }));
      Object.assign(sun, { x: W * 0.7, y: H * 0.25 });
    }

    function paintHills() {
      const c = U.offscreen(W + 160, H), x = c.getContext('2d');
      const ridge = (base, amp, f, col, seed, trees) => {
        x.beginPath(); x.moveTo(0, H);
        const pts = [];
        for (let px = 0; px <= W + 160; px += 6) { const y = base - amp * (0.6 + 0.4 * noise.fbm2(px * f + seed, seed, 4)); pts.push([px, y]); x.lineTo(px, y); }
        x.lineTo(W + 160, H); x.closePath();
        x.fillStyle = col; x.fill();
        // olive groves and terraces as soft dabs
        x.save(); x.clip();
        for (let i = 0; i < W * 0.8; i++) {
          const p = pts[(Math.random() * pts.length) | 0];
          x.fillStyle = `rgba(${Math.random() < 0.5 ? '60,80,50' : '150,160,110'},${U.rand(0.05, 0.15)})`;
          x.beginPath(); x.ellipse(p[0] + U.rand(-6, 6), p[1] + U.rand(4, 70), U.rand(2, 5), U.rand(1, 2.5), 0, 0, PI * 2); x.fill();
        }
        x.restore();
        if (trees) for (let i = 0; i < trees; i++) {
          const p = pts[(Math.random() * pts.length) | 0], th = U.rand(14, 30);
          if (Math.random() < 0.6) { // cypress
            x.fillStyle = 'rgba(38,52,40,.85)';
            x.beginPath(); x.moveTo(p[0], p[1] - th); x.quadraticCurveTo(p[0] + 4, p[1] - th * 0.4, p[0] + 2, p[1] + 2); x.lineTo(p[0] - 2, p[1] + 2); x.quadraticCurveTo(p[0] - 4, p[1] - th * 0.4, p[0], p[1] - th); x.fill();
          } else { // umbrella pine
            x.strokeStyle = 'rgba(60,50,40,.8)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(p[0], p[1] + 2); x.lineTo(p[0], p[1] - th * 0.6); x.stroke();
            x.fillStyle = 'rgba(50,66,46,.85)'; x.beginPath(); x.ellipse(p[0], p[1] - th * 0.65, th * 0.45, th * 0.18, 0, 0, PI * 2); x.fill();
          }
        }
        if (seed > 2) for (let i = 0; i < 8; i++) { // villas
          const p = pts[(Math.random() * pts.length) | 0];
          x.fillStyle = '#e9dfc8'; x.fillRect(p[0], p[1] + 4, 12, 7);
          x.fillStyle = '#b8643c'; x.beginPath(); x.moveTo(p[0] - 1, p[1] + 4); x.lineTo(p[0] + 6, p[1]); x.lineTo(p[0] + 13, p[1] + 4); x.fill();
        }
      };
      ridge(horizon - 10, H * 0.08, 0.002, '#9fb0b4', 1, 0);
      ridge(horizon + 6, H * 0.06, 0.003, '#7e9488', 3, 40);
      return c;
    }

    function paintCity() {
      const c = U.offscreen(W + 120, H), x = c.getContext('2d');
      const base = wallY - 6;
      windows = [];
      // a sea of terracotta roofs
      for (let i = 0; i < W / 5; i++) {
        const bx = Math.random() * (W + 120), bw = U.rand(14, 34), bh = U.rand(8, 26), by = base - U.rand(0, 22);
        x.fillStyle = U.pick(['#e6dac2', '#d9c7a6', '#efe4cf', '#cdb894']);
        x.fillRect(bx, by - bh, bw, bh);
        x.fillStyle = U.pick(['#b85a35', '#a54e2e', '#c66a40', '#93452a']);
        x.beginPath(); x.moveTo(bx - 2, by - bh); x.lineTo(bx + bw * 0.5, by - bh - U.rand(4, 9)); x.lineTo(bx + bw + 2, by - bh); x.fill();
        for (let k = 0; k < 2; k++) if (Math.random() < 0.6) windows.push({ x: bx + U.rand(3, bw - 5), y: by - bh + U.rand(4, bh - 4), on: Math.random(), p: Math.random() * 10 });
        x.fillStyle = 'rgba(60,40,30,.5)';
        for (let k = 0; k < 2; k++) x.fillRect(bx + U.rand(3, bw - 5), by - bh + U.rand(4, bh - 6), 2, 3);
      }
      // the Duomo
      const dx = W * 0.17, dy = base - 30, R = Math.max(40, W * 0.035);
      x.fillStyle = '#e9e0cc'; x.fillRect(dx - R * 1.6, dy - R * 0.5, R * 3.2, R * 0.8);
      x.fillStyle = '#e1d6bd'; x.fillRect(dx - R * 1.05, dy - R * 0.95, R * 2.1, R * 0.5);
      for (let k = -3; k <= 3; k++) { x.fillStyle = 'rgba(70,90,70,.55)'; x.fillRect(dx + k * R * 0.42 - 2, dy - R * 0.88, 4, R * 0.35); } // oculi drum
      x.fillStyle = '#c0613a';
      x.beginPath(); x.moveTo(dx - R, dy - R * 0.95); x.quadraticCurveTo(dx - R * 0.95, dy - R * 2.3, dx, dy - R * 2.45); x.quadraticCurveTo(dx + R * 0.95, dy - R * 2.3, dx + R, dy - R * 0.95); x.fill();
      x.strokeStyle = '#f2ead8'; x.lineWidth = 2.2;
      for (const k of [-0.62, 0, 0.62]) { x.beginPath(); x.moveTo(dx + k * R, dy - R * 0.95); x.quadraticCurveTo(dx + k * R * 0.9, dy - R * 2.1, dx, dy - R * 2.42); x.stroke(); }
      x.fillStyle = '#f2ead8'; x.fillRect(dx - R * 0.14, dy - R * 2.8, R * 0.28, R * 0.36);
      x.beginPath(); x.moveTo(dx - R * 0.16, dy - R * 2.8); x.lineTo(dx, dy - R * 3.05); x.lineTo(dx + R * 0.16, dy - R * 2.8); x.fillStyle = '#d8c9a8'; x.fill();
      // Giotto's campanile, striped marble
      const gx = dx + R * 2.1, gw = R * 0.42, gh = R * 3.1;
      x.fillStyle = '#efe7d6'; x.fillRect(gx, dy - gh + R * 0.3, gw, gh);
      for (let s = 0; s < 6; s++) { x.fillStyle = s % 2 ? 'rgba(80,110,80,.5)' : 'rgba(190,120,120,.45)'; x.fillRect(gx, dy - gh + R * 0.3 + (s + 0.5) * gh / 6, gw, 2); }
      x.fillStyle = 'rgba(60,60,60,.5)'; x.fillRect(gx + gw * 0.3, dy - gh + R * 0.5, gw * 0.4, gh * 0.12);
      // Palazzo Vecchio with its tower and battlements
      const px = W * 0.82, pw = R * 2.2, ph = R * 1.3, py = base - 6;
      x.fillStyle = '#d9c39a'; x.fillRect(px, py - ph, pw, ph);
      for (let k = 0; k < 11; k++) { x.fillStyle = '#cdb68a'; x.fillRect(px + k * pw / 11, py - ph - 6, pw / 22, 6); }
      const tx = px + pw * 0.55, tw = R * 0.38, th = R * 3.4;
      x.fillStyle = '#d4bc90'; x.fillRect(tx, py - ph - th, tw, th);
      x.fillStyle = '#c8ae80'; x.fillRect(tx - 4, py - ph - th - 10, tw + 8, 12);
      for (let k = 0; k < 5; k++) x.fillRect(tx - 4 + k * (tw + 8) / 5, py - ph - th - 18, (tw + 8) / 10, 8);
      x.fillStyle = '#b8643c'; x.beginPath(); x.moveTo(tx + tw * 0.15, py - ph - th - 18); x.lineTo(tx + tw / 2, py - ph - th - 40); x.lineTo(tx + tw * 0.85, py - ph - th - 18); x.fill();
      x.strokeStyle = '#7a6040'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(tx + tw / 2, py - ph - th - 40); x.lineTo(tx + tw / 2, py - ph - th - 56); x.stroke();
      banners.length = 0;
      banners.push({ x: tx + tw / 2, y: py - ph - th - 56, len: 26, h: 16, p: 0, cityLayer: true });
      banners.push({ x: dx, y: dy - R * 3.05, len: 18, h: 11, p: 2, cityLayer: true });
      return c;
    }

    function paintWalls() {
      const c = U.offscreen(W + 80, H), x = c.getContext('2d');
      const top = wallY, bottom = floorY + 10;
      const g = x.createLinearGradient(0, top, 0, bottom);
      g.addColorStop(0, '#b9a989'); g.addColorStop(1, '#8c7b62');
      x.fillStyle = g; x.fillRect(0, top, W + 80, bottom - top);
      // ashlar courses
      for (let y = top + 8; y < bottom; y += 9) {
        x.strokeStyle = 'rgba(60,45,30,.22)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, y); x.lineTo(W + 80, y); x.stroke();
        for (let px = (y / 9) % 2 ? 0 : 11; px < W + 80; px += 22) { x.beginPath(); x.moveTo(px, y); x.lineTo(px, y + 9); x.stroke(); }
      }
      // square merlons (Guelph)
      for (let px = 0; px < W + 80; px += 22) { x.fillStyle = '#b3a283'; x.fillRect(px, top - 10, 12, 10); x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(px + 10, top - 10, 2, 10); }
      // towers
      torches = [];
      const towers = Math.max(4, Math.round(W / 300));
      for (let i = 0; i < towers; i++) {
        const tx = (i + 0.5) * (W + 80) / towers + U.rand(-30, 30), tw = 46, th = 46;
        x.fillStyle = '#a99777'; x.fillRect(tx - tw / 2, top - th, tw, th + 4);
        for (let k = 0; k < 4; k++) x.fillRect(tx - tw / 2 + k * tw / 3.6, top - th - 9, tw / 7, 9);
        x.fillStyle = 'rgba(30,20,10,.6)'; x.fillRect(tx - 3, top - th + 14, 6, 12);
        x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(tx + tw / 2 - 6, top - th, 6, th + 4);
        torches.push({ x: tx - tw / 2 - 4, y: top - th + 8, p: Math.random() * 10 }, { x: tx + tw / 2 + 4, y: top - th + 8, p: Math.random() * 10 });
        if (i % 2 === 0) banners.push({ x: tx, y: top - th - 30, len: 30, h: 18, p: i * 1.7, pole: 30 });
      }
      // Michelangelo's angled bastion on the right
      const bx = W * 0.72;
      x.fillStyle = '#9d8b6c';
      x.beginPath(); x.moveTo(bx, top - 4); x.lineTo(bx + 120, top + 18); x.lineTo(bx + 260, top - 4); x.lineTo(bx + 260, bottom); x.lineTo(bx, bottom); x.closePath(); x.fill();
      x.fillStyle = 'rgba(0,0,0,.14)'; x.beginPath(); x.moveTo(bx + 120, top + 18); x.lineTo(bx + 260, top - 4); x.lineTo(bx + 260, bottom); x.lineTo(bx + 120, bottom); x.fill();
      return c;
    }

    function paintLoggia() {
      const c = U.offscreen(W, H), x = c.getContext('2d');
      const stone = (x0, y0, w0, h0) => {
        const g = x.createLinearGradient(x0, 0, x0 + w0, 0);
        g.addColorStop(0, '#5f656b'); g.addColorStop(0.35, '#9aa0a5'); g.addColorStop(0.6, '#858b91'); g.addColorStop(1, '#4e5358');
        x.fillStyle = g; x.fillRect(x0, y0, w0, h0);
      };
      // white plaster wall above and around the arch
      x.fillStyle = '#ece6da';
      x.beginPath(); x.rect(0, 0, W, floorY);
      // cut the arched opening
      const cx = W / 2, rx = (colR - colL - colW) / 2, ry = springY - archTop;
      x.moveTo(colL + colW, floorY); x.lineTo(colL + colW, springY);
      x.ellipse(cx, springY, rx, ry, 0, PI, 0, false);
      x.lineTo(colR, floorY); x.closePath();
      x.fill('evenodd');
      // plaster texture
      x.save(); x.clip('evenodd');
      for (let i = 0; i < W * H / 500; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '120,110,95' : '255,255,250'},${U.rand(0.02, 0.07)})`; x.fillRect(Math.random() * W, Math.random() * floorY, U.rand(1, 4), U.rand(1, 4)); }
      x.restore();
      // pietra serena archivolt
      x.strokeStyle = '#7d8389'; x.lineWidth = colW * 0.42;
      x.beginPath(); x.ellipse(cx, springY, rx + colW * 0.21, ry + colW * 0.21, 0, PI, 0); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2;
      x.beginPath(); x.ellipse(cx, springY, rx + colW * 0.06, ry + colW * 0.06, 0, PI, 0); x.stroke();
      x.strokeStyle = 'rgba(0,0,0,.25)';
      x.beginPath(); x.ellipse(cx, springY, rx + colW * 0.4, ry + colW * 0.4, 0, PI, 0); x.stroke();
      // keystone
      x.fillStyle = '#8c9298'; x.beginPath(); x.moveTo(cx - 14, archTop - colW * 0.4); x.lineTo(cx + 14, archTop - colW * 0.4); x.lineTo(cx + 10, archTop + 6); x.lineTo(cx - 10, archTop + 6); x.fill();
      // columns with bases and Corinthian capitals
      for (const x0 of [colL, colR]) {
        stone(x0 + colW * 0.12, springY + colW * 0.5, colW * 0.76, floorY - springY - colW * 0.5);
        for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(x0 + colW * (0.2 + k * 0.14), springY + colW * 0.6, 2, floorY - springY - colW * 0.9); }
        stone(x0, floorY - colW * 0.35, colW, colW * 0.35);
        stone(x0 + colW * 0.06, floorY - colW * 0.5, colW * 0.88, colW * 0.16);
        // capital: bell, acanthus, volutes, abacus
        x.fillStyle = '#8b9196'; x.beginPath(); x.moveTo(x0 + colW * 0.12, springY + colW * 0.55); x.lineTo(x0 - colW * 0.05, springY + colW * 0.05); x.lineTo(x0 + colW * 1.05, springY + colW * 0.05); x.lineTo(x0 + colW * 0.88, springY + colW * 0.55); x.fill();
        x.fillStyle = '#a3a9ad';
        for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(x0 + colW * (0.18 + k * 0.22), springY + colW * 0.42, colW * 0.09, colW * 0.15, 0, 0, PI * 2); x.fill(); }
        x.strokeStyle = '#5c6268'; x.lineWidth = 2;
        for (const s of [-1, 1]) { const vx = x0 + colW * (s < 0 ? 0.02 : 0.98); x.beginPath(); x.arc(vx, springY + colW * 0.12, colW * 0.08, 0, PI * 1.6); x.stroke(); }
        stone(x0 - colW * 0.14, springY - colW * 0.05, colW * 1.28, colW * 0.12);
      }
      // entablature band across the top
      stone(0, 0, W, Math.max(10, archTop - colW * 0.6));
      // Della Robbia roundels in the spandrels: blue glaze, white garland and the Florentine lily
      for (const rxp of [colL + colW / 2, colR + colW / 2]) { // above each column, clear of the arch
        const ry0 = springY * 0.42, rr = Math.max(20, colW * 0.5);
        if (rxp - rr < 0 || rxp + rr > W) continue;
        x.fillStyle = '#7d8389'; x.beginPath(); x.arc(rxp, ry0, rr + 6, 0, PI * 2); x.fill();
        for (let k = 0; k < 24; k++) { const a = (k / 24) * PI * 2; x.fillStyle = k % 2 ? '#d9c86a' : '#5f8f4a'; x.beginPath(); x.arc(rxp + Math.cos(a) * rr, ry0 + Math.sin(a) * rr, rr * 0.13, 0, PI * 2); x.fill(); }
        const g = x.createRadialGradient(rxp - rr * 0.3, ry0 - rr * 0.3, 2, rxp, ry0, rr * 0.9);
        g.addColorStop(0, '#5a8fd0'); g.addColorStop(1, '#22488e');
        x.fillStyle = g; x.beginPath(); x.arc(rxp, ry0, rr * 0.86, 0, PI * 2); x.fill();
        drawLily(x, rxp, ry0 + rr * 0.05, rr * 0.55, '#f4f1e8');
      }
      return c;
    }

    function drawLily(x, cx, cy, s, col) { // the giglio of Florence
      x.fillStyle = col;
      x.beginPath(); x.moveTo(cx, cy - s); x.quadraticCurveTo(cx + s * 0.28, cy - s * 0.4, cx + s * 0.08, cy); x.lineTo(cx - s * 0.08, cy); x.quadraticCurveTo(cx - s * 0.28, cy - s * 0.4, cx, cy - s); x.fill();
      for (const d of [-1, 1]) {
        x.beginPath(); x.moveTo(cx + d * s * 0.1, cy - s * 0.05);
        x.quadraticCurveTo(cx + d * s * 0.75, cy - s * 0.2, cx + d * s * 0.7, cy - s * 0.75);
        x.quadraticCurveTo(cx + d * s * 0.95, cy - s * 0.1, cx + d * s * 0.25, cy + s * 0.15); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(cx + d * s * 0.08, cy + s * 0.2); x.quadraticCurveTo(cx + d * s * 0.5, cy + s * 0.4, cx + d * s * 0.42, cy + s * 0.75); x.lineTo(cx + d * s * 0.2, cy + s * 0.3); x.fill();
      }
      x.fillRect(cx - s * 0.35, cy + s * 0.08, s * 0.7, s * 0.14);
    }

    function paintFloor() {
      const c = U.offscreen(W, H - floorY + 2), x = c.getContext('2d');
      const fh = H - floorY, vpx = W / 2;
      x.fillStyle = '#a5563a'; x.fillRect(0, 0, W, fh + 2);
      // terracotta tiles in perspective
      const rows = 9;
      for (let r = 0; r < rows; r++) {
        const y0 = fh * Math.pow(r / rows, 1.6), y1 = fh * Math.pow((r + 1) / rows, 1.6);
        const k0 = 0.35 + 0.65 * (y0 / fh), k1 = 0.35 + 0.65 * (y1 / fh);
        for (let i = -14; i <= 14; i++) {
          const a0 = vpx + (i - 0.5) * 70 * k0 * (W / 1400), a1 = vpx + (i + 0.5) * 70 * k0 * (W / 1400);
          const b0 = vpx + (i - 0.5) * 70 * k1 * (W / 1400), b1 = vpx + (i + 0.5) * 70 * k1 * (W / 1400);
          x.fillStyle = U.rgba(U.mix('#b0603e', U.pick(['#c47650', '#94482c', '#ba6a46', '#a65a3a']), 0.6));
          x.beginPath(); x.moveTo(a0, y0); x.lineTo(a1, y0); x.lineTo(b1, y1); x.lineTo(b0, y1); x.closePath(); x.fill();
          x.strokeStyle = 'rgba(230,215,190,.35)'; x.lineWidth = 1; x.stroke();
        }
      }
      const g = x.createLinearGradient(0, 0, 0, fh);
      g.addColorStop(0, 'rgba(40,20,10,.35)'); g.addColorStop(1, 'rgba(40,20,10,0)');
      x.fillStyle = g; x.fillRect(0, 0, W, fh);
      return c;
    }

    build();

    // ---------- moving parts ----------
    function drawBanner(b, t, wind) {
      const pole = b.pole || 0;
      ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b.x, b.y + pole + (b.cityLayer ? 0 : 30)); ctx.lineTo(b.x, b.y - 4); ctx.stroke();
      const dir = wind >= 0 ? 1 : -1, len = b.len * (0.7 + Math.min(0.5, Math.abs(wind) * 0.3));
      const seg = 10, top = [], bot = [];
      for (let i = 0; i <= seg; i++) {
        const u = i / seg, wav = Math.sin(t * 6 + b.p - u * 5) * b.h * 0.22 * u;
        top.push([b.x + dir * u * len, b.y + wav + u * u * 4 * (1 - Math.min(1, Math.abs(wind)))]);
        bot.push([b.x + dir * u * len, b.y + b.h + wav + u * u * 4 * (1 - Math.min(1, Math.abs(wind)))]);
      }
      ctx.beginPath(); ctx.moveTo(...top[0]); top.forEach((p) => ctx.lineTo(...p)); [...bot].reverse().forEach((p) => ctx.lineTo(...p)); ctx.closePath();
      ctx.fillStyle = '#f3efe4'; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 0.8; ctx.stroke();
      const mid = top[(seg / 2) | 0];
      drawLily(ctx, mid[0], mid[1] + b.h * 0.5, b.h * 0.36, '#c0252b');
    }

    return {
      resize: build,
      click(cx, cy) {
        const y = Math.min(cy, wallY - 20);
        flashes.push({ x: cx, y, age: 0 });
        for (let i = 0; i < 26; i++) smoke.push({ x: cx + U.rand(-10, 10), y: y + U.rand(-6, 6), vx: U.rand(-30, 30), vy: U.rand(-50, -10), r: U.rand(8, 20), age: 0, life: U.rand(2.5, 5), cannon: true });
        for (const b of birds) { const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy) + 1; b.vx += (dx / d) * 260; b.vy += (dy / d) * 200; }
      },
      frame(t, dt) {
        const { mouse } = env;
        // the sun follows the cursor across the sky; its height sets the hour
        sun.x += (U.clamp(mouse.x, W * 0.05, W * 0.95) - sun.x) * Math.min(1, dt * 2);
        sun.y += (U.clamp(mouse.y, H * 0.06, horizon - 8) - sun.y) * Math.min(1, dt * 2);
        const targetDusk = U.clamp((sun.y - H * 0.12) / (horizon - H * 0.12), 0, 1);
        dusk += (targetDusk - dusk) * Math.min(1, dt * 1.5);
        const d2 = dusk * dusk;

        // sky: Mannerist pale blue at noon, burning to orange and violet at dusk
        const sky = ctx.createLinearGradient(0, 0, 0, horizon);
        sky.addColorStop(0, U.rgba(U.mix([150, 188, 222], [52, 50, 98], d2)));
        sky.addColorStop(0.6, U.rgba(U.mix([196, 216, 230], [214, 112, 96], d2)));
        sky.addColorStop(1, U.rgba(U.mix([238, 226, 210], [252, 184, 96], dusk)));
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 40);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, H * 0.6, [[0, U.rgba(U.mix([255, 246, 220], [255, 170, 90], dusk), 0.7)], [0.2, U.rgba(U.mix([255, 240, 210], [255, 120, 60], dusk), 0.25)], [1, 'rgba(255,200,150,0)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, 34, [[0, 'rgba(255,252,236,1)'], [0.6, U.rgba(U.mix([255, 240, 200], [255, 160, 80], dusk), 0.9)], [1, 'rgba(255,200,120,0)']]);
        ctx.fillRect(sun.x - 40, sun.y - 40, 80, 80);
        ctx.restore();
        // drifting clouds lit from the sun's side
        for (let i = 0; i < 6; i++) {
          const cy = H * (0.08 + (i % 3) * 0.08), cx = ((t * (6 + i * 2) + i * 330) % (W + 500)) - 250 - mouse.nx * 10;
          const lit = U.mix([255, 255, 255], [255, 170, 120], dusk);
          ctx.fillStyle = U.radial(ctx, cx, cy, 160, [[0, U.rgba(lit, 0.55 - d2 * 0.2)], [1, U.rgba(lit, 0)]]);
          ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.22); ctx.translate(-cx, -cy); ctx.fillRect(cx - 160, cy - 160, 320, 320); ctx.restore();
        }

        // hills, city and walls in parallax
        ctx.drawImage(far, -80 - mouse.nx * 18, -mouse.ny * 4);
        // campfire smoke of the besieging army on the hills
        if (Math.random() < dt * 3) smoke.push({ x: U.pick([W * 0.08, W * 0.3, W * 0.62, W * 0.9]) + U.rand(-20, 20), y: horizon + U.rand(-4, 8), vx: 6, vy: -12, r: U.rand(4, 8), age: 0, life: U.rand(6, 10) });
        ctx.drawImage(city, -60 - mouse.nx * 30, -mouse.ny * 6);
        // windows light up as dusk falls
        if (dusk > 0.45) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const k = (dusk - 0.45) / 0.55;
          for (const w0 of windows) {
            if (w0.on > k) continue;
            const f = 0.75 + 0.25 * Math.sin(t * 2 + w0.p);
            ctx.fillStyle = `rgba(255,196,96,${0.85 * f * k})`;
            ctx.fillRect(w0.x - 60 - mouse.nx * 30, w0.y - mouse.ny * 6, 2.5, 3.5);
          }
          ctx.restore();
        }
        const wind = 0.6 + Math.sin(t * 0.4) * 0.3 + mouse.vx * 0.002;
        env.state.dusk = dusk; env.state.wind = wind;
        for (const b of banners) if (b.cityLayer) { ctx.save(); ctx.translate(-60 - mouse.nx * 30, -mouse.ny * 6); drawBanner(b, t, wind); ctx.restore(); }
        ctx.drawImage(walls, -40 - mouse.nx * 45, -mouse.ny * 9);
        for (const b of banners) if (!b.cityLayer) { ctx.save(); ctx.translate(-40 - mouse.nx * 45, -mouse.ny * 9); drawBanner(b, t, wind); ctx.restore(); }

        // torches on the towers, brighter as the light fails
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const tc of torches) {
          const x = tc.x - 40 - mouse.nx * 45, y = tc.y - mouse.ny * 9;
          const f = 0.8 + 0.2 * noise.n2(t * 4, tc.p), a = 0.25 + dusk * 0.75;
          ctx.fillStyle = U.radial(ctx, x, y, 40 * f, [[0, `rgba(255,170,70,${0.5 * a})`], [1, 'rgba(255,120,40,0)']]);
          ctx.fillRect(x - 40, y - 40, 80, 80);
          ctx.fillStyle = `rgba(255,220,140,${a})`;
          ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.quadraticCurveTo(x, y - 12 * f, x + 1 + Math.sin(t * 9 + tc.p) * 2, y - 14 * f); ctx.quadraticCurveTo(x + 2, y - 6, x + 3, y); ctx.fill();
        }
        ctx.restore();

        // smoke from campfires and cannon
        smoke = smoke.filter((s) => (s.age += dt) < s.life);
        for (const s of smoke) {
          const k = s.age / s.life;
          s.x += (s.vx + noise.n2(s.x * 0.01, t * 0.2) * 8 + wind * 6) * dt; s.y += s.vy * dt; s.vy *= 0.995;
          const shade = U.mix([235, 228, 218], [120, 100, 110], dusk * 0.6);
          ctx.fillStyle = U.radial(ctx, s.x, s.y, s.r * (1 + k * 3), [[0, U.rgba(shade, (s.cannon ? 0.35 : 0.18) * (1 - k))], [1, U.rgba(shade, 0)]]);
          ctx.fillRect(s.x - 80, s.y - 80, 160, 160);
        }
        flashes = flashes.filter((f) => (f.age += dt) < 0.5);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const f of flashes) {
          const a = 1 - f.age / 0.5;
          ctx.fillStyle = U.radial(ctx, f.x, f.y, 120 * (0.5 + f.age), [[0, `rgba(255,230,170,${a})`], [0.3, `rgba(255,150,60,${a * 0.5})`], [1, 'rgba(255,120,40,0)']]);
          ctx.fillRect(f.x - 200, f.y - 200, 400, 400);
        }
        ctx.restore();

        // swallows wheeling around the towers, shying from the cursor
        ctx.strokeStyle = U.rgba(U.mix([40, 40, 50], [20, 16, 24], dusk)); ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        for (const b of birds) {
          const tx = W * (0.5 + 0.38 * Math.sin(t * 0.13 + b.p)), ty = H * (0.32 + 0.12 * Math.sin(t * 0.21 + b.p * 2));
          b.vx += (tx - b.x) * 0.25 * dt + noise.n2(b.p, t * 0.5) * 120 * dt;
          b.vy += (ty - b.y) * 0.25 * dt + noise.n2(b.p + 9, t * 0.5) * 120 * dt;
          const dx = b.x - mouse.x, dy = b.y - mouse.y, dd = Math.hypot(dx, dy) + 1;
          if (dd < 150) { b.vx += (dx / dd) * 700 * dt; b.vy += (dy / dd) * 700 * dt; }
          const sp = Math.hypot(b.vx, b.vy), max = 220; if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; }
          b.x += b.vx * dt; b.y += b.vy * dt;
          const a = Math.atan2(b.vy, b.vx), flap = Math.sin(t * 14 + b.p * 5) * 0.5;
          ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
          ctx.beginPath(); ctx.moveTo(-6, -7 - flap * 5); ctx.quadraticCurveTo(-1, -2, 3, 0); ctx.quadraticCurveTo(-1, 2, -6, 7 + flap * 5); ctx.moveTo(3, 0); ctx.lineTo(-7, 0); ctx.stroke();
          ctx.restore();
        }

        // warm hour-of-day grade over the outside world
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = U.rgba(U.mix([255, 240, 220], [255, 120, 70], dusk), 0.35 + dusk * 0.3);
        ctx.fillRect(0, 0, W, floorY);
        ctx.restore();

        // the loggia floor with the columns' shadows thrown away from the sun
        ctx.drawImage(floorTiles, 0, floorY);
        ctx.save();
        const lean = (sun.x - W / 2) / W, stretch = 0.6 + dusk * 2.4;
        ctx.fillStyle = `rgba(30,15,10,${0.32 + dusk * 0.1})`;
        for (const x0 of [colL, colR]) {
          const bx = x0 + colW / 2, by = floorY;
          const ex = bx - lean * W * 0.5 * stretch, ey = Math.min(H + 50, by + (H - floorY) * (0.6 + dusk));
          ctx.beginPath(); ctx.moveTo(bx - colW * 0.45, by); ctx.lineTo(bx + colW * 0.45, by); ctx.lineTo(ex + colW * 0.8, ey); ctx.lineTo(ex - colW * 0.8, ey); ctx.closePath(); ctx.fill();
        }
        // sunlight pouring through the arch onto the tiles
        ctx.globalCompositeOperation = 'soft-light';
        const sx = W / 2 - lean * W * 0.6;
        ctx.fillStyle = U.radial(ctx, sx, H, W * 0.4, [[0, U.rgba(U.mix([255, 240, 210], [255, 150, 80], dusk), 0.8)], [1, 'rgba(255,200,150,0)']]);
        ctx.fillRect(0, floorY, W, H - floorY);
        ctx.restore();

        // the loggia itself, with raking light on the stone facing the sun
        ctx.drawImage(loggia, 0, 0);
        ctx.save(); ctx.globalCompositeOperation = 'soft-light';
        for (const x0 of [colL, colR]) {
          const facing = sun.x > x0 + colW / 2 ? 1 : -1;
          const g = ctx.createLinearGradient(x0, 0, x0 + colW, 0);
          const warm = U.rgba(U.mix([255, 246, 225], [255, 160, 90], dusk), 0.9);
          g.addColorStop(facing > 0 ? 1 : 0, warm); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(facing > 0 ? 0 : 1, 'rgba(0,0,0,.5)');
          ctx.fillStyle = g; ctx.fillRect(x0 - colW * 0.15, springY - colW * 0.1, colW * 1.3, floorY - springY + colW * 0.1);
        }
        ctx.fillStyle = U.radial(ctx, sun.x, sun.y, Math.max(W, H) * 0.7, [[0, U.rgba(U.mix([255, 244, 220], [255, 150, 90], dusk), 0.55)], [1, 'rgba(0,0,0,.25)']]);
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        // dust turning in the sunbeam under the arch
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const m of motes) {
          m.x += noise.n2(m.p, t * 0.05) * 8 * dt + mouse.vx * 0.002; m.y += (noise.n2(m.p + 40, t * 0.05) * 6 + 2) * dt;
          if (m.y > H) m.y = H * 0.3; if (m.x < 0) m.x = W; if (m.x > W) m.x = 0;
          const inBeam = Math.max(0, 1 - Math.abs(m.x - (W / 2 - lean * W * 0.4 * (m.y / H))) / (W * 0.3));
          if (inBeam <= 0) continue;
          ctx.fillStyle = U.rgba(U.mix([255, 246, 220], [255, 180, 110], dusk), inBeam * 0.5 * (0.5 + 0.5 * Math.sin(t * 2 + m.p)));
          ctx.fillRect(m.x, m.y, m.s, m.s);
        }
        ctx.restore();

        ctx.save();
        ctx.fillStyle = U.radial(ctx, W / 2, H / 2, Math.max(W, H) * 0.8, [[0.5, 'rgba(20,12,8,0)'], [1, `rgba(20,12,8,${0.35 + dusk * 0.25})`]]);
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, W, H);
        ctx.restore();

        env.light.x = sun.x; env.light.y = sun.y;
        const lc = U.mix([255, 238, 205], [255, 160, 90], dusk);
        env.light.color = '#' + lc.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
        env.light.intensity = 1 - dusk * 0.25;
      },
    };
  },
});
