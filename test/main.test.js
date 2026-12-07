import assert from "node:assert/strict";
import { test } from "node:test";
import { main } from "../src/main.js";

test("main initializes the SDK, renders, and reports that it loaded", async () => {
  const calls = [];
  const sdk = {
    init: async (options) => calls.push(["init", options]),
    ready: async () => calls.push(["ready"]),
    notifyLoadSucceeded: async () => calls.push(["notifyLoadSucceeded"]),
  };
  const root = { textContent: "" };
  const document = { getElementById: (id) => (id === "root" ? root : null) };

  await main({ sdk, document });

  assert.deepEqual(calls, [["init", { loaded: false }], ["ready"], ["notifyLoadSucceeded"]]);
  assert.equal(root.textContent, "Re-requesting reviews is not implemented yet.");
});
