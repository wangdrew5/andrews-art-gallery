// Shared data layer: talks to the server API when it's there, falls back to the static JSON file.
(function () {
  let hasApi = null;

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
    async artworks() {
      try {
        const list = await request('GET', 'api/artworks');
        hasApi = true;
        return list;
      } catch {
        hasApi = false;
        const res = await fetch('data/artworks.json', { cache: 'no-store' });
        return (await res.json()).filter((a) => !a.archived);
      }
    },
    async session() {
      if (hasApi === false) return { curator: false, api: false };
      try {
        const s = await request('GET', 'api/session');
        return { ...s, api: true };
      } catch { return { curator: false, api: false }; }
    },
    async login(username, password) {
      await request('POST', 'api/login', { username, password });
      return true;
    },
    logout() { return request('POST', 'api/logout', {}); },
    add(art) { return request('POST', 'api/artworks', art); },
    update(id, patch) { return request('PUT', `api/artworks/${encodeURIComponent(id)}`, patch); },
    remove(id) { return request('DELETE', `api/artworks/${encodeURIComponent(id)}`); },
    move(id, dir) { return request('POST', `api/artworks/${encodeURIComponent(id)}/move`, { dir }); },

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
      img.src = src || art.thumb || art.image;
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
