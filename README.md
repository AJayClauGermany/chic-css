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
mise exec -- yarn switch trust --set true "$PWD"
mise exec -- yarn install --immutable
mise exec -- yarn dev
```

Open <http://localhost:1234/index.html> (Parcel 3 lists the pages at `/`). Parcel watches the source files and updates the page as you edit; `scripts/elm.mjs` recompiles Elm when a `.elm` file changes, and reports Elm compiler errors in the terminal rather than the browser. Stop the server with `Ctrl+C`.

`mise.toml` pins Node 24 LTS and [Yarn Next 6](https://v6.yarnpkg.com/concepts/yarn-6/), the Rust rewrite, at `6.0.0-rc.22`. mise installs the official Yarn release from `yarnpkg/zpm`; `package.json` pins the same version for Yarn Switch. Corepack and Yarn 4 are not used. Elm 0.19.1 and Parcel 3 (alpha) are local development dependencies installed by Yarn; no global Elm or Parcel installation is needed. The first tool install and Elm compilation need internet access to download packages.

Yarn 6 is a preview. This pinned release provides binaries for Apple Silicon macOS and Linux, but not Intel macOS or native Windows. Its `yarn.lock` uses the new JSON format. Dependency install scripts remain disabled by default, with explicit exceptions for the Elm compiler and formatter in `package.json`. Yarn Switch also requires project trust before running scripts: the command above trusts only this project. Use the absolute path (`"$PWD"`), not `.` with this preview.

If mise is [activated in your shell](https://mise.jdx.dev/getting-started.html#activate-mise), you can omit `mise exec --` and use `yarn dev` directly.

## Commands

| Command                            | Purpose                                                                    |
| ---------------------------------- | -------------------------------------------------------------------------- |
| `mise exec -- yarn dev`            | Start the development server with live updates.                            |
| `mise exec -- yarn check`          | Check formatting, lint Elm/styles, and type-check the application.         |
| `mise exec -- yarn format`         | Format project files with Oxfmt and Elm files with elm-format.             |
| `mise exec -- yarn format:check`   | Check formatting without changing files.                                   |
| `mise exec -- yarn lint`           | Run elm-review and Stylelint.                                              |
| `mise exec -- yarn lint:elm`       | Review Elm for unused code/dependencies, debug calls, and simplifications. |
| `mise exec -- yarn lint:styles`    | Lint CSS, SCSS, Less, and Stylus files under `src/`.                       |
| `mise exec -- yarn build`          | Build the production site into `dist/`.                                    |
| `mise exec -- yarn build:styles`   | Emit standalone CSS, SCSS, Less, and Stylus builds into `dist/styles/`.    |
| `mise exec -- yarn compare:styles` | Check shared-rule parity and report configured token differences.          |
| `mise exec -- yarn test:styles`    | Test configuration propagation and guard shared CSS against regressions.   |

The production output is a static site and can be deployed to a static host. `dist/`, dependency directories, and build caches are not committed. Keep `yarn.lock` in version control for reproducible installs.

## Configurable Stylesheet Experiments

Run `mise exec -- yarn dev`, open `/variants.html`, and choose Native CSS, SCSS, Less, or Stylus. The same semantic HTML remains on screen while the stylesheet changes, so open disclosures and form values survive. The baseline remains active if another stylesheet fails to load. Without JavaScript, the page still displays the plain CSS baseline and working native controls.

Edit **one configuration file for the language you want to try**:

| Version      | Configuration                       | Native mechanism                          |
| ------------ | ----------------------------------- | ----------------------------------------- |
| CSS baseline | `src/styles.css`, the `:root` block | Browser custom properties                 |
| SCSS         | `src/variants/scss/_config.scss`    | Sass module, map, and `@each`             |
| Less         | `src/variants/less/config.less`     | Variables, detached ruleset, and `each()` |
| Stylus       | `src/variants/stylus/config.styl`   | Variables, hash, and iteration            |

These are **native configuration adapters over a shared CSS core**, not three separate rewrites of every selector. Each entry includes `src/styles.css`, then emits a final `:root` block with the configured `--chic-*` properties and `color-scheme`. Default values match the baseline. This adds a small duplicate token block, but keeps component behavior, selector specificity, focus handling, forced colors, and upstream license notices in one place. No PostCSS transformation pipeline or framework dependency is introduced; the comparison script only uses the existing PostCSS parser to inspect output.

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

Parcel's official Sass and Less transformers compile the previews and watch imported configs. Stylus uses the local `parcel-transformer-stylus.mjs` with the same options as `scripts/styles.mjs`: the official Parcel 3 alpha plugin makes Stylus parse the imported CSS instead of including it literally, which collapses native `min()` values. The original playground and Markdown page continue using plain CSS.

`mise exec -- yarn build:styles` writes `chic.css`, `chic.scss.css`, `chic.less.css`, and `chic.stylus.css` to `dist/styles/`. Use one of these self-contained stylesheets in another site. This command does not build the demo site; `yarn build` builds the site with Parcel's hashed assets.

`mise exec -- yarn compare:styles` checks that shared selectors, declarations, their order, token coverage, and the license survive compilation, then lists intentional configuration differences. Add `--strict` to require zero token differences, useful when verifying unchanged defaults. The comparison ignores formatting, attribute quote style, and Sass's equivalent removal of redundant `calc()` wrappers inside CSS math functions. It is structural validation, not a browser screenshot or accessibility audit. `yarn check` includes regression tests and configuration-edit smoke tests while allowing intentional theme differences.

## Starting Points

- `src/index.html`: Parcel's HTML entry point and document metadata.
- `src/main.js`: The small bridge that mounts Elm into the page.
- `src/Main.elm`: A starter playground with a working counter and native HTML disclosure.
- `src/styles.css`: Plain browser CSS, mostly using semantic selectors, and the shared core for all experimental variants.
- `src/variants.html`: Native HTML comparison samples with a small stylesheet switcher in `src/variants.js`.
- `src/variants/`: Native preprocessor entry points and their single-file configurations.
- `src/markdown.md`: The classless Markdown baseline, available at `/markdown.html` through the playground's navigation. Edit this file to compare headings, prose, lists, quotations, code, tables, and images with no component classes or page-specific CSS.
- `elm.json`: Elm application dependencies.

Parcel extends its default configuration with one local Markdown transformer in `parcel-transformer-markdown.mjs`. Marked converts the repository-authored Markdown to HTML at build time, with GitHub-flavored tables and strikethrough enabled. The transformer supplies a classless document shell; Parcel's normal HTML pipeline bundles its shared stylesheet, local image, and page links. The development and build commands include `src/index.html`, `src/markdown.md`, and `src/variants.html` as entries. No Markdown parser or application JavaScript is needed to read the production Markdown page. Marked does not sanitize raw HTML: this pipeline is for trusted repository content, not user-submitted Markdown.

Parcel 3 has no Elm support, and its plugins cannot start the Elm compiler. `scripts/elm.mjs` runs `elm make`, wraps the output as an ES module in the ignored `src/generated/elm.js`, and `src/main.js` imports it. Production builds use `--optimize` and Elm's recommended Terser settings. `yarn dev` and `yarn build` run this step first.

This Elm bridge is temporary: the playground is planned to move off Elm. When it does, remove `scripts/elm.mjs`, the `src/generated/` ignore entry, and the `terser` dependency, and change `dev`/`build` back to plain `parcel serve`/`parcel build` with the same entries. Also remove the Elm tooling: `elm`, `elm-format`, `elm-review`, their `dependenciesMeta`, `elm.json`, `review/`, `elm-stuff/`, and the Elm steps in `check`, `format`, and `lint`.

Parcel 3 drops `/*! */` comments from CSS, so `parcel-optimizer-license.mjs` restores the upstream MIT notice from `src/styles.css` at the top of each CSS bundle. Parcel 3 runs these local plugins in an embedded QuickJS runtime, not Node. A Yarn `packageExtensions` entry in `.yarnrc.yml` keeps `debug` (used by Stylus) on CommonJS `supports-color` 7, because the ESM release fails to load there. Yarn uses `node_modules` for straightforward integration with the compiler and bundler. Browser targets cover the latest three releases of Chrome, Edge, Firefox, Safari, and iOS Safari.

## Formatting and Linting

- `.oxfmtrc.json` configures Oxfmt for supported project files, including JavaScript, HTML, CSS, SCSS, Less, JSON, YAML, TOML, and Markdown. Generated files are excluded through `.gitignore`; agent workspace data, reference frameworks, and the lockfile are also excluded.
- `elm-format` formats both `src/` and `review/src/`. Oxfmt does not format Elm or Stylus.
- `review/src/ReviewConfig.elm` defines the elm-review rules. Its dependencies live in a separate `review/elm.json`, without adding review packages to the application. The first review needs internet access to download those Elm packages and compile the rules.
- `stylelint.config.mjs` uses `stylelint-config-standard` for CSS and `stylelint-config-standard-scss` only for `.scss` files. `postcss-less` and `postcss-styl` parse `.less` and `.styl`/`.stylus` files, with syntax-specific adjustments to CSS-only rules.

Lint parsers are separate from the installed preprocessor compilers and Parcel transformers. Stylus uses `postcss-styl`, not `stylelint-stylus`, whose current peer range does not support Stylelint 17. This provides compatible CSS-rule linting, not a complete Stylus-specific ruleset or formatter; unusual preprocessor constructs may need further scoped rule adjustments.

To apply available stylesheet fixes, run `mise exec -- yarn lint:styles --fix`, then `mise exec -- yarn format`. For interactive Elm fixes, run `mise exec -- yarn lint:elm --fix`.

## License

Apache 2.0, see [LICENSE](./LICENSE)
