# Request Lab

**An API client in a browser tab.** Send a request, check the answer, and keep what you need for the next one. Nothing to install, no account.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/workbench-dark.png">
  <img src="docs/screenshots/workbench-light.png" alt="The Request Lab workbench: saved collections and history on the left, a POST request with a JSON body in the middle, and its 201 response on the right">
</picture>

Collections and history sit on the left, the request in the middle, and the response on the right. Requests can carry JSON, text or form bodies, with bearer, basic or API key auth. Responses can be read as formatted JSON, raw text or a collapsible tree, and images and HTML get a preview.

## Check answers without writing a script

Pick what to check from a list and type what you expect: a status code, a response time, or a value inside the JSON. Checks run on every response, and a failure shows the expected and actual values together.

The same tab can **save a value from the response**. Here `$.id` becomes `{{orderId}}`, ready to use in the requests that follow.

![The Tests tab with four passing checks, one failing check showing expected and actual values, and orderId saved from the response](docs/screenshots/tests.png)

## Run a whole collection

Send every request in a collection in order, with values saved from one response feeding the next. Stop at the first failure or carry on, re-run only what failed, and export the results as JSON.

![A finished collection run: seven requests passed, each with its status code, time and check count](docs/screenshots/runner.png)

## Switch environments

Keep a set of variables for development, staging and production, then swap between them from the top bar. The resolved URL is shown as you type, and a missing variable is flagged before anything is sent.

![The environment manager with a base URL and a masked API key for Staging](docs/screenshots/environments.png)

## Keep your hands on the keyboard

One shortcut opens a palette that finds saved requests and runs commands: send, save, run a collection, switch environment or change theme.

![The command palette in the dark theme, listing saved requests that match "order"](docs/screenshots/palette.png)

## Works on a phone

On small screens, the request and response become two tabs. Light and dark themes follow the system or stay where you set them.

<p>
  <img src="docs/screenshots/phone-request.png" width="300" alt="The request editor on a phone in the light theme">
  <img src="docs/screenshots/phone-response.png" width="300" alt="The response view on a phone in the dark theme">
</p>

## Try it from the landing page

The demo on the landing page is live. Pressing Send makes a real request to a public test API, measures it against a ruler and runs the checks.

![The landing page, headed "Put your API on the bench", with a live request demo showing a 560 ms response](docs/screenshots/landing.png)

## Your data stays with you

- **Saved in the browser.** Collections, environments, history and settings live in local storage and stay in sync across open tabs. There is no server copy.
- **Credentials aren't kept.** Anything entered in the Auth tab is gone on reload. Values saved from responses stay in memory, for that tab only.
- **Sent directly.** Requests go straight from the browser to the API, so the API has to allow the app's origin (CORS).
- **Easy to move.** Collections import from and export to Postman v2.1 files.

## Built with

Next.js, React, TypeScript and Tailwind CSS, with tests in Vitest and Testing Library. [CONVENTIONS.md](CONVENTIONS.md) describes how the code is organised.
