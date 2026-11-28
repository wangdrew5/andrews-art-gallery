# Andrew's Art Gallery

An online gallery of famous paintings, hung on one long white wall. Click a work to step inside it: the painting sits in the centre of a hand-drawn, animated room built around it. The room reacts to the mouse, has its own lighting, and includes Andrew's notes on the piece.

## Run it

```bash
node server.js
```

Then open http://localhost:4321. It needs no installs, only Node 18 or newer.

### Signing in (the hidden door)

Scroll to the bottom of the gallery and click **Andrew** in the “— curated by Andrew” signature. Nothing on the page shows it's clickable. Sign in with the username `andrew` and your password.

Once signed in:
- **+ Hang a new work** (bottom right): drop in an image file or paste an image URL, fill in the details, and pick a viewing-room scene and a frame.
- Hover a painting on the wall to **edit** it, **move** it left or right, or take it down.
- Inside a painting, open **Andrew's notes** and click **Write notes**. Press ⌘/Ctrl + Enter to save. Leave a blank line between paragraphs.
- **Sign out** appears at the bottom of the gallery.

The password is kept only as a salted hash in `.admin.json`. That file is git-ignored, so it never goes to GitHub, and the server refuses to serve it. To set or change the password:

```bash
node server.js set-password 'your new password'
```

On a fresh copy (or a host where you can't keep that file), either run that command there or start the server with `ADMIN_PASSWORD=... node server.js`. With no password set, sign-in simply stays closed. Sign-ins last 30 days, but restarting the server signs everyone out. Five wrong tries lock sign-in for a minute.

Everything is saved to `data/artworks.json`, and uploaded images go in `uploads/`.

## Signing in on the live site (GitHub Pages)

The live site has no server, so the hidden **Andrew** link asks for a **GitHub key** instead of a password. Your edits (new works, notes, archiving) are saved straight into this repo, and the public site updates a minute or two later.

One-time setup: create a fine-grained token at https://github.com/settings/personal-access-tokens/new with **Repository access → only `andrews-art-gallery`** and **Permissions → Contents: Read and write**. Paste it into the sign-in box; that browser remembers it until you sign out. Anyone without a key only ever sees the read-only gallery.

## Putting it online

Host it anywhere that runs Node (Render, Railway, Fly.io, a VPS) with `node server.js`, and serve it over HTTPS. Visitors see a read-only gallery.
The site also works on static hosts (GitHub Pages, Netlify) in read-only mode, using whatever is in `data/artworks.json`.

## The rooms

| Scene | Built for | What it does |
|---|---|---|
| `destijl` | Mondrian | Pastel grid that bulges toward the cursor; cells flush to primary colours and fade back; window light; floating blocks cast shadows. Click a cell to split it. |
| `baroque` | Régnier | Candlelit chamber with damask walls, velvet drapes and a window shaft full of dust. The cursor carries a candle that lights the room and the painting. Click for embers. |
| `starry` | Van Gogh | The sky is painted live in swirling brushstrokes. The cursor stirs a vortex and makes stars flare. Click for a shooting star. |
| `ukiyoe` | Hokusai | Woodblock waves on washi paper. The sea swells under the cursor, and moving fast throws spray. Click for a burst. |
| `gilded` | Klimt | Gold-leaf tiles with real specular highlights, robes, spirals, a flower meadow and tumbling gold flakes. |
| `impressionist` | Monet | A shimmering lily pond with drifting pads, cursor ripples, willow fronds and a dragonfly. Click to drop a pebble. |
| `sublime` | Friedrich | Mountains in parallax. Fog parts around the cursor, and the sun follows with god-rays. Click for a gust. |
| `florence` | Pontormo, *Portrait of a Halberdier* | A stone loggia (open arcade) overlooking Florence during the 1529 siege: Duomo, campanile, Palazzo Vecchio, walls and Tuscan hills. The cursor is the sun, and lowering it turns noon to dusk, lights torches and windows, and stretches the column shadows. Banners fly in your wind, and swallows scatter from the cursor. Click to fire a cannon. |
| `arles` | Van Gogh, *Café Terrace at Night* | A gas-lit Arles street receding into the painting, with flower-like stars and a yellow café awning. Every cobble is lit by the swinging café lamp and by your lantern cursor. Moths circle the light and night walkers pass. Click a window to switch its light on or off. |
| `breeze` | Monet, *Woman with a Parasol* | A windy summer hilltop with racing clouds whose shadows roll over the meadow. Thousands of grass blades and wildflowers lean in gusts that sweep across the hill. The cursor is the wind, blowing seeds and petals, and a silk veil sometimes lifts away. Click for a big gust. |
| `desert` | Gérôme, *Bonaparte Before the Sphinx* | Giza at sunset between sandstone pillars carved with hieroglyphs, under a winged sun disk. The low sun tracks the cursor along the horizon, swinging the light and shadow on the pyramids, dunes and carvings. Heat haze, streaming sand, palms along the Nile, a camel caravan and the first stars. Move fast or click for a dust devil. |
| `samarkand` | Vereshchagin, *Mortally Wounded* | The citadel wall at Samarkand, 1868: a sun-baked crenellated mud-brick wall receding into gunsmoke and dust, with a turquoise dome and minaret ghosting through the haze. The cursor parts the smoke and nudges the sun, swinging the shadows. Defenders fire from the crenels; click for a volley. |
| `downtown` | Basquiat, *Untitled* (1983) | A Lower East Side wall in 1983: plywood panels blocked in with flat colour and covered in paint-stick crowns, ©s, arrows, window grids and words. The cursor is a paint stick: linger and new marks draw themselves, move fast to drag a navy overpaint smear. A bare bulb swings toward you. Click to cross out the nearest word and crown the spot. |
| `auto` | anything new | Analyses the painting (colours, brightness, warmth, which way its brushwork runs) and repaints the whole wall as a living, brush-stroked extension of it. Lighting follows its mood: a spotlit night room for dark works, dappled sun and drifting petals for bright ones, mist and god-rays in between. Click to burst paint. |

Each scene is one file in `js/themes/`. To make a new one, copy a file, change the name in `Scene.register('name', …)`, and add it to `themeOptions` in `js/store.js`.

## Sound

Every viewing room has its own soundscape; the gallery wall itself stays silent. All of it is synthesised live in the browser (`js/sound.js` for the engine, `js/soundscapes.js` for the music and effects), so there are no audio files. Browsers only allow sound after a click or key press, so it starts on your first click. The speaker button in the bottom-left corner mutes and unmutes it, and the choice is remembered.

Seed images are public-domain works served from Wikimedia Commons.
