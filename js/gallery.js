(async function () {
  const hang = document.getElementById('hang');
  const fab = document.getElementById('addArt');
  const signOut = document.getElementById('signOut');
  const archiveEl = document.getElementById('archive');
  let artworks = [], archived = [];
  let session = { curator: false, api: false };

  // ---------- layout ----------
  function sizeFor(art) {
    const vw = Math.min(window.innerWidth, 1600);
    const mobile = window.innerWidth < 700;
    const side = mobile ? vw * 0.72 : Math.max(250, vw * 0.25);
    const area = side * side * (mobile ? 1 : 1.15);
    const a = Store.aspect(art);
    let w = Math.sqrt(area * a), h = w / a;
    const maxW = window.innerWidth * (mobile ? 0.8 : 0.5), maxH = window.innerHeight * 0.62;
    const s = Math.min(1, maxW / w, maxH / h);
    return { w: Math.round(w * s), h: Math.round(h * s) };
  }

  function render() {
    hang.innerHTML = '';
    if (!artworks.length) {
      hang.innerHTML = '<p class="empty">The wall is bare for now.</p>';
      return;
    }
    artworks.forEach((art, i) => {
      const { w, h } = sizeFor(art);
      const piece = document.createElement('article');
      piece.className = 'piece';
      piece.style.transitionDelay = `${(i % 3) * 120}ms`;

      const glow = document.createElement('div'); glow.className = 'piece__glow';
      const link = document.createElement('a');
      link.className = 'piece__link';
      link.href = `artwork.html?id=${encodeURIComponent(art.id)}`;
      link.setAttribute('aria-label', `View ${art.title}${art.artist ? ' by ' + art.artist : ''}`);
      const frame = Store.buildFrame(art, w, h);
      const lamp = document.createElement('div');
      lamp.className = 'lamp';
      lamp.innerHTML = '<div class="lamp__bar"></div><div class="lamp__arm"></div><div class="lamp__arm"></div>';
      frame.appendChild(lamp);
      link.appendChild(frame);
      link.addEventListener('click', (e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); enter(art, frame); } });

      const hint = document.createElement('span'); hint.className = 'piece__hint'; hint.textContent = 'Step inside';

      const placard = document.createElement('div');
      placard.className = 'placard';
      placard.innerHTML = `
        <div class="placard__artist"></div>
        <div class="placard__title"></div>
        <div class="placard__meta"></div>
        ${art.commentary ? '<span class="placard__note">Andrew’s notes inside ✎</span>' : ''}`;
      placard.querySelector('.placard__artist').textContent = art.artist || 'Unknown artist';
      placard.querySelector('.placard__title').textContent = art.title;
      placard.querySelector('.placard__meta').textContent = [art.year, art.medium].filter(Boolean).join(' · ');

      piece.append(glow, link, hint, placard);
      if (session.curator) piece.appendChild(tools(art, i));
      hang.appendChild(piece);
      io.observe(piece);

      // fix up unknown aspect ratios once the image arrives
      if (!art.width || !art.height) {
        frame.querySelector('img').addEventListener('load', (e) => {
          art.width = e.target.naturalWidth; art.height = e.target.naturalHeight;
          const s = sizeFor(art); const c = frame.querySelector('.frame__canvas');
          c.style.width = s.w + 'px'; c.style.height = s.h + 'px';
        }, { once: true });
      }
    });
  }

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { threshold: 0.18, rootMargin: '0px 0px -5% 0px' });

  let resizeT;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { render(); document.querySelectorAll('.piece').forEach((p) => p.classList.add('is-in')); }, 200); });

  // ---------- each painting's overall colour, for fading through it ----------
  // sampled once per browser from a CORS copy of the thumbnail, then remembered
  const TONE_KEY = 'aag.tones';
  let tones = {};
  try { tones = JSON.parse(localStorage.getItem(TONE_KEY) || '{}'); } catch {}
  function sampleTone(art) {
    if (tones[art.id]) return;
    const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async';
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = 12; c.height = 12;
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, 12, 12);
        const d = x.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        const n = d.length / 4;
        tones[art.id] = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
        localStorage.setItem(TONE_KEY, JSON.stringify(tones));
      } catch {}
    };
    im.src = Store.src(art.thumb || art.image);
  }
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  setTimeout(() => idle(() => artworks.forEach(sampleTone)), 2500);

  // ---------- walking into a painting ----------
  // The camera moves forward: the wall rushes past, the frame slides off the edges of the
  // screen, and the canvas surface fills your view. The room then opens from inside it.
  let entering = false;
  function enter(art, frame) {
    if (entering) return; entering = true;
    const layer = document.getElementById('transition');
    const r = frame.getBoundingClientRect();
    const canvas = frame.querySelector('.frame__canvas');
    const cr = canvas.getBoundingClientRect();
    const imgEl = frame.querySelector('img');
    const ghost = frame.cloneNode(true);
    ghost.classList.add('ghost');
    ghost.querySelector('.lamp')?.remove();
    // grow about the centre of the canvas until it more than covers the screen
    const ccx = cr.left + cr.width / 2, ccy = cr.top + cr.height / 2;
    const s = Math.max(innerWidth / cr.width, innerHeight / cr.height) * 1.25;
    Object.assign(ghost.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0,
      transformOrigin: `${ccx - r.left}px ${ccy - r.top}px` });
    const tone = tones[art.id] || '#cfc6b8';
    const veil = document.createElement('div'); veil.className = 'veil'; veil.style.background = tone;
    layer.innerHTML = '';
    layer.append(ghost, veil);
    frame.style.visibility = 'hidden';
    // the rest of the wall comes toward you too, a little slower (parallax), and blurs past
    const movers = [document.querySelector('.hero'), hang, document.querySelector('.floor')].filter(Boolean);
    movers.forEach((el) => {
      const er = el.getBoundingClientRect();
      el.style.transformOrigin = `${ccx - er.left}px ${ccy - er.top}px`;
    });
    document.body.classList.add('entering');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      layer.classList.add('go');
      ghost.style.transform = `translate(${innerWidth / 2 - ccx}px, ${innerHeight / 2 - ccy}px) scale(${s})`;
      movers.forEach((el) => { el.style.transform = `translate(${innerWidth / 2 - ccx}px, ${innerHeight / 2 - ccy}px) scale(${Math.min(6, s * 0.55)})`; });
    }));
    try {
      sessionStorage.setItem('aag.portal', JSON.stringify({ id: art.id, tone, src: (imgEl && (imgEl.currentSrc || imgEl.src)) || '' }));
    } catch {}
    setTimeout(() => { location.href = `artwork.html?id=${encodeURIComponent(art.id)}`; }, 1250);
  }
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    const l = document.getElementById('transition'); l.classList.remove('go'); l.innerHTML = '';
    entering = false; document.body.classList.remove('entering');
    document.querySelectorAll('.hero, .hang, .floor').forEach((el) => { el.style.transform = ''; });
    document.querySelectorAll('.frame').forEach((f) => { f.style.visibility = ''; });
  });

  // ---------- curator ----------
  function tools(art, i) {
    const t = document.createElement('div');
    t.className = 'tools';
    const mk = (label, title, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title; b.onclick = fn; t.appendChild(b); };
    if (i > 0) mk('←', 'Move earlier', async () => { await Store.move(art.id, -1); liveNote(); reload(); });
    if (i < artworks.length - 1) mk('→', 'Move later', async () => { await Store.move(art.id, 1); liveNote(); reload(); });
    mk('Edit', 'Edit details', () => openArtDialog(art));
    mk('Archive', 'Take it off the wall (you can hang it back up later)', () => archive(art, true));
    return t;
  }

  async function archive(art, on) {
    try { await Store.update(art.id, { archived: on }); liveNote(); } catch (e) { alert(e.message); }
    await reload();
  }

  // ---------- the archive: works taken off the wall, only visible to Andrew ----------
  function renderArchive() {
    archiveEl.hidden = !session.curator;
    if (!session.curator) { archiveEl.innerHTML = ''; return; }
    archiveEl.innerHTML = `
      <header class="archive__head">
        <p class="archive__eyebrow">Only you can see this</p>
        <h2 class="archive__title">The Archive</h2>
        <p class="archive__lede"></p>
      </header>
      <div class="archive__racks"></div>`;
    archiveEl.querySelector('.archive__lede').textContent = archived.length
      ? (archived.length === 1 ? '1 work in storage. Hang it back up whenever you like.' : `${archived.length} works in storage. Hang any of them back up whenever you like.`)
      : 'Nothing in storage. Works you take off the wall will wait here.';
    const racks = archiveEl.querySelector('.archive__racks');
    for (const art of archived) {
      const a = Store.aspect(art), h = 170, w = Math.round(Math.min(260, h * a));
      const item = document.createElement('article');
      item.className = 'stored';
      const frame = Store.buildFrame(art, w, Math.round(w / a));
      const label = document.createElement('div');
      label.className = 'stored__label';
      label.innerHTML = '<div class="placard__artist"></div><div class="placard__title"></div>';
      label.querySelector('.placard__artist').textContent = art.artist || 'Unknown artist';
      label.querySelector('.placard__title').textContent = art.title;
      const actions = document.createElement('div');
      actions.className = 'stored__actions';
      const mk = (text, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = fn; actions.appendChild(b); };
      mk('Hang it back up', 'btn', () => archive(art, false));
      mk('Edit', 'btn btn--ghost', () => openArtDialog(art));
      mk('Delete forever', 'btn btn--ghost btn--danger', async () => {
        if (!confirm(`Delete “${art.title}” forever? It can’t be brought back from here.`)) return;
        try { await Store.remove(art.id); liveNote(); } catch (e) { alert(e.message); } await reload();
      });
      item.append(frame, label, actions);
      racks.appendChild(item);
    }
  }

  const dlg = document.getElementById('artDialog');
  const form = document.getElementById('artForm');
  const fileInput = document.getElementById('fileInput');
  const preview = document.getElementById('preview');
  const drop = document.getElementById('drop');
  const formError = document.getElementById('formError');
  let editing = null, pendingData = null;

  form.theme.innerHTML = Store.themeOptions.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  form.frame.innerHTML = Store.frameOptions.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');

  function openArtDialog(art) {
    editing = art || null; pendingData = null; formError.textContent = '';
    form.reset();
    document.getElementById('dialogTitle').textContent = art ? 'Edit this work' : 'Hang a new work';
    document.getElementById('saveArt').textContent = art ? 'Save' : 'Hang it';
    document.getElementById('deleteArt').hidden = !art || !!art.archived;
    if (art) {
      for (const k of ['title', 'artist', 'year', 'medium', 'collection', 'theme', 'frame', 'commentary']) form[k].value = art[k] || '';
      form.image.value = art.image.startsWith('uploads/') ? '' : art.image;
      showPreview(art.thumb || art.image);
    } else {
      form.theme.value = 'auto'; form.frame.value = 'gilt';
      preview.hidden = true; document.getElementById('dropHint').hidden = false;
    }
    dlg.showModal();
  }
  function showPreview(src) { preview.src = src; preview.hidden = false; document.getElementById('dropHint').hidden = true; }

  async function takeFile(file) {
    if (!file || !file.type.startsWith('image/')) { formError.textContent = 'That doesn’t look like an image.'; return; }
    pendingData = await Store.readFileAsDataUrl(file);
    showPreview(pendingData);
    if (!form.title.value) form.title.value = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
  }
  fileInput.addEventListener('change', () => takeFile(fileInput.files[0]));
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('is-over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); takeFile(e.dataTransfer.files[0]); });
  form.image.addEventListener('change', () => { if (form.image.value) { pendingData = null; showPreview(form.image.value); } });

  document.getElementById('cancelArt').onclick = () => dlg.close();
  document.getElementById('deleteArt').onclick = async () => {
    if (!editing) return;
    dlg.close(); await archive(editing, true);
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const save = document.getElementById('saveArt');
    const data = Object.fromEntries(new FormData(form).entries());
    if (!pendingData && !data.image && !editing) { formError.textContent = 'Add an image file or an image URL.'; return; }
    save.disabled = true; formError.textContent = '';
    try {
      const src = pendingData || data.image || (editing && editing.image);
      const size = await Store.imageSize(src);
      if (size.width) { data.width = size.width; data.height = size.height; }
      if (pendingData) data.imageData = pendingData;
      if (!data.image) delete data.image; else if (!pendingData) data.thumb = data.image;
      if (editing) await Store.update(editing.id, data); else await Store.add(data);
      liveNote();
      dlg.close(); await reload();
      if (!editing) hang.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) { formError.textContent = err.message; }
    finally { save.disabled = false; }
  });

  function liveNote() {
    if (Store.mode !== 'github') return;
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = 'Saved to GitHub ✓ The public site updates in a minute or two.';
    t.classList.add('show'); clearTimeout(liveNote.t); liveNote.t = setTimeout(() => t.classList.remove('show'), 4200);
  }

  // ---------- the hidden way in: click Andrew's signature in the footer ----------
  const loginDlg = document.getElementById('loginDialog');
  const loginForm = document.getElementById('loginForm');
  const loginError = document.getElementById('loginError');
  document.getElementById('secretSignIn').addEventListener('click', () => {
    if (session.curator) return;
    loginForm.reset(); loginError.textContent = '';
    // on the live site there's no server, so sign in with a GitHub key instead of a password
    const useKey = !session.api;
    document.getElementById('pwFields').hidden = useKey;
    document.getElementById('keyFields').hidden = !useKey;
    loginForm.username.required = loginForm.password.required = !useKey;
    loginForm.ghkey.required = useKey;
    loginDlg.showModal();
  });
  document.getElementById('cancelLogin').onclick = () => loginDlg.close();
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('loginBtn');
    btn.disabled = true; loginError.textContent = '';
    try {
      if (session.api) await Store.login(loginForm.username.value, loginForm.password.value);
      else { btn.textContent = 'Checking…'; await Store.loginGithub(loginForm.ghkey.value); }
      loginDlg.close();
      await reload();
    } catch (err) { loginError.textContent = err.message; (session.api ? loginForm.password : loginForm.ghkey).select(); }
    finally { btn.disabled = false; btn.textContent = 'Sign in'; }
  });
  signOut.onclick = async () => { await Store.logout(); await reload(); };
  fab.onclick = () => openArtDialog(null);

  async function reload() {
    const all = await Store.artworks();
    artworks = all.filter((a) => !a.archived);
    archived = all.filter((a) => a.archived);
    session = await Store.session();
    fab.hidden = !session.curator;
    signOut.hidden = !session.curator;
    render();
    renderArchive();
  }
  await reload();
})();
