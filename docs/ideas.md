# Ideas backlog

Concepts and features we want eventually but aren't building first. The first build is the
**Marginalia** theme (diary / scrapbook). Everything here comes later: as extra themes a visitor
can pick or that get randomized, or as separate versions of the site.

## Guiding principle: one data file, many skins

Content (lyrics, songs, stickers) lives in JSON. A theme is a stylesheet plus a renderer that
reads the same data. Forks edit the JSON and pick a theme in config. A hidden theme switcher
("change the channel") can double as an easter egg.

## Future themes

### Broadcast: CRT / late-'90s TV

- Scanlines, phosphor glow, slight screen curvature, chromatic aberration, VHS timestamp overlay.
- Each lyric is a "station"; scrolling feels like turning a dial, with static between excerpts.
- Clicking opens a teletext-style info page (song, artist, links). Translations appear as a
  subtitle bar.
- Teletext-style page numbers (`P.214`) as shareable per-lyric channels.
- Leans into the site name.

### Shortwave: literal radio dial

- The page is a frequency band, or a draggable analog dial.
- Lyrics fade in as you tune near their frequency and dissolve into noise as you drift away.
- Song metadata reads like station IDs; numbers-station mood.
- Most experimental and least browsable. Could also live inside Broadcast as an alternate way to
  browse.

### Cut-up zine: photocopied collage

- Xerox grain, halftone album covers, ransom-note lettering, highlighter marks, safety pins.
- Lyrics typeset in mixed cut-out letters. Loud, punk, sticker-heavy.

### Desktop: an invented retro OS

- Lyrics as draggable windows and sticky notes; albums as desktop icons.
- Opening a lyric shows a "file properties" window with the song info.
- Design an original fictional OS rather than imitating Windows or classic Mac OS.

### Constellation: infinite canvas

- Dark sky to pan and zoom; lyrics are stars.
- Faint lines connect lyrics sharing an artist, mood or tag.
- Clicking a star zooms in and opens its card.

## Future features

### Interaction

- Draggable stickers, with positions saved per visitor in `localStorage`.
- "Shuffle the wall" and "random lyric" buttons.
- Filters by artist, language, mood or tag.
- Embedded Spotify / YouTube player loaded only on click (no third-party iframes until asked).
- Export a lyric as a shareable image card, generated with canvas in the browser.
- Theme picker, or a random theme on each visit.

### Sound (opt-in only, never autoplay)

- Ambient paper rustle (Marginalia), static and tuning noise (Broadcast / Shortwave).

### Widgets and easter eggs

- "Now playing" widget.
- Retro visitor counter (fake or real).
- Web-ring style footer linking forks of the site to each other.
- Hidden tracks unlocked by a key sequence.
- Seasonal decorations.
- Time-of-day lighting (e.g. Marginalia: daylight vs desk lamp at night).
- Cursor trails.

### Guestbook

- Visitors leave short notes. Needs a backend or a third-party service, so it breaks the
  "fully frontend" rule. Decide on hosting when we get to it.
