# Chic CSS

## Project Brief

Chic CSS is a personal CSS project, taking inspiration from Chota CSS, Pico CSS, Cirrus CSS, and Tachyons CSS. The approach is to use opinionated classless semantic selectors, with sparing use of utility CSS to augment the current style. The unique power of the framework is to replace many styling system originally done in JS with CSS-only solutions. One big example is having a dynamic theme dropdown that is CSS-only. This minimizes the need for JS, letting it focus on things it is good at, like save and loading user preference between page loads.

To sum up, the goal is to be stylish CSS for a modern age.

## Design References

Chota is the visual baseline, Pico informs classless semantic styling, Cirrus provides the component reference, and Tachyons informs a small optional utility layer. Prefer native HTML behavior and meaningful accessibility states over extra classes or CSS-only interaction tricks. Open Props compatibility lives at the token boundary (an optional adapter file), not as a visual direction or dependency; PostCSS integration is out of scope for now. The print module follows the spirit of [Tufte CSS](https://github.com/edwardtufte/tufte-css) and [Gutenberg](https://github.com/BafS/Gutenberg).

See the [CSS framework research](./inspired-css-frameworks/RESEARCH_INDEX.md) for verified code licenses, popularity and size notes, smaller alternatives, and what to borrow or avoid. These are selective references, not frameworks to combine wholesale.

## Using Chic CSS

### Modules

Everything lives in `packages/css/` as plain CSS. Only the core is required; load the others after it.

| File               | Purpose                                                                                                                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `styles.css`       | The core: settings, derived tokens, classless element styles, the page shell, structure-driven components and their classes, and Tachyons-style utilities. No motion.                                                  |
| `motion.css`       | Transitions, dialogs and disclosures that ease open, view transitions, a spinning `aria-busy` ring, and entrance, scroll-reveal, and hover utilities. All of it is off under `prefers-reduced-motion`.                 |
| `print.css`        | Book-like printing: serif text, justification, hyphenation, first-line indents, small caps, side notes, written-out link URLs, page numbers, and no screen chrome. Adds `.no-print`, `.print-only`, and `.page-break`. |
| `open-props.css`   | Optional adapter that maps Chic settings onto Open Props sizes, radius, fonts, and easing, with Chic's values as fallbacks.                                                                                            |
| `chota-bridge.css` | Temporary migration aid: Chota's custom properties, `.row`/`.col-*`, `.nav-*`, common text utilities, and `body.dark`, answered by Chic tokens.                                                                        |

Rules sit in cascade layers (`chic.tokens`, `chic.base`, `chic.components`, `chic.motion`, `chic.print`), so any unlayered CSS you write wins without specificity fights. Utilities are unlayered on purpose and behave like ordinary classes.

### Configuration

All styling derives from one block of settings on `:root` at the top of `styles.css`. Override any of them in your own stylesheet:

```css
:root {
  --chic-primary: #6b3fa0;
  --chic-background: #fffdf8;
  --chic-font-body: var(--chic-font-serif);
  --chic-width: 64rem;
}
```

| Setting                                                                      | Default                  | Drives                                                                                                    |
| ---------------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------- |
| `--chic-color-scheme`                                                        | `light dark`             | Automatic dark mode; `light` or `dark` fixes one scheme                                                   |
| `--chic-primary`                                                             | `#127c4a`                | Links, primary buttons, focus rings, callouts, current-page markers                                       |
| `--chic-primary-dark` (optional)                                             | primary, lightened       | The primary color on dark backgrounds                                                                     |
| `--chic-background`, `--chic-background-dark`                                | `#fff`, `#18191c`        | Page and card surfaces; every tint and border is mixed from these                                         |
| `--chic-text`, `--chic-text-dark`                                            | `#333`, `#e8e8ea`        | Body text, muted text, control borders                                                                    |
| `--chic-error`, `--chic-success`                                             | `#c53030`, `#2b7a3b`     | Validation states and inline code                                                                         |
| `--chic-font-sans`, `--chic-font-serif`, `--chic-font-mono`                  | system stacks            | Font families                                                                                             |
| `--chic-font-body`, `--chic-font-heading`, `--chic-font-print`               | sans, body, serif        | Which family the page, headings, and printed pages use                                                    |
| `--chic-font-size`, `--chic-line-height`                                     | `100%`, `1.6`            | Root type size and rhythm                                                                                 |
| `--chic-heading-size`, `--chic-heading-weight`, `--chic-heading-line-height` | `2em`, `500`, `1.25`     | The `h1` size (`h2` to `h5` step down evenly to the body size), and heading weight and leading            |
| `--chic-space`                                                               | `1rem`                   | Spacing scale `--chic-space-1` to `-5` (0.25, 0.5, 1, 2, 4 times); every margin, padding, and gap follows |
| `--chic-radius`, `--chic-border-width`                                       | `0.25rem`, `1px`         | Corners and hairlines                                                                                     |
| `--chic-control-height`                                                      | `2.75rem`                | Minimum height of buttons, fields, and pagination links                                                   |
| `--chic-width`, `--chic-measure`                                             | `72rem`, `42rem`         | Page column, and the reading column used when `main` holds an `article`                                   |
| `--chic-gutter`                                                              | `clamp(1rem, 4vw, 2rem)` | Space between the page column and the window edge                                                         |
| `--chic-section-space`                                                       | 4 x space                | Distance between top-level sections of `main`                                                             |
| `--chic-grid-min`, `--chic-grid-columns`                                     | `16rem`, `3`             | Narrowest card or `.grid` column, and the most columns a section of articles uses                         |
| `--chic-gallery-min`                                                         | `12rem`                  | Narrowest gallery tile                                                                                    |
| `--chic-card-padding`, `--chic-avatar-size`                                  | 1.25 x space, `4rem`     | Card inset and `.avatar` diameter                                                                         |
| `--chic-duration`, `--chic-ease`                                             | `0.2s`, ease-out curve   | All timing in `motion.css`                                                                                |

Settings inherit, so any of them can also be set on one element to change just that part of the page: `<section style="--chic-grid-min: 20rem; --chic-card-padding: 2rem">`.

From these, the core derives role tokens such as `--chic-bg`, `--chic-fg`, `--chic-accent`, `--chic-on-accent` (black or white, whichever reads better on the accent), `--chic-subtle`, `--chic-border`, `--chic-control`, `--chic-muted`, `--chic-tint`, `--chic-danger`, `--chic-positive`, `--chic-code`, and `--chic-shadow`, using `light-dark()`, `color-mix()`, and relative colors. The default palette was checked for WCAG AA text contrast in both schemes, including links and muted text on tinted backgrounds; check again when you change colors. You can override a derived token directly too, for example `--chic-code: currentcolor` for uncolored inline code.

### Dark mode and themes

- With the default `--chic-color-scheme: light dark`, pages follow the visitor's system setting.
- `data-theme="dark"` or `data-theme="light"` on any element switches that element and its contents; on `<html>` it switches the page.
- Any element with a `data-theme` attribute re-derives the palette from settings set on it: `<section data-theme style="--chic-primary: #6b3fa0">`.
- Theme pickers need no JavaScript (next section).

### State without JavaScript

HTML carries the structure, CSS handles style and temporary state, and JavaScript is only for what CSS cannot do, such as remembering a choice. Everything below works with JavaScript disabled in current Chromium; other browsers fall back as noted. `yarn test:browser` checks each one in Chromium with JavaScript turned off.

| What                  | Markup                                                                                                                                                     | Without support                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Theme picker          | `data-theme-picker` on a `select` or radio group (`auto`/`light`/`dark`), or on one checkbox with `value="dark"`; `value="toggle"` flips the system scheme | Works wherever `:has()` does (all current engines) |
| Remembering the theme | Optional: `site/src/theme.js` stores the picker's value; it is the only script involved                                                                    | Choice lasts for the page                          |
| Dialog                | `<button commandfor="id" command="show-modal">` and a `dialog`                                                                                             | Needs a one-line `showModal()`                     |
| Popover and menus     | `<button popovertarget="id">` and an element with `popover`; it is anchored below its button                                                               | Opens centered                                     |
| Collapsing site menu  | `popover` on the header `nav` and a `popovertarget` button right before it: inline on wide screens, a menu below 48rem                                     | Opens centered                                     |
| Scroll-spy            | A `nav` of in-page links in `main`, `aside`, or `details`, or a header/footer menu whose links are all in-page: the section in view is marked              | No marking                                         |
| Carousel              | `ul.carousel` with `aria-label`: CSS-generated dots and previous/next buttons                                                                              | A swipeable, snapping strip                        |
| Disclosure, accordion | `details`/`summary`; `details name="group"` for exclusive panels                                                                                           | Already everywhere                                 |
| Followed footnote     | Links to `role="doc-endnotes"` or Markdown footnote items highlight the target                                                                             | Already everywhere                                 |
| Form feedback         | `:user-invalid` and `aria-invalid` border the field and color its hint                                                                                     | Already everywhere                                 |

### Structure conventions

Styling follows the HTML you already write:

- `body > header`, `main`, and `footer` share a centered column of `--chic-width`. The first link in `body > header` is the brand, a `nav` in any header or footer is a horizontal menu, and `aria-current="page"` marks the current link. A first in-page link in `body` is a skip link, hidden until focused.
- A `main` that directly contains an `article` is a reading page and narrows to `--chic-measure`. `article > header` paragraphs are metadata, `article > footer` is separated by a rule, and articles directly in `main` (a blog index) are separated from each other.
- A `header` directly in `main` introduces the page: a larger `h1` and a lead paragraph (add `tc` to center it). Top-level `section`s of `main` are set `--chic-section-space` apart.
- A top-level `section` holding two or more `article`s is a collection: the articles become cards in a responsive grid of at most `--chic-grid-columns` columns, and the section's heading and other content span it. Leading media runs to a card's edges.
- An `ol` whose items each start with a `time` is a timeline. A `figure` holding a `blockquote` is an attributed quote; a `figure` holding several images is a gallery of evenly cropped tiles.
- `nav[aria-label="Pagination"]` lays out `rel="prev"` and `rel="next"` links (with arrows), a list of page links, or both; `aria-current="page"` marks the current page. A `rel="tag"` link is a tag.
- An `aside` inside an `article` is a callout on screen and a side note in the margin when printed.
- `nav[aria-label="Breadcrumb"] > ol` gets separators; `hgroup` paragraphs are subtitles; `role="doc-endnotes"` or a Markdown footnotes section is set small.
- Forms: labels sit above controls, a `small` right after a control is its hint, `:user-invalid` and `aria-invalid` show errors (and color the hint), and submit buttons are primary while other buttons are neutral, as in Chota. `role="group"` and `role="search"` join controls into one row.
- YouTube and Vimeo embeds keep a 16:9 shape at any width; `aria-busy="true"` shows a progress ring.

### Opt-in components and utilities

Structure comes first; classes are for markup that cannot follow it. Each structural component has a class that gives the same look anywhere: `.hero` (page introduction), `.grid` with `.card` (a collection of cards), `.timeline`, `.gallery` (also for linked images in a list), `.pagination`, and `.tag`.

Other components: `.cluster` (wrapping row without bullets), `.media` (image or avatar beside text), `.avatar` (round, cropped image), button modifiers `.primary`, `.outline`, `.clear`, `.button` for links, `.container`, `table.striped`, and `.carousel`.

Utilities use the Tachyons grammar on Chic tokens with logical properties (`v`/`h` mean block/inline, `t`/`b` block start/end, `l`/`r` inline start/end): spacing `ma pa mv pv mh ph mt mb ml mr pt pb pl pr gap` with steps `0`–`5`, plus `center`, `ml-auto`, `mr-auto`; layout `dn di db dib flex inline-flex flex-wrap flex-column flex-auto flex-none items-* justify-*`; type `f1`–`f7 tl tc tr b fw5 fw6 normal i ttu tracked lh-solid lh-title lh-copy sans-serif serif code measure nowrap truncate`; color `accent muted danger positive color-inherit bg-subtle bg-surface bg-tint bg-accent`; shape `ba bt bb bn br0 br1 br2 br-100 br-pill shadow-1`; size `w1`–`w5 h1`–`h5 w-100 w-auto mw-100 mw-none aspect-16x9 aspect-4x3 aspect-1x1`; and `list overflow-auto overflow-hidden clip`. `motion.css` adds `fade-in slide-up scale-in reveal dim grow lift` (stagger with `--chic-delay`).

### Migrating from Chota

1. Swap Chota's stylesheet for `styles.css` (plus `motion.css` and `print.css` if wanted) and add `chota-bridge.css`. Existing `.row`, `.col-*`, `.nav` wrappers, `.text-center`, `.is-center`, `.hide-pr`, Chota's custom properties in your own CSS, and a `body.dark` theme class keep working. Check a live site first with `node scripts/restyle.mjs <url> --keep your.css --modules styles,motion,print,chota-bridge`.
2. Chota sets `html { font-size: 62.5% }`, so its `1rem` is 10px; Chic keeps the browser's 16px. Divide rem lengths in your own CSS by 1.6.
3. Convert templates at your own pace, then delete the bridge:

| Chota                                                          | Chic                                                             |
| -------------------------------------------------------------- | ---------------------------------------------------------------- |
| `nav.nav > .container > .nav-left…`                            | `body > header` with a brand link, a `nav`, and any controls     |
| `.row` + `.col`, `.col-6`                                      | `.grid` around the items (or nothing, when items simply stack)   |
| `.text-center`, `.is-center`                                   | `.tc`, or `.flex .items-center .justify-center`                  |
| `.button.primary`, `.button.outline`                           | `.button.primary`, `.button.outline` (unchanged)                 |
| `.card`, `.tag`, `.container`                                  | unchanged                                                        |
| `.hide-pr`, `.is-hidden`, `.is-full-width`                     | `.no-print` (print.css), `.dn`, `.w-100`                         |
| `.text-primary`, `.text-grey`                                  | `.accent`, `.muted`                                              |
| `body.dark`                                                    | `data-theme="dark"` on `<html>`, or `<select data-theme-picker>` |
| `--color-primary`, `--color-lightGrey`, `--bg-secondary-color` | `--chic-accent`, `--chic-border`, `--chic-subtle`                |

### Open Props

Chic never requires Open Props and never redefines its names. To share an Open Props theme, load Open Props, then `styles.css`, then `open-props.css`, which maps `--chic-space` to `--size-3`, `--chic-radius` to `--radius-2`, the font stacks to `--font-sans`/`--font-serif`/`--font-mono`, and `--chic-ease` to `--ease-3`, each with Chic's own value as the fallback. Add lines such as `--chic-primary: var(--green-9, #127c4a)` to adopt more.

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

| Workspace                 | Package            | Contents                                                                          |
| ------------------------- | ------------------ | --------------------------------------------------------------------------------- |
| `packages/css/`           | `@chic-css/css`    | `styles.css` (the core and shared source of every build) and the optional modules |
| `packages/scss/`          | `@chic-css/scss`   | `src/` Sass entry and config, compiled by `build.mjs` to `dist/`                  |
| `packages/less/`          | `@chic-css/less`   | `src/` Less entry and config, compiled by `build.mjs` to `dist/`                  |
| `packages/stylus/`        | `@chic-css/stylus` | `src/` Stylus entry and config, compiled by `build.mjs` to `dist/`                |
| `site/`                   | `@chic-css/site`   | Overview, references, example sites, and variant comparison pages (Parcel)        |
| `scripts/` (project root) | none               | Parity checks, tests, proofs, screenshots, and the restyle preview                |

- `site/src/index.html`: The overview: modules, settings, and structure conventions, styled by Chic itself.
- `site/src/elements.html`: The element reference. Every native element, input type, and state the stylesheet targets, with no classes or JavaScript, including a right-to-left section for checking logical properties. When you add or change a rule, make sure its element appears here.
- `site/src/components.html`: Every opt-in class: buttons, joined controls, cards, tags, themed sections, utilities, motion utilities, and a dialog.
- `site/src/portfolio.html`, `blog.html`, `post.html`: An example personal site (homepage, blog index, and blog post with comments) in plain semantic HTML. The post shows the reading layout and is the best page to print.
- `site/src/markdown.md`: The classless Markdown baseline, served as `/markdown.html` inside an `article`.
- `site/src/variants.html`: Native HTML comparison samples, with a small stylesheet switcher in `site/src/variants.js`.
- `site/src/theme.js`: Remembers the theme picker's choice; the picker itself works without it.

Pages reference stylesheets by package, for example `<link rel="stylesheet" href="npm:@chic-css/css/styles.css">` or `new URL("npm:@chic-css/less/dist/styles.css", import.meta.url)`. Yarn links the workspaces into `node_modules`, so this resolves to the local packages.

## Commands

| Command                                           | Purpose                                                                                 |
| ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `mise exec -- yarn dev`                           | Start the development server with live updates.                                         |
| `mise exec -- yarn check`                         | Check formatting, lint styles, and run the stylesheet tests, proofs, and browser tests. |
| `mise exec -- yarn format`                        | Format project files with Oxfmt.                                                        |
| `mise exec -- yarn format:check`                  | Check formatting without changing files.                                                |
| `mise exec -- yarn lint`                          | Lint CSS, SCSS, Less, and Stylus sources with Stylelint.                                |
| `mise exec -- yarn build`                         | Build every package, then the production site into `site/dist/`.                        |
| `mise exec -- yarn dev:parcel3` / `build:parcel3` | Run the site on the Parcel 3 preview instead of Parcel 2.                               |
| `mise exec -- yarn try:yarn6`                     | Install, check, and build a temporary copy with Yarn 6.                                 |
| `mise exec -- yarn screenshots`                   | Capture every page from the running dev server into `screenshots/`.                     |
| `node scripts/restyle.mjs <url>`                  | Preview any site with Chic in place of its stylesheets, into `restyle/`.                |
| `mise exec -- yarn build:styles`                  | Build only the SCSS, Less, and Stylus packages into `packages/*/dist/`.                 |
| `mise exec -- yarn compare:styles`                | Check shared-rule parity and report configured token differences.                       |
| `mise exec -- yarn test:styles`                   | Test configuration propagation and guard shared CSS against regressions.                |
| `mise exec -- yarn prove`                         | Prove the `@prove` contracts in the CSS, HTML, and JavaScript.                          |
| `mise exec -- yarn test:proofs`                   | Check that the prover rejects broken code.                                              |
| `mise exec -- yarn test:browser`                  | Check stateful features in Chromium with JavaScript disabled.                           |
| `mise exec -- yarn workspace <name> <script>`     | Run one package's script, for example `yarn workspace @chic-css/less build`.            |

## Visual Review

With `yarn dev` running, `mise exec -- yarn screenshots` captures every page (each `site/src/*.html` plus the Markdown page) at desktop and mobile widths into `screenshots/`, which is not committed. It reports console errors, failed requests, and horizontal overflow, and exits with an error if it finds any.

`--reference` renders the same HTML with the research stylesheets in `inspired-css-frameworks/` instead of Chic CSS, to compare the baseline against its references: for example `yarn screenshots --reference chic,chota,pico --pages markdown,elements`. Use `all` for every reference and `browser` for no stylesheet at all. Class-based components in those frameworks do not apply to Chic's markup, so compare element defaults rather than layout. Other options: `--pages`, `--viewports desktop,mobile`, `--scheme dark` (files end in `-dark`), `--media print` (print styles, files end in `-print`), `--no-js` (JavaScript disabled, files end in `-nojs`), `--scale 2`, and `--url`.

`node scripts/restyle.mjs <url>...` loads existing pages, saves them as they are, then removes their stylesheets (except those matched by `--keep`), injects the local Chic modules named by `--modules`, and saves them again into `restyle/`, reporting horizontal overflow. Use it to judge how far a site is from a drop-in switch.

The script uses [Playwright](https://playwright.dev/), pinned as a development dependency. Its browser is a separate download: run `mise exec -- yarn playwright install chromium` once (it needs internet access). When upgrading Playwright, run that again, because each version expects its own browser build.

## Proofs

Tests check examples. `yarn prove` goes further: it proves a claim for _every_ value it allows, or prints one that breaks it. For instance, no primary color can take button text below AA contrast, 4.5:1 (3.6:1 while hovered), and the page column cannot overflow any screen wider than `4rem`, at any zoom level.

None of the languages here has formal verification built in, so the claims are comments beside the code they describe, in one notation for all of them:

```css
/*
 * @prove spacing-scale: each step is larger than the one before.
 *   forall --chic-space
 *   requires 0px < var(--chic-space)
 *   ensures var(--chic-space-1) < var(--chic-space-2) < var(--chic-space-3)
 */
```

| Language           | Built in                                               | How it is proved here                                                                                                                                                      |
| ------------------ | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CSS                | Nothing                                                | Sizes become real arithmetic, with the viewport and font sizes as unknowns. Contrast is bounded with interval arithmetic over the whole RGB cube.                          |
| SCSS, Less, Stylus | Only compile-time checks (`@error`, `when`, `error()`) | The real compiler runs with every setting an unknown, passed in the language's own way. The core's contracts survive compilation and are proved again on the compiled CSS. |
| HTML               | Nothing                                                | Each `:checked` is a true-or-false unknown; `:has()` rules and the cascade become logic, so every state of a page's theme picker is covered.                               |
| JavaScript         | Nothing                                                | Small pure functions are read from the source and become string and regular expression logic.                                                                              |

Everything except contrast goes to the [Z3](https://github.com/Z3Prover/z3) solver as [SMT-LIB](https://smt-lib.org/), a format solvers share: `yarn prove --emit <dir>` writes the queries so another solver can check them. A contract may use:

- `forall`: the settings (or JavaScript parameters) the claim holds for. Other settings keep their defaults.
- `requires`: an assumption. The defaults of every build must meet it, and assumptions that contradict each other are an error.
- `ensures`: the claim. In CSS, compare values with `<`, `<=`, `>`, `>=`, using `prop(<selector>, <property>)` for a declaration and `contrast(a, b) >= n` for WCAG contrast. In HTML, write `<selector> implies light`, `dark`, or `system`. In JavaScript, write a JavaScript condition.
- `scheme`: `light` or `dark`, for contrast claims that hold in only one of them.

What a proof does not cover: it is about the formulas in the source, not the browser's layout engine. `prop()` reads rules written for exactly that selector, so it does not see other rules that match the same element. The color model is checked against Chromium in `yarn test:browser`. For the preprocessors, the unknowns are `var()` references, so a compiler that treats some literal value specially would go unnoticed; `yarn test:styles` covers examples of those. Syntax the prover does not know fails the proof instead of being skipped.

Existing tools were not a fit: [LemmaScript](https://github.com/midspiral/LemmaScript) proves annotated TypeScript through Dafny or Lean but needs those toolchains, and [Cassius](https://homes.cs.washington.edu/~mernst/pubs/verify-layout-pldi2018.pdf) (CSS layout) is a research prototype. No tool was found for Sass, Less, or Stylus.

The prover is `scripts/prove.mjs` and `scripts/prove/`. `yarn test:proofs` breaks the code on purpose and checks that the right theorem fails.

## Deployment

The production site is static and can be deployed from `site/dist/` to any static host. `dist*/` output folders, dependency directories, build caches, and the rendered `site/src/markdown.html` are not committed. Keep `yarn.lock` in version control for reproducible installs.

## Configurable Stylesheet Experiments

Run `mise exec -- yarn dev`, open `/variants.html`, and choose Native CSS, SCSS, Less, or Stylus. The same semantic HTML remains on screen while the stylesheet changes, so open disclosures and form values survive. The baseline remains active if another stylesheet fails to load. Without JavaScript, the page still displays the plain CSS baseline and working native controls.

Each package exposes the settings the way its language expects, so **override them from your own entry file**, or edit the defaults in the package's configuration file:

| Version      | Configuration                                | Native mechanism                                             |
| ------------ | -------------------------------------------- | ------------------------------------------------------------ |
| CSS baseline | `packages/css/styles.css`, the `:root` block | Browser custom properties                                    |
| SCSS         | `packages/scss/src/_config.scss`             | `!default` module variables, configured with `@use ... with` |
| Less         | `packages/less/src/config.less`              | `@chic-*` variables; a later definition wins                 |
| Stylus       | `packages/stylus/src/config.styl`            | A hash of defaults; `chic-*` variables defined first win     |

```scss
@use "@chic-css/scss/src/styles" as chic with (
  $primary: #6b3fa0,
  $space: 1.25rem,
  $gutter: var(--site-gutter, clamp(1rem, 4vw, 2rem))
);

[data-theme="brand"] {
  @include chic.theme(
    (
      primary: #b4005a,
      radius: 1rem,
    )
  );
}

.note {
  padding: chic.space(3);
  border-color: chic.token(border);
}
```

```less
@import "@chic-css/less/src/styles.less";
@chic-primary: #6b3fa0;
@chic-space: 1.25rem;
@chic-gutter: ~"var(--site-gutter, clamp(1rem, 4vw, 2rem))";

[data-theme="brand"] {
  .chic-theme({ primary: #b4005a; radius: 1rem; });
}
```

```stylus
chic-primary = #6b3fa0
chic-space = 1.25rem
chic-gutter = unquote('var(--site-gutter, clamp(1rem, 4vw, 2rem))')
@require '@chic-css/stylus/src/styles'

[data-theme="brand"]
  chic-theme({ primary: #b4005a, radius: 1rem })

.note
  border-color chic(border)
```

These are **native configuration adapters over a shared CSS core**, not three separate rewrites of every selector. Each entry includes `packages/css/styles.css`, then emits a final `:root` block with the configured `--chic-*` settings (including `--chic-color-scheme`). Default values match the baseline. This adds a small duplicate token block, but keeps component behavior, selector specificity, focus handling, forced colors, and upstream license notices in one place. No PostCSS transformation pipeline or framework dependency is introduced; the comparison script only uses the existing PostCSS parser to inspect output.

Every color, space, and font derives from these settings, so nothing else needs editing. The optional `primary-dark` setting (`$primary-dark`, `@chic-primary-dark`, `chic-primary-dark`) chooses the dark-mode primary yourself. Check contrast when changing colors. The helpers (`theme`, `token`, `space` in Sass; `.chic-theme()` in Less; `chic-theme()` and `chic()` in Stylus) only read and write `--chic-*` custom properties, so they follow dark mode and `data-theme` like the core. Keep responsive and runtime logic native, as in the gutter above.

Less escaping and Stylus `unquote()` prevent compile-time functions from interpreting browser expressions. SCSS uses `meta.inspect()` to retain quotes in font stacks. Runtime custom-property overrides still work; add your own stylesheet after the compiled build, or scope overrides to a subtree. No preprocessor or JavaScript is needed by consumers of the compiled CSS.

Each preprocessor package compiles itself with its own compiler's JavaScript API in a short `build.mjs` (Dart Sass, Less with `math: "parens-division"`, Stylus with `include css` so the core is copied literally). `yarn build:styles` writes `packages/scss/dist/styles.css`, `packages/less/dist/styles.css`, and `packages/stylus/dist/styles.css`; `packages/css/styles.css` is already final. Use any of these self-contained stylesheets in another site; the optional modules in `packages/css/` read the same tokens, so they work with every build unchanged.

`mise exec -- yarn compare:styles` checks that shared selectors, declarations, their order, token coverage, and the license survive compilation, then lists intentional configuration differences. Add `--strict` to require zero token differences, useful when verifying unchanged defaults. The comparison ignores formatting, attribute quote style, and Sass's equivalent removal of redundant `calc()` wrappers inside CSS math functions. It is structural validation, not a browser screenshot or accessibility audit. `yarn check` includes regression tests and configuration-edit smoke tests while allowing intentional theme differences. A further test checks that every `--chic-*` token used by the core or a module is declared by the core's settings or derived tokens, so the single configuration root stays complete.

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
