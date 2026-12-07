import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/**
 * Renders `assets/logo.svg` as a square PNG, the format Azure DevOps needs for the extension icon.
 *
 * @param {object} [options]
 * @param {string} [options.output] The PNG to write, `assets/logo.png` in the project by default.
 * @param {number} [options.size] The width and height in pixels.
 * @returns {Promise<string>} The path of the PNG.
 */
export async function renderLogo({ output = path.join(root, "assets", "logo.png"), size = 256 } = {}) {
  const svg = await readFile(path.join(root, "assets", "logo.svg"), "utf8");
  const png = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, png);
  return output;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Rendered ${path.relative(process.cwd(), await renderLogo())}.`);
}
