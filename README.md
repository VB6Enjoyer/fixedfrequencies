# fixedfrequencies

An experimental, playful scrapbook of favourite lyric excerpts: paper scraps, ink, tape and
stickers scattered across a desk. Hover or click a lyric to see the song it comes from, a link to
listen, and a translation when it isn't in English.

See it live at <https://vb6enjoyer.github.io/fixedfrequencies/>.

It runs fully in the browser. All content will live in a single JSON file, so anyone can fork the
site and make it their own.

> Work in progress. See [`docs/plan.md`](docs/plan.md) for the build plan and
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

## Deployment

Every push to `main` builds the site and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`). To publish your own copy, turn Pages on once: in the
repository's **Settings → Pages**, set **Source** to **GitHub Actions**. The build uses relative
paths, so it works under any repository name and on a custom domain without changes.

## License

Public domain, under [The Unlicense](LICENSE). Fork it, copy it, change it, do whatever you like.
Lyrics, album covers and other content belong to their respective artists.
