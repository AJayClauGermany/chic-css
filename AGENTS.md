# AGENTS.md for Chic CSS

## Tech

- Vanilla Browser CSS: Focus on modern (latest 3 release) of CSS
- Node 24 LTS and Yarn 4: Exact versions are pinned in `mise.toml`; keep Yarn aligned with `package.json`. Yarn 4 is the baseline; Yarn 6 (Rust rewrite) is a later upgrade target, so avoid Yarn-4-only features that would block it (plugins, constraints, PnP-specific settings). Stick to the `workspace:` protocol and plain `yarn workspaces foreach`. Do not use Corepack.
- Yarn workspaces: `packages/css` (`@chic-css/css`, the native core), `packages/{scss,less,stylus}` (configurable variants, each compiled by its own `build.mjs` into `dist/`), and `site/` (`@chic-css/site`, the Parcel demo pages).
- Parcel 2, zero configuration: no `.parcelrc` and no Parcel plugins. Parcel only bundles HTML, CSS, JavaScript, and assets so the site also builds unchanged on Parcel 3. Do anything Parcel 3 cannot do by default (preprocessors, the Markdown page shell) before Parcel runs, inside the owning workspace. Reference stylesheets by package with `npm:@chic-css/...` URLs. Check upgrades with `yarn build:parcel3` / `yarn dev:parcel3` and `yarn try:yarn6`; Parcel 3 dropping the CSS `/*!` license comment is a known, accepted alpha gap.

## Design Guidance

- Read the [CSS framework research](./inspired-css-frameworks/RESEARCH_INDEX.md) before designing styles or components. Chota is the visual baseline; Pico informs semantic defaults; Cirrus informs component coverage; Tachyons informs sparing utilities.
- Be classless-first, not classless at the expense of semantics. Prefer native elements and behavior; style ARIA roles/states only when they describe real semantics and implemented behavior. Accessibility takes priority over avoiding JavaScript.
- Borrow small, understandable pieces from permissively licensed code. Favor less-popular additional references; verify the exact source license and retain required notices when copying or adapting code. Code and documentation/assets can have different licenses.
- Reading upstream sources: cloud sessions may block github.com pages and the GitHub API. Pinned files still load from `https://raw.githubusercontent.com/<owner>/<repo>/<commit>/<path>`, `git clone --depth 1` works, and the docs/demo sites (and npm, unpkg, jsDelivr) are reachable and can be rendered with Playwright.
- Keep Open Props compatibility at the token boundary, not as a visual dependency. Do not add Open Props, a PostCSS pipeline, or upstream framework tooling as part of this research direction.

## Development

- Setup: `mise trust`, `mise install`, then `mise exec -- yarn install --immutable`.
- Run: `mise exec -- yarn dev`.
- Validate changes: `mise exec -- yarn check` and `mise exec -- yarn build`.
- Review visual changes: with `yarn dev` running, `mise exec -- yarn screenshots` saves every page to `screenshots/`; add `--reference chota,pico` (or `all`) to render the same HTML with the research stylesheets. Restart `yarn dev` after `git checkout`/`stash`/branch switches, which Parcel's watcher can miss.
- Show every styled element on `site/src/elements.html` (classless, no JavaScript), so its appearance can be reviewed. Opt-in classes and utilities go on `site/src/components.html`.
- Structure first, classes second: a component is triggered by the HTML structure that already means it (`main > header`, several `article`s in a top-level `section`, `ol` of `time` entries, `nav[aria-label="Pagination"]`, `a[rel="tag"]`), and gets one class (`.hero`, `.card`, `.timeline`, ...) that gives the same look to markup that cannot follow the structure. Write both selectors on the same rule so they cannot drift.
- Format project files: `mise exec -- yarn format` (Oxfmt). Check without writing with `mise exec -- yarn format:check`.
- Lint: `mise exec -- yarn lint` (Stylelint for package sources, never `dist/`).
- Keep the framework core in `packages/css/styles.css` and optional modules beside it (`motion.css`, `print.css`, `open-props.css`, `chota-bridge.css`). Demo pages live in `site/src/`; keep JavaScript limited to small progressive enhancements.
- One configuration root: every value derives from the settings block at the top of `styles.css` (mirrored in each preprocessor config). Modules only read `--chic-*` tokens the core declares; `yarn test:styles` enforces this. Add a setting when it lets users dial in a theme (color, type, spacing, shape, a component's size), not for one-off values, and add it to all three preprocessor configs in that language's idiom: Sass `!default` variables for `@use ... with`, Less `@chic-*` variables plus the `@chic-settings` list, and the Stylus `chic-settings` hash (overridable by `chic-*` variables). Settings must work when set on a single element too, so read them with `var()` at the point of use rather than redeclaring them in a component.
- Core rules live in cascade layers (`chic.tokens`, `chic.base`, `chic.components`; modules fill `chic.motion` and `chic.print`); utilities stay unlayered. Within a layer, `:where()` rules tie at zero specificity, so later rules win: put contextual overrides after the generic rule they refine.
- No motion in the core; anything animated goes in `motion.css` behind `prefers-reduced-motion: no-preference`.
- HTML is the structure, CSS the style and temporary state, JavaScript the exception (persistence and the like). Target the latest Chromium for state features (`:has()`, popover, invoker commands, scroll markers, `:target-current`) and make sure other browsers still get something usable. Cover each stateful feature in `scripts/browser.test.mjs`, which runs Chromium with JavaScript disabled (`yarn test:browser`, part of `yarn check`), and review pages with `yarn screenshots --no-js`.
- Proofs: `@prove` comments state what must hold for every value, and `yarn prove` (part of `yarn check`) proves them in the core, each compiled package, the pages, and the site scripts (README, "Proofs"). When a change breaks one, fix the code, not the contract, unless the claim itself was wrong. Add one when a comment claims "always", "never", or "at most"; add a case that breaks it to `scripts/prove.test.mjs`. Unsupported syntax must throw, never pass.
- Check dark mode and print as well as light screens: `yarn screenshots --scheme dark` and `--media print`. `node scripts/restyle.mjs <url>` previews an existing site with Chic.
- Prefer semantic HTML and browser-native interactions before adding application state or utility classes.
- Commit `yarn.lock`; do not commit generated output or dependency caches.
- Yarn disables dependency install scripts by default (`enableScripts: false`). Allow required scripts individually through `dependenciesMeta` in `package.json` rather than enabling all scripts.

### Extra

- SCSS/Less/Stylus experiments live in `packages/{scss,less,stylus}/src/`, with one native configuration file per language and `packages/css/styles.css` as their shared core. Keep parser-specific rule exceptions scoped to those file extensions. `yarn build:styles` compiles each package to `dist/styles.css`, which the comparison page loads; `yarn compare:styles --strict` checks default parity.
- Oxfmt formats SCSS and Less, but not Stylus. Use `postcss-styl` for Stylus lint parsing; `stylelint-stylus` currently does not support Stylelint 17.
