# fixedfrequencies

An experimental, playful scrapbook of favourite lyric excerpts: paper scraps, ink, tape and
stickers scattered across a desk. Hover or click a lyric to see the song it comes from, a link to
listen, and a translation when it isn't in English.

See it live at <https://vb6enjoyer.github.io/fixedfrequencies/>.

It runs fully in the browser. All content lives in a single JSON file, so anyone can fork the
site and make it their own: see [Make your own](#make-your-own).

> See [`docs/plan.md`](docs/plan.md) for how the site was built and
> [`docs/ideas.md`](docs/ideas.md) for future themes and features.

## Requirements

- Node.js 22.12 or newer

## Getting started

```bash
npm install
npm run dev
```

## Scripts

| Command             | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Start the local dev server with hot reload    |
| `npm run build`     | Typecheck and build the static site to `dist` |
| `npm run preview`   | Serve the built site locally                  |
| `npm test`          | Run the unit tests once                       |
| `npm run test:e2e`  | Build the site and run the browser tests      |
| `npm run typecheck` | Check types without building                  |
| `npm run format`    | Format all files with Prettier                |

## Make your own

You can run your own wall without installing anything, using only GitHub's website. Each step
is done once.

1. **Fork this repository:** click **Fork** at the top of its GitHub page. Name your copy
   whatever you like; that name becomes part of your site's address.
2. **Turn on Actions:** in your fork, open the **Actions** tab and click **I understand my
   workflows, go ahead and enable them**. This lets the deploy run, along with the site's
   tests, which pass with any valid content.
3. **Turn on Pages:** in your fork's **Settings → Pages**, set **Source** to **GitHub Actions**.
4. **Make it yours:** open `public/content/content.json` and click the pencil icon to edit it.
   In `site`, set:
   - `title`: your site's name;
   - `description`: a sentence or two about it;
   - `repository`: your fork's address, such as `https://github.com/you/my-wall`;
   - `url`: where it will be published, `https://<your username>.github.io/<your fork's name>/`,
     with your username in lowercase.

   Then replace the sample songs with yours. [`docs/content-guide.md`](docs/content-guide.md)
   explains every field. Or skip the typing and use the [content editor](#the-content-editor).

5. **Publish:** click **Commit changes** and commit straight to `main`. The **Deploy** workflow
   checks the file, builds the site and publishes it, usually within two minutes. Your site is
   then at the `url` you set. Every later commit to `main` publishes again.
6. **Add covers, stickers and photos** (optional): in `public/content/`, use **Add file →
   Upload files** to add images to `covers/`, `stickers/` or `photos/`, then name them in
   `content.json`, such as `"cover": "covers/my-album.jpg"`. Delete the sample images you no
   longer use.
7. **Replace the preview picture:** links to your site show `public/social-preview.jpg`, a
   1200 × 630 picture of this wall. Upload a screenshot of yours with the same name, or remove
   `url` from `content.json` to share links without a picture. You can also replace the icon,
   `public/favicon.svg` and `public/apple-touch-icon.png`.

If the file has a mistake, the deploy stops and your live site stays as it was. Open the
failed **Deploy** run in the **Actions** tab, then the **build** job, and expand **Run npm
test**. It lists each problem in plain language, naming the song and lyric. The
[content guide](docs/content-guide.md#when-somethings-wrong) explains the common ones.

To preview changes on your own computer before publishing, install Node.js 22.12 or newer and
see [Getting started](#getting-started): the page shows any mistakes as you save.

### The content editor

Every copy of the site has a content editor at `editor/` (this one's is at
<https://vb6enjoyer.github.io/fixedfrequencies/editor/>), so you can change your wall without
writing JSON:

1. Open `https://<your username>.github.io/<your fork's name>/editor/`. It starts with your
   site's content, or open a `content.json` from your computer, or start a new one.
2. Edit the site settings, songs, lyrics, stickers and photos. Pick covers, stickers and photos
   from your computer. The preview beside the form shows the real wall as you type, and any
   problem is listed in the same words the deploy would use. Drag songs, lyrics, stickers and
   photos by their ⠿ handle to reorder them (or type a new position), and duplicate a song,
   sticker or photo to start the next one from a copy.
3. Click **Download**. You get `content.json`, or `content.zip` if you picked new pictures:
   unzip it.
4. In your fork, open `public/content/`, click **Add file → Upload files**, drag in everything
   from the download, and commit. Your wall updates within a couple of minutes.

Your changes are kept in your browser as you go: if you close the page, the editor offers them
back next time, pictures included, until you download or discard them. They stay on that
computer and in that browser only. Nothing you do in the editor leaves your computer until you
upload it yourself.

## Deployment

Every push to `main` builds the site and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`), once Pages' source is set to GitHub Actions. The build uses
relative paths, so it works under any repository name and on a custom domain without changes.

## License

Public domain, under [The Unlicense](LICENSE). Fork it, copy it, change it, do whatever you like.
Lyrics, album covers and other content belong to their respective artists.
