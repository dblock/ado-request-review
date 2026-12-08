import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const manifest = require.resolve("tfx-cli/package.json");

/** The path of the tfx-cli program, to run with Node. */
export const tfx = path.join(path.dirname(manifest), require(manifest).bin.tfx);

const publisher = "dblock";
const extension = "rerequest-review";
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * Publishes the extension to the Visual Studio Marketplace with tfx-cli.
 */
export class Marketplace {
  /**
   * @param {object} options
   * @param {(program: string, args: string[]) => Promise<string>} options.run Runs a command and returns its output.
   * @param {Record<string, string | undefined>} options.env The environment, which must hold `MARKETPLACE_TOKEN`.
   * @param {number} [options.attempts] How many times to ask whether the Marketplace has validated a version.
   * @param {number} [options.interval] Milliseconds between those attempts.
   */
  constructor({ run, env, attempts = 60, interval = 10_000 }) {
    this.run = run;
    this.env = env;
    this.attempts = attempts;
    this.interval = interval;
  }

  /**
   * Runs a tfx-cli extension command and parses its JSON output.
   *
   * @param {string} name The command, such as `show`.
   * @param {string[]} args Its arguments.
   * @returns {Promise<unknown>} The parsed output.
   */
  async command(name, args) {
    const token = this.env.MARKETPLACE_TOKEN;
    if (!token) throw new Error("Set MARKETPLACE_TOKEN to an access token for the Visual Studio Marketplace.");
    const output = await this.run(process.execPath, [tfx, "extension", name, ...args, "--auth-type", "pat", "--token", token, "--json", "--no-color", "--no-prompt"]);
    return JSON.parse(output);
  }

  /**
   * @param {string} version A version of the extension.
   * @returns {Promise<boolean>} Whether the Marketplace already has that version.
   */
  async published(version) {
    const shown = await this.command("show", ["--publisher", publisher, "--extension-id", extension]);
    return Boolean(shown?.versions?.some((entry) => entry.version === version));
  }

  /**
   * Waits until the Marketplace has validated a version.
   *
   * @param {string} version A version that was uploaded.
   * @returns {Promise<void>}
   */
  async validated(version) {
    for (let attempt = 1; attempt <= this.attempts; attempt++) {
      const { status } = await this.command("isvalid", ["--publisher", publisher, "--extension-id", extension, "--version", version]);
      if (status === "success") return;
      if (status !== "pending") throw new Error(`The Marketplace rejected version ${version}: ${status}.`);
      if (attempt < this.attempts) await wait(this.interval);
    }
    throw new Error(`The Marketplace is still validating version ${version}. Run the release again to check.`);
  }

  /**
   * Uploads an archive unless the Marketplace already has its version, then waits for validation. Safe to repeat.
   *
   * @param {string} archive The path of the packaged extension.
   * @param {string} version The version in the archive.
   * @returns {Promise<boolean>} Whether the archive was uploaded by this call.
   */
  async publish(archive, version) {
    const upload = !(await this.published(version));
    if (upload) await this.command("publish", ["--vsix", archive, "--no-wait-validation"]);
    await this.validated(version);
    return upload;
  }
}

/**
 * A release hook that publishes the release archive to the Marketplace before the tag is pushed.
 */
export class PublishToMarketplace {
  id = "publish-to-marketplace";

  /**
   * @param {object} [options] Options for {@link Marketplace}, such as a shorter wait in tests.
   */
  constructor(options = {}) {
    this.options = options;
  }

  /**
   * @param {object} context The hook context of the release tool.
   * @param {object} context.input The release about to be pushed.
   * @returns {Promise<void>}
   */
  async run({ input: { runtime, state } }) {
    const archive = path.join(runtime.services.store.directory, state.artifacts[0].filename);
    const marketplace = new Marketplace({ run: runtime.run, env: runtime.env, ...this.options });
    const uploaded = await marketplace.publish(archive, state.version);
    runtime.log(uploaded ? `Published ${state.version} to the Marketplace.` : `The Marketplace already has ${state.version}.`);
  }
}
