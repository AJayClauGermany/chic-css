# CSS Framework Research

Reviewed **2026-09-28 (UTC)**. This is a guide to selective inspiration, not a dependency proposal or a completed accessibility audit. No upstream framework code has been copied into Chic CSS.

## Direction

**Chota's visual restraint + Pico's semantic defaults + Cirrus's component breadth + a small Tachyons-inspired utility layer.** Open Props is a future token-compatibility target only. Chota remains the baseline because it already works well on the owner's personal site. Classless-first does not mean inventing semantics to avoid a useful class.

## Selection Criteria

- **Permissive code license required.** Every reference selected below has an MIT code license, checked against its license text. A directory listing or repository badge alone is not sufficient evidence.
- **Favor less-popular additions.** This pass screens new references below 5,000 GitHub stars, a research heuristic rather than a permanent project rule. Pico, Tachyons, and Open Props exceed that threshold but remain because they were explicitly requested. Stars are dated API snapshots, not quality or accessibility scores.
- **Small enough to read.** Prefer a single readable stylesheet or a few isolated modules; compressed download size does not measure implementation complexity. Larger named frameworks are component catalogs, not candidates for wholesale import.
- **Discovery, then primary sources.** Both [troxler's list][troxler] and [gabrielizalo's list][gabo] were consulted, including the latter's [Lightweight][gabo-light] and [No Longer Maintained][gabo-stalled] sections. Their categories are leads, not license or accessibility guarantees. Bootstrap, Tailwind, Bulma, and large JS component ecosystems are outside this small-reference search.

## Core References

Stars were checked on the review date. Links to licenses pin the inspected code revisions; versions describe upstream packages, not Chic CSS dependencies.

| Reference                            | Code License            |  Stars | Role and Scope                                                             |
| ------------------------------------ | ----------------------- | -----: | -------------------------------------------------------------------------- |
| [Chota][chota], v0.9.2               | [MIT][chota-license]    |  1,549 | Primary visual baseline; nine plainly named CSS modules.                   |
| [Pico][pico], v2.1.1                 | [MIT][pico-license]     | 16,871 | Classless API, native elements, forms and meaningful states.               |
| [Cirrus][cirrus], package 0.8.0      | [MIT][cirrus-license]   |  1,430 | Broad component catalog; substantially larger than the minimal references. |
| [Tachyons][tachyons], package 4.12.0 | [MIT][tachyons-license] | 11,726 | Consistent, limited utility grammar, not a utility-first foundation.       |
| [Open Props][open-props], v1.7.23    | [MIT][props-license]    |  5,528 | Optional token interoperability, not component styling.                    |

### Chota: Visual Baseline

Borrow its restrained typography, spacing, controls, cards, and small custom-property vocabulary. The [CSS entry][chota-entry] separates base, grid, forms, navigation, cards, tabs, tags, dropdowns, and utilities, making individual decisions easy to study. Preserve the visual cues without requiring its grid or component classes everywhere.

Its README's approximate 3 KB minified/gzipped claim is not a source-size budget: the v0.9.2 artifact is **18,365 minified bytes / 3,602 locally gzipped bytes**. Avoid broad class-substring matching such as `[class*="col-"]`. Its [form rules][chota-form] replace input outlines with a thin shadow; Chic should keep conspicuous `:focus-visible` feedback rather than copy this unchanged.

### Pico: Semantic Defaults

Borrow the [classless approach][pico-classless]: semantic page landmarks, labeled forms and fieldsets, and native `details`/`summary` disclosures. Its dedicated classless build is distinct from the standard build, which still offers classes. The v2.1.1 classless artifact is **71,040 minified bytes / 10,409 locally gzipped bytes**; classless does not automatically mean tiny.

Use meaningful states such as `aria-invalid="true"` for validation and `aria-busy="true"` for actual loading, avoiding a second styling-only state class. Do not copy Pico's entire Sass/theme system. **Pico's code is MIT, but its site documentation is CC BY-SA 4.0**: study and link the examples rather than treating documentation text/assets as MIT material.

### Cirrus: Component Coverage

Use the [component source][cirrus-components] and docs as a coverage checklist, translating the presentation into Chic's Chota-like visual language and semantic API. The inspected full `dist/cirrus.min.css` is **622,337 minified, uncompressed bytes**. Its [selective-build guidance][cirrus-build] reinforces why we should study components separately, not import its generated utility matrix or Sass tooling.

