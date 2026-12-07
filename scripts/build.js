import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as bundle } from "esbuild";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/**
 * Bundles the Reviewers tab into one script and copies its page and styles beside it.
 *
 * @param {object} [options]
 * @param {string} [options.outdir] The output directory, `dist` in the project by default.
 * @returns {Promise<string>} The output directory.
 */
export async function build({ outdir = path.join(root, "dist") } = {}) {
  await mkdir(outdir, { recursive: true });
  await bundle({
    entryPoints: [path.join(root, "src", "reviewers.js")],
    outfile: path.join(outdir, "reviewers.js"),
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minify: true,
    logLevel: "silent",
  });
  for (const name of ["reviewers.html", "reviewers.css"]) {
    await copyFile(path.join(root, "src", name), path.join(outdir, name));
  }
  return outdir;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Built ${path.relative(process.cwd(), await build()) || "."}.`);
}
