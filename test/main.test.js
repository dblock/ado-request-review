import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import { main } from "../src/main.js";

/**
 * Creates a document with the tab's root element and a fake SDK that records calls.
 *
 * @param {object} [configuration] The tab's configuration.
 */
function setup(configuration = { pullRequestId: 42, repositoryId: "repo-1" }) {
  const { document } = new Window();
  document.body.innerHTML = '<main id="root"></main>';
  const calls = [];
  const sdk = {
    init: async (options) => { calls.push(["init", options]); },
    ready: async () => { calls.push(["ready"]); },
    notifyLoadSucceeded: async () => { calls.push(["notifyLoadSucceeded"]); },
    getConfiguration: () => configuration,
    getWebContext: () => ({ project: { id: "project-1" } }),
    getHost: () => ({ name: "example" }),
    getService: async () => { throw new Error("No service."); },
    getAccessToken: async () => "token-1",
  };
  return { document, sdk, calls, root: document.getElementById("root") };
}

test("main connects to the host and shows the pull request's reviewers", async () => {
  const { document, sdk, calls, root } = setup();
  const requests = [];
  const fetch = async (url, options) => {
    requests.push([options.method, url, options.headers.Authorization]);
    if (url.includes("/threads?")) return Response.json({ value: [] });
    return Response.json({ status: "active", reviewers: [{ id: "a", displayName: "Ana Ruiz", vote: 10 }] });
  };

  await main({ sdk, document, fetch });

  assert.deepEqual(calls, [["init", { loaded: false }], ["ready"], ["notifyLoadSucceeded"]]);
  const pullRequest = "https://dev.azure.com/example/project-1/_apis/git/repositories/repo-1/pullRequests/42";
  assert.deepEqual(requests, [["GET", `${pullRequest}?api-version=7.1`, "Bearer token-1"], ["GET", `${pullRequest}/threads?api-version=7.1`, "Bearer token-1"]]);
  assert.equal(root.querySelector(".name").textContent, "Ana Ruiz");
  assert.equal(root.querySelector("button").textContent, "Re-request review");
});

test("main shows an error when the pull request is unknown, and still finishes loading", async () => {
  const { document, sdk, calls, root } = setup({});

  await main({ sdk, document, fetch: async () => assert.fail("Nothing should be fetched.") });

  const alert = root.querySelector("[role=alert]");
  assert.equal(alert.textContent, "Azure DevOps did not say which pull request this tab is on.");
  assert.equal(root.children.length, 1);
  assert.deepEqual(calls.at(-1), ["notifyLoadSucceeded"]);
});