Cirrus's [modal][cirrus-modal] uses `:target`/classes for visibility; that alone is not modal focus management. Its tabs can be styled navigation rather than a complete tab widget, and CSS tooltip text is not a sufficient accessible-description strategy. The following is a proposed implementation order, not a promise that these components already exist:

| Stage             | Cirrus Families                                                 | Chic Translation                                                                                                                              |
| ----------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundation        | Typography, links/lists, code, buttons, forms, tables, progress | Style real elements first: `button`, labeled inputs, `fieldset`, `table`, `pre`, `code`, `progress`.                                          |
| Composition       | Cards, tiles, avatars, tags, button groups, grid, frames        | Semantic content where appropriate, with small opt-in classes for ambiguous presentations/layouts. Not every `article` is a card.             |
| Navigation        | Header/footer, breadcrumbs, pagination                          | Landmarks and labeled `nav` regions with lists/links; `aria-current="page"` for the current page.                                             |
| Native Disclosure | Accordion, simple dropdowns                                     | `details`/`summary` for disclosures; native popovers where appropriate and supported. Neither implies an ARIA menu.                           |
| Behavioral Review | Modal, tabs, menus/trees, toasts, tooltips                      | Native `dialog` for modals; each other pattern needs an explicit keyboard, focus, state, dismissal and announcement contract before adoption. |

Aim for broad coverage incrementally. A component is not complete merely because it looks like the Cirrus example.

### Tachyons: Small Escape Hatches

Borrow its [consistent spacing grammar][tachyons-spacing]: `pa2` means padding/all/scale-2, and `mt3-ns` adds a responsive suffix. The scale runs from zero through 0.25-16 rem; `-ns`, `-m`, and `-l` identify responsive variants. These are examples to learn from, not a finalized Chic naming API.

Start with a few recurring spacing, alignment and text overrides, sharing the same tokens as semantic defaults. Prefer logical block/inline properties for direction independence. Avoid generating every property, side, scale and breakpoint combination: the inspected full `css/tachyons.min.css` is **73,972 minified, uncompressed bytes**. Utilities should solve exceptions, not become mandatory markup for ordinary content.

## Small Secondary References

Keep these as optional reading, each for one distinct lesson. All are below the additional-reference screen at this snapshot. Sizes are artifact bytes, not a like-for-like performance ranking: Sakura is readable CSS, the others are minified, and Almond is the **lite** build. Gzip figures above were obtained from upstream artifacts with `gzip -n`, not by building Chic.

| Reference                   | Stars / License               | Smallness Signal                                           | Borrow / Avoid                                                                                                                                                              |
| --------------------------- | ----------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Sakura 1.5.1][sakura]      | 4,384 / [MIT][sakura-license] | `css/sakura.css`: 4,098 bytes in the inspected repository. | Very small prose, code, table and form defaults. Avoid assuming every page belongs inside its `38em` body width or copying removed input outlines.                          |
| [Tacit v1.9.7][tacit]       | 1,884 / [MIT][tacit-license]  | Tagged minified CSS: 6,557 bytes.                          | Readable form/fieldset styling without classes. Avoid its fixed-width `section` and floated `aside` layout assumptions.                                                     |
| [Almond.CSS v1.2.2][almond] | 1,168 / [MIT][almond-license] | Tagged lite minified CSS: 14,194 bytes.                    | Small HSL custom-property theme and native-element coverage. Its dialog overlay styling does not establish correct modal behavior.                                          |
| [Picnic v7.1.0][picnic]     | 3,880 / [MIT][picnic-license] | Inspected `picnic.min.css`: 39,512 bytes.                  | Near-classless defaults plus modular components. Avoid its hidden-checkbox modal behavior; hiding the control with `display: none` removes keyboard access to that control. |

Sakura and Picnic occur in both discovery lists; Tacit is in troxler's Class-less and gabrielizalo's Lightweight sections. Almond adds a useful lead from the latter's Lightweight list. Simple.css was just above this pass's screen at 5,014 stars and overlaps these semantic-baseline lessons, so the shortlist stops here rather than growing another catalog. Older references can still teach useful CSS; none is being selected as a maintained runtime dependency.

## Structure-Driven Component References

Checked **2026-11-30 (UTC)** for the portfolio and blog components (page introduction, card collections, timeline, gallery, pagination, tags, avatar, media object). Both licenses were read from the repositories' `LICENSE` files at the pinned revisions. Chic follows their ideas without copying code.

