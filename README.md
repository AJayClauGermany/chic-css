# Chic CSS

## Project Brief

Chic CSS is a personal CSS project, taking inspiration from Chota CSS, Pico CSS, Cirrus CSS, and Tachyons CSS. The approach is to use opinionated classless semantic selectors, with sparing use of utility CSS to augment the current style. The unique power of the framework is to replace many styling system originally done in JS with CSS-only solutions. One big example is having a dynamic theme dropdown that is CSS-only. This minimizes the need for JS, letting it focus on things it is good at, like save and loading user preference between page loads.

To sum up, the goal is to be stylish CSS for a modern age.

## Design References

Chota is the visual baseline, Pico informs classless semantic styling, Cirrus provides the component reference, and Tachyons informs a small optional utility layer. Prefer native HTML behavior and meaningful accessibility states over extra classes or CSS-only interaction tricks. Open Props is a future token-compatibility target, not a visual direction or current dependency; PostCSS integration is out of scope for now.

See the [CSS framework research](./inspired-css-frameworks/RESEARCH_INDEX.md) for verified code licenses, popularity and size notes, smaller alternatives, and what to borrow or avoid. These are selective references, not frameworks to combine wholesale.

## Run Locally

Install [mise](https://mise.jdx.dev/getting-started.html), then run these commands from the project root:

```sh
mise trust
mise install
mise exec -- yarn install --immutable
mise exec -- yarn dev
```

Open <http://localhost:1234/>. `yarn dev` builds the three preprocessor packages once, then runs every workspace's `dev` script in parallel: each preprocessor package rebuilds its `dist/styles.css` when its sources or the core CSS change, and the site re-renders the Markdown page and runs Parcel's dev server, which reloads the page. Compiler errors appear in the terminal. Stop everything with `Ctrl+C`.

Parcel 2 runs without its file cache (`--no-cache`), so a restart always rebuilds from the files on disk. Restart `yarn dev` after `git checkout`, `git stash`, or a branch switch: Parcel's watcher can miss files that are deleted and recreated, and keeps serving the old version until it restarts. Ordinary editor saves are picked up live.

`mise.toml` pins Node 24 LTS and [Yarn 4](https://yarnpkg.com/) at `4.19.0`; `package.json` pins the same version in `packageManager`. mise installs Yarn directly, so Corepack is not used. Parcel and the preprocessors are local development dependencies installed by Yarn; nothing needs a global install. The first install needs internet access.

If mise is [activated in your shell](https://mise.jdx.dev/getting-started.html#activate-mise), you can omit `mise exec --` and use `yarn dev` directly.

## Project Layout

The repository is a Yarn workspace. Each stylesheet flavor is its own package, and the demo site consumes them like any other dependency:

| Workspace                 | Package            | Contents                                                                  |
| ------------------------- | ------------------ | ------------------------------------------------------------------------- |
| `packages/css/`           | `@chic-css/css`    | `styles.css`: the native CSS framework and the shared core of every build |
| `packages/scss/`          | `@chic-css/scss`   | `src/` Sass entry and config, compiled by `build.mjs` to `dist/`          |
| `packages/less/`          | `@chic-css/less`   | `src/` Less entry and config, compiled by `build.mjs` to `dist/`          |
| `packages/stylus/`        | `@chic-css/stylus` | `src/` Stylus entry and config, compiled by `build.mjs` to `dist/`        |
| `site/`                   | `@chic-css/site`   | The playground, Markdown baseline, and variant comparison pages (Parcel)  |
| `scripts/` (project root) | none               | Parity checks and tests across the variant packages                       |

- `site/src/index.html`: The playground, plain semantic HTML. `site/src/main.js` adds the one piece of state (a counter); everything else works without JavaScript.
- `site/src/markdown.md`: The classless Markdown baseline, served as `/markdown.html`. Edit this file to compare headings, prose, lists, quotations, code, tables, and images with no component classes or page-specific CSS.
- `site/src/elements.html`: The element reference. Every native element, input type, and state the stylesheet targets (plus common ones it does not yet), with no classes or JavaScript, including a right-to-left section for checking logical properties. When you add or change a rule, make sure its element appears here.
- `site/src/variants.html`: Native HTML comparison samples, with a small stylesheet switcher in `site/src/variants.js`.

Pages reference stylesheets by package, for example `<link rel="stylesheet" href="npm:@chic-css/css/styles.css">` or `new URL("npm:@chic-css/less/dist/styles.css", import.meta.url)`. Yarn links the workspaces into `node_modules`, so this resolves to the local packages.

## Commands

| Command                                           | Purpose                                                                      |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| `mise exec -- yarn dev`                           | Start the development server with live updates.                              |
| `mise exec -- yarn check`                         | Check formatting, lint styles, and run the stylesheet tests.                 |
| `mise exec -- yarn format`                        | Format project files with Oxfmt.                                             |
| `mise exec -- yarn format:check`                  | Check formatting without changing files.                                     |
| `mise exec -- yarn lint`                          | Lint CSS, SCSS, Less, and Stylus sources with Stylelint.                     |
| `mise exec -- yarn build`                         | Build every package, then the production site into `site/dist/`.             |
| `mise exec -- yarn dev:parcel3` / `build:parcel3` | Run the site on the Parcel 3 preview instead of Parcel 2.                    |
| `mise exec -- yarn try:yarn6`                     | Install, check, and build a temporary copy with Yarn 6.                      |
| `mise exec -- yarn screenshots`                   | Capture every page from the running dev server into `screenshots/`.          |
| `mise exec -- yarn build:styles`                  | Build only the SCSS, Less, and Stylus packages into `packages/*/dist/`.      |
| `mise exec -- yarn compare:styles`                | Check shared-rule parity and report configured token differences.            |
| `mise exec -- yarn test:styles`                   | Test configuration propagation and guard shared CSS against regressions.     |
| `mise exec -- yarn workspace <name> <script>`     | Run one package's script, for example `yarn workspace @chic-css/less build`. |

## Visual Review

With `yarn dev` running, `mise exec -- yarn screenshots` captures every page (each `site/src/*.html` plus the Markdown page) at desktop and mobile widths into `screenshots/`, which is not committed. It reports console errors, failed requests, and horizontal overflow, and exits with an error if it finds any.

`--reference` renders the same HTML with the research stylesheets in `inspired-css-frameworks/` instead of Chic CSS, to compare the baseline against its references: for example `yarn screenshots --reference chic,chota,pico --pages markdown,elements`. Use `all` for every reference and `browser` for no stylesheet at all. Class-based components in those frameworks do not apply to Chic's markup, so compare element defaults rather than layout. Other options: `--pages`, `--viewports desktop,mobile`, `--scheme dark`, `--scale 2`, and `--url`.

The script uses [Playwright](https://playwright.dev/), pinned as a development dependency. Its browser is a separate download: run `mise exec -- yarn playwright install chromium` once (it needs internet access). When upgrading Playwright, run that again, because each version expects its own browser build.

## Deployment

The production site is static and can be deployed from `site/dist/` to any static host. `dist*/` output folders, dependency directories, build caches, and the rendered `site/src/markdown.html` are not committed. Keep `yarn.lock` in version control for reproducible installs.

## Configurable Stylesheet Experiments

Run `mise exec -- yarn dev`, open `/variants.html`, and choose Native CSS, SCSS, Less, or Stylus. The same semantic HTML remains on screen while the stylesheet changes, so open disclosures and form values survive. The baseline remains active if another stylesheet fails to load. Without JavaScript, the page still displays the plain CSS baseline and working native controls.

Edit **one configuration file for the language you want to try**:

| Version      | Configuration                                | Native mechanism                          |
| ------------ | -------------------------------------------- | ----------------------------------------- |
| CSS baseline | `packages/css/styles.css`, the `:root` block | Browser custom properties                 |
| SCSS         | `packages/scss/src/_config.scss`             | Sass module, map, and `@each`             |
| Less         | `packages/less/src/config.less`              | Variables, detached ruleset, and `each()` |
| Stylus       | `packages/stylus/src/config.styl`            | Variables, hash, and iteration            |

These are **native configuration adapters over a shared CSS core**, not three separate rewrites of every selector. Each entry includes `packages/css/styles.css`, then emits a final `:root` block with the configured `--chic-*` properties and `color-scheme`. Default values match the baseline. This adds a small duplicate token block, but keeps component behavior, selector specificity, focus handling, forced colors, and upstream license notices in one place. No PostCSS transformation pipeline or framework dependency is introduced; the comparison script only uses the existing PostCSS parser to inspect output.

For example, change the `accent` entry to `#6b3fa0`, `space-3` to `1.25rem`, or `content-width` to `64rem` in your chosen config. Every existing `var(--chic-...)` consumer follows that change. The files cover the current palette, five spacing values, radius, content width, gutter, font stacks, and native control color scheme. They deliberately do not turn every fixed component dimension into a new setting. Check contrast when changing colors; setting `color-scheme` alone does not create a matching dark palette.

Keep responsive and runtime logic native. For a gutter tied to a site token, use these values in the appropriate map/ruleset/hash:

```scss
"gutter": var(--site-gutter, clamp(1rem, 4vw, 3rem)),
```

```less
gutter: ~"var(--site-gutter, clamp(1rem, 4vw, 3rem))";
```

```stylus
'gutter': unquote('var(--site-gutter, clamp(1rem, 4vw, 3rem)')),
```

Less escaping and Stylus `unquote()` prevent compile-time functions from interpreting browser expressions. SCSS uses `meta.inspect()` to retain quotes in font stacks. Runtime custom-property overrides still work; add your own stylesheet after the compiled build, or scope overrides to a subtree. No preprocessor or JavaScript is needed by consumers of the compiled CSS.

Each preprocessor package compiles itself with its own compiler's JavaScript API in a short `build.mjs` (Dart Sass, Less with `math: "parens-division"`, Stylus with `include css` so the core is copied literally). `yarn build:styles` writes `packages/scss/dist/styles.css`, `packages/less/dist/styles.css`, and `packages/stylus/dist/styles.css`; `packages/css/styles.css` is already final. Use any of these self-contained stylesheets in another site.

`mise exec -- yarn compare:styles` checks that shared selectors, declarations, their order, token coverage, and the license survive compilation, then lists intentional configuration differences. Add `--strict` to require zero token differences, useful when verifying unchanged defaults. The comparison ignores formatting, attribute quote style, and Sass's equivalent removal of redundant `calc()` wrappers inside CSS math functions. It is structural validation, not a browser screenshot or accessibility audit. `yarn check` includes regression tests and configuration-edit smoke tests while allowing intentional theme differences.

## Build Tooling

The tooling is arranged so Parcel and Yarn need as little project-specific configuration as possible, and so upgrading to Parcel 3 and Yarn 6 is mostly a version change.

- **Parcel 2, zero configuration.** There is no `.parcelrc`. Parcel only sees HTML, CSS, JavaScript, and SVG, which both Parcel 2's default configuration and Parcel 3's built-in pipeline handle without plugins. Anything Parcel 3 cannot do by default happens before Parcel runs:
  - Preprocessors compile inside their own packages (Parcel 3's defaults copy `.scss`, `.less`, and `.styl` files without compiling them).
  - `site/scripts/markdown.mjs` renders `markdown.md` with [Marked](https://marked.js.org/) (GitHub-flavored tables and strikethrough) into a full HTML page with the shared stylesheet. Parcel 2 has no default Markdown support, and Parcel 3 emits only an HTML fragment. Marked does not sanitize raw HTML: this is for trusted repository content, not user-submitted Markdown.
- **No Elm.** The playground is plain HTML with a small module script, so the Elm compiler, formatter, review rules, and the Parcel 3 build bridge are gone.
- **Yarn workspaces** use only the `workspace:` protocol and `yarn workspaces foreach` with `--all`, `--include`, `--exclude`, `--topological`, `--parallel`, `--interlaced`, and `--jobs`. `.yarnrc.yml` sets only `nodeLinker: node-modules`, for straightforward integration with the compilers and bundler. Dependency install scripts are disabled by default in this Yarn release, and none are required.
- **Watching** uses Node's built-in `node --watch-path` in each preprocessor package and `fs.watch` for Markdown; there is no extra watcher or process runner.

### Trying Parcel 3 and Yarn 6

Parcel 2 and Yarn 4 stay the defaults. Two opt-in switches make it easy to check the project against the next major versions:

- **Parcel 3:** `mise exec -- yarn dev:parcel3` or `mise exec -- yarn build:parcel3`. These set `CHIC_PARCEL=3`, and `site/scripts/parcel.mjs` then runs the `parcel3` command from [`@parcel/parcel3`](https://www.npmjs.com/package/@parcel/parcel3), Parcel's package for installing Parcel 3 beside Parcel 2. Output goes to `site/dist-parcel3/` (dev: `site/dist-dev-parcel3/`), never the Parcel 2 folders. Verified with `3.0.0-alpha.4`.
- **Yarn 6:** `mise exec -- yarn try:yarn6`. This copies the working tree (tracked and unignored files, without `yarn.lock`) to a temporary folder, sets `packageManager` to Yarn 6 there, and runs `yarn install`, `yarn check`, and `yarn build`. Your checkout and its lockfile are never changed. On failure, the copy is kept and its path printed. It needs a Yarn 6 executable: install [Yarn Switch](https://yarnpkg.com/getting-started/install) (looked up at `~/.yarn/switch/bin/yarn`), or set `YARN6` to a Yarn 6 binary. `YARN6_VERSION` overrides the pinned version. Arguments replace the default steps, for example `yarn try:yarn6 build:parcel3` to try both at once.

The known Parcel 3 difference: it removes `/*! */` comments from bundled CSS, so the upstream MIT notice in `packages/css/styles.css` does not reach the site's CSS bundle. The package builds in `packages/*/dist/` keep it either way. This is accepted while Parcel 3 is in alpha; resolve it before deploying a Parcel 3 build.

To switch permanently later: for Parcel, replace `parcel` with the 3.x version in `site/package.json` and drop `@parcel/parcel3` and the switch. For Yarn, change the version in `mise.toml` and `packageManager`, then regenerate `yarn.lock` (Yarn 6 uses a JSON lockfile).

Browser targets, set in `site/package.json`, cover the latest three releases of Chrome, Edge, Firefox, Safari, and iOS Safari.

## Formatting and Linting

- `.oxfmtrc.json` configures Oxfmt for supported project files, including JavaScript, HTML, CSS, SCSS, Less, JSON, YAML, TOML, and Markdown. Generated files are excluded through `.gitignore`; agent workspace data, reference frameworks, and the lockfile are also excluded. Oxfmt does not format Stylus.
- `stylelint.config.mjs` uses `stylelint-config-standard` for CSS and `stylelint-config-standard-scss` only for `.scss` files. `postcss-less` and `postcss-styl` parse `.less` and `.styl`/`.stylus` files, with syntax-specific adjustments to CSS-only rules. `yarn lint` checks `packages/css/*.css` and each package's `src/`, never compiled `dist/` output.

Lint parsers are separate from the installed preprocessor compilers. Stylus uses `postcss-styl`, not `stylelint-stylus`, whose current peer range does not support Stylelint 17. This provides compatible CSS-rule linting, not a complete Stylus-specific ruleset or formatter; unusual preprocessor constructs may need further scoped rule adjustments.

To apply available stylesheet fixes, run `mise exec -- yarn lint --fix`, then `mise exec -- yarn format`.

## License

Apache 2.0, see [LICENSE](./LICENSE)
