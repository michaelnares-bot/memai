# memai

A responsive JavaScript website for capturing ideas, connecting patterns, and
remembering what matters.

## Gameplay

Choose a category, then match each name to the right image before you run out
of lives. A timer appears when a round starts and counts up from `0:00` until
you either win or lose. Winning shows your final score and completion time.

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