| Reference | Code License | Borrow / Avoid |
| --- | --- | --- |
| [missing.css][missing] at `b74e1c0` | [BSD-2-Clause][missing-license] | Styling keyed on structure and real ARIA (`:has()` containers, `aria-current`, roles) with a class as the alternative. Avoid its ARIA widget roles (`tablist`, `menu`, `listbox`), which need scripted keyboard behavior Chic does not ship. |
| [Spectre][spectre] at `8847251` | [MIT][spectre-license] | Coverage checklist for portfolio pieces: timeline, avatar, hero, tiles, pagination, chips. Its timeline needs four classes per item; Chic derives the same line-and-marker look from `ol > li > time`. |

The structures themselves come from HTML rather than a framework: `figure > blockquote + figcaption` for attributed quotes, `rel="tag"`, `rel="prev"`/`rel="next"`, `aria-current="page"`, and `nav` landmarks named by `aria-label`.

[missing]: https://github.com/bigskysoftware/missing
[missing-license]: https://github.com/bigskysoftware/missing/blob/b74e1c0da398b2a1ae8a91253cd45337dac12559/LICENSE
[spectre]: https://github.com/picturepan2/spectre
[spectre-license]: https://github.com/picturepan2/spectre/blob/8847251d71b4dac27e8407cbdb71ae89ce156a43/LICENSE

## Print References

Checked **2026-11-29 (UTC)** for the optional print module. Both licenses were read from the repositories' `LICENSE` files. `print.css` follows their ideas without copying code.

| Reference                    | Code License | Borrow / Avoid                                                                                                                                                                   |
| ---------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Tufte CSS][tufte], 1.9.0    | MIT          | Book typography: restrained headings, italics for lower levels, small caps to open a text, side notes in a wide margin. Avoid its web-specific width math and font files.        |
| [Gutenberg][gutenberg], 0.7.0 | MIT          | Print hygiene: written-out link URLs and abbreviations, repeated table headers, avoided breaks inside blocks, orphans and widows. Avoid its heavy `!important` resets.          |

## Accessibility and CSS-Only Boundaries

