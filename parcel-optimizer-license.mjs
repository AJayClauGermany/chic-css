import { Optimizer } from "@parcel/plugin";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Parcel 3's CSS pipeline drops /*! */ comments, including the upstream MIT notices
// that must ship with src/styles.css. Every stylesheet in this project includes that
// file, so restore its leading notice at the top of each CSS bundle.
export default new Optimizer({
  optimize({ contents, map, options }) {
    const source = readFileSync(join(options.projectRoot, "src/styles.css"), "utf8");
    const notice = source.match(/^\/\*![\s\S]*?\*\//)?.[0];
    const code = new TextDecoder().decode(contents);
    if (!notice || code.includes(notice)) return { contents, map };
    const header = `${notice}\n`;
    return {
      contents: header + code,
      // Shift the existing mappings down past the inserted lines.
      map: map && { ...map, mappings: ";".repeat(header.split("\n").length - 1) + map.mappings },
    };
  },
});
