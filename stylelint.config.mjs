export default {
  extends: ["stylelint-config-standard"],
  rules: {
    // CSS Overflow 5 scroll-spy state, shipped in Chromium; not yet in Stylelint's list.
    "selector-pseudo-class-no-unknown": [true, { ignorePseudoClasses: ["target-current"] }],
  },
  overrides: [
    {
      files: ["**/*.scss"],
      extends: ["stylelint-config-standard-scss"],
    },
    {
      files: ["**/*.less"],
      customSyntax: "postcss-less",
      // These CSS-only checks misinterpret Less variables, mixins, and nesting.
      rules: {
        "at-rule-no-unknown": null,
        "at-rule-prelude-no-invalid": null,
        "color-no-invalid-hex": true,
        "declaration-property-value-no-unknown": null,
        "import-notation": null,
        "no-descending-specificity": null,
        "no-duplicate-selectors": null,
        "selector-pseudo-class-no-unknown": [true, { ignorePseudoClasses: ["extend"] }],
        "unit-no-unknown": true,
      },
    },
    {
      files: ["**/*.{styl,stylus}"],
      customSyntax: "postcss-styl",
      // Stylus assignments and interpolation are not ordinary CSS declarations/selectors.
      rules: {
        "at-rule-no-unknown": null,
        "at-rule-prelude-no-invalid": null,
        "at-rule-empty-line-before": null,
        "color-no-invalid-hex": true,
        "declaration-property-value-no-unknown": null,
        "property-no-unknown": null,
        "import-notation": null,
        "selector-type-no-unknown": null,
        "no-invalid-position-declaration": null,
        "no-descending-specificity": null,
        "no-duplicate-selectors": null,
        "unit-no-unknown": true,
      },
    },
  ],
};
