/**
 * Requests a review: resets the votes of reviewers who voted, mentions everyone in one comment, then flags them as requested.
 *
 * @param {{ resetVotes: Function, mention: Function, flag: Function }} client The pull request client.
 * @param {Array<{ id: string, vote: number, isFlagged?: boolean }>} reviewers The reviewers to ask.
 * @returns {Promise<void>}
 */
export async function requestReview(client, reviewers) {
  const ids = reviewers.map((reviewer) => reviewer.id);
  const voted = reviewers.filter((reviewer) => reviewer.vote !== 0).map((reviewer) => reviewer.id);
  const who = ids.length === 1 ? "the reviewer" : "the reviewers";
  if (voted.length > 0) await client.resetVotes(voted);
  try {
    await client.mention(ids, { again: reviewers.some((reviewer) => reviewer.vote !== 0 || reviewer.isFlagged) });
  } catch (error) {
    const reset = voted.length === 0 ? "The" : `${voted.length === 1 ? "The vote was reset" : "The votes were reset"}, but the`;
    throw new Error(`${reset} comment that notifies ${who} failed: ${error.message}`, { cause: error });
  }
  try {
    await Promise.all(ids.map((id) => client.flag(id)));
  } catch (error) {
    throw new Error(`The comment was posted, but ${who} could not be shown as requested: ${error.message}`, { cause: error });
  }
}
