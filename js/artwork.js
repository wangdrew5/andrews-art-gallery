(async function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const all = await Store.artworks(); // includes the archive only when Andrew is signed in
  const art = all.find((a) => a.id === params.get('id'));
  if (!art) { location.replace('index.html'); return; }
  const artworks = all.filter((a) => !a.archived); // prev/next walk the wall, not the archive
  const index = artworks.indexOf(art);
  const session = await Store.session();
  const mobile = () => innerWidth < 760;

  document.title = `${art.title} — Andrew's Art Gallery`;

  // ---------- theme ----------
  const themeName = Store.themeOptions.some(([v]) => v === art.theme) ? art.theme : 'auto';
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  const themeReady = loadScript(`js/themes/${themeName}.js`).catch(() => loadScript('js/themes/auto.js'));

  // ---------- framed painting ----------
  function canvasSize() {
    const a = Store.aspect(art);
    const fwGuess = Store.frameWidthFor(art.frame || 'gilt', 500, 500) * 2 + (art.frame === 'black-mat' ? 80 : 20);
    const maxW = innerWidth * (mobile() ? 0.86 : 0.56) - fwGuess;
    const maxH = innerHeight * (mobile() ? 0.56 : 0.68) - fwGuess;
    let w = maxW, h = w / a;
    if (h > maxH) { h = maxH; w = h * a; }
    return { w: Math.round(w), h: Math.round(h) };
  }
  let size = canvasSize();
  const frame = Store.buildFrame(art, size.w, size.h, art.image, true);
  const frameLight = document.createElement('div'); frameLight.className = 'frame-light';
  frame.appendChild(frameLight);
  const tilt = $('tilt');
  tilt.appendChild(frame);
  const canvasEl = frame.querySelector('.frame__canvas');
  const img = frame.querySelector('img');

  function applySize() {
    size = canvasSize();
    canvasEl.style.width = size.w + 'px'; canvasEl.style.height = size.h + 'px';
    frame.style.setProperty('--fw', Store.frameWidthFor(art.frame || 'gilt', size.w, size.h) + 'px');
  }

  $('title').textContent = art.title;
  $('byline').textContent = [art.artist, art.year].filter(Boolean).join(' · ');

  // start the room quickly; the painting fades in whenever its image arrives
  const loaded = new Promise((resolve) => {
    const done = () => { document.body.classList.add('img-ready'); resolve(); };
    if (img.complete && img.naturalWidth) return done();
    img.onload = done;
    img.onerror = () => { img.onerror = done; img.removeAttribute('crossorigin'); const s0 = Store.src(art.image); img.src = s0 + (s0.includes('?') ? '&' : '?') + 'nocors'; };
  });
  loaded.then(() => { if (!art.width && img.naturalWidth) { art.width = img.naturalWidth; art.height = img.naturalHeight; applySize(); } });
  // the auto scene builds its colours from the painting, so give it longer to arrive
  await Promise.race([loaded, new Promise((r) => setTimeout(r, themeName === 'auto' ? 9000 : document.documentElement.classList.contains('via-portal') ? 350 : 1200))]);
  await themeReady;

  // if a scene failed to load, fall back to the auto scene rather than leaving the room dark
  if (!Scene.themes[themeName] && !Scene.themes.auto) await loadScript('js/themes/auto.js').catch(() => {});
  const def = Scene.themes[themeName] || Scene.themes.auto;
  const ui = def.ui || {};
  const root = document.documentElement.style;
  const vars = { bg: '--bg', fg: '--fg', muted: '--muted', accent: '--accent', panel: '--panel', panelFg: '--panel-fg', font: '--font', bodyFont: '--body-font', captionShadow: '--caption-shadow', titleCase: '--title-case', titleSpacing: '--title-spacing', sheen: '--sheen', bodySize: '--body-size' };
  for (const [k, v] of Object.entries(vars)) if (ui[k] !== undefined) root.setProperty(v, ui[k]);
  document.body.style.background = ui.bg || '';
  document.body.dataset.theme = themeName;

  // ---------- light on the painting ----------
  const amb = ui.ambient ?? 1;
  let lastLight = '';
  function onLight(light, mouse) {
    const fr = frame.getBoundingClientRect();
    const cr = canvasEl.getBoundingClientRect();
    frame.style.setProperty('--lx', ((light.x - fr.left) / fr.width) * 100 + '%');
    frame.style.setProperty('--ly', ((light.y - fr.top) / fr.height) * 100 + '%');
    canvasEl.style.setProperty('--lx', ((light.x - cr.left) / cr.width) * 100 + '%');
    canvasEl.style.setProperty('--ly', ((light.y - cr.top) / cr.height) * 100 + '%');
    const cx = fr.left + fr.width / 2, cy = fr.top + fr.height / 2;
    const sx = Math.max(-46, Math.min(46, (cx - light.x) * 0.05));
    const sy = Math.max(-20, Math.min(54, (cy - light.y) * 0.05 + 16));
    frame.style.setProperty('--sx', sx.toFixed(1) + 'px');
    frame.style.setProperty('--sy', sy.toFixed(1) + 'px');
    const d = Math.hypot(light.x - cx, light.y - cy) / Math.hypot(innerWidth, innerHeight);
    const lum = amb + (1 - amb) * Math.exp(-d * d * 9) * (light.intensity ?? 1);
    canvasEl.style.setProperty('--amb', lum.toFixed(3));
    const c = Scene.U.hex(light.color || '#fff3dc').join(',');
    if (c !== lastLight) { root.setProperty('--light', c); lastLight = c; }
    if (!document.body.classList.contains('notes-open') || !mobile()) {
      tilt.style.transform = `rotateY(${(mouse.nx * 5).toFixed(2)}deg) rotateX(${(-mouse.ny * 3.5).toFixed(2)}deg)`;
    }
  }

  const scene = Scene.run({
    canvas: $('scene'), art, img, theme: Scene.themes[themeName] ? themeName : 'auto',
    getPaintRect: () => { const r = canvasEl.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; },
    onLight,
  });
  // ---------- background on/off (remembered) ----------
  const bgBtn = $('bgToggle');
  const setBg = (on) => {
    Scene.paused = !on;
    document.body.classList.toggle('bg-off', !on);
    bgBtn.textContent = on ? 'Background on' : 'Background off';
    bgBtn.setAttribute('aria-pressed', String(on));
    if (!on) { // even, neutral light on the painting while the room is off
      frame.style.setProperty('--lx', '50%'); frame.style.setProperty('--ly', '20%');
      frame.style.setProperty('--sx', '0px'); frame.style.setProperty('--sy', '18px');
      canvasEl.style.setProperty('--amb', '1'); tilt.style.transform = '';
    }
    try { localStorage.setItem('aag.bg', on ? 'on' : 'off'); } catch {}
  };
  let bgOn = true;
  try { bgOn = localStorage.getItem('aag.bg') !== 'off'; } catch {}
  setBg(bgOn);
  bgBtn.addEventListener('click', (e) => { e.stopPropagation(); bgOn = !bgOn; setBg(bgOn); });

  // the room's soundscape starts on the first click or key press (browser rule)
  Sound.mountButton();
  Sound.start(Scene.themes[themeName] ? themeName : 'auto', scene.env);
  addEventListener('resize', () => { applySize(); });

  requestAnimationFrame(() => {
    document.body.classList.add('ready');
    // step out of the canvas surface into the painting's world
    if (document.documentElement.classList.contains('via-portal')) {
      const veil = $('portalVeil');
      requestAnimationFrame(() => { document.documentElement.classList.add('portal-out'); if (veil) veil.style.opacity = '0'; });
      setTimeout(() => { document.documentElement.classList.remove('via-portal', 'portal-out'); if (veil) veil.remove(); }, 2400);
    }
  });
  setTimeout(() => { tilt.style.transition = 'opacity 1.4s ease, transform .25s ease-out'; }, 1700);

  let seenHint = false;
  try { seenHint = sessionStorage.getItem('aag.hint') === '1'; sessionStorage.setItem('aag.hint', '1'); } catch {}
  if (!seenHint) { setTimeout(() => $('hint').classList.add('show'), 2200); setTimeout(() => $('hint').classList.remove('show'), 9000); }

  // ---------- moving between works ----------
  const go = (url) => { document.body.classList.add('leaving'); setTimeout(() => { location.href = url; }, 520); };
  const n = Math.max(1, artworks.length);
  const prev = artworks[index < 0 ? n - 1 : (index - 1 + n) % n] || art;
  const next = artworks[index < 0 ? 0 : (index + 1) % n] || art;
  $('prev').href = `artwork.html?id=${encodeURIComponent(prev.id)}`;
  $('next').href = `artwork.html?id=${encodeURIComponent(next.id)}`;
  $('count').textContent = index < 0 ? 'In the archive' : `${index + 1} / ${artworks.length}`;
  for (const id of ['prev', 'next', 'back']) $(id).addEventListener('click', (e) => { e.preventDefault(); go(e.currentTarget.href); });
  addEventListener('pageshow', (e) => { if (e.persisted) document.body.classList.remove('leaving'); });

  // ---------- Andrew's notes ----------
  const notes = $('notes'), btn = $('notesBtn');
  function setOpen(open) {
    document.body.classList.toggle('notes-open', open);
    notes.setAttribute('aria-hidden', String(!open));
    btn.setAttribute('aria-expanded', String(open));
    setTimeout(() => scene.resize(), 1000);
  }
  btn.onclick = () => setOpen(true);
  $('notesClose').onclick = () => setOpen(false);

  $('notesTitle').textContent = art.title;
  const meta = [['Artist', art.artist], ['Date', art.year], ['Medium', art.medium], ['Collection', art.collection]].filter(([, v]) => v);
  $('notesMeta').innerHTML = meta.map(() => '<dt></dt><dd></dd>').join('');
  meta.forEach(([k, v], i) => { $('notesMeta').children[i * 2].textContent = k; $('notesMeta').children[i * 2 + 1].textContent = v; });

  function renderNotes() {
    const body = $('notesBody');
    body.innerHTML = '';
    const text = (art.commentary || '').trim();
    btn.classList.toggle('has-notes', !!text);
    $('notesSig').hidden = !text;
    if (!text) {
      const p = document.createElement('p'); p.className = 'notes__empty';
      p.textContent = session.curator ? 'Nothing written yet — use “Write notes” below.' : 'Andrew hasn’t written about this one yet. Check back soon.';
      body.appendChild(p);
      return;
    }
    for (const para of text.split(/\n\s*\n/)) {
      const p = document.createElement('p');
      para.split('\n').forEach((line, i) => { if (i) p.appendChild(document.createElement('br')); p.appendChild(document.createTextNode(line)); });
      body.appendChild(p);
    }
  }
  renderNotes();
  if (art.commentary && !mobile()) setTimeout(() => setOpen(true), 2600);

  if (session.curator) {
    const actions = $('notesActions'), editBtn = $('editNotes'), cancel = $('cancelNotes'), editor = $('notesEditor'), status = $('notesStatus');
    actions.hidden = false;
    editBtn.textContent = art.commentary ? 'Edit notes' : 'Write notes';
    let editing = false;
    const setEditing = (on) => {
      editing = on;
      editor.hidden = !on; $('notesBody').hidden = on; cancel.hidden = !on;
      editBtn.textContent = on ? 'Save' : (art.commentary ? 'Edit notes' : 'Write notes');
      if (on) { editor.value = art.commentary || ''; editor.focus(); }
    };
    cancel.onclick = () => setEditing(false);
    editBtn.onclick = async () => {
      if (!editing) return setEditing(true);
      editBtn.disabled = true; status.textContent = 'Saving…';
      try {
        const saved = await Store.update(art.id, { commentary: editor.value });
        art.commentary = saved.commentary;
        renderNotes(); setEditing(false); status.textContent = Store.mode === 'github' ? 'Saved ✓ — live in a minute or two' : 'Saved ✓';
        setTimeout(() => { status.textContent = ''; }, 4500);
      } catch (e) { status.textContent = e.message; }
      finally { editBtn.disabled = false; }
    };
    editor.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') editBtn.click(); });
  }

  addEventListener('keydown', (e) => {
    if (e.target.closest('textarea, input')) return;
    if (e.key === 'ArrowLeft') go($('prev').href);
    else if (e.key === 'ArrowRight') go($('next').href);
    else if (e.key === 'n' || e.key === 'N') setOpen(!document.body.classList.contains('notes-open'));
    else if (e.key === 'Escape') document.body.classList.contains('notes-open') ? setOpen(false) : go('index.html');
  });
})();
