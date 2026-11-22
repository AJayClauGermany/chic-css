import { Transformer } from "@parcel/plugin";
import stylus from "stylus";

// Replaces @parcel/transformer-stylus 3.0.0-alpha.3, which defines a url() resolver.
// With a resolver, Stylus parses `@import "*.css"` as Stylus instead of including it
// literally, and evaluates native CSS min() itself. Use the same options as
// scripts/styles.mjs so Parcel previews match `yarn build:styles`. Parcel tracks the
// files Stylus reads, so config edits still rebuild.
export default new Transformer({
  transform({ asset }) {
    asset.type = "css";
    asset.setCode(
      stylus(asset.getCode()).set("filename", asset.filePath).set("include css", true).render(),
    );
    return [asset];
  },
});
