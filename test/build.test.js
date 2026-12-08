import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { build, overview } from "../scripts/build.js";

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
  assert.equal(await readFile(path.join(outdir, "overview.md"), "utf8"), overview(await readFile(path.join(root, "README.md"), "utf8")));
});

test("overview drops the logo, title, and badges, and turns images into Markdown", () => {
  const readme = ['<img src="assets/logo.png" alt="Logo" width="160">', "", "# name", "", "[![Test](badge.svg)](run)", "", "What it does.", "", "## Usage", "", '<img src="assets/demo.gif" alt="A demo" width="900">', "", "# Not a title", "", "See [DESIGN](DESIGN.md), [Usage](#usage), and [the site](https://example.com).", ""].join("\n");

  assert.equal(overview(readme), ["What it does.", "", "## Usage", "", "![A demo](assets/demo.gif)", "", "# Not a title", "", "See [DESIGN](https://github.com/dblock/ado-rerequest-review/blob/master/DESIGN.md), [Usage](#usage), and [the site](https://example.com).", ""].join("\n"));
});

test("overview of the real README starts with the description and has no HTML images", async () => {
  const page = overview(await readFile(path.join(root, "README.md"), "utf8"));

  assert.match(page, /^An Azure DevOps extension /);
  assert.doesNotMatch(page, /<img /);
  assert.match(page, /!\[Demo: [^\]]+\]\(assets\/demo\.gif\)/);
  assert.deepEqual(
    [...page.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1]).filter((target) => !/^(https:|#|assets\/)/.test(target)),
    [],
  );
});

test("the build command writes dist and says so", async () => {
  const { stdout } = await run(process.execPath, ["scripts/build.js"], { cwd: root });

  assert.equal(stdout, "Built dist.\n");
  assert.match(await readFile(path.join(root, "dist", "reviewers.js"), "utf8"), /Re-request review/);
});
