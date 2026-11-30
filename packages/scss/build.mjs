// Compile src/styles.scss with Dart Sass. `yarn build` writes dist/styles.css.
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as sass from "sass";

// `entry` may name another file in the package, such as one that configures the build.
export async function compile(packageDir = import.meta.dirname, entry = "src/styles.scss") {
  const result = await sass.compileAsync(resolve(packageDir, entry), {
    style: "expanded",
    charset: false,
  });
  return result.css;
}

if (import.meta.main) {
  const css = await compile();
  await mkdir(resolve(import.meta.dirname, "dist"), { recursive: true });
  await writeFile(resolve(import.meta.dirname, "dist/styles.css"), css);
  console.log(`@chic-css/scss: dist/styles.css (${Buffer.byteLength(css)} bytes)`);
}
