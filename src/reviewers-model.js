const VOTES = new Map([
  [10, { label: "Approved", tone: "success" }],
  [5, { label: "Approved with suggestions", tone: "success" }],
  [0, { label: "No vote", tone: "neutral" }],
  [-5, { label: "Waiting for author", tone: "warning" }],
  [-10, { label: "Rejected", tone: "error" }],
]);

/**
 * Describes a reviewer's vote.
 *
 * @param {number} vote The vote, from -10 to 10.
 * @returns {{ label: string, tone: "success" | "neutral" | "warning" | "error" }}
 */
export function describeVote(vote) {
  return VOTES.get(vote) ?? { label: `Vote ${vote}`, tone: "neutral" };
}

/**
 * Says whether a review was requested from a reviewer and is still outstanding.
 *
 * Azure DevOps removes the flag when the reviewer votes.
 *
 * @param {{ vote: number, isFlagged?: boolean }} reviewer The reviewer.
 * @returns {boolean}
 */
export function isRequested(reviewer) {
  return reviewer.vote === 0 && reviewer.isFlagged === true;
}

const REQUEST = /^((?:@<[0-9a-f-]+>\s*)+)Please review this pull request(?: again)?\.$/i;

/**
 * Finds the latest request for each reviewer in the comments that this extension posted.
 *
 * @param {Array<{ isDeleted?: boolean, comments?: Array<{ content?: string, publishedDate?: string, author?: { displayName?: string } }> }>} threads The pull request's comment threads.
 * @returns {Map<string, { by?: string, at?: string }>} The requests by lowercase reviewer ID.
 */
export function findRequests(threads) {
  const requests = new Map();
  for (const thread of threads) {
    const [comment] = thread.comments ?? [];
    const match = thread.isDeleted || comment?.isDeleted ? null : REQUEST.exec(comment?.content ?? "");
    if (!match) continue;
    const request = { by: comment.author?.displayName, at: comment.publishedDate };
    for (const [, id] of match[1].matchAll(/@<([^>]+)>/g)) {
      const key = id.toLowerCase();
      const earlier = requests.get(key);
      if (!earlier || String(earlier.at ?? "") <= String(request.at ?? "")) requests.set(key, request);
    }
  }
  return requests;
}

/**
 * Describes where a reviewer stands: suggested, requested, or voted.
 *
 * @param {{ id?: string, vote: number, isFlagged?: boolean }} reviewer The reviewer.
 * @param {Map<string, { by?: string, at?: string }>} [requests] The requests found in the comments.
 * @returns {{ label: string, tone: "success" | "neutral" | "warning" | "error" }}
 */
export function describeReviewer(reviewer, requests = new Map()) {
  if (reviewer.vote !== 0) return describeVote(reviewer.vote);
  if (!isRequested(reviewer)) return { label: "Suggested", tone: "neutral" };
  const { by, at } = requests.get(String(reviewer.id).toLowerCase()) ?? {};
  const date = at ? new Date(at) : undefined;
  const on = date && !Number.isNaN(date.getTime()) ? ` on ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date)}` : "";
  return { label: `Review requested${by ? ` by ${by}` : ""}${on}`, tone: "warning" };
}

/**
 * Says what can be asked of a reviewer, and why nothing can when that is so.
 *
 * @param {{ status: string }} pullRequest The pull request.
 * @param {{ vote: number, isContainer?: boolean, isFlagged?: boolean }} reviewer One of its reviewers.
 * @returns {{ allowed: boolean, action?: string, reason?: string }}
 */
export function eligibility(pullRequest, reviewer) {
  if (pullRequest.status !== "active") return { allowed: false, reason: `The pull request is ${pullRequest.status}.` };
  if (reviewer.isContainer) return { allowed: false, reason: "Teams and groups cannot be asked." };
  if (reviewer.vote !== 0) return { allowed: true, action: "Re-request review" };
  return { allowed: true, action: isRequested(reviewer) ? "Request again" : "Request review" };
}

/**
 * Lists the reviewers who voted and can be asked again.
 *
 * @param {{ status: string, reviewers?: Array<{ vote: number, isContainer?: boolean }> }} pullRequest The pull request.
 * @returns {Array<object>} The reviewers.
 */
export function reviewersWhoVoted(pullRequest) {
  return (pullRequest.reviewers ?? []).filter((reviewer) => reviewer.vote !== 0 && eligibility(pullRequest, reviewer).allowed);
}

/**
 * Returns up to two initials for a display name, from words that start with a letter or digit.
 *
 * @param {string} displayName The reviewer's display name.
 * @returns {string}
 */
export function initials(displayName) {
  const words = displayName.split(/\s+/).filter((word) => /^[\p{L}\p{N}]/u.test(word));
  if (words.length === 0) return "?";
  const letters = words.length === 1 ? [words[0]] : [words[0], words.at(-1)];
  return letters.map((word) => [...word][0].toUpperCase()).join("");
}
