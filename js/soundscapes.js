// Soundscapes: one per viewing room, plus the gallery wall. All synthesised (see js/sound.js).
// Each gets the toolkit A and the live scene env (env.mouse, env.state, env.w/h).
(function () {
  const S = (name, fn) => Sound.scape(name, fn);
  const mouse = (env) => env.mouse || { x: 0, y: 0, speed: 0, nx: 0, ny: 0, vx: 0 };

  // a breathy whoosh that follows how fast the cursor moves — shared by most rooms
  function motion(A, { f = 900, q = 0.8, g = 0.08, kind = 'pink', wet = 0.2 } = {}) {
    const b = A.bed({ kind, type: 'bandpass', f, q, g: 0, wet });
    return (env) => {
      const m = mouse(env);
      A.set(b.g.gain, Math.min(g, m.speed * g / 1600), 0.12);
      A.set(b.f.frequency, f * (0.7 + Math.min(1.2, m.speed / 1500)), 0.2);
      A.set(b.pan.pan, Math.max(-1, Math.min(1, m.nx)), 0.2);
    };
  }
  // play a chord as a gentle swelling pad
  function pad(A, notes, { type = 'sine', g = 0.03, lp = 1800, d = 7, a = 2, wet = 0.6, detune = 6 } = {}) {
    notes.forEach((n, i) => {
      [-detune, detune].forEach((dt) => {
        const t0 = A.now(), o = A.ctx.createOscillator(); o.type = type; o.frequency.value = A.mtof(n); o.detune.value = dt;
        const fl = A.ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp;
        const gn = A.ctx.createGain(); gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(g, t0 + a); gn.gain.linearRampToValueAtTime(0, t0 + d);
        o.connect(fl); fl.connect(gn); const p = A.chain(gn, (i / notes.length - 0.5) * 0.8, wet);
        o.start(t0); o.stop(t0 + d + 0.1);
        o.onended = () => [o, fl, gn, p].forEach((nd) => nd.disconnect());
      });
    });
  }
  function every(min, max) { let next = A_rand(min, max); return (dt) => { next -= dt; if (next <= 0) { next = A_rand(min, max); return true; } return false; }; }
  const A_rand = (a, b) => a + Math.random() * (b - a);

  // ---------------- Mondrian: marimba grid ----------------
  S('destijl', (A, env) => {
    A.setReverb(2, 3, 0.45);
    A.bed({ kind: 'brown', type: 'lowpass', f: 220, g: 0.04, wet: 0.1 });
    const whoosh = motion(A, { f: 1400, g: 0.035 });
    const notes = { red: [60, 64, 67, 72], blue: [62, 69, 74, 81], yellow: [76, 79, 84, 88], grey: [55, 59] };
    const chord = every(14, 22);
    return {
      update(dt) {
        whoosh(env);
        if (chord(dt)) pad(A, A.pick([[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]]), { g: 0.018, d: 9, lp: 1400 });
      },
      on: {
        cell({ hue, x, y }) { // a marimba note for every cell you cross
          const list = notes[hue] || notes.red, n = list[Math.min(list.length - 1, Math.floor((1 - y / env.h) * list.length))];
          const pan = A.panX(x);
          A.tone({ f: A.mtof(n), d: 0.7, g: 0.12, pan, wet: 0.3 });
          A.tone({ f: A.mtof(n) * 3.93, d: 0.12, g: 0.03, pan, wet: 0.2 });
          A.burst({ kind: 'white', type: 'bandpass', f: 2500, q: 2, d: 0.02, g: 0.04, pan });
        },
        split({ x }) {
          A.burst({ kind: 'white', type: 'bandpass', f: 1800, q: 6, d: 0.08, g: 0.2, pan: A.panX(x) }); // woodblock
          [60, 64, 67, 72].forEach((n, i) => A.tone({ f: A.mtof(n), d: 1.2, g: 0.06, at: i * 0.06, pan: A.panX(x) }));
        },
      },
    };
  });

  // ---------------- Régnier: candlelit chamber ----------------
  S('baroque', (A, env) => {
    A.setReverb(4, 2.2, 0.8);
    A.bed({ kind: 'brown', type: 'lowpass', f: 140, g: 0.07, wet: 0.2 });
    const wind = A.bed({ kind: 'pink', type: 'bandpass', f: 500, q: 1.5, g: 0.012, pan: -0.7, wet: 0.5 }); // draught by the window
    A.lfo(wind.f.frequency, 0.07, 200);
    const flame = A.bed({ kind: 'pink', type: 'bandpass', f: 300, q: 0.7, g: 0, wet: 0.1 });
    const arp = every(7, 12), bell = every(35, 60);
    const prog = [[50, 53, 57, 62], [55, 58, 62, 67], [45, 49, 52, 55, 57], [50, 53, 57, 62, 65]];
    let pi = 0;
    return {
      update(dt) {
        const m = mouse(env);
        A.set(flame.g.gain, Math.min(0.12, m.speed / 9000), 0.1); // the flame flutters as you move it
        A.set(flame.pan.pan, m.nx, 0.2);
        if (A.chance(dt, 7)) A.burst({ kind: 'white', type: 'highpass', f: A.rand(2500, 6000), d: A.rand(0.005, 0.02), g: A.rand(0.03, 0.12), pan: m.nx, wet: 0.1 }); // crackle
        if (arp(dt)) { // a harpsichord in the next room
          const ch = prog[pi++ % prog.length];
          ch.forEach((n, i) => A.pluck({ f: A.mtof(n), d: 1.6, g: 0.045, bright: 5200, pan: 0.5, wet: 0.7, at: i * 0.13 }));
        }
        if (bell(dt)) for (let i = 0; i < 3; i++) A.bell({ f: 196, g: 0.05, d: 5, pan: -0.6, wet: 0.9, at: i * 2.2 });
      },
      click(x) {
        for (let i = 0; i < 14; i++) A.burst({ kind: 'white', type: 'highpass', f: A.rand(3000, 7000), d: 0.015, g: A.rand(0.05, 0.15), pan: A.panX(x), at: i * A.rand(0.01, 0.04) });
        A.burst({ kind: 'pink', type: 'lowpass', f: 900, f2: 200, a: 0.02, d: 0.5, g: 0.2, pan: A.panX(x) });
      },
    };
  });

  // ---------------- Van Gogh: starry night ----------------
  S('starry', (A, env) => {
    A.setReverb(4.5, 2.5, 0.85);
    const swirl = A.bed({ kind: 'pink', type: 'bandpass', f: 600, q: 2, g: 0.03, wet: 0.5 });
    A.lfo(swirl.f.frequency, 0.05, 300);
    const crick = every(0.6, 1.6), chord = every(10, 16), whoosh = motion(A, { f: 700, q: 1.5, g: 0.06 });
    const chords = [[51, 58, 63, 67], [48, 55, 60, 63], [44, 51, 56, 60], [46, 53, 58, 62]];
    let ci = 0;
    return {
      update(dt) {
        const m = mouse(env);
        whoosh(env);
        A.set(swirl.f.frequency, 400 + (1 - m.y / env.h) * 600, 0.5);
        if (crick(dt)) { // crickets in the fields
          const pan = A.rand(-1, 1), f = A.rand(4200, 4800);
          for (let i = 0; i < 3; i++) A.tone({ f, d: 0.03, a: 0.003, g: 0.02, pan, wet: 0.3, at: i * 0.05 });
        }
        if (chord(dt)) pad(A, chords[ci++ % chords.length], { type: 'triangle', g: 0.016, d: 10, a: 3, lp: 1200 });
        if (A.chance(dt, 0.6 + m.speed / 1500)) A.bell({ f: A.mtof(A.pick([75, 79, 82, 84, 87, 91])), g: 0.018, d: 2.5, pan: m.nx, wet: 0.8 }); // star twinkles
      },
      click(x) { // a shooting star
        A.tone({ f: 2400, f2: 500, d: 1.2, g: 0.05, pan: A.panX(x), wet: 0.8 });
        A.burst({ kind: 'white', type: 'highpass', f: 6000, f2: 2000, a: 0.02, d: 1, g: 0.06, pan: A.panX(x), wet: 0.7 });
        [87, 91, 94].forEach((n, i) => A.bell({ f: A.mtof(n), g: 0.03, d: 2.5, at: 0.4 + i * 0.12, pan: A.panX(x) }));
      },
    };
  });

  // ---------------- Hokusai: the sea ----------------
  S('ukiyoe', (A, env) => {
    A.setReverb(3, 2.5, 0.55);
    const surf = A.bed({ kind: 'brown', type: 'lowpass', f: 500, g: 0.12, wet: 0.2 });
    const wash = A.bed({ kind: 'pink', type: 'highpass', f: 1500, g: 0.0, wet: 0.3 });
    const flute = every(10, 18), gull = every(16, 30), whoosh = motion(A, { f: 2500, kind: 'white', g: 0.04 });
    const yo = [62, 64, 67, 69, 71, 74, 76, 79]; // a Japanese pentatonic
    let tide = 0;
    return {
      update(dt) {
        const m = mouse(env);
        whoosh(env);
        tide += dt;
        const swell = 0.5 + 0.5 * Math.sin(tide * 0.55) + Math.min(0.6, m.speed / 3000);
        A.set(surf.g.gain, 0.06 + swell * 0.08, 0.3);
        A.set(surf.f.frequency, 300 + swell * 500, 0.3);
        A.set(wash.g.gain, Math.max(0, Math.sin(tide * 0.55 - 0.6)) * 0.05, 0.25); // the hiss as each wave breaks
        if (flute(dt)) { // a breathy shakuhachi phrase
          let at = 0;
          const len = 3 + ((Math.random() * 3) | 0);
          for (let i = 0; i < len; i++) {
            const n = A.pick(yo), d = A.rand(0.7, 1.6);
            A.tone({ f: A.mtof(n), f2: A.mtof(n) * (i === len - 1 ? 0.97 : 1.002), type: 'sine', a: 0.25, d, g: 0.045, pan: -0.3, wet: 0.7, at });
            A.burst({ kind: 'pink', type: 'bandpass', f: A.mtof(n) * 2, q: 8, a: 0.2, d, g: 0.02, pan: -0.3, wet: 0.6, at });
            at += d * 0.85;
          }
        }
        if (gull(dt)) { const p = A.rand(-0.9, 0.9); for (let i = 0; i < 2; i++) A.tone({ f: 1300, f2: 900, type: 'triangle', d: 0.25, g: 0.025, pan: p, wet: 0.5, at: i * 0.3 }); }
      },
      click(x) {
        A.burst({ kind: 'white', type: 'lowpass', f: 6000, f2: 400, a: 0.01, d: 1.4, g: 0.35, pan: A.panX(x), wet: 0.5 });
        A.burst({ kind: 'brown', type: 'lowpass', f: 300, a: 0.02, d: 1, g: 0.3, pan: A.panX(x) });
      },
    };
  });

  // ---------------- Klimt: gold ----------------
  S('gilded', (A, env) => {
    A.setReverb(5, 2, 0.9);
    // a soft choir: detuned saws through vowel-like formants, breathing slowly
    [[50, -0.5], [57, 0], [62, 0.5], [66, 0.2]].forEach(([n, pan]) => {
      const d = A.drone({ f: A.mtof(n), type: 'sawtooth', g: 0.008, lp: 1100, pan, wet: 0.8 });
      A.lfo(d.o.detune, 0.2 + Math.random() * 0.2, 8);
      A.lfo(d.g.gain, 0.05 + Math.random() * 0.05, 0.005);
    });
    const ting = every(0.6, 2), whoosh = motion(A, { f: 5000, kind: 'white', g: 0.02 });
    const gold = [74, 78, 81, 85, 86, 90, 93];
    let lastGlint = 0;
    return {
      update(dt) {
        const m = mouse(env);
        whoosh(env);
        if (ting(dt) || A.chance(dt, m.speed / 800)) A.bell({ f: A.mtof(A.pick(gold)), g: 0.02, d: 3, pan: m.nx + A.rand(-0.3, 0.3), wet: 0.8 });
        lastGlint += dt;
      },
      on: { glint({ x }) { if (lastGlint > 0.15) { lastGlint = 0; A.tone({ f: A.rand(5000, 8000), d: 0.25, g: 0.012, pan: A.panX(x), wet: 0.7 }); } } },
      click(x) { gold.concat(gold.map((n) => n + 12)).forEach((n, i) => A.bell({ f: A.mtof(n), g: 0.025, d: 2.5, pan: A.panX(x), at: i * 0.05 })); },
    };
  });

  // ---------------- Monet: the lily pond ----------------
  S('impressionist', (A, env) => {
    A.setReverb(2.5, 3, 0.5);
    const lap = A.bed({ kind: 'pink', type: 'bandpass', f: 600, q: 0.8, g: 0.03, wet: 0.2 });
    A.lfo(lap.g.gain, 0.3, 0.015);
    const buzz = A.drone({ f: 170, type: 'sawtooth', g: 0, lp: 900, wet: 0.1 });
    A.lfo(buzz.o.frequency, 31, 12);
    const bird = every(2, 6), frog = every(8, 16), wind = A.bed({ kind: 'pink', type: 'bandpass', f: 2200, q: 0.5, g: 0.012, wet: 0.3 });
    return {
      update(dt) {
        const m = mouse(env);
        A.set(buzz.g.gain, 0.004 + Math.min(0.012, m.speed / 60000), 0.2); // dragonfly hovering by the cursor
        A.set(buzz.pan.pan, m.nx, 0.15);
        if (bird(dt)) { const p = A.rand(-1, 1), base = A.rand(2800, 4200); for (let i = 0; i < 3 + ((Math.random() * 4) | 0); i++) A.chirp({ f: base * A.rand(0.9, 1.2), f2: base * A.rand(1.1, 1.6), d: A.rand(0.05, 0.12), g: 0.025, pan: p, at: i * A.rand(0.08, 0.16) }); }
        if (frog(dt)) { const p = A.rand(-0.8, 0.8); for (let i = 0; i < 2; i++) A.tone({ f: 130, f2: 95, type: 'square', d: 0.18, g: 0.02, lp: 500, pan: p, wet: 0.4, at: i * 0.35 }); }
        wind.g.gain.value = 0.008 + Math.abs(m.nx) * 0.006;
      },
      on: { ripple({ x, s }) { A.tone({ f: A.rand(500, 900), f2: 180, d: 0.18, g: 0.05 * Math.min(2, s + 0.4), pan: A.panX(x), wet: 0.4 }); } },
      click(x) { A.tone({ f: 900, f2: 140, d: 0.35, g: 0.15, pan: A.panX(x), wet: 0.5 }); A.burst({ kind: 'white', type: 'bandpass', f: 2500, d: 0.2, g: 0.08, pan: A.panX(x), at: 0.03 }); },
    };
  });

  // ---------------- Friedrich: above the fog ----------------
  S('sublime', (A, env) => {
    A.setReverb(6, 1.8, 0.9);
    const gale = A.bed({ kind: 'brown', type: 'bandpass', f: 260, q: 0.9, g: 0.12, wet: 0.4 });
    A.lfo(gale.g.gain, 0.08, 0.05); A.lfo(gale.f.frequency, 0.05, 120);
    const whistle = A.bed({ kind: 'white', type: 'bandpass', f: 1100, q: 18, g: 0.006, pan: 0.5, wet: 0.6 });
    A.lfo(whistle.f.frequency, 0.11, 300);
    const swell = every(12, 18), cry = every(20, 40);
    const chords = [[38, 45, 50, 57], [41, 48, 53, 57], [36, 43, 48, 55], [43, 50, 55, 59]];
    let ci = 0;
    return {
      update(dt) {
        const m = mouse(env);
        A.set(gale.pan.pan, m.nx * 0.6, 0.5);
        if (swell(dt)) pad(A, chords[ci++ % chords.length], { type: 'sawtooth', g: 0.012, d: 12, a: 4, lp: 700 }); // slow Romantic strings
        if (cry(dt)) A.tone({ f: 1900, f2: 1300, type: 'triangle', d: 0.9, g: 0.02, pan: A.rand(-0.9, 0.9), wet: 0.9 }); // a hawk far below
      },
      click() { A.burst({ kind: 'pink', type: 'bandpass', f: 200, f2: 1600, q: 0.6, a: 0.4, d: 1.6, g: 0.35, wet: 0.6 }); },
    };
  });

  // ---------------- Florence: the loggia ----------------
  S('florence', (A, env) => {
    A.setReverb(3.5, 2.5, 0.6);
    A.bed({ kind: 'brown', type: 'lowpass', f: 260, g: 0.035, wet: 0.2 }); // the city's distant hum
    const flap = A.bed({ kind: 'pink', type: 'bandpass', f: 900, q: 1.2, g: 0.0, pan: 0.4, wet: 0.2 });
    const flutter = A.lfo(flap.g.gain, 9, 0);
    const swallows = every(1.2, 4), lute = every(8, 14), bells = every(25, 45);
    const dorian = [50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67];
    return {
      update(dt) {
        const m = mouse(env), dusk = (env.state && env.state.dusk) || 0, wind = (env.state && env.state.wind) || 1;
        A.set(flutter.g.gain, Math.min(0.05, 0.012 * Math.abs(wind)), 0.3); // banners snapping
        if (dusk > 0.55 && A.chance(dt, (dusk - 0.5) * 3)) { const p = A.rand(-1, 1); for (let i = 0; i < 3; i++) A.tone({ f: 4500, d: 0.03, g: 0.015, pan: p, at: i * 0.055 }); } // crickets at dusk
        if (swallows(dt) && dusk < 0.85) { const p = A.rand(-1, 1); for (let i = 0; i < 4; i++) A.chirp({ f: A.rand(5000, 6500), f2: A.rand(3500, 4500), d: 0.05, g: 0.018, pan: p, at: i * 0.09 }); }
        if (lute(dt)) { // a lute in the Dorian mode
          let at = 0; for (let i = 0; i < 5; i++) { A.pluck({ f: A.mtof(A.pick(dorian)), type: 'triangle', d: 1.4, g: 0.05, bright: 2400, pan: -0.4, wet: 0.5, at }); at += A.pick([0.25, 0.5, 0.25, 0.75]); }
        }
        if (bells(dt) || (dusk > 0.8 && A.chance(dt, 0.02))) for (let i = 0; i < 4; i++) A.bell({ f: A.pick([233, 262]), g: 0.04, d: 5, pan: -0.5, wet: 0.9, at: i * 1.6 });
        if (A.chance(dt, 3 * dusk)) A.burst({ kind: 'white', type: 'highpass', f: 4000, d: 0.01, g: 0.02, pan: A.rand(-1, 1), wet: 0.3 }); // torches
      },
      click(x) { // cannon on the walls
        const pan = A.panX(x);
        A.tone({ f: 90, f2: 30, d: 1.2, g: 0.5, pan, wet: 0.7 });
        A.burst({ kind: 'brown', type: 'lowpass', f: 1500, f2: 120, a: 0.003, d: 1.5, g: 0.6, pan, wet: 0.8 });
        A.burst({ kind: 'white', type: 'highpass', f: 2000, d: 0.08, g: 0.2, pan });
        for (let i = 0; i < 10; i++) A.chirp({ f: 6000, f2: 4000, d: 0.04, g: 0.02, pan: A.rand(-1, 1), at: 0.2 + i * 0.05 });
      },
    };
  });

  // ---------------- Arles: the café at night ----------------
  S('arles', (A, env) => {
    A.setReverb(1.8, 3, 0.35);
    // murmur of the terrace: band-passed noise moving through vowel-like formants
    const babble = [400, 900, 1600].map((f, i) => { const b = A.bed({ kind: 'pink', type: 'bandpass', f, q: 3, g: 0.02, pan: -0.6 + i * 0.1, wet: 0.3 }); A.lfo(b.f.frequency, 1.3 + i * 0.7, f * 0.25); A.lfo(b.g.gain, 0.7 + i * 0.4, 0.012); return b; });
    const hiss = A.bed({ kind: 'white', type: 'highpass', f: 5000, g: 0.004, pan: -0.4, wet: 0.1 }); // gas lamp
    const glass = every(2, 6), waltz = every(1.26, 1.26), steps = every(0.45, 0.6), cricket = every(1, 2.5);
    const prog = [[53, 57, 60], [48, 55, 58, 64], [48, 55, 58, 64], [53, 57, 60]]; // F, C7, C7, F
    let beat = 0, bar = 0, phrase = 0;
    const melody = [72, 69, 72, 74, 72, 69, 67, 65, 67, 69, 67, 64];
    return {
      update(dt) {
        const m = mouse(env);
        babble.forEach((b) => A.set(b.pan.pan, -0.6 - m.nx * 0.2, 0.5));
        if (glass(dt)) A.bell({ f: A.rand(2200, 3600), g: 0.02, d: 0.8, pan: A.rand(-0.9, -0.2), wet: 0.3 });
        if (waltz(dt)) { // an accordion musette waltz drifting out of the café, scheduled a bar at a time
          const ch = prog[bar++ % prog.length];
          for (beat = 0; beat < 3; beat++) {
            const at = beat * 0.42;
            if (beat === 0) A.tone({ f: A.mtof(ch[0] - 12), type: 'square', d: 0.4, g: 0.025, lp: 900, pan: -0.5, wet: 0.4, at });
            else ch.slice(1).forEach((n) => A.tone({ f: A.mtof(n), type: 'square', d: 0.25, g: 0.012, lp: 1400, pan: -0.5, wet: 0.4, detune: A.rand(-8, 8), at }));
            if (beat === 0 || Math.random() < 0.5) { const n = melody[phrase++ % melody.length]; [-7, 7].forEach((dtn) => A.tone({ f: A.mtof(n), type: 'sawtooth', a: 0.03, d: 0.38, g: 0.012, lp: 2200, pan: -0.45, wet: 0.45, detune: dtn, at })); }
          }
        }
        if (steps(dt)) A.burst({ kind: 'white', type: 'bandpass', f: 1800, q: 3, d: 0.04, g: 0.03, pan: A.rand(-0.2, 0.6), wet: 0.4 }); // heels on cobbles
        if (cricket(dt)) { const p = A.rand(0.2, 1); for (let i = 0; i < 3; i++) A.tone({ f: 4400, d: 0.03, g: 0.012, pan: p, at: i * 0.06 }); }
        A.set(hiss.g.gain, 0.004 + Math.min(0.01, m.speed / 200000), 0.2);
      },
      on: {
        window({ x, on }) { A.burst({ kind: 'brown', type: 'bandpass', f: on ? 500 : 300, q: 4, d: 0.12, g: 0.25, pan: A.panX(x), wet: 0.3 }); A.tone({ f: on ? 880 : 660, d: 0.3, g: 0.03, pan: A.panX(x) }); },
      },
      click(x) { for (let i = 0; i < 6; i++) A.burst({ kind: 'white', type: 'bandpass', f: 3000, q: 1, d: 0.03, g: 0.02, pan: A.panX(x), at: i * 0.03 }); },
    };
  });

  // ---------------- Monet: windy hilltop ----------------
  S('breeze', (A, env) => {
    A.setReverb(1.5, 3, 0.3);
    const gust = A.bed({ kind: 'pink', type: 'bandpass', f: 500, q: 0.6, g: 0.06, wet: 0.2 });
    const rustle = A.bed({ kind: 'white', type: 'highpass', f: 3500, g: 0.02, wet: 0.2 });
    const lark = every(0.5, 2.5), cloudPad = every(12, 18);
    return {
      update(dt) {
        const w = Math.abs((env.state && env.state.wind) || 1);
        A.set(gust.g.gain, 0.03 + w * 0.04, 0.4); A.set(gust.f.frequency, 300 + w * 300, 0.4);
        A.set(rustle.g.gain, 0.008 + w * 0.014, 0.3); // grass hissing in the gusts
        A.set(gust.pan.pan, Math.max(-1, Math.min(1, ((env.state && env.state.wind) || 1) - 1)), 0.6);
        if (lark(dt)) { const p = A.rand(-1, 1), base = A.rand(3500, 5200); for (let i = 0; i < 6; i++) A.chirp({ f: base * A.rand(0.85, 1.25), f2: base * A.rand(1, 1.5), d: A.rand(0.03, 0.07), g: 0.018, pan: p, at: i * A.rand(0.05, 0.1) }); }
        if (cloudPad(dt)) pad(A, A.pick([[65, 69, 72, 76], [62, 65, 69, 72], [60, 64, 67, 71]]), { g: 0.012, d: 9, a: 3, lp: 2200 });
      },
      click() { A.burst({ kind: 'pink', type: 'bandpass', f: 250, f2: 2200, q: 0.5, a: 0.25, d: 1.8, g: 0.35, wet: 0.3 }); },
    };
  });

  // ---------------- Gérôme: the desert ----------------
  S('desert', (A, env) => {
    A.setReverb(4, 1.6, 0.6);
    const howl = A.bed({ kind: 'pink', type: 'bandpass', f: 420, q: 6, g: 0.035, wet: 0.5 });
    A.lfo(howl.f.frequency, 0.06, 160);
    const sand = A.bed({ kind: 'white', type: 'highpass', f: 4500, g: 0.012, wet: 0.2 });
    const drone = A.drone({ f: A.mtof(38), type: 'sawtooth', g: 0.012, lp: 300, wet: 0.5 });
    A.lfo(drone.f.frequency, 0.04, 120);
    const camel = every(2.4, 3.2), oud = every(9, 15), devil = A.bed({ kind: 'pink', type: 'bandpass', f: 800, q: 1, g: 0, wet: 0.3 });
    const hijaz = [50, 51, 54, 55, 57, 58, 60, 62];
    return {
      update(dt) {
        const m = mouse(env), w = Math.abs((env.state && env.state.wind) || 1), devils = (env.state && env.state.devils) || 0;
        A.set(sand.g.gain, 0.008 + w * 0.012 + Math.min(0.03, m.speed / 60000), 0.3);
        A.set(howl.g.gain, 0.025 + w * 0.015, 0.5);
        A.set(devil.g.gain, Math.min(0.12, devils * 0.06), 0.3);
        if (devils) A.set(devil.pan.pan, Math.sin(performance.now() / 180), 0.05); // whirling
        if (camel(dt)) A.bell({ f: A.pick([392, 440]), g: 0.02, d: 1.6, pan: 0.6, wet: 0.7 }); // the caravan's bells
        if (oud(dt)) { let at = 0; for (let i = 0; i < 6; i++) { A.pluck({ f: A.mtof(A.pick(hijaz)), type: 'sawtooth', d: 1.1, g: 0.04, bright: 1800, pan: -0.5, wet: 0.6, at }); at += A.pick([0.2, 0.2, 0.4, 0.6]); } }
      },
      click(x) { A.burst({ kind: 'pink', type: 'bandpass', f: 300, f2: 2400, q: 1.2, a: 0.5, d: 2.5, g: 0.3, pan: A.panX(x), wet: 0.5 }); },
    };
  });

  // ---------------- Vereshchagin: the wall at Samarkand ----------------
  S('samarkand', (A, env) => {
    A.setReverb(3.5, 2, 0.65);
    const whoosh = motion(A, { f: 700, g: 0.05 });
    const wind = A.bed({ kind: 'pink', type: 'bandpass', f: 520, q: 1.4, g: 0.03, wet: 0.4 });
    A.lfo(wind.f.frequency, 0.05, 180);
    A.lfo(wind.g.gain, 0.08, 0.012);
    const drone = A.drone({ f: A.mtof(33), type: 'sawtooth', g: 0.01, lp: 220, wet: 0.6 }); // low A, sombre
    const fifth = A.drone({ f: A.mtof(40), type: 'triangle', g: 0.006, lp: 300, wet: 0.7 });
    A.lfo(fifth.f.frequency, 0.03, 80);
    const drum = every(14, 24), lament = every(18, 30);
    return {
      update(dt) {
        whoosh(env);
        const w = Math.abs((env.state && env.state.wind) || 1);
        A.set(wind.g.gain, 0.022 + w * 0.012, 0.6);
        if (drum(dt)) { // a far-off drum roll from inside the citadel
          let at = 0; for (let i = 0; i < 9; i++) { A.burst({ kind: 'brown', type: 'lowpass', f: 160, f2: 120, a: 0.003, d: 0.35, g: 0.06 * (0.5 + i / 18), pan: 0.4, wet: 0.8, at }); at += i < 6 ? 0.11 : 0.22; }
        }
        if (lament(dt)) { // a thin falling phrase, like a distant reed flute
          const ph = [69, 68, 65, 64]; let at = 0;
          ph.forEach((n) => { A.tone({ f: A.mtof(n), type: 'triangle', d: 1.4, g: 0.012, pan: -0.4, wet: 0.85, at }); at += 1.1; });
        }
      },
      on: {
        // musket fire: the nearer the crenel, the louder and sharper the crack
        shot({ x, k, loud }) {
          const near = Math.max(0.15, Math.min(1, k || 0.5));
          A.burst({ kind: 'white', type: 'bandpass', f: 900 + near * 1800, f2: 300, q: 0.8, a: 0.002, d: 0.08 + 0.25 * (1 - near), g: (loud ? 0.22 : 0.12) * near, pan: A.panX(x), wet: 0.35 + (1 - near) * 0.5 });
          A.burst({ kind: 'brown', type: 'lowpass', f: 300, f2: 90, a: 0.004, d: 0.9, g: (loud ? 0.12 : 0.06) * near, pan: A.panX(x), wet: 0.7 });
        },
      },
    };
  });

  // ---------------- Basquiat: a downtown wall, 1983 ----------------
  S('downtown', (A, env) => {
    A.setReverb(1.6, 3, 0.45);
    const city = A.bed({ kind: 'brown', type: 'lowpass', f: 260, g: 0.05, wet: 0.2 }); // traffic and the city's hum
    A.lfo(city.g.gain, 0.05, 0.015);
    const hum = A.drone({ f: 60, type: 'sine', g: 0.006, lp: 200, wet: 0.1 }); // the bulb
    const scratch = A.bed({ kind: 'white', type: 'bandpass', f: 2600, q: 1.5, g: 0, wet: 0.15 }); // paint stick on plywood
    const smear = A.bed({ kind: 'pink', type: 'bandpass', f: 600, q: 0.7, g: 0, wet: 0.2 }); // a loaded brush
    const siren = every(30, 55), train = every(40, 70);
    // bebop from an open window: walking bass on the beat, ride cymbal in swing
    const prog = [[38, 41, 45, 48], [43, 47, 50, 53], [36, 40, 43, 47], [45, 49, 52, 55]];
    let beat = 0, nextAt = A.now() + 0.5, bar = 0, playing = true;
    const tempo = 0.36;
    return {
      update(dt) {
        const m = mouse(env), sm = (env.state && env.state.smear) || 0;
        A.set(scratch.g.gain, m.speed < 300 && m.speed > 8 ? 0.012 : 0, 0.08);
        A.set(scratch.pan.pan, Math.max(-1, Math.min(1, m.nx)), 0.1);
        A.set(smear.g.gain, sm * 0.08, 0.06);
        A.set(smear.pan.pan, Math.max(-1, Math.min(1, m.nx)), 0.1);
        if (playing) {
          while (nextAt < A.now() + 0.3) {
            const at = Math.max(0, nextAt - A.now()), ch = prog[bar % prog.length];
            const n = ch[beat % 4] - (beat === 3 && Math.random() < 0.5 ? 1 : 0);
            A.pluck({ f: A.mtof(n), type: 'triangle', d: 0.5, g: 0.06, bright: 500, pan: 0.35, wet: 0.25, at });
            A.burst({ kind: 'white', type: 'highpass', f: 7000, a: 0.001, d: 0.35, g: 0.018, pan: -0.3, wet: 0.3, at });
            if (beat % 2 === 1) A.burst({ kind: 'white', type: 'highpass', f: 7500, a: 0.001, d: 0.15, g: 0.01, pan: -0.3, wet: 0.3, at: at + tempo * 0.66 });
            nextAt += tempo; beat++; if (beat % 4 === 0) bar++;
          }
        }
        if (siren(dt)) { const t0 = A.rand(0, 1); for (let i = 0; i < 4; i++) A.tone({ f: 720, f2: 960, type: 'triangle', a: 0.4, d: 1.4, g: 0.008, pan: 0.8, wet: 0.9, at: t0 + i * 1.3, lp: 1800 }); }
        if (train(dt)) A.burst({ kind: 'brown', type: 'lowpass', f: 120, f2: 70, a: 1.5, d: 6, g: 0.14, pan: -0.2, wet: 0.3 }); // subway under the street
      },
      on: {
        scrawl({ x }) { A.burst({ kind: 'white', type: 'bandpass', f: 3000, f2: 1800, q: 2, a: 0.01, d: 0.25, g: 0.03, pan: A.panX(x), wet: 0.15 }); },
        cross({ x }) { for (let i = 0; i < 2; i++) A.burst({ kind: 'white', type: 'bandpass', f: 2200, f2: 3200, q: 1.5, a: 0.005, d: 0.14, g: 0.06, pan: A.panX(x), wet: 0.15, at: i * 0.12 }); },
      },
      click(x) { A.pluck({ f: A.mtof(A.pick([62, 65, 67, 69, 72])), type: 'sawtooth', d: 0.7, g: 0.035, bright: 1600, pan: A.panX(x), wet: 0.4 }); },
    };
  });

  // ---------------- Auto: built from the painting's mood ----------------
  S('auto', (A, env) => {
    const mode = (env.state && env.state.mode) || 'atmospheric';
    A.setReverb(mode === 'nocturne' ? 4 : 3, 2.4, 0.7);
    const whoosh = motion(A, { f: 900, g: 0.05 });
    const air = A.bed({ kind: mode === 'nocturne' ? 'brown' : 'pink', type: 'lowpass', f: mode === 'luminous' ? 1200 : 400, g: 0.04, wet: 0.3 });
    A.lfo(air.g.gain, 0.07, 0.015);
    const keys = { nocturne: [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 58]], luminous: [[60, 64, 67, 71], [65, 69, 72, 76], [62, 67, 71, 74]], atmospheric: [[50, 57, 62, 64], [48, 55, 60, 62], [53, 60, 65, 67]] }[mode];
    const chord = every(9, 14), sparkle = every(2, 5), bird = every(3, 7);
    let ci = 0;
    return {
      update(dt) {
        whoosh(env);
        if (chord(dt)) pad(A, keys[ci++ % keys.length], { type: mode === 'nocturne' ? 'triangle' : 'sine', g: 0.02, d: 11, a: 3, lp: 1400 });
        if (sparkle(dt)) A.bell({ f: A.mtof(A.pick(keys[ci % keys.length]) + 24), g: 0.015, d: 3, pan: A.rand(-0.8, 0.8), wet: 0.8 });
        if (mode === 'luminous' && bird(dt)) { const p = A.rand(-1, 1); for (let i = 0; i < 4; i++) A.chirp({ f: A.rand(3000, 4500), f2: A.rand(4500, 6000), d: 0.06, g: 0.018, pan: p, at: i * 0.1 }); }
      },
      click(x) {
        A.burst({ kind: 'pink', type: 'bandpass', f: 400, f2: 3000, q: 0.8, a: 0.05, d: 0.7, g: 0.15, pan: A.panX(x), wet: 0.5 });
        keys[0].forEach((n, i) => A.bell({ f: A.mtof(n + 12), g: 0.025, d: 2.5, pan: A.panX(x), at: i * 0.07 }));
      },
    };
  });
})();
