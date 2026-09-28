# Chic CSS

## Project Brief

Chic CSS is a personal CSS project, taking inspiration from Chota CSS, Pico CSS, Cirrus CC, and Tachyons CSS. The approach is to use opinionated classless semantic selectors, with sparing use of utility CSS to augment the current style. The unique power of the framework is to replace many styling system originally done in JS with CSS-only solutions. One big example is having a dynamic theme dropdown that is CSS-only. This minimizes the need for JS, letting it focus on things it is good at, like save and loading user preference between page loads.

To sum up, the goal is to be stylish CSS for a modern age.

## Run Locally

Install [mise](https://mise.jdx.dev/getting-started.html), then run these commands from the project root:

```sh
mise trust
mise install
mise exec -- yarn switch trust --set true "$PWD"
mise exec -- yarn install --immutable
mise exec -- yarn dev
```

Open the URL printed by Parcel (normally <http://localhost:1234>). Parcel watches the source files and updates the page as you edit. Stop the server with `Ctrl+C`.

`mise.toml` pins Node 24 LTS and [Yarn Next 6](https://v6.yarnpkg.com/concepts/yarn-6/), the Rust rewrite, at `6.0.0-rc.22`. mise installs the official Yarn release from `yarnpkg/zpm`; `package.json` pins the same version for Yarn Switch. Corepack and Yarn 4 are not used. Elm 0.19.1 and Parcel 2 are local development dependencies installed by Yarn; no global Elm or Parcel installation is needed. The first tool install and Elm compilation need internet access to download packages.

Yarn 6 is a preview. This pinned release provides binaries for Apple Silicon macOS and Linux, but not Intel macOS or native Windows. Its `yarn.lock` uses the new JSON format. Dependency install scripts remain disabled by default, with explicit exceptions for the Elm compiler and formatter in `package.json`. Yarn Switch also requires project trust before running scripts: the command above trusts only this project. Use the absolute path (`"$PWD"`), not `.` with this preview.

If mise is [activated in your shell](https://mise.jdx.dev/getting-started.html#activate-mise), you can omit `mise exec --` and use `yarn dev` directly.

## Commands

| Command                          | Purpose                                                                    |
| -------------------------------- | -------------------------------------------------------------------------- |
| `mise exec -- yarn dev`          | Start the development server with live updates.                            |
| `mise exec -- yarn check`        | Check formatting, lint Elm/styles, and type-check the application.         |
| `mise exec -- yarn format`       | Format project files with Oxfmt and Elm files with elm-format.             |
| `mise exec -- yarn format:check` | Check formatting without changing files.                                   |
| `mise exec -- yarn lint`         | Run elm-review and Stylelint.                                              |
| `mise exec -- yarn lint:elm`     | Review Elm for unused code/dependencies, debug calls, and simplifications. |
| `mise exec -- yarn lint:styles`  | Lint CSS, SCSS, Less, and Stylus files under `src/`.                       |
| `mise exec -- yarn build`        | Build the production site into `dist/`.                                    |

The production output is a static site and can be deployed to a static host. `dist/`, dependency directories, and build caches are not committed. Keep `yarn.lock` in version control for reproducible installs.

## Starting Points

- `src/index.html`: Parcel's HTML entry point and document metadata.
- `src/main.js`: The small bridge that mounts Elm into the page.
- `src/Main.elm`: A starter playground with a working counter and native HTML disclosure.
- `src/styles.css`: Plain browser CSS, mostly using semantic selectors.
- `elm.json`: Elm application dependencies.

Parcel uses its default configuration: no `.parcelrc`, custom plugins, or preprocessor build setup. Its official Elm transformer is installed explicitly so the build does not need to auto-install it. Yarn uses `node_modules` for straightforward integration with the compiler and bundler. Browser targets cover the latest three releases of Chrome, Edge, Firefox, Safari, and iOS Safari.

## Formatting and Linting

- `.oxfmtrc.json` configures Oxfmt for supported project files, including JavaScript, HTML, CSS, SCSS, Less, JSON, YAML, TOML, and Markdown. Generated files are excluded through `.gitignore`; agent workspace data, reference frameworks, and the lockfile are also excluded.
- `elm-format` formats both `src/` and `review/src/`. Oxfmt does not format Elm or Stylus.
- `review/src/ReviewConfig.elm` defines the elm-review rules. Its dependencies live in a separate `review/elm.json`, without adding review packages to the application. The first review needs internet access to download those Elm packages and compile the rules.
- `stylelint.config.mjs` uses `stylelint-config-standard` for CSS and `stylelint-config-standard-scss` only for `.scss` files. `postcss-less` and `postcss-styl` parse `.less` and `.styl`/`.stylus` files, with syntax-specific adjustments to CSS-only rules.

SCSS, Less, and Stylus linting is configured ahead of their use. These parsers do not add preprocessor compilation to Parcel. Stylus uses `postcss-styl`, not `stylelint-stylus`, whose current peer range does not support Stylelint 17. This provides compatible CSS-rule linting, not a complete Stylus-specific ruleset or formatter; unusual preprocessor constructs may need further scoped rule adjustments.

To apply available stylesheet fixes, run `mise exec -- yarn lint:styles --fix`, then `mise exec -- yarn format`. For interactive Elm fixes, run `mise exec -- yarn lint:elm --fix`.

## License

Apache 2.0, see [LICENSE](./LICENSE)
