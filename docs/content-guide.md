# Content guide

Everything on the wall comes from one file: `public/content/content.json`. This guide covers
every field in it, how each lyric's look is chosen, and what the common error messages mean.
To set up your own copy of the site first, see [Make your own](../README.md#make-your-own) in
the README.

You can also make every change below without touching the file: the
[content editor](../README.md#the-content-editor) at your site's `editor/` page fills in the
fields for you and checks them as you go.

## The file at a glance

```json
{
  "$schema": "../../src/data/content.schema.json",
  "site": {
    "title": "my wall",
    "description": "Songs I can't stop quoting.",
    "repository": "https://github.com/you/my-wall",
    "url": "https://you.github.io/my-wall/"
  },
  "songs": [
    {
      "title": "La tarde",
      "artist": "Los Ejemplos",
      "album": "Placeholders",
      "year": 1998,
      "cover": "covers/la-tarde.jpg",
      "links": {
        "spotify": "https://open.spotify.com/track/...",
        "youtube": "https://www.youtube.com/watch?v=..."
      },
      "lyrics": [
        {
          "text": "Quedate un rato más,\nque la tarde todavía\nno aprendió a irse.",
          "lang": "es",
          "translation": "Stay a little longer,\nthe afternoon still\nhasn't learned to leave."
        }
      ]
    }
  ],
  "stickers": [{ "src": "stickers/star.png", "alt": "" }],
  "photos": [
    {
      "src": "photos/rosario.jpg",
      "alt": "A crowd in front of an outdoor stage at dusk",
      "caption": "Rosario, 2019",
      "shape": "landscape"
    }
  ]
}
```

Only `site.title`, `songs`, and each song's `title`, `artist` and `lyrics` (each with a `text`)
are required. Everything else is optional.

Keep the `$schema` line. Editors that understand JSON Schema, such as VS Code, use it to
autocomplete field names and underline mistakes while you type.

## `site`: settings for the whole page

| Field                 | Required | What it does                                                                                                                                                                                                                       |
| --------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`               | yes      | The site's name, on the tape at the top of the page and in the browser tab.                                                                                                                                                        |
| `description`         | no       | A sentence or two about the site. Shown on the "About this wall" card, in search results and in link previews. Has a generic default.                                                                                              |
| `translationLanguage` | no       | The language your translations are written in, as a language code (see [Languages](#languages)). Defaults to `"en"`.                                                                                                               |
| `repository`          | no       | Where people can copy the site, linked as "Make your own" in the footer. Defaults to the original fixedfrequencies repository. Must start with `https://`.                                                                         |
| `url`                 | no       | The address the site is published at, such as `"https://you.github.io/my-wall/"`. When it's set, shared links show `public/social-preview.jpg` as their picture, so replace that file too. Must start with `https://`.             |
| `shuffle`             | no       | `true` puts the songs, stickers and photos in a new order every time the wall opens. A song's excerpts stay together, and each scrap keeps its look. Shared links to a scrap still work.                                           |
| `dropIn`              | no       | `true` drops each scrap and picture onto the wall as it scrolls into view. Off by default: everything is already on the wall, which scrolls more smoothly on slower computers.                                                     |
| `tagFilter`           | no       | `true` adds a "Filter by tag" card under the title, listing every tag with its number of excerpts (and "No tag" for untagged ones). Visitors untick tags to hide their excerpts; an excerpt stays while any of its tags is ticked. |

## `songs`: each song and its excerpts

Each entry in `songs` is one song, holding one or more lyric excerpts. Excerpts from the same
song share its details.

| Field           | Required | What it does                                                                                                                                                                                                        |
| --------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`         | yes      | The song's title.                                                                                                                                                                                                   |
| `artist`        | yes      | The artist or band.                                                                                                                                                                                                 |
| `lyrics`        | yes      | A list of excerpts, at least one (see below).                                                                                                                                                                       |
| `album`         | no       | The album the song is on. Also the caption under an instant-photo cover.                                                                                                                                            |
| `year`          | no       | Release year, as a number: `1998`, not `"1998"`.                                                                                                                                                                    |
| `cover`         | no       | The album cover, as a path inside `public/content/`, such as `"covers/la-tarde.jpg"`, or an `https://` link ([Images](#images)). It appears once per song, by its first excerpt.                                    |
| `coverStyle`    | no       | How the cover is shown: `"instant-photo"` (a print in a white frame, with the album name, or else the song title, written under it) or `"magazine-cutout"` (cut out with scissors). Picked at random when left out. |
| `links.spotify` | no       | A Spotify link to the song. Must start with `https://`.                                                                                                                                                             |
| `links.youtube` | no       | A YouTube link to the song. Must start with `https://`.                                                                                                                                                             |

### `lyrics`: one scrap of paper each

| Field         | Required | What it does                                                                                                                                           |
| ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `text`        | yes      | The excerpt. Use `\n` for a line break: `"first line\nsecond line"`.                                                                                   |
| `lang`        | no       | The excerpt's language, such as `"es"` or `"pt-BR"`. Leave it out for English.                                                                         |
| `translation` | no       | The excerpt translated into your `translationLanguage`, also with `\n` between lines. Shown on the back of the scrap.                                  |
| `paper`       | no       | Choose the paper instead of leaving it to chance (see [Paper and ink](#paper-and-ink)).                                                                |
| `ink`         | no       | Choose the pen or type instead of leaving it to chance.                                                                                                |
| `tags`        | no       | Labels such as moods or themes, like `["night", "radio"]`. Visitors can filter by them when `tagFilter` is on.                                         |
| `hidden`      | no       | `true` keeps the excerpt in the file but leaves it off the site, so you can bring it back later. A song whose excerpts are all hidden is left off too. |

Keep excerpts short: a few lines, not whole verses. They're other people's words; every scrap
names the song and artist on its back and links to where to listen.

## `stickers`: decorations

Stickers are scattered evenly along the wall with a white die-cut border.

| Field | Required | What it does                                                                                         |
| ----- | -------- | ---------------------------------------------------------------------------------------------------- |
| `src` | yes      | The image, as a path inside `public/content/`, such as `"stickers/star.png"`, or an `https://` link. |
| `alt` | yes      | A short description read to screen readers. Use `""` for a purely decorative sticker.                |

PNG or SVG with a transparent background works best, so the border follows the sticker's
outline.

## `photos`: your own pictures

Photos are shown as instant photos with a handwritten caption, spread evenly along the wall.
They aren't tied to a song. To show a picture as a sticker instead, with a white die-cut
border, put it in `stickers`.

| Field     | Required | What it does                                                                                                                                                       |
| --------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src`     | yes      | The image, as a path inside `public/content/`, such as `"photos/rosario.jpg"`, or an `https://` link.                                                              |
| `alt`     | yes      | What the photo shows, read to screen readers. Use `""` for a purely decorative one.                                                                                |
| `caption` | no       | Written on the frame under the photo, like `"Rosario, 2019"`. About 20 characters fit, more on a landscape print; longer captions are cut off with “…”.            |
| `shape`   | no       | The print's shape: `"square"` (the default), `"portrait"` (taller, 3:4) or `"landscape"` (wider, 4:3). The photo is cropped to fill it, so pick the closest match. |

The wall is arranged before photos finish downloading, so it can't measure them: that's why
you choose the shape.

## Images

Covers, stickers and photos can live in your repository, or be linked from another site.

**In your repository:** put them in `public/content/`, in any folders you like (`covers/`,
`stickers/` and `photos/` by convention). In `content.json`, write their path from there:
`"covers/a.jpg"`, not `"public/content/covers/a.jpg"`.

**Linked from another site:** write the full address, starting with `https://`. This saves
space in your repository, and suits album covers especially: the
[Cover Art Archive](https://coverartarchive.org/) has most releases', at
`https://coverartarchive.org/release/<MusicBrainz release ID>/front-500` (or `front-250`,
`front-1200` for other sizes). Find the release on [MusicBrainz](https://musicbrainz.org/) and
copy the ID from its address. A plain `…/front` link (full size, often several megabytes)
works too: the wall loads the 500-pixel version and fetches the 1200-pixel one only when a
visitor clicks the cover for a closer look. Qobuz covers ending in `_org.jpg` or `_max.jpg` are
likewise shown at 600 pixels on the wall. Keep in mind:

- The picture is only there while that site keeps it there. If it moves or disappears, the
  wall hides it and the browser console names the link.
- Some sites refuse to show their images on other sites. If a link works in a browser tab but
  not on the wall, that's why: download the image and put it in `public/content/` instead.
- Visitors' browsers fetch the picture from that site. The wall doesn't tell it which page is
  showing it, but the site does see each visitor's address, as for any link.
- Only `https://` links work: browsers block `http://` images on a secure site.

- Any format browsers show works: JPEG, PNG, WebP, SVG.
- Keep them small. About 600 × 600 pixels is plenty for a cover, and about 800 pixels on the
  long side for a photo; big files slow the wall down. Phone photos are usually far bigger.
- Paths are case-sensitive once published: `Covers/A.jpg` and `covers/a.jpg` are different files.

If a path names a file that doesn't exist, the deploy stops and says which one. If an image
fails to load anyway, it's hidden and the browser console names the file.

## Paper and ink

Each lyric gets a paper, an ink, a tilt and a way of being stuck down (tape, washi tape, corner
tape, a paper clip, or nothing at all). They're picked at random, but seeded from the lyric
itself, so it looks the same on every visit. Set `paper` or `ink` on a lyric to choose instead.

| `paper`       | Looks like                                               |
| ------------- | -------------------------------------------------------- |
| `notebook`    | A torn-out ruled page with a red margin                  |
| `aged`        | Yellowed, darker at the edges                            |
| `kraft`       | Brown paper                                              |
| `index-card`  | A ruled card with a red line near the top                |
| `sticky-note` | A yellow sticky note                                     |
| `receipt`     | A narrow till receipt, centred between rows of asterisks |

| `ink`          | Looks like                           |
| -------------- | ------------------------------------ |
| `ballpoint`    | Quick handwriting in blue ballpoint  |
| `fountain-pen` | Dark ink in an elegant italic hand   |
| `pencil`       | Joined-up handwriting in grey pencil |
| `marker`       | Big, scrawled black marker           |
| `typewriter`   | Typed on a typewriter                |
| `print`        | An old printed book                  |

## Languages

`lang` and `translationLanguage` take language codes: two or three lowercase letters, with an
optional region, such as `en`, `es`, `pt-BR` or `ja`. They tell browsers and screen readers
which language they're reading, so words are pronounced and broken across lines correctly.

## Shared links

Flipping a scrap puts it in the address, like `/#la-tarde-1kdhylm`, so it can be shared. The
link comes from the song's title and artist and the excerpt's words. Reordering the file or
changing other fields keeps it; editing the words, title or artist gives the scrap a new link,
and old links to it stop opening it.

## When something's wrong

Each mistake is reported in plain language, naming the song and excerpt it's in:

- **Published with GitHub Pages:** the deploy stops before publishing, so the live site stays
  as it was. Open your repository's **Actions** tab, click the failed **Deploy** run, then the
  **build** job, and expand the **Run npm test** step to see the list.
- **Running the site on your computer** (`npm run dev`): the page shows the list instead of the
  wall. Fix the file, save it and reload.

Common messages and what to do:

| Message                                                                                                                                                                                           | What to do                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `content.json isn't valid JSON: … (line 5 column 44)` on the page, or an error naming `content.json` with a line and column in the deploy log, such as `key must be a string at line 5 column 44` | The file isn't valid JSON. Usually a comma after the last item in a list or group, a missing comma between items, or a missing quote. Look just before that line and column. |
| `Song 1 ("Song"): has an unknown field "artst" (check the spelling)`                                                                                                                              | A field name is misspelled. This one also comes with `is missing "artist"`.                                                                                                  |
| `Song 1 ("Song"): is missing "artist"`                                                                                                                                                            | Add the required field.                                                                                                                                                      |
| `Song 1 ("Song" by Artist) › "cover": must be a file path inside the content folder, …`                                                                                                           | Write the image's path inside `public/content/`, like `"covers/album.jpg"`, or its full link starting with `https://` (not `http://`).                                       |
| `… › "links" › "spotify": must be a full link starting with https://`                                                                                                                             | Copy the whole link from the app or browser, including `https://`.                                                                                                           |
| `… › "year": must be a four-digit year, like 1998`                                                                                                                                                | Write the year as a number, without quotes.                                                                                                                                  |
| `… › lyric 1 › "paper": must be one of: notebook, aged, kraft, index-card, sticky-note, receipt`                                                                                                  | Use one of the listed names exactly.                                                                                                                                         |
| `… › lyric 1 › "lang": must be a language code, like "es" or "pt-BR"`                                                                                                                             | Use a code, not the language's name (`"es"`, not `"Spanish"`).                                                                                                               |
| `"Song" by Artist: the lyric starting "…" appears more than once`                                                                                                                                 | The same excerpt is in the file twice. Remove one.                                                                                                                           |
| `Sticker 1: is missing "alt"`                                                                                                                                                                     | Add `"alt": ""` for a decorative sticker, or a short description.                                                                                                            |
| `Photo 1 › "shape": must be one of: square, portrait, landscape`                                                                                                                                  | Use one of the listed shapes exactly.                                                                                                                                        |
| `These images are named in content.json but not in public/content/` (deploy log only), followed by the file names                                                                                 | That file isn't in `public/content/`. Check the spelling, capitals and folder, or upload it.                                                                                 |
