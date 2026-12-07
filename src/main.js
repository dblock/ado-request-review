/**
 * Starts the Reviewers tab inside the Azure DevOps pull request page.
 *
 * @param {object} options
 * @param {typeof import("azure-devops-extension-sdk")} options.sdk The Azure DevOps extension SDK.
 * @param {Document} options.document The tab's document.
 * @returns {Promise<void>}
 */
export async function main({ sdk, document }) {
  await sdk.init({ loaded: false });
  await sdk.ready();
  document.getElementById("root").textContent = "Re-requesting reviews is not implemented yet.";
  await sdk.notifyLoadSucceeded();
}
