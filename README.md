# Request Lab

A browser-based API testing workbench built with Next.js, TypeScript and Tailwind CSS. Collections, environments, history and settings are stored in the browser (localStorage), so the server holds no data.

## Develop

    npm install
    npm run dev          # http://localhost:3000
    npm run check        # type-check, lint and tests

The landing page is at `/` and the workbench is at `/app`. The landing page demo sends a real request to jsonplaceholder.typicode.com when a visitor presses Send.

## Docker

    docker build -t request-lab .
    docker run --rm -p 3000:3000 request-lab

Then open http://localhost:3000.

`docker compose up --build` also builds and starts the app, but the compose file publishes no port, so it isn't reachable at localhost. It is meant to sit behind the nginx proxy in the parent folder's `compose.yaml`, which includes this file.

- **Stateless:** all saved data lives in each browser, so the container needs no volume.
- **No server-side code:** requests are sent straight from your browser, so the server only serves the app. APIs must allow your origin (CORS), or you'll see a CORS error.
- **Checks in a container:** `docker build --target test .`
- **Build output:** Next's standalone mode, run as a non-root user on port 3000, with a health check on `/`.

See `CONVENTIONS.md` for how the code is organised.
