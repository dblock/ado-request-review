import { createApp } from "./app.js";
import { createClient } from "./client.js";
import { getContext } from "./context.js";

/**
 * Starts the Reviewers tab inside the Azure DevOps pull request page.
 *
 * @param {object} options
 * @param {typeof import("azure-devops-extension-sdk")} options.sdk The Azure DevOps extension SDK.
 * @param {Document} options.document The tab's document.
 * @param {typeof fetch} options.fetch The fetch implementation.
 * @returns {Promise<void>}
 */
export async function main({ sdk, document, fetch }) {
  await sdk.init({ loaded: false });
  await sdk.ready();
  const root = document.getElementById("root");
  try {
    const context = await getContext(sdk);
    const client = createClient({ fetch, ...context, getAccessToken: () => sdk.getAccessToken() });
    await createApp({ document, root, client }).load();
  } catch (error) {
    const message = document.createElement("p");
    message.className = "message error";
    message.setAttribute("role", "alert");
    message.textContent = error.message;
    root.replaceChildren(message);
  }
  await sdk.notifyLoadSucceeded();
}
