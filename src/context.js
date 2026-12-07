const NAVIGATION_SERVICE = "ms.vss-features.host-navigation-service";
const LOCATION_SERVICE = "ms.vss-features.location-service";
const GIT_RESOURCE_AREA = "4e080c62-fa21-4fbc-8fef-2a10a2b38049";

/**
 * Reads the route of the host page, or nothing when the host does not offer it.
 *
 * @param {typeof import("azure-devops-extension-sdk")} sdk The Azure DevOps extension SDK.
 * @returns {Promise<Record<string, string>>}
 */
async function routeValues(sdk) {
  try {
    const navigation = await sdk.getService(NAVIGATION_SERVICE);
    return (await navigation.getPageRoute()).routeValues ?? {};
  } catch {
    return {};
  }
}

/**
 * Finds the URL that serves the Git API for the organization.
 *
 * @param {typeof import("azure-devops-extension-sdk")} sdk The Azure DevOps extension SDK.
 * @returns {Promise<string>}
 */
async function baseUrl(sdk) {
  try {
    const locations = await sdk.getService(LOCATION_SERVICE);
    const url = await locations.getResourceAreaLocation(GIT_RESOURCE_AREA);
    if (url) return url;
  } catch {
    // Fall back to the public address below.
  }
  return `https://dev.azure.com/${encodeURIComponent(sdk.getHost().name)}`;
}

/**
 * Works out which pull request the tab is shown on.
 *
 * The host passes the pull request and repository IDs in the tab's configuration.
 * The page route fills in anything that is missing.
 *
 * @param {typeof import("azure-devops-extension-sdk")} sdk The Azure DevOps extension SDK.
 * @returns {Promise<{ baseUrl: string, project: string, repository: string, pullRequestId: number }>}
 */
export async function getContext(sdk) {
  const configuration = sdk.getConfiguration() ?? {};
  let pullRequestId = configuration.pullRequestId ?? configuration.pullRequest?.pullRequestId;
  let repository = configuration.repositoryId ?? configuration.pullRequest?.repository?.id;
  let project = sdk.getWebContext()?.project?.id;
  if (!pullRequestId || !repository || !project) {
    const route = await routeValues(sdk);
    pullRequestId ||= route.parameters ?? route.pullRequestId;
    repository ||= route.GitRepositoryName;
    project ||= route.project;
  }
  pullRequestId = Number(pullRequestId);
  if (!Number.isInteger(pullRequestId) || pullRequestId <= 0 || !repository || !project) {
    throw new Error("Azure DevOps did not say which pull request this tab is on.");
  }
  return { baseUrl: await baseUrl(sdk), project, repository, pullRequestId };
}
