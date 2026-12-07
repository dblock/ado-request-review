import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { renderLogo } from "../scripts/render-logo.js";

const run = promisify(execFile);
const root = path.dirname(import.meta.dirname);

/**
 * Reads the width and height from a PNG header.
 *
 * @param {Buffer} png The PNG file.
 * @returns {{ width: number, height: number }}
 */
function dimensions(png) {
  assert.equal(png.subarray(1, 4).toString("latin1"), "PNG");
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

test("renderLogo writes a square PNG of the requested size", async (t) => {
  const outdir = await mkdtemp(path.join(os.tmpdir(), "ado-rerequest-review-logo-"));
  t.after(() => rm(outdir, { recursive: true, force: true }));
  const output = path.join(outdir, "nested", "logo.png");

  assert.equal(await renderLogo({ output, size: 64 }), output);

  assert.deepEqual(dimensions(await readFile(output)), { width: 64, height: 64 });
});

test("the logo command renders the committed icon and says so", async () => {
  const { stdout } = await run(process.execPath, ["scripts/render-logo.js"], { cwd: root });

  assert.equal(stdout, `Rendered ${path.join("assets", "logo.png")}.\n`);
  assert.deepEqual(dimensions(await readFile(path.join(root, "assets", "logo.png"))), { width: 256, height: 256 });
});