The goal is for correct HTML to be the easiest way to get good styling. Follow [WAI's principle that a role is a promise][aria-principles], not a class-name substitute.

- Prefer `button`, links with `href`, labeled native controls, `details` and `summary`. Do not add redundant roles to obtain styles, or use `role="button"` to make a generic element look clickable without implementing its behavior.
- Style real states: `:disabled`, `:checked`, `[open]`, `:focus-visible`, and truthful ARIA values. The application must keep custom ARIA state synchronized. [`aria-disabled`][aria-disabled] and `pointer-events: none` do not by themselves prevent keyboard activation.
- Use low-specificity defaults, potentially `:where(...)`, and scope page-shell layout so nested headers/sections are not accidentally restyled. Use a class for a purely visual variant rather than misusing `role="alert"`, `article`, or another semantic hook.
- Prefer [native dialog behavior][dialog] over `:target`/checkbox modal tricks. Opening modally, sensible initial focus, Escape, a visible close control, and focus return must work. Declarative invoker support must be checked across the latest three target-browser releases; small JavaScript behavior is preferable to an inaccessible CSS-only workaround.
- A theme picker may use native controls plus CSS state selectors for appearance; persistence across visits remains an application concern. Before shipping patterns, test keyboard/touch operation, screen-reader names/states, zoom/reflow, light/dark contrast, forced colors, and reduced motion. No framework's license, size, or marketing establishes accessibility compliance.

## Open Props Compatibility

[Open Props][props-docs] ships ordinary custom-property CSS and optional packs, so token consumption does **not** inherently require PostCSS. Its documentation's 4.0 kB full-bundle figure is **minified plus Brotli**, not comparable to uncompressed or gzip figures above. Do not import its optional normalize/buttons styles as a shortcut: they would introduce a competing visual baseline.

Keep a small Chic-owned semantic token surface, with an opt-in mapping to upstream primitives and standalone fallbacks. `packages/css/open-props.css` implements this boundary; for example:

```css
:root {
  --chic-space: var(--size-3, 1rem);
  --chic-radius: var(--radius-2, 0.25rem);
}
```

The [size primitives][props-sizes] provide a useful scale, but their numbers need not match Tachyons's numbers. Do not redefine upstream `--size-*` or `--radius-*` names as Chic-owned tokens. If themes override primitives within a subtree, redeclare aliases at that theme scope so they resolve there rather than inheriting root-resolved values.

[Custom-media aliases][props-media] such as `@media (--motionOK)` are separate from `var()` tokens and must not be assumed to work in all target browsers; use ordinary media queries for now. PostCSS custom-media transforms, JIT token pruning, dependency installation and build-pipeline changes are deferred.

## Reuse Rules

Study first and implement only the needed pattern. Before copying/adapting upstream code, record its repository, exact commit/tag and file, check file-specific exceptions, and retain the applicable copyright/license notices in source and distributed artifacts. Chic's Apache-2.0 license does not erase third-party MIT obligations. Check fonts, icons, images and documentation separately; a code license is not a blanket asset license.

No clones were needed for this pass. If later source review needs local copies, keep them under `inspired-css-frameworks/<project>/` with their licenses and revisions, separate from application imports. Start implementation with Chota-like semantic basics, then use the component table to add small, individually testable pieces.

[troxler]: https://github.com/troxler/awesome-css-frameworks
[gabo]: https://github.com/gabrielizalo/Awesome-CSS-Frameworks-and-UI-Libraries
[gabo-light]: https://github.com/gabrielizalo/Awesome-CSS-Frameworks-and-UI-Libraries/blob/master/Lightweight/README.md
[gabo-stalled]: https://github.com/gabrielizalo/Awesome-CSS-Frameworks-and-UI-Libraries/blob/master/NoLongerMaintained/README.md
[chota]: https://github.com/jenil/chota
[chota-license]: https://github.com/jenil/chota/blob/7d780731421fc987d8f7a1c8f66c730d8573684c/LICENSE
[chota-entry]: https://github.com/jenil/chota/blob/7d780731421fc987d8f7a1c8f66c730d8573684c/src/chota.css
[chota-form]: https://github.com/jenil/chota/blob/7d780731421fc987d8f7a1c8f66c730d8573684c/src/_form.css
[pico]: https://github.com/picocss/pico
[pico-license]: https://github.com/picocss/pico/blob/1039a4788d6abc368d5485ae6bac84a8f0e3096f/LICENSE.md
[pico-classless]: https://picocss.com/docs/classless
[cirrus]: https://github.com/Spiderpig86/Cirrus/tree/52f84b9266882593b66133e0f21c60d1c5626dbc
[cirrus-license]: https://github.com/Spiderpig86/Cirrus/blob/52f84b9266882593b66133e0f21c60d1c5626dbc/LICENSE
[cirrus-components]: https://github.com/Spiderpig86/Cirrus/tree/52f84b9266882593b66133e0f21c60d1c5626dbc/src/components
[cirrus-build]: https://cirrus-ui.netlify.app/getting-started/managing-build-size
[cirrus-modal]: https://github.com/Spiderpig86/Cirrus/blob/52f84b9266882593b66133e0f21c60d1c5626dbc/src/components/modal.scss
[tachyons]: https://github.com/tachyons-css/tachyons/tree/2cb90e90f934e405cc51f9a49ba3e1a2c74bda0c
[tachyons-license]: https://github.com/tachyons-css/tachyons/blob/2cb90e90f934e405cc51f9a49ba3e1a2c74bda0c/license
[tachyons-spacing]: https://tachyons.io/docs/layout/spacing/
[open-props]: https://github.com/argyleink/open-props/tree/530682d04327f842f56bb1ec33cf84a3cadb3876
[props-license]: https://github.com/argyleink/open-props/blob/530682d04327f842f56bb1ec33cf84a3cadb3876/LICENSE
[props-docs]: https://open-props.style/
[props-sizes]: https://github.com/argyleink/open-props/blob/530682d04327f842f56bb1ec33cf84a3cadb3876/src/props.sizes.css
[props-media]: https://github.com/argyleink/open-props/blob/530682d04327f842f56bb1ec33cf84a3cadb3876/src/props.media.css
[sakura]: https://github.com/oxalorg/sakura/tree/1.5.1
[sakura-license]: https://github.com/oxalorg/sakura/blob/1.5.1/LICENSE.txt
[tacit]: https://github.com/yegor256/tacit/tree/v1.9.7
[tacit-license]: https://github.com/yegor256/tacit/blob/v1.9.7/LICENSE.txt
[almond]: https://github.com/alvaromontoro/almond.css/tree/v1.2.2
[almond-license]: https://github.com/alvaromontoro/almond.css/blob/v1.2.2/LICENSE
[picnic]: https://github.com/franciscop/picnic/tree/v7.1.0
[picnic-license]: https://github.com/franciscop/picnic/blob/v7.1.0/LICENSE
[aria-principles]: https://www.w3.org/WAI/ARIA/apg/practices/read-me-first/
[aria-disabled]: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-disabled
[dialog]: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
[tufte]: https://github.com/edwardtufte/tufte-css
[gutenberg]: https://github.com/BafS/Gutenberg
