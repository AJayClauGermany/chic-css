# AGENTS.md for Chic CSS

## Tech

- Vanilla Browser CSS: Focus on modern (latest 3 release) of CSS
- Node 24 LTS and Yarn 4: Exact versions are pinned in `mise.toml`; keep Yarn aligned with `package.json`. Yarn 4 is the baseline; Yarn 6 (Rust rewrite) is a later upgrade target, so avoid Yarn-4-only features that would block it. Do not use Corepack.
- Parcel 3 (alpha): Extend the default configuration. Local plugins in `.parcelrc` cover gaps in the alpha (Markdown shell, Stylus, CSS license notice); keep them small. Parcel 3 has no Elm transformer: `scripts/elm.mjs` compiles Elm to the ignored `src/generated/elm.js`. Elm is being phased out; do not build new features on this bridge. Plugins run in QuickJS: no child processes, network, or `setTimeout`.
- Elm 0.19.1: Installed locally through Yarn, with application dependencies in `elm.json`.

## Design Guidance

- Read the [CSS framework research](./inspired-css-frameworks/RESEARCH_INDEX.md) before designing styles or components. Chota is the visual baseline; Pico informs semantic defaults; Cirrus informs component coverage; Tachyons informs sparing utilities.
- Be classless-first, not classless at the expense of semantics. Prefer native elements and behavior; style ARIA roles/states only when they describe real semantics and implemented behavior. Accessibility takes priority over avoiding JavaScript.
- Borrow small, understandable pieces from permissively licensed code. Favor less-popular additional references; verify the exact source license and retain required notices when copying or adapting code. Code and documentation/assets can have different licenses.
- Keep Open Props compatibility at the token boundary, not as a visual dependency. Do not add Open Props, a PostCSS pipeline, or upstream framework tooling as part of this research direction.

## Development

- Setup: `mise trust`, `mise install`, then `mise exec -- yarn install --immutable`.
- Run: `mise exec -- yarn dev`.
- Validate changes: `mise exec -- yarn check` and `mise exec -- yarn build`.
- Format project files: `mise exec -- yarn format` (Oxfmt plus elm-format for `src/` and `review/src/`). Check without writing with `mise exec -- yarn format:check`.
- Lint: `mise exec -- yarn lint`, or use `lint:elm` / `lint:styles` individually. Elm review rules and dependencies belong in `review/`, not the application `elm.json`.
- Keep styles in `src/styles.css`, UI and state in `src/Main.elm`, and JavaScript limited to bootstrapping where possible.
- Prefer semantic HTML and browser-native interactions before adding application state or utility classes.
- Commit `yarn.lock`; do not commit generated output or dependency caches.
- Yarn disables dependency install scripts by default (`enableScripts: false`). Allow required scripts individually through `dependenciesMeta` in `package.json` rather than enabling all scripts.

### Extra

- SCSS/Less/Stylus experiments live in `src/variants/`, with one native configuration file per language and `src/styles.css` as their shared core. Keep parser-specific rule exceptions scoped to those file extensions. Parcel's Sass and Less transformers and the local Stylus transformer compile the comparison page; `yarn build:styles` emits standalone CSS and `yarn compare:styles --strict` checks default parity.
- Oxfmt formats SCSS and Less, but not Stylus. Use `postcss-styl` for Stylus lint parsing; `stylelint-stylus` currently does not support Stylelint 17.
