const VOTES = new Map([
  [10, { label: "Approved", tone: "success" }],
  [5, { label: "Approved with suggestions", tone: "success" }],
  [0, { label: "No vote yet", tone: "neutral" }],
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
 * Says whether a review can be re-requested from a reviewer, and why not when it cannot.
 *
 * @param {{ status: string }} pullRequest The pull request.
 * @param {{ vote: number, isContainer?: boolean }} reviewer One of its reviewers.
 * @returns {{ allowed: boolean, reason?: string }}
 */
export function eligibility(pullRequest, reviewer) {
  if (pullRequest.status !== "active") return { allowed: false, reason: `The pull request is ${pullRequest.status}.` };
  if (reviewer.isContainer) return { allowed: false, reason: "Teams and groups cannot be asked again." };
  if (reviewer.vote === 0) return { allowed: false, reason: "Review already requested." };
  return { allowed: true };
}

/**
 * Lists the reviewers a review can be re-requested from.
 *
 * @param {{ status: string, reviewers?: Array<{ vote: number, isContainer?: boolean }> }} pullRequest The pull request.
 * @returns {Array<object>} The eligible reviewers.
 */
export function eligibleReviewers(pullRequest) {
  return (pullRequest.reviewers ?? []).filter((reviewer) => eligibility(pullRequest, reviewer).allowed);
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
