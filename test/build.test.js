import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { build } from "../scripts/build.js";

const run = promisify(execFile);
const root = path.dirname(import.meta.dirname);

test("build writes a self-contained script and its page", async (t) => {
  const outdir = await mkdtemp(path.join(os.tmpdir(), "ado-rerequest-review-build-"));
  t.after(() => rm(outdir, { recursive: true, force: true }));

  assert.equal(await build({ outdir }), outdir);

  const script = await readFile(path.join(outdir, "reviewers.js"), "utf8");
  assert.doesNotMatch(script, /\bimport\s*[{*"']|\brequire\(/);
  assert.match(script, /Re-request review/);
  const page = await readFile(path.join(outdir, "reviewers.html"), "utf8");
  assert.match(page, /<script src="reviewers\.js"><\/script>/);
  assert.match(page, /<link rel="stylesheet" href="reviewers\.css">/);
  assert.match(await readFile(path.join(outdir, "reviewers.css"), "utf8"), /\.reviewer \{/);
});

test("the build command writes dist and says so", async () => {
  const { stdout } = await run(process.execPath, ["scripts/build.js"], { cwd: root });

  assert.equal(stdout, "Built dist.\n");
  assert.match(await readFile(path.join(root, "dist", "reviewers.js"), "utf8"), /Re-request review/);
});
