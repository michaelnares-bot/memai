# memai

A responsive JavaScript website for capturing ideas, connecting patterns, and
remembering what matters.

## Development

The site uses browser-native HTML, CSS, and JavaScript with no runtime
dependencies.

```sh
npm test
npm run build
```

`npm run build` automatically syncs `characters-data.js` from
`characters.json` so the browser fallback data stays current.

Open `index.html` directly or serve the project with any static-file server.

## Deployment

Every push to `main` runs the tests, builds `dist/`, and deploys the site through
GitHub Pages using [`.github/workflows/pages.yml`](.github/workflows/pages.yml).
