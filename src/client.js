const API_VERSION = "7.1";

/**
 * Reads the error message from a failed Azure DevOps response.
 *
 * @param {Response} response The response.
 * @returns {Promise<string>}
 */
async function describeFailure(response) {
  let message;
  try {
    message = (await response.json()).message;
  } catch {
    // The body is not JSON, for example a sign-in page.
  }
  return typeof message === "string" && message ? message : `Azure DevOps returned HTTP ${response.status}.`;
}

/**
 * Creates a client for one pull request.
 *
 * @param {object} options
 * @param {typeof fetch} options.fetch The fetch implementation.
 * @param {string} options.baseUrl The organization URL, such as `https://dev.azure.com/example`.
 * @param {string} options.project The project name or ID.
 * @param {string} options.repository The repository name or ID.
 * @param {number | string} options.pullRequestId The pull request ID.
 * @param {() => Promise<string>} options.getAccessToken Returns a bearer token.
 */
export function createClient({ fetch, baseUrl, project, repository, pullRequestId, getAccessToken }) {
  const root = [
    baseUrl.replace(/\/+$/, ""), encodeURIComponent(project), "_apis/git/repositories",
    encodeURIComponent(repository), "pullRequests", encodeURIComponent(pullRequestId),
  ].join("/");

  async function call(method, path, body) {
    const headers = { Accept: "application/json", Authorization: `Bearer ${await getAccessToken()}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    let response;
    try {
      response = await fetch(`${root}${path}?api-version=${API_VERSION}`, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      throw new Error(`Azure DevOps could not be reached: ${error.message}`, { cause: error });
    }
    // Azure DevOps answers 203 with a sign-in page when the token is not accepted.
    if (!response.ok || response.status === 203) throw new Error(await describeFailure(response));
    if (response.status === 204) return undefined;
    const text = await response.text();
    return text ? JSON.parse(text) : undefined;
  }

  return {
    /** Gets the pull request with its reviewers. */
    getPullRequest: () => call("GET", ""),

    /** Gets the pull request's comment threads. */
    getThreads: async () => (await call("GET", "/threads")).value ?? [],

    /**
     * Flags a reviewer, which Azure DevOps keeps until the reviewer votes.
     *
     * @param {string} reviewerId The reviewer's identity ID.
     */
    flag: (reviewerId) => call("PATCH", `/reviewers/${encodeURIComponent(reviewerId)}`, { isFlagged: true }),

    /**
     * Resets the votes of the given reviewers.
     *
     * @param {string[]} reviewerIds The reviewers' identity IDs.
     */
    resetVotes: (reviewerIds) => call("PATCH", "/reviewers", reviewerIds.map((id) => ({ id }))),

    /**
     * Posts one resolved comment that mentions the given reviewers.
     *
     * @param {string[]} reviewerIds The reviewers' identity IDs.
     * @param {{ again?: boolean }} [options] Whether any of them was asked before.
     */
    mention: (reviewerIds, { again = true } = {}) => call("POST", "/threads", {
      comments: [{
        parentCommentId: 0,
        commentType: "text",
        content: `${reviewerIds.map((id) => `@<${id}>`).join(" ")} Please review this pull request${again ? " again" : ""}.`,
      }],
      status: "closed",
    }),
  };
}
