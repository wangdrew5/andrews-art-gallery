// Baroque: a candlelit 17th-century chamber. Damask walls, oak wainscot and heavy crimson
// drapery sink into darkness; the cursor carries a candle whose flame leans as you move,
// trails smoke and embers, and lights the room (and the painting) around it. A shaft of
// window light cuts down from the upper left, full of drifting dust.
Scene.register('baroque', {
  label: 'Baroque',
  dprCap: 1.25,
  ui: {
    bg: '#0b0806', fg: '#efe0c2', muted: 'rgba(239,224,194,.6)', accent: '#c99a44',
    panel: 'rgba(20,13,8,.84)', panelFg: '#efe0c2',
    font: '"IM Fell English", Georgia, serif', bodyFont: '"IM Fell English", Georgia, serif', bodySize: '19px',
    captionShadow: '0 2px 14px rgba(0,0,0,.9)', lightColor: '#ffbf6b', sheen: 0.75, ambient: 0.5,
  },
  create(env) {
    const { ctx, U, noise } = env;
    let room, curtainL, curtainR, valance, grain, dark, darkCtx;
    let motes = [], embers = [], smoke = [];
    let flicker = 1, lean = 0;

    // ---------- the room, painted once ----------
    function paintRoom() {
      const { w, h } = env;
      room = U.offscreen(w, h);
      const c = room.getContext('2d');
      const wallBottom = h * 0.74;

      // wall: dark green-umber silk
      const wg = c.createLinearGradient(0, 0, 0, wallBottom);
      wg.addColorStop(0, '#1f1a10'); wg.addColorStop(0.5, '#2c2414'); wg.addColorStop(1, '#231c10');
      c.fillStyle = wg; c.fillRect(0, 0, w, wallBottom);

      // damask
      const tw = 150, th = 210;
      const tile = U.offscreen(tw, th), t = tile.getContext('2d');
      t.strokeStyle = 'rgba(196,160,90,.22)'; t.fillStyle = 'rgba(196,160,90,.12)'; t.lineWidth = 1.6;
      const motif = (cx, cy, s) => {
        for (const side of [-1, 1]) {
          t.beginPath();
          t.moveTo(cx, cy + 60 * s);
          t.bezierCurveTo(cx + side * 10 * s, cy + 30 * s, cx + side * 46 * s, cy + 34 * s, cx + side * 40 * s, cy + 2 * s);
          t.bezierCurveTo(cx + side * 34 * s, cy - 24 * s, cx + side * 12 * s, cy - 18 * s, cx + side * 16 * s, cy - 6 * s);
          t.moveTo(cx, cy + 60 * s);
          t.bezierCurveTo(cx + side * 24 * s, cy + 50 * s, cx + side * 56 * s, cy + 56 * s, cx + side * 62 * s, cy + 30 * s);
          t.moveTo(cx, cy - 64 * s);
          t.bezierCurveTo(cx + side * 22 * s, cy - 50 * s, cx + side * 30 * s, cy - 30 * s, cx + side * 8 * s, cy - 22 * s);
          t.stroke();
          t.beginPath(); t.ellipse(cx + side * 40 * s, cy + 2 * s, 7 * s, 11 * s, side * 0.5, 0, U.TAU); t.fill();
          t.beginPath(); t.ellipse(cx + side * 26 * s, cy - 38 * s, 5 * s, 9 * s, side * -0.6, 0, U.TAU); t.fill();
        }
        t.beginPath(); t.moveTo(cx, cy - 80 * s); t.bezierCurveTo(cx + 12 * s, cy - 56 * s, cx + 12 * s, cy - 36 * s, cx, cy - 26 * s); t.bezierCurveTo(cx - 12 * s, cy - 36 * s, cx - 12 * s, cy - 56 * s, cx, cy - 80 * s); t.fill(); t.stroke();
        t.beginPath(); t.arc(cx, cy + 10 * s, 9 * s, 0, U.TAU); t.stroke();
        t.beginPath(); t.arc(cx, cy + 10 * s, 3.5 * s, 0, U.TAU); t.fill();
      };
      motif(tw / 2, th / 2, 0.95);
      motif(0, 0, 0.5); motif(tw, 0, 0.5); motif(0, th, 0.5); motif(tw, th, 0.5);
      c.fillStyle = c.createPattern(tile, 'repeat');
      c.fillRect(0, 0, w, wallBottom);
      // aged patina blotches
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * w, y = Math.random() * wallBottom, r = U.rand(60, 260);
        c.fillStyle = U.radial(c, x, y, r, [[0, `rgba(${Math.random() < 0.5 ? '0,0,0' : '90,70,30'},${U.rand(0.08, 0.18)})`], [1, 'rgba(0,0,0,0)']]);
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }

      // chair rail
      const rail = (y, hgt, light) => {
        const g = c.createLinearGradient(0, y, 0, y + hgt);
        g.addColorStop(0, light); g.addColorStop(0.35, '#5a3a1c'); g.addColorStop(0.7, '#2a170a'); g.addColorStop(1, '#120904');
        c.fillStyle = g; c.fillRect(0, y, w, hgt);
      };
      // wainscot panels
      const wg2 = c.createLinearGradient(0, wallBottom, 0, h);
      wg2.addColorStop(0, '#2a1709'); wg2.addColorStop(1, '#120a04');
      c.fillStyle = wg2; c.fillRect(0, wallBottom, w, h - wallBottom);
      for (let x = 0; x < w; x += 2) { // wood grain
        c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '120,70,30'},${U.rand(0.02, 0.07)})`;
        c.fillRect(x, wallBottom, 1 + Math.random() * 2, h - wallBottom);
      }
      const pw = Math.max(160, w / 7), py = wallBottom + 34, ph = h - wallBottom - 64;
      for (let x = 18; x < w; x += pw + 26) {
        c.save();
        c.strokeStyle = 'rgba(205,150,80,.25)'; c.lineWidth = 2; c.strokeRect(x, py, pw, ph);
        c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 4; c.strokeRect(x + 4, py + 4, pw - 8, ph - 8);
        c.strokeStyle = 'rgba(200,140,70,.14)'; c.lineWidth = 1.5; c.strokeRect(x + 14, py + 14, pw - 28, ph - 28);
        const pg = c.createLinearGradient(x, py, x, py + ph);
        pg.addColorStop(0, 'rgba(120,70,30,.12)'); pg.addColorStop(1, 'rgba(0,0,0,.25)');
        c.fillStyle = pg; c.fillRect(x + 16, py + 16, pw - 32, ph - 32);
        c.restore();
      }
      rail(wallBottom - 6, 30, '#c08a4a');
      rail(h - 26, 26, '#8a5a2a');

      // window aperture (upper left) where the shaft of light comes from
      c.fillStyle = 'rgba(0,0,0,.35)';
      c.fillRect(-20, -20, w * 0.12, h * 0.2);

      // drapery
      curtainL = paintCurtain(Math.max(180, w * 0.17), h, 1);
      curtainR = paintCurtain(Math.max(180, w * 0.17), h, -1);
      valance = paintValance(w, Math.max(90, h * 0.13));

      grain = ctx.createPattern(U.grain(256, 0.1), 'repeat');
      dark = U.offscreen(w, h); darkCtx = dark.getContext('2d');
      motes = Array.from({ length: 260 }, () => ({ x: Math.random() * w, y: Math.random() * h, z: Math.random(), s: U.rand(0.6, 2.2), p: Math.random() * 100 }));
    }

    function paintCurtain(cw, ch, side) {
      const cv = U.offscreen(cw, ch), c = cv.getContext('2d');
      const folds = 7;
      const g = c.createLinearGradient(0, 0, cw, 0);
      for (let i = 0; i <= folds * 4; i++) {
        const t = i / (folds * 4);
        const v = 0.5 + 0.5 * Math.sin(t * folds * U.TAU + (side > 0 ? 0 : 1.3));
        const edge = side > 0 ? t : 1 - t; // darker toward the room edge
        const l = U.lerp(0.25, 1, v) * U.lerp(0.55, 1, edge);
        g.addColorStop(t, U.rgba(U.mix('#1a0204', '#a3141d', l)));
      }
      c.fillStyle = g;
      // gathered shape: wide at top, pulled in by a tie-back
      c.beginPath();
      const tieY = ch * 0.62, tieIn = cw * 0.42;
      if (side > 0) {
        c.moveTo(0, 0); c.lineTo(cw, 0);
        c.bezierCurveTo(cw * 0.9, ch * 0.3, tieIn + 30, tieY - 80, tieIn, tieY);
        c.bezierCurveTo(tieIn + 26, tieY + 80, cw * 0.78, ch * 0.9, cw * 0.86, ch);
        c.lineTo(0, ch);
      } else {
        c.moveTo(cw, 0); c.lineTo(0, 0);
        c.bezierCurveTo(cw * 0.1, ch * 0.3, cw - tieIn - 30, tieY - 80, cw - tieIn, tieY);
        c.bezierCurveTo(cw - tieIn - 26, tieY + 80, cw * 0.22, ch * 0.9, cw * 0.14, ch);
        c.lineTo(cw, ch);
      }
      c.closePath(); c.fill();
      // velvet sheen
      c.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 900; i++) {
        c.fillStyle = `rgba(255,${U.rand(80, 140) | 0},${U.rand(80, 120) | 0},${U.rand(0.01, 0.04)})`;
        c.fillRect(Math.random() * cw, Math.random() * ch, U.rand(1, 3), U.rand(20, 120));
      }
      const shade = c.createLinearGradient(0, 0, 0, ch);
      shade.addColorStop(0, 'rgba(0,0,0,.45)'); shade.addColorStop(0.3, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.5)');
      c.fillStyle = shade; c.fillRect(0, 0, cw, ch);
      c.globalCompositeOperation = 'source-over';
      // gold rope tie-back with tassel
      const tx = side > 0 ? tieIn : cw - tieIn;
      c.strokeStyle = '#c99a44'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(side > 0 ? 0 : cw, tieY - 10); c.quadraticCurveTo((tx + (side > 0 ? 0 : cw)) / 2, tieY + 18, tx + side * 8, tieY); c.stroke();
      c.strokeStyle = 'rgba(255,230,160,.6)'; c.lineWidth = 2; c.setLineDash([4, 5]); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#b8862f';
      c.beginPath(); c.ellipse(tx + side * 10, tieY + 14, 9, 12, 0, 0, U.TAU); c.fill();
      for (let i = -7; i <= 7; i++) {
        c.strokeStyle = i % 2 ? '#d8aa52' : '#8a6220'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(tx + side * 10 + i * 1.2, tieY + 22); c.lineTo(tx + side * 10 + i * 2.2, tieY + 72 + Math.abs(i) * -1.5); c.stroke();
      }
      return cv;
    }

    function paintValance(vw, vh) {
      const cv = U.offscreen(vw, vh * 1.6), c = cv.getContext('2d');
      const swags = Math.max(3, Math.round(vw / 360));
      const sw = vw / swags;
      for (let i = 0; i < swags; i++) {
        const x = i * sw;
        const g = c.createLinearGradient(0, 0, 0, vh * 1.3);
        g.addColorStop(0, '#2a0306'); g.addColorStop(0.5, '#8e1019'); g.addColorStop(0.8, '#5a070d'); g.addColorStop(1, '#1a0203');
        c.fillStyle = g;
        c.beginPath(); c.moveTo(x - 6, 0); c.lineTo(x + sw + 6, 0);
        c.quadraticCurveTo(x + sw / 2, vh * 2.0, x - 6, 0); c.fill();
        // fold lines inside the swag
        for (let k = 1; k < 5; k++) {
          c.strokeStyle = `rgba(0,0,0,${0.18 + k * 0.04})`; c.lineWidth = 2;
          c.beginPath(); c.moveTo(x + 10, 0); c.quadraticCurveTo(x + sw / 2, vh * (0.4 + k * 0.28), x + sw - 10, 0); c.stroke();
          c.strokeStyle = 'rgba(255,90,90,.07)'; c.lineWidth = 6;
          c.beginPath(); c.moveTo(x + 10, 3); c.quadraticCurveTo(x + sw / 2, vh * (0.36 + k * 0.28), x + sw - 10, 3); c.stroke();
        }
        // fringe
        c.strokeStyle = '#b8862f'; c.lineWidth = 1.2;
        for (let s = 0.04; s < 0.96; s += 0.012) {
          const px = x + sw * s, py = (1 - Math.pow(2 * s - 1, 2)) * vh * 0.98;
          c.beginPath(); c.moveTo(px, py); c.lineTo(px, py + 14); c.stroke();
        }
      }
      // the rod
      const rg = c.createLinearGradient(0, 0, 0, 14);
      rg.addColorStop(0, '#f2cf7c'); rg.addColorStop(0.5, '#a57622'); rg.addColorStop(1, '#4a3008');
      c.fillStyle = rg; c.fillRect(0, 0, vw, 12);
      return cv;
    }

    paintRoom();

    // ---------- the candle ----------
    function drawFlame(x, y, f, leanX) {
      ctx.save();
      ctx.translate(x, y);
      // candle body + drip
      const cg = ctx.createLinearGradient(-9, 0, 9, 0);
      cg.addColorStop(0, '#b9a37a'); cg.addColorStop(0.4, '#f6ead0'); cg.addColorStop(1, '#8e7a55');
      ctx.fillStyle = cg;
      ctx.fillRect(-8, 6, 16, 70);
      ctx.beginPath(); ctx.ellipse(0, 6, 8, 3, 0, 0, U.TAU); ctx.fillStyle = '#fff3d6'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, 7); ctx.quadraticCurveTo(7, 20, 5, 28); ctx.lineTo(3, 28); ctx.quadraticCurveTo(4, 18, 2, 8); ctx.fillStyle = '#f3e6c6'; ctx.fill();
      // brass holder
      const bg = ctx.createLinearGradient(-26, 0, 26, 0);
      bg.addColorStop(0, '#5a3b10'); bg.addColorStop(0.45, '#f0c86e'); bg.addColorStop(1, '#4a300a');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(0, 76, 26, 7, 0, 0, U.TAU); ctx.fill();
      ctx.fillRect(-11, 70, 22, 8);
      // wick
      ctx.strokeStyle = '#1a1008'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(leanX * 0.1, -2); ctx.stroke();
      // flame
      ctx.globalCompositeOperation = 'lighter';
      const fh = 30 * f, fw = 7.5 * (0.9 + 0.1 * f);
      const tipX = leanX, tipY = -fh;
      const fg = ctx.createRadialGradient(0, -6, 1, 0, -fh * 0.4, fh);
      fg.addColorStop(0, 'rgba(255,255,240,1)'); fg.addColorStop(0.25, 'rgba(255,225,140,.95)'); fg.addColorStop(0.6, 'rgba(255,140,40,.6)'); fg.addColorStop(1, 'rgba(200,60,10,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.bezierCurveTo(-fw * 1.4, -2, -fw * 0.9 + tipX * 0.3, tipY * 0.6, tipX, tipY);
      ctx.bezierCurveTo(fw * 0.9 + tipX * 0.3, tipY * 0.6, fw * 1.4, -2, 0, 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,160,255,.35)';
      ctx.beginPath(); ctx.ellipse(0, -1, 3.2, 4.5, 0, 0, U.TAU); ctx.fill();
      ctx.fillStyle = U.radial(ctx, tipX * 0.3, -fh * 0.35, 90, [[0, 'rgba(255,190,90,.35)'], [1, 'rgba(255,120,30,0)']]);
      ctx.fillRect(-100, -130, 200, 200);
      ctx.restore();
    }

    return {
      resize: paintRoom,
      click(x, y) {
        for (let i = 0; i < 40; i++) embers.push({ x, y: y - 20, vx: U.rand(-80, 80), vy: U.rand(-160, -30), life: U.rand(1, 2.6), age: 0 });
        flicker = 1.6;
      },
      frame(t, dt) {
        const { w, h, mouse } = env;
        const cx = mouse.x, cy = mouse.y;

        // flicker: layered noise plus occasional gutter
        const target = 0.86 + 0.1 * noise.n2(t * 3.1, 0.5) + 0.06 * noise.n2(t * 9.3, 4.2) + (Math.random() < 0.01 ? -0.15 : 0);
        flicker += (target - flicker) * Math.min(1, dt * 12);
        lean += ((-mouse.vx * 0.03 + noise.n2(t * 1.7, 9) * 3) - lean) * Math.min(1, dt * 6);
        lean = U.clamp(lean, -22, 22);
        const radius = Math.max(w, h) * 0.42 * flicker;

        // room + drapery that breathes in the draught
        ctx.drawImage(room, 0, 0, w, h);
        const sway = Math.sin(t * 0.7) * 0.012 + mouse.vx * 0.00002;
        ctx.save(); ctx.transform(1, 0, sway, 1, -sway * h * 0.5, 0); ctx.drawImage(curtainL, -10, 0); ctx.restore();
        ctx.save(); ctx.transform(1, 0, -sway, 1, sway * h * 0.5, 0); ctx.drawImage(curtainR, w - curtainR.width + 10, 0); ctx.restore();
        ctx.drawImage(valance, 0, -6);

        // darkness map: black everywhere, carved out by the candle and the window shaft
        darkCtx.globalCompositeOperation = 'source-over';
        darkCtx.clearRect(0, 0, w, h);
        darkCtx.fillStyle = 'rgba(4,2,1,.93)';
        darkCtx.fillRect(0, 0, w, h);
        darkCtx.globalCompositeOperation = 'destination-out';
        darkCtx.fillStyle = U.radial(darkCtx, cx, cy - 20, radius, [[0, 'rgba(0,0,0,1)'], [0.25, 'rgba(0,0,0,.85)'], [0.6, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]);
        darkCtx.fillRect(0, 0, w, h);
        // diagonal Caravaggio shaft
        const shaft = (alpha) => {
          darkCtx.save();
          const sx0 = w * 0.02, sx1 = w * 0.13;
          const g = darkCtx.createLinearGradient(sx0, 0, w * 0.55, h);
          g.addColorStop(0, `rgba(0,0,0,${alpha})`); g.addColorStop(1, 'rgba(0,0,0,0)');
          darkCtx.fillStyle = g;
          darkCtx.beginPath();
          darkCtx.moveTo(sx0, 0); darkCtx.lineTo(sx1, 0);
          darkCtx.lineTo(w * 0.62, h * 1.05); darkCtx.lineTo(w * 0.3, h * 1.05);
          darkCtx.closePath(); darkCtx.fill();
          darkCtx.restore();
        };
        shaft(0.55 + 0.05 * Math.sin(t * 0.3));
        ctx.drawImage(dark, 0, 0, w, h);

        // warm colour cast from the flame
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = U.radial(ctx, cx, cy - 20, radius * 1.2, [[0, 'rgba(255,150,50,.9)'], [1, 'rgba(255,120,40,0)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = U.radial(ctx, cx, cy - 20, radius * 0.5, [[0, `rgba(255,170,80,${0.16 * flicker})`], [1, 'rgba(255,120,40,0)']]);
        ctx.fillRect(0, 0, w, h);

        // window-light haze inside the shaft
        const hg = ctx.createLinearGradient(w * 0.05, 0, w * 0.45, h);
        hg.addColorStop(0, 'rgba(255,236,200,.10)'); hg.addColorStop(1, 'rgba(255,236,200,0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.moveTo(w * 0.02, 0); ctx.lineTo(w * 0.13, 0); ctx.lineTo(w * 0.62, h * 1.05); ctx.lineTo(w * 0.3, h * 1.05); ctx.closePath(); ctx.fill();

        // dust motes: bright in the shaft and near the candle, stirred by your movement
        for (const m of motes) {
          m.x += (noise.n2(m.p, t * 0.05) * 8 + mouse.vx * 0.004 * m.z) * dt;
          m.y += (noise.n2(m.p + 50, t * 0.05) * 6 + 2 + mouse.vy * 0.004 * m.z) * dt;
          if (m.y > h) m.y = 0; if (m.x > w) m.x = 0; if (m.x < 0) m.x = w;
          // is it inside the shaft?
          const u = m.y / h, left = U.lerp(w * 0.02, w * 0.3, u), right = U.lerp(w * 0.13, w * 0.62, u);
          const inShaft = m.x > left && m.x < right ? 1 - Math.abs((m.x - (left + right) / 2) / ((right - left) / 2)) : 0;
          const dc = Math.hypot(m.x - cx, m.y - cy);
          const nearCandle = Math.max(0, 1 - dc / (radius * 0.6));
          const a = Math.max(inShaft * 0.55, nearCandle * 0.7) * (0.5 + 0.5 * Math.sin(t * 2 + m.p));
          if (a < 0.02) continue;
          ctx.fillStyle = nearCandle > inShaft ? `rgba(255,200,130,${a})` : `rgba(255,244,220,${a})`;
          ctx.beginPath(); ctx.arc(m.x, m.y, m.s * (0.6 + m.z), 0, U.TAU); ctx.fill();
        }

        // smoke and embers rising from the flame
        if (Math.random() < dt * 14) smoke.push({ x: cx + lean, y: cy - 34, vx: U.rand(-6, 6), r: U.rand(4, 9), life: U.rand(2.5, 4.5), age: 0, p: Math.random() * 10 });
        if (Math.random() < dt * (1.5 + mouse.speed * 0.01)) embers.push({ x: cx + lean * 0.5, y: cy - 30, vx: U.rand(-20, 20) - mouse.vx * 0.05, vy: U.rand(-90, -40), life: U.rand(0.8, 2), age: 0 });
        ctx.globalCompositeOperation = 'screen';
        smoke = smoke.filter((s) => (s.age += dt) < s.life);
        for (const s of smoke) {
          const k = s.age / s.life;
          s.x += (s.vx + noise.n2(s.p, t * 0.6) * 22 - mouse.vx * 0.01) * dt; s.y -= 38 * dt;
          ctx.fillStyle = U.radial(ctx, s.x, s.y, s.r * (1 + k * 4), [[0, `rgba(180,165,150,${0.09 * (1 - k)})`], [1, 'rgba(180,165,150,0)']]);
          ctx.fillRect(s.x - 60, s.y - 60, 120, 120);
        }
        ctx.globalCompositeOperation = 'lighter';
        embers = embers.filter((e) => (e.age += dt) < e.life);
        for (const e of embers) {
          e.vy += 30 * dt; e.vx *= 0.99; e.x += e.vx * dt + Math.sin(e.age * 9) * 0.4; e.y += e.vy * dt;
          const a = 1 - e.age / e.life;
          ctx.fillStyle = `rgba(255,${(150 + 80 * a) | 0},80,${a})`;
          ctx.fillRect(e.x, e.y, 2, 2);
        }
        ctx.restore();

        drawFlame(cx, cy - 30, flicker, lean);

        // vignette + grain
        ctx.save();
        ctx.fillStyle = U.radial(ctx, w / 2, h / 2, Math.max(w, h) * 0.8, [[0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.7)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grain; ctx.fillRect(0, 0, w, h);
        ctx.restore();

        env.light.x = cx; env.light.y = cy - 50;
        env.light.color = '#ffb35c';
        env.light.intensity = flicker;
      },
    };
  },
});
