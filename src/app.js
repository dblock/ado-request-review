import { describeVote, eligibility, eligibleReviewers, initials } from "./reviewers-model.js";
import { rerequest } from "./rerequest.js";

const INTRODUCTION = "Re-requesting a review resets the reviewer's vote and mentions them in a comment.";

/**
 * Joins names into a phrase such as "Ana, Ben, and Chloe".
 *
 * @param {string[]} names The names.
 * @returns {string}
 */
function list(names) {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
}

/**
 * Creates the Reviewers tab.
 *
 * @param {object} options
 * @param {Document} options.document The tab's document.
 * @param {Element} options.root The element to render into.
 * @param {ReturnType<typeof import("./client.js").createClient>} options.client The pull request client.
 */
export function createApp({ document, root, client }) {
  const state = { pullRequest: undefined, busy: false, notice: undefined, error: undefined };
  // The messages and buttons of the last render, or nothing before the first one.
  let rendered;

  function element(tag, { className, text, ...attributes } = {}, children = []) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.append(...children);
    return node;
  }

  function button(label, { primary = false, description } = {}, reviewers) {
    const node = element("button", { className: primary ? "button primary" : "button", text: label, type: "button" });
    if (description) node.setAttribute("aria-label", description);
    node.disabled = state.busy;
    node.addEventListener("click", () => request(reviewers));
    rendered.buttons.push(node);
    return node;
  }

  function row(reviewer) {
    const vote = describeVote(reviewer.vote);
    const { allowed, reason } = eligibility(state.pullRequest, reviewer);
    return element("li", { className: "reviewer" }, [
      element("span", { className: `avatar ${vote.tone}`, text: initials(reviewer.displayName), "aria-hidden": "true" }),
      element("span", { className: "identity" }, [
        element("span", { className: "name", text: reviewer.displayName }),
        element("span", { className: `vote ${vote.tone}`, text: vote.label }),
      ]),
      allowed
        ? button("Re-request review", { description: `Re-request review from ${reviewer.displayName}` }, [reviewer])
        : element("span", { className: "reason", text: reason }),
    ]);
  }

  function render() {
    rendered = { messages: [], buttons: [] };
    const children = [element("p", { className: "introduction", text: INTRODUCTION })];
    if (state.error) rendered.messages.push(element("p", { className: "message error", role: "alert", text: state.error }));
    if (state.notice) rendered.messages.push(element("p", { className: "message notice", role: "status", text: state.notice }));
    children.push(...rendered.messages);
    if (state.pullRequest) {
      const reviewers = state.pullRequest.reviewers ?? [];
      if (reviewers.length === 0) {
        children.push(element("p", { className: "empty", text: "This pull request has no reviewers." }));
      } else {
        children.push(element("ul", { className: "reviewers" }, reviewers.map(row)));
      }
      const eligible = eligibleReviewers(state.pullRequest);
      if (eligible.length > 1) {
        children.push(element("div", { className: "actions" }, [
          button("Re-request from all who voted", { primary: true }, eligible),
        ]));
      }
    }
    root.replaceChildren(...children);
  }

  /**
   * Shows that a request is running: no messages, and every button disabled.
   *
   * The list on screen is already current, so this changes it in place instead of building it again.
   */
  function renderBusy() {
    if (!rendered) return render();
    for (const message of rendered.messages) message.remove();
    for (const node of rendered.buttons) node.disabled = true;
  }

  async function refresh() {
    state.pullRequest = await client.getPullRequest();
  }

  /**
   * Loads the pull request and shows its reviewers.
   *
   * @returns {Promise<void>}
   */
  async function load() {
    try {
      await refresh();
    } catch (error) {
      state.error = error.message;
    }
    render();
  }

  /**
   * Re-requests a review from the given reviewers, then shows the updated list.
   *
   * @param {Array<{ id: string, displayName: string }>} reviewers The reviewers to ask again.
   * @returns {Promise<void>}
   */
  async function request(reviewers) {
    if (state.busy) return;
    Object.assign(state, { busy: true, notice: undefined, error: undefined });
    renderBusy();
    try {
      await rerequest(client, reviewers);
      state.notice = `Review re-requested from ${list(reviewers.map((reviewer) => reviewer.displayName))}.`;
    } catch (error) {
      state.error = error.message;
    }
    try {
      await refresh();
    } catch (error) {
      state.error ??= error.message;
    }
    state.busy = false;
    render();
  }

  return { load, request };
}
