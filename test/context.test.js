import assert from "node:assert/strict";
import { test } from "node:test";
import { getContext } from "../src/context.js";

/**
 * Creates a fake SDK.
 *
 * @param {object} [options]
 * @param {object} [options.configuration] The tab's configuration.
 * @param {object} [options.webContext] The web context.
 * @param {object} [options.route] The route values of the host page, or nothing for no navigation service.
 * @param {string | Error} [options.location] The Git API location, or an error for no location service.
 */
function fakeSdk({ configuration, webContext = { project: { id: "project-1", name: "Example" } }, route, location = "https://example.visualstudio.com/" } = {}) {
  const requested = [];
  return {
    requested,
    getConfiguration: () => configuration,
    getWebContext: () => webContext,
    getHost: () => ({ name: "example org" }),
    getService: async (id) => {
      requested.push(id);
      if (id === "ms.vss-features.host-navigation-service" && route) return { getPageRoute: async () => ({ routeValues: route }) };
      if (id === "ms.vss-features.location-service" && !(location instanceof Error)) return { getResourceAreaLocation: async () => location };
      throw new Error(`No service ${id}.`);
    },
  };
}

test("getContext reads the pull request from the tab's configuration", async () => {
  const sdk = fakeSdk({ configuration: { pullRequestId: 42, repositoryId: "repo-1" } });

  assert.deepEqual(await getContext(sdk), {
    baseUrl: "https://example.visualstudio.com/", project: "project-1", repository: "repo-1", pullRequestId: 42,
  });
  assert.deepEqual(sdk.requested, ["ms.vss-features.location-service"]);
});

test("getContext accepts a pull request object in the configuration", async () => {
  const sdk = fakeSdk({ configuration: { pullRequest: { pullRequestId: 7, repository: { id: "repo-2" } } } });

  const context = await getContext(sdk);

  assert.equal(context.pullRequestId, 7);
  assert.equal(context.repository, "repo-2");
});

test("getContext falls back to the page route", async () => {
  const sdk = fakeSdk({ webContext: {}, route: { project: "Example", GitRepositoryName: "widgets", parameters: "42" } });

  assert.deepEqual(await getContext(sdk), {
    baseUrl: "https://example.visualstudio.com/", project: "Example", repository: "widgets", pullRequestId: 42,
  });
});

test("getContext fills only what the configuration lacks from the route", async () => {
  const sdk = fakeSdk({ configuration: { repositoryId: "repo-1" }, route: { project: "Other", GitRepositoryName: "widgets", pullRequestId: "9" } });

  const context = await getContext(sdk);

  assert.deepEqual([context.project, context.repository, context.pullRequestId], ["project-1", "repo-1", 9]);
});

test("getContext builds the organization URL when the location is unknown", async () => {
  const configuration = { pullRequestId: 42, repositoryId: "repo-1" };

  assert.equal((await getContext(fakeSdk({ configuration, location: new Error("None.") }))).baseUrl, "https://dev.azure.com/example%20org");
  assert.equal((await getContext(fakeSdk({ configuration, location: "" }))).baseUrl, "https://dev.azure.com/example%20org");
});

test("getContext fails when the pull request cannot be identified", async () => {
  const message = "Azure DevOps did not say which pull request this tab is on.";

  await assert.rejects(getContext(fakeSdk()), { message });
  await assert.rejects(getContext(fakeSdk({ route: {} })), { message });
  await assert.rejects(getContext(fakeSdk({ configuration: { pullRequestId: "abc", repositoryId: "repo-1" } })), { message });
  await assert.rejects(getContext(fakeSdk({ configuration: { pullRequestId: 42 }, route: { project: "Example" } })), { message });
});
