import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "../src/client.js";

const ROOT = "https://dev.azure.com/example/My%20Project/_apis/git/repositories/repo-1/pullRequests/42";

/**
 * Creates a client whose fetch records requests and answers with the given responses in order.
 *
 * @param {...(Response | Error)} responses The responses, or errors to reject with.
 */
function setup(...responses) {
  const requests = [];
  const fetch = async (url, options) => {
    requests.push({ url, ...options });
    const response = responses.shift();
    if (response instanceof Error) throw response;
    return response;
  };
  const client = createClient({
    fetch, baseUrl: "https://dev.azure.com/example/", project: "My Project", repository: "repo-1", pullRequestId: 42,
    getAccessToken: async () => "token-1",
  });
  return { client, requests };
}

test("getPullRequest reads the pull request with a bearer token", async () => {
  const { client, requests } = setup(Response.json({ status: "active", reviewers: [] }));

  assert.deepEqual(await client.getPullRequest(), { status: "active", reviewers: [] });

  assert.deepEqual(requests, [{
    url: `${ROOT}?api-version=7.1`, method: "GET", body: undefined,
    headers: { Accept: "application/json", Authorization: "Bearer token-1" },
  }]);
});

test("resetVotes patches the reviewers with only their IDs", async () => {
  const { client, requests } = setup(new Response(null, { status: 204 }));

  assert.equal(await client.resetVotes(["a", "b"]), undefined);

  assert.equal(requests[0].url, `${ROOT}/reviewers?api-version=7.1`);
  assert.equal(requests[0].method, "PATCH");
  assert.equal(requests[0].headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(requests[0].body), [{ id: "a" }, { id: "b" }]);
});

test("resetVotes accepts an empty successful response with status 200", async () => {
  const { client } = setup(new Response("", { status: 200 }));

  assert.equal(await client.resetVotes(["a"]), undefined);
});

test("a successful call still rejects invalid JSON in a nonempty response", async () => {
  const { client } = setup(new Response("<html>", { status: 200 }), new Response(" ", { status: 200 }));

  await assert.rejects(client.resetVotes(["a"]), SyntaxError);
  await assert.rejects(client.resetVotes(["a"]), SyntaxError);
});

test("mention posts one resolved comment that mentions every reviewer", async () => {
  const { client, requests } = setup(Response.json({ id: 7 }));

  assert.deepEqual(await client.mention(["a", "b"]), { id: 7 });

  assert.equal(requests[0].url, `${ROOT}/threads?api-version=7.1`);
  assert.equal(requests[0].method, "POST");
  assert.deepEqual(JSON.parse(requests[0].body), {
    comments: [{ parentCommentId: 0, commentType: "text", content: "@<a> @<b> Please review this pull request again." }],
    status: "closed",
  });
});

test("mention leaves out \"again\" for a first request", async () => {
  const { client, requests } = setup(Response.json({ id: 7 }));

  await client.mention(["a"], { again: false });

  assert.equal(JSON.parse(requests[0].body).comments[0].content, "@<a> Please review this pull request.");
});

test("getThreads reads the pull request's comment threads", async () => {
  const { client, requests } = setup(Response.json({ value: [{ id: 1 }], count: 1 }), Response.json({}));

  assert.deepEqual(await client.getThreads(), [{ id: 1 }]);
  assert.deepEqual(await client.getThreads(), []);

  assert.equal(requests[0].url, `${ROOT}/threads?api-version=7.1`);
  assert.equal(requests[0].method, "GET");
});

test("flag patches one reviewer without a vote", async () => {
  const { client, requests } = setup(Response.json({ id: "a b", isFlagged: true }));

  await client.flag("a b");

  assert.equal(requests[0].url, `${ROOT}/reviewers/a%20b?api-version=7.1`);
  assert.equal(requests[0].method, "PATCH");
  assert.deepEqual(JSON.parse(requests[0].body), { isFlagged: true });
});

test("a failed call reports the message from Azure DevOps", async () => {
  const { client } = setup(Response.json({ message: "TF401027: You need the Git 'PullRequestContribute' permission." }, { status: 403 }));

  await assert.rejects(client.resetVotes(["a"]), { message: "TF401027: You need the Git 'PullRequestContribute' permission." });
});

test("a failed call without a JSON message reports the status", async () => {
  const { client } = setup(new Response("<html>", { status: 500 }), Response.json({ message: "" }, { status: 404 }));

  await assert.rejects(client.getPullRequest(), { message: "Azure DevOps returned HTTP 500." });
  await assert.rejects(client.getPullRequest(), { message: "Azure DevOps returned HTTP 404." });
});

test("a sign-in page answered with 203 is a failure", async () => {
  const { client } = setup(new Response("<html>Sign in</html>", { status: 203 }));

  await assert.rejects(client.getPullRequest(), { message: "Azure DevOps returned HTTP 203." });
});

test("a network failure says Azure DevOps could not be reached", async () => {
  const cause = new TypeError("Failed to fetch");
  const { client } = setup(cause);

  await assert.rejects(client.getPullRequest(), { message: "Azure DevOps could not be reached: Failed to fetch", cause });
});
