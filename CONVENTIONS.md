# Conventions

- **Styling is Tailwind only.** New and changed UI uses utility classes in the JSX. Don't add rules to `app/legacy.css`.
- Colors and fonts come from the theme tokens in `app/globals.css` (`bg-pn`, `text-mut`, `border-ln`, `text-acc`, `font-mono`, ...). Don't hard-code hex values; light, dark and accent themes switch through these tokens.
- Shared control styles live in `lib/ui.ts` (`btn`, `btnOutline`, `btnPrimary`, `btnIcon`, `input`, `kbd`). Modals use `components/ui/Dialog.tsx`.
- Component files are PascalCase, `lib/` files camelCase.
- All styling is Tailwind. `app/globals.css` holds only the theme variables, tokens, custom variants and a few global rules (scrollbars, focus ring). Tailwind's base reset is on.
- Use the `!` suffix to override a size or color from a shared class string (`h-[22px]!`); never put two values for the same property in one class string.
- Tests: `npm test` runs Vitest on `lib/**/*.test.ts` and `components/**/*.test.tsx`. Component tests add `// @vitest-environment jsdom` at the top and use Testing Library: find things by role or label, as a user would. Put logic in `lib/` as plain functions and test it there; keep components thin. `npm run check` runs type-check, lint and tests together.
- Saved data lives in localStorage through `usePersisted`. Shared data (collections, environments, history, settings) passes `{ sync: true }` so open tabs stay in step. Per-tab state (the request being edited, which request is open, sidebar and divider layout) does not sync, so two tabs can work on different requests.
