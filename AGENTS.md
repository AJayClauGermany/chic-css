# AGENTS.md for Chic CSS

## Tech

- Vanilla Browser CSS: Focus on modern (latest 3 release) of CSS
- Node 24 LTS and Yarn Next 6 (Rust rewrite, currently a preview): Exact versions are pinned in `mise.toml`; keep Yarn aligned with `package.json`. Do not replace it with Yarn 4 or Corepack.
- Parcel v2: Use the default configuration and `src/index.html` entry point. Avoid custom configuration unless a concrete requirement needs it.
- Elm 0.19.1: Installed locally through Yarn, with application dependencies in `elm.json`.

## Development

- Setup: `mise trust`, `mise install`, `mise exec -- yarn switch trust --set true "$PWD"`, then `mise exec -- yarn install --immutable`.
- Run: `mise exec -- yarn dev`.
- Validate changes: `mise exec -- yarn check` and `mise exec -- yarn build`.
- Format project files: `mise exec -- yarn format` (Oxfmt plus elm-format for `src/` and `review/src/`). Check without writing with `mise exec -- yarn format:check`.
- Lint: `mise exec -- yarn lint`, or use `lint:elm` / `lint:styles` individually. Elm review rules and dependencies belong in `review/`, not the application `elm.json`.
- Keep styles in `src/styles.css`, UI and state in `src/Main.elm`, and JavaScript limited to bootstrapping where possible.
- Prefer semantic HTML and browser-native interactions before adding application state or utility classes.
- Commit `yarn.lock`; do not commit generated output or dependency caches.
- Yarn 6 disables dependency install scripts by default. Allow required scripts individually through `dependenciesMeta` in `package.json` rather than enabling all scripts.

### Extra

- SCSS/Less/Stylus are not used by the app yet, but Stylelint is configured for them. Keep parser-specific rule exceptions scoped to those file extensions. This does not configure Parcel preprocessor compilation.
- Oxfmt formats SCSS and Less, but not Stylus. Use `postcss-styl` for Stylus lint parsing; `stylelint-stylus` currently does not support Stylelint 17.
