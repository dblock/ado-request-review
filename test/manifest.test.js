import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const root = path.dirname(import.meta.dirname);
const read = (name) => JSON.parse(readFileSync(path.join(root, name), "utf8"));
const manifest = read("vss-extension.json");

test("the extension manifest and package.json declare the same version", () => {
  assert.equal(manifest.version, read("package.json").version);
});

test("the extension requests only the scope it needs", () => {
  assert.deepEqual(manifest.scopes, ["vso.code_write"]);
});

test("the extension icon is the rendered logo", () => {
  assert.deepEqual(manifest.icons, { default: "assets/logo.png" });
  assert.ok(existsSync(path.join(root, "assets", "logo.png")));
  assert.ok(existsSync(path.join(root, "assets", "logo.svg")));
});

test("the Reviewers tab targets pull request tabs and points at a built page", () => {
  const [tab, ...others] = manifest.contributions;
  assert.deepEqual(others, []);
  assert.equal(tab.type, "ms.vss-web.tab");
  assert.deepEqual(tab.targets, ["ms.vss-code-web.pr-tabs"]);
  assert.equal(tab.properties.name, "Reviewers");
  assert.equal(tab.properties.uri, "dist/reviewers.html");
  assert.ok(existsSync(path.join(root, "src", "reviewers.html")));
  assert.deepEqual(manifest.files, [{ path: "dist", addressable: true }]);
});
