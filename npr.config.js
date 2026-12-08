import { HookValidator, IntrideaChangelog, LifecycleHooks, ReleaseWorkflow, ZipArchive } from "npm-package-release";
import { PublishToMarketplace } from "./scripts/marketplace.js";

/**
 * Creates the release workflow. Tests pass simulated services; releases use the defaults.
 *
 * @param {object} [services] Replacement services for simulated releases.
 * @returns {ReleaseWorkflow} The configured workflow.
 */
export function createReleaseWorkflow(services = {}) {
  return new ReleaseWorkflow({
    changelog: new IntrideaChangelog(),
    project: new ZipArchive({ build: ["npm", "run", "package:unpacked"], directory: "out/vsix", name: "dblock.rerequest-review" }),
    publisher: null,
    versionReferences: { "vss-extension.json": [/"version": "(?<version>\d+\.\d+\.\d+)"/u] },
    hooks: new LifecycleHooks().before("push", new PublishToMarketplace()),
    validator: new HookValidator({
      async validateArtifact({ archive, run }) {
        await run("npm", ["run", "test:package"], { env: { PACKAGE_ARCHIVE: archive } });
      },
    }),
    ...services,
  });
}

export default createReleaseWorkflow();
