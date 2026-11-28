// Sound engine. Everything is synthesised live with the Web Audio API: no audio files.
// Browsers only allow audio after the visitor clicks or presses a key, so the engine waits for
// the first gesture, then fades in. A speaker button toggles sound and remembers the choice.
//
// Soundscapes live in js/soundscapes.js and register with Sound.scape(name, (A, env) => ({
//   update(dt, env), click(x, y), on: { eventName(data) { ... } } }))
// Scenes send events with env.emit('name', data).
(function () {
  const PREF = 'aag.sound';
  let enabled = true;
  try { enabled = localStorage.getItem(PREF) !== 'off'; } catch {}

  let ctx = null, master, wetIn, A = null, active = null, pendingName = null, pendingEnv = null, timer = null, btn = null;
  const scapes = {};

  // ---------- low-level helpers ----------
  function makeIR(seconds, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * seconds), buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  const noiseCache = {};
  function noiseBuffer(kind) {
    if (noiseCache[kind]) return noiseCache[kind];
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else d[i] = w;
    }
    return (noiseCache[kind] = buf);
  }

  function buildToolkit() {
    const now = () => ctx.currentTime;
    const bus = ctx.createGain(); bus.gain.value = 0; bus.connect(master);
    const send = ctx.createGain(); send.gain.value = 1; send.connect(wetIn);
    const chain = (node, pan = 0, wet = 0.3) => {
      const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
      const dry = ctx.createGain(); dry.gain.value = 1 - wet * 0.5;
      const w = ctx.createGain(); w.gain.value = wet;
      node.connect(p); p.connect(dry); dry.connect(bus); p.connect(w); w.connect(send);
      return p;
    };
    const cleanup = (src, nodes) => { src.onended = () => nodes.forEach((n) => { try { n.disconnect(); } catch {} }); };
    const T = {
      ctx, now, bus, send, chain,
      mtof: (m) => 440 * Math.pow(2, (m - 69) / 12),
      pick: (a) => a[(Math.random() * a.length) | 0],
      rand: (a, b) => a + Math.random() * (b - a),
      chance: (dt, perSecond) => Math.random() < dt * perSecond,
      panX: (x) => (env().w ? (x / env().w) * 2 - 1 : 0),
      set(param, v, tc = 0.15) { if (Number.isFinite(v)) param.setTargetAtTime(v, now(), tc); },
      setReverb(seconds, decay, amount) { reverb.buffer = makeIR(seconds, decay); T.set(send.gain, amount, 0.5); },

      // persistent beds and drones
      bed({ kind = 'pink', type = 'lowpass', f = 800, q = 0.7, g = 0.1, pan = 0, wet = 0.3 } = {}) {
        const src = ctx.createBufferSource(); src.buffer = noiseBuffer(kind); src.loop = true;
        const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        const gn = ctx.createGain(); gn.gain.value = g;
        src.connect(fl); fl.connect(gn); const p = chain(gn, pan, wet);
        src.start(0, Math.random() * 3);
        return { src, f: fl, g: gn, pan: p };
      },
      drone({ f = 110, type = 'sine', g = 0.05, detune = 0, lp = 2000, pan = 0, wet = 0.4 } = {}) {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune;
        const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp;
        const gn = ctx.createGain(); gn.gain.value = g;
        o.connect(fl); fl.connect(gn); const p = chain(gn, pan, wet); o.start();
        return { o, f: fl, g: gn, pan: p };
      },
      lfo(param, rate, depth, type = 'sine') {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = rate;
        const gn = ctx.createGain(); gn.gain.value = depth; o.connect(gn); gn.connect(param); o.start();
        return { o, g: gn };
      },

      // one-shots
      tone({ f = 440, f2, type = 'sine', a = 0.005, d = 0.6, g = 0.15, pan = 0, wet = 0.3, at = 0, detune = 0, lp } = {}) {
        const t0 = now() + at, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0); o.detune.value = detune;
        if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + d);
        const gn = ctx.createGain(); gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(g, t0 + a); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
        let head = o;
        const nodes = [o, gn];
        if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); head = fl; nodes.push(fl); }
        head.connect(gn); nodes.push(chain(gn, pan, wet));
        o.start(t0); o.stop(t0 + a + d + 0.05); cleanup(o, nodes);
      },
      burst({ kind = 'white', type = 'bandpass', f = 1000, f2, q = 1, a = 0.005, d = 0.3, g = 0.2, pan = 0, wet = 0.3, at = 0 } = {}) {
        const t0 = now() + at, src = ctx.createBufferSource(); src.buffer = noiseBuffer(kind);
        const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t0);
        if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + a + d);
        const gn = ctx.createGain(); gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(g, t0 + a); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
        src.connect(fl); fl.connect(gn); const p = chain(gn, pan, wet);
        src.start(t0, Math.random() * 3); src.stop(t0 + a + d + 0.05); cleanup(src, [src, fl, gn, p]);
      },
      bell({ f = 880, g = 0.08, d = 2.5, pan = 0, wet = 0.5, at = 0 } = {}) {
        [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.93, 0.12], [0.5, 0.3]].forEach(([r, k]) => T.tone({ f: f * r, g: g * k, d: d * (1.2 - r * 0.08), a: 0.002, pan, wet, at }));
      },
      pluck({ f = 220, g = 0.12, d = 1.2, bright = 3000, type = 'sawtooth', pan = 0, wet = 0.3, at = 0 } = {}) {
        const t0 = now() + at, o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
        const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 1;
        fl.frequency.setValueAtTime(bright, t0); fl.frequency.exponentialRampToValueAtTime(Math.max(80, f * 1.2), t0 + d * 0.6);
        const gn = ctx.createGain(); gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(g, t0 + 0.004); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(fl); fl.connect(gn); const p = chain(gn, pan, wet);
        o.start(t0); o.stop(t0 + d + 0.05); cleanup(o, [o, fl, gn, p]);
      },
      chirp({ f = 3000, f2 = 4500, d = 0.08, g = 0.05, pan = 0, wet = 0.25, at = 0 } = {}) {
        T.tone({ f, f2, d, a: 0.004, g, pan, wet, at });
      },
    };
    let reverb; // set below
    return { T, setReverbNode: (r) => { reverb = r; }, bus };
  }

  function env() { return (active && active.env) || pendingEnv || { w: innerWidth, h: innerHeight }; }

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    const reverb = ctx.createConvolver(); reverb.buffer = makeIR(3, 2.5);
    wetIn = ctx.createGain(); wetIn.gain.value = 0.9; wetIn.connect(reverb); reverb.connect(master);
    const kit = buildToolkit(); kit.setReverbNode(reverb); A = kit.T;
    return true;
  }

  function startScape() {
    if (!ctx || !pendingName || active) return;
    const make = scapes[pendingName] || scapes.auto;
    if (!make) return;
    try {
      const inst = make(A, pendingEnv) || {};
      active = { name: pendingName, inst, env: pendingEnv };
      A.set(A.bus.gain, 1, 1.2);
      let last = performance.now();
      timer = setInterval(() => {
        const t = performance.now(), dt = Math.min(0.2, (t - last) / 1000); last = t;
        if (enabled && active.inst.update) { try { active.inst.update(dt, active.env); } catch (e) { console.warn('sound', e); } }
      }, 50);
    } catch (e) { console.warn('soundscape failed', e); }
  }

  // iPhones mute Web Audio when the ringer switch is on, unless the page is
  // treated as media playback: ask for that, and play a silent clip in the tap.
  let silentEl = null;
  function wakeMediaSession() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    try {
      if (!silentEl) {
        const n = 2205, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
        const w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
        w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true);
        v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 22050, true); v.setUint32(28, 44100, true);
        v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
        silentEl = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
        silentEl.loop = true; silentEl.setAttribute('playsinline', '');
      }
      const p = silentEl.play(); if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }

  function unlock(e) {
    if (e && e.target && e.target.closest && e.target.closest('.snd')) return; // the button handles itself
    if (!enabled) return;
    if (!ensure()) return;
    wakeMediaSession();
    if (ctx.state !== 'running') {
      // a buffer played inside the tap is what actually unlocks older iOS
      try { const src = ctx.createBufferSource(); src.buffer = ctx.createBuffer(1, 1, 22050); src.connect(ctx.destination); src.start(0); } catch (err) {}
      const r = ctx.resume(); if (r && r.then) r.then(() => { startScape(); renderBtn(); }, () => {});
    }
    master.gain.setTargetAtTime(0.85, ctx.currentTime, 0.4);
    startScape();
    renderBtn();
  }
  // mobile browsers only allow audio from touchend / click, not touchstart / pointerdown
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((ev) => addEventListener(ev, unlock, { capture: true, passive: true }));
  // phones suspend audio when the tab is hidden; pick it back up on return
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && enabled && ctx.state !== 'running') ctx.resume().then(renderBtn, () => {}); });

  function renderBtn() {
    if (!btn) return;
    const live = enabled && ctx && ctx.state === 'running';
    btn.setAttribute('aria-pressed', String(enabled));
    btn.setAttribute('aria-label', enabled ? 'Mute sound' : 'Turn sound on');
    btn.classList.toggle('is-off', !enabled);
    btn.classList.toggle('is-waiting', enabled && !live);
    btn.querySelector('.snd__label').textContent = !enabled ? 'Sound off' : live ? 'Sound on' : 'Click anywhere for sound';
  }

  const Sound = {
    scape(name, fn) { scapes[name] = fn; },
    // start a soundscape; it begins on the first gesture if audio isn't unlocked yet
    start(name, envObj) {
      pendingName = name; pendingEnv = envObj || { w: innerWidth, h: innerHeight, mouse: { x: 0, y: 0, speed: 0, nx: 0, ny: 0 } };
      if (ctx && ctx.state === 'running' && enabled) startScape();
    },
    emit(type, data) {
      if (!enabled || !active || !ctx || ctx.state !== 'running') return;
      const fn = active.inst.on && active.inst.on[type];
      if (fn) { try { fn(data); } catch (e) { console.warn('sound', e); } }
    },
    click(x, y) { if (enabled && active && active.inst.click && ctx && ctx.state === 'running') { try { active.inst.click(x, y); } catch (e) { console.warn('sound', e); } } },
    get A() { return A; },
    get status() { return { enabled, state: ctx ? ctx.state : 'none', scape: active ? active.name : null }; },
    get on() { return enabled && !!ctx && ctx.state === 'running'; },
    toggle() {
      enabled = !enabled;
      try { localStorage.setItem(PREF, enabled ? 'on' : 'off'); } catch {}
      if (enabled) unlock();
      else { if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.15); if (silentEl) silentEl.pause(); }
      renderBtn();
    },
    mountButton() {
      if (btn) return btn;
      const style = document.createElement('style');
      style.textContent = `
        .snd { position: fixed; left: clamp(16px, 3vw, 30px); bottom: clamp(16px, 3vw, 30px); z-index: 30; display: flex; align-items: center; gap: 10px;
          padding: 9px 14px 9px 10px; border-radius: 999px; cursor: pointer; font: 500 12px "Inter", system-ui, sans-serif; letter-spacing: .04em;
          color: var(--panel-fg, #1d1b18); background: color-mix(in srgb, var(--panel, rgba(255,255,255,.85)) 85%, transparent);
          border: 1px solid color-mix(in srgb, var(--panel-fg, #1d1b18) 18%, transparent); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
          box-shadow: 0 10px 30px -12px rgba(0,0,0,.45); transition: transform .3s, opacity .3s; }
        .snd:hover { transform: translateY(-2px); }
        .snd svg { width: 18px; height: 18px; display: block; }
        .snd .wave { transition: opacity .3s; }
        .snd.is-off .wave { opacity: 0; } .snd:not(.is-off) .slash { opacity: 0; }
        .snd.is-waiting .snd__icon { animation: sndpulse 1.8s ease-in-out infinite; }
        .snd:not(.is-waiting) .snd__label { max-width: 0; opacity: 0; } .snd:hover .snd__label { max-width: 200px; opacity: .85; }
        .snd__label { white-space: nowrap; overflow: hidden; max-width: 200px; transition: max-width .4s ease, opacity .4s ease; }
        @keyframes sndpulse { 50% { transform: scale(1.15); } }
        .notes-open .snd { opacity: 0; pointer-events: none; }
        @media (max-width: 760px) { .snd { bottom: 16px; } }`;
      document.head.appendChild(style);
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'snd';
      btn.innerHTML = `<span class="snd__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none"/>
        <path class="wave" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>
        <path class="slash" d="M17 9l5 6M22 9l-5 6"/></svg></span><span class="snd__label"></span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        // first press while waiting for a gesture turns sound on rather than off
        if (enabled && !(ctx && ctx.state === 'running')) { unlock(); return; }
        Sound.toggle();
      });
      document.body.appendChild(btn);
      renderBtn();
      return btn;
    },
  };
  window.Sound = Sound;
})();
