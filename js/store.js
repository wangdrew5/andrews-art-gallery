// Shared data layer. Three modes:
//   server  - running `node server.js`: talks to the local API (username + password sign-in)
//   github  - the live GitHub Pages site, signed in with a GitHub key: edits are saved straight
//             into the repo through GitHub's API, and Pages republishes in a minute or two
//   static  - the live site for visitors: read-only, archived works hidden
(function () {
  let mode = null;

  // which repo the live site lives in (worked out from the address on github.io)
  const GH = { owner: 'wangdrew5', repo: 'andrews-art-gallery', branch: 'main', file: 'data/artworks.json' };
  const m = /^([^.]+)\.github\.io$/.exec(location.hostname);
  if (m) { GH.owner = m[1]; GH.repo = location.pathname.split('/').filter(Boolean)[0] || GH.repo; }
  const TOKEN_KEY = 'aag.ghKey';
  const ghKey = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
  const setKey = (k) => { try { k ? localStorage.setItem(TOKEN_KEY, k) : localStorage.removeItem(TOKEN_KEY); } catch {} };

  async function request(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  // ---------- GitHub mode ----------
  async function gh(method, path, body) {
    const res = await fetch(`https://api.github.com/repos/${GH.owner}/${GH.repo}${path}`, {
      method, cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${ghKey()}`, 'X-GitHub-Api-Version': '2022-11-28' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = new Error(res.status === 401 ? 'That GitHub key isn’t valid, or it has expired.'
        : res.status === 403 || res.status === 404 ? 'That key can’t edit this gallery. Check it has “Contents: Read and write” access to andrews-art-gallery.'
        : data.message || `GitHub error ${res.status}`);
      e.status = res.status; throw e;
    }
    return data;
  }
  const b64enc = (str) => btoa(unescape(encodeURIComponent(str)));
  const b64dec = (str) => decodeURIComponent(escape(atob(str.replace(/\n/g, ''))));
  async function ghRead() {
    const d = await gh('GET', `/contents/${GH.file}?ref=${GH.branch}&t=${Date.now()}`);
    return { list: JSON.parse(b64dec(d.content)), sha: d.sha };
  }
  // read, change, write back; retries once if someone else saved in between
  async function ghEdit(change, message) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const { list, sha } = await ghRead();
      const result = await change(list);
      try {
        await gh('PUT', `/contents/${GH.file}`, { message, content: b64enc(JSON.stringify(list, null, 2) + '\n'), sha, branch: GH.branch });
        return result;
      } catch (e) { if (e.status !== 409 || attempt) throw e; }
    }
  }
  const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' };
  async function ghUpload(dataUrl, base) {
    const mm = /^data:(image\/[a-z+]+);base64,(.+)$/s.exec(dataUrl || '');
    if (!mm || !EXT[mm[1]]) throw new Error('Unsupported image type — use PNG, JPG, WEBP, GIF or AVIF');
    const name = `${base}-${Date.now().toString(36)}${EXT[mm[1]]}`;
    await gh('PUT', `/contents/uploads/${name}`, { message: `Upload ${name}`, content: mm[2], branch: GH.branch });
    return `uploads/${name}`;
  }
  const FIELDS = ['title', 'artist', 'year', 'medium', 'collection', 'theme', 'frame', 'commentary', 'image', 'thumb', 'width', 'height', 'archived'];
  const pick = (src) => { const o = {}; for (const k of FIELDS) if (src[k] !== undefined) o[k] = src[k]; if (o.archived !== undefined) o.archived = o.archived === true; return o; };
  const slugify = (t) => String(t || 'artwork').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'artwork';

  const github = {
    async add(body) {
      if (!body.title) throw new Error('A title is required');
      return ghEdit(async (list) => {
        let slug = slugify(`${body.artist || ''} ${body.title}`);
        while (list.some((a) => a.id === slug)) slug += '-' + Math.random().toString(36).slice(2, 5);
        const art = { id: slug, theme: 'auto', frame: 'gilt', commentary: '', ...pick(body) };
        if (body.imageData) art.image = await ghUpload(body.imageData, slug);
        if (!art.image) throw new Error('An image file or image URL is required');
        if (!art.thumb || body.imageData) art.thumb = art.image;
        list.push(art);
        return art;
      }, `Hang “${body.title}”`);
    },
    update(id, body) {
      return ghEdit(async (list) => {
        const i = list.findIndex((a) => a.id === id);
        if (i < 0) throw new Error('No artwork with that id');
        const patch = pick(body);
        if (body.imageData) { patch.image = await ghUpload(body.imageData, id); patch.thumb = patch.image; }
        list[i] = { ...list[i], ...patch };
        return list[i];
      }, body.archived === true ? `Archive ${id}` : body.archived === false ? `Hang ${id} back up` : body.commentary !== undefined && Object.keys(body).length === 1 ? `Notes on ${id}` : `Edit ${id}`);
    },
    remove(id) {
      return ghEdit((list) => {
        const i = list.findIndex((a) => a.id === id);
        if (i < 0) throw new Error('No artwork with that id');
        if (!list[i].archived) throw new Error('Move it to the archive first');
        list.splice(i, 1);
        return { ok: true };
      }, `Delete ${id}`);
    },
    move(id, dir) {
      return ghEdit((list) => {
        const i = list.findIndex((a) => a.id === id);
        const d = dir > 0 ? 1 : -1;
        let to = i + d;
        while (to >= 0 && to < list.length && !!list[to].archived !== !!list[i].archived) to += d;
        to = Math.max(0, Math.min(list.length - 1, to));
        const [item] = list.splice(i, 1); list.splice(to, 0, item);
        return { ok: true };
      }, `Rearrange the wall`);
    },
  };

  const Store = {
    themeOptions: [
      ['auto', 'Auto — built from the painting’s own colors'],
      ['destijl', 'De Stijl — pastel geometric grid'],
      ['baroque', 'Baroque — candlelit chiaroscuro'],
      ['starry', 'Starry — swirling night sky'],
      ['ukiyoe', 'Ukiyo-e — woodblock waves'],
      ['gilded', 'Gilded — gold-leaf mosaic'],
      ['impressionist', 'Impressionist — lily pond'],
      ['sublime', 'Sublime — mountains in fog'],
      ['florence', 'Florence — stone loggia over the city, sun sets with the cursor'],
      ['arles', 'Arles at night — gas-lit café street, cobbles lit by your lantern'],
      ['breeze', 'Breeze — windy summer hilltop, grass and clouds blown by the cursor'],
      ['downtown', 'Downtown — 1983 plywood wall of paint-stick scrawl; the cursor draws, fast moves smear'],
      ['samarkand', 'Samarkand — citadel wall in gunsmoke; the cursor parts the smoke, click for a volley'],
      ['desert', 'Desert — Giza at sunset, sun tracks the cursor, sand and dust devils'],
    ],
    frameOptions: [
      ['gilt', 'Ornate gilt'],
      ['gilt-light', 'Champagne gilt'],
      ['gold-flat', 'Flat incised gold'],
      ['walnut', 'Walnut with gold slip'],
      ['black-mat', 'Thin black with paper mat'],
      ['white-float', 'White float'],
      ['none', 'No frame'],
    ],
    get mode() { return mode; },
    async artworks() {
      try {
        const list = await request('GET', 'api/artworks');
        mode = 'server';
        return list;
      } catch {}
      if (ghKey()) {
        try { const { list } = await ghRead(); mode = 'github'; return list; }
        catch (e) { if (e.status === 401) setKey(''); }
      }
      mode = 'static';
      const res = await fetch('data/artworks.json', { cache: 'no-store' });
      return (await res.json()).filter((a) => !a.archived);
    },
    async session() {
      if (mode === 'github') return { curator: true, api: false, github: true };
      if (mode === 'static') return { curator: false, api: false, github: true };
      try {
        const s = await request('GET', 'api/session');
        return { ...s, api: true };
      } catch { return { curator: false, api: false, github: true }; }
    },
    async login(username, password) {
      await request('POST', 'api/login', { username, password });
      return true;
    },
    // live site: sign in with a GitHub key that can write to the repo
    async loginGithub(key) {
      setKey(key.trim());
      try {
        const repo = await gh('GET', '');
        if (!repo.permissions || !repo.permissions.push) throw new Error('That key can only read this gallery. Give it “Contents: Read and write”.');
        return true;
      } catch (e) { setKey(''); throw e; }
    },
    async logout() {
      if (mode === 'github') { setKey(''); mode = 'static'; return; }
      return request('POST', 'api/logout', {});
    },
    add(art) { return mode === 'github' ? github.add(art) : request('POST', 'api/artworks', art); },
    update(id, patch) { return mode === 'github' ? github.update(id, patch) : request('PUT', `api/artworks/${encodeURIComponent(id)}`, patch); },
    remove(id) { return mode === 'github' ? github.remove(id) : request('DELETE', `api/artworks/${encodeURIComponent(id)}`); },
    move(id, dir) { return mode === 'github' ? github.move(id, dir) : request('POST', `api/artworks/${encodeURIComponent(id)}/move`, { dir }); },
    // just-uploaded images aren't on the live site until Pages republishes; show them from GitHub meanwhile
    src(path) {
      if (mode === 'github' && path && path.startsWith('uploads/')) return `https://raw.githubusercontent.com/${GH.owner}/${GH.repo}/${GH.branch}/${path}`;
      return path;
    },
    keyHelpUrl: 'https://github.com/settings/personal-access-tokens/new',

    // Builds the framed picture. width/height are the canvas (image) size in CSS px.
    frameWidthFor(frame, w, h) {
      const k = { gilt: .085, 'gilt-light': .07, 'gold-flat': .065, walnut: .06, 'black-mat': .028, 'white-float': .024, none: 0 }[frame] ?? .07;
      return Math.round(Math.max(frame === 'none' ? 0 : 7, Math.min(46, Math.min(w, h) * k)));
    },
    buildFrame(art, w, h, src, crossOrigin) {
      const frame = document.createElement('div');
      const style = art.frame || 'gilt';
      frame.className = `frame frame--${style}`;
      frame.style.setProperty('--fw', Store.frameWidthFor(style, w, h) + 'px');
      frame.innerHTML = '<div class="frame__mat"><div class="frame__canvas"><img alt="" decoding="async"></div></div>';
      const canvas = frame.querySelector('.frame__canvas');
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      const img = frame.querySelector('img');
      img.alt = `${art.title}${art.artist ? ' by ' + art.artist : ''}`;
      if (crossOrigin) img.crossOrigin = 'anonymous';
      img.src = Store.src(src || art.thumb || art.image);
      return frame;
    },
    aspect(art) { return art.width && art.height ? art.width / art.height : 1; },

    readFileAsDataUrl(file) {
      return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(new Error('Could not read that file'));
        r.readAsDataURL(file);
      });
    },
    imageSize(src) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => resolve({ width: 0, height: 0 });
        img.src = src;
      });
    },
  };

  window.Store = Store;
})();
