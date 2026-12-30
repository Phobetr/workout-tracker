# Workout tracker

An offline-first workout log for iPhone, installed from Safari with **Share > Add to Home Screen**.

The training programme and all logs stay on the phone. This repository holds code only, never programme content or personal data.

## Develop

Needs Node.js 26.

```
npm ci
npm run dev      # local server
npm test         # rules (Vitest)
npm run build    # type check and production build
npm run e2e      # journeys in WebKit at iPhone size; build first
```

## How changes land

1. Branch from `main`.
2. Open a pull request. Checks must pass.
3. Squash and merge. `main` deploys to GitHub Pages.
