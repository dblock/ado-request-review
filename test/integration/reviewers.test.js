import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { chromium } from "playwright";
import { createPackage } from "../../scripts/package.js";

const azureDoubleImage = "ghcr.io/azure/double:0.1.0@sha256:4f938f596106fb9abef906791beb670edd07b20953c80d48e324e2a39740bd55";
const organization = "review-tests";
const projectName = "Review Tests";
const actor = { id: "40000000-0000-4000-8000-000000000010", displayName: "Morgan Lane" };
const repository = { id: "20000000-0000-4000-8000-000000000010", name: "review-tests" };
const reviewers = [
  { id: "30000000-0000-4000-8000-000000000011", displayName: "Avery Chen", vote: 10 },
  { id: "30000000-0000-4000-8000-000000000012", displayName: "Robin Park", vote: -5 },
  { id: "30000000-0000-4000-8000-000000000013", displayName: "Taylor Reed", vote: 0 },
];
const [avery, robin, taylor] = reviewers;
const pullRequest = {
  pullRequestId: 42,
  title: "Update the checklist",
  status: "active",
  sourceRefName: "refs/heads/checklist",
  targetRefName: "refs/heads/main",
  reviewers,
};

async function startAzureDouble(t) {
  t.diagnostic(`Azure Double image: ${azureDoubleImage}`);
  const server = spawn("docker", [
    "run", "--rm", "--network=host", "--read-only", "--tmpfs", "/tmp",
    azureDoubleImage, "start", "--output", "json",
    "--bind", "127.0.0.1", "--portal-bind", "127.0.0.1", "--portal-port", "0", "--devops-port", "0",
    "--resource-manager-port", "0", "--authority-port", "0", "--graph-port", "0", "--key-vault-port", "0",
  ], { stdio: ["ignore", "pipe", "pipe"] });
  const closed = once(server, "close");
  let portal;
  t.after(async () => {
    try {
      if (portal) {
        const requests = await json(new URL("api/management/requests?host=devOps&limit=20", portal));
        t.diagnostic("Azure Double DevOps request log:");
        for (const { method, path, status, answeredBy } of requests) {
          t.diagnostic(`${method} ${path} -> ${status} (${answeredBy})`);
        }
      }
    } finally {
      server.kill();
      await closed.catch(() => {});
    }
  });
  let stderr = "";
  server.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
  const lines = createInterface({ input: server.stdout });
  const [line] = await Promise.race([
    once(lines, "line"),
    closed.then(([code, signal]) => {
      throw new Error(`Azure Double stopped before it was ready (${code ?? signal}): ${stderr}`);
    }),
  ]);
  t.diagnostic(`Azure Double startup: ${line}`);
  const { ready, endpoints } = JSON.parse(line);
  assert.equal(ready, true);
  for (const endpoint of [endpoints.portal, endpoints.devOps]) {
    assert.equal(new URL(endpoint).hostname, "127.0.0.1");
  }
  portal = endpoints.portal;
  return endpoints;
}

async function json(url, { status = 200, data, headers, ...options } = {}) {
  const response = await fetch(url, {
    ...options, redirect: "error",
    headers: { ...(data === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const text = await response.text();
  assert.equal(response.status, status, `${url}: ${text}`);
  return JSON.parse(text);
}

async function seedPullRequest(portal, devOps) {
  const headers = { Authorization: "Bearer azure-double-local" };
  const projects = new URL(`${organization}/_apis/projects`, devOps);
  await json(`${projects}?api-version=7.1`, {
    method: "POST", status: 202, headers,
    data: {
      name: projectName,
      capabilities: {
        versioncontrol: { sourceControlType: "Git" },
        processTemplate: { templateTypeId: "6b724908-ef14-45cf-84f8-768b5384da45" },
      },
    },
  });
  const { id } = await json(`${projects}/${encodeURIComponent(projectName)}?api-version=7.1`, { headers });
  await json(new URL(`api/management/devops/scenarios/${organization}/${id}`, portal), {
    method: "POST", data: { scenario: { actor, repository, pullRequest } },
  });
  return id;
}

test("the packaged extension re-requests reviews and shows the saved state after reload", async (t) => {
  const { portal, devOps } = await startAzureDouble(t);
  const projectId = await seedPullRequest(portal, devOps);
  let archive = process.env.PACKAGE_ARCHIVE;
  if (!archive) {
    const outputPath = await mkdtemp(join(tmpdir(), "ado-request-review-integration-"));
    t.after(() => rm(outputPath, { recursive: true, force: true }));
    archive = await createPackage({ outputPath });
  }

  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ serviceWorkers: "block" });
  const localOrigins = new Set([new URL(portal).origin, new URL(devOps).origin]);
  const outbound = [];
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (localOrigins.has(new URL(url).origin)) return route.continue();
    outbound.push(url);
    return route.abort();
  });
  t.after(() => assert.deepEqual(outbound, [], "the browser must only contact Azure Double"));

  const page = await context.newPage();
  const url = new URL("devops.html", portal);
  url.search = new URLSearchParams({ organization, projectId, repositoryId: repository.id, pullRequestId: pullRequest.pullRequestId });
  await page.goto(url.href);
  await page.getByLabel("VSIX package").setInputFiles(archive);
  await page.getByRole("button", { name: "Install extension", exact: true }).click();
  await page.getByText(/^Request Review .+ installed locally\.$/).waitFor();

  const tab = page.getByRole("tab", { name: "Reviewers", exact: true });
  const frame = page.frameLocator('iframe[title="Request Review"]');
  const row = (name) => frame.getByRole("listitem").filter({ hasText: name });
  await tab.click();
  await row(avery.displayName).getByText("Approved", { exact: true }).waitFor();
  await row(robin.displayName).getByText("Waiting for author", { exact: true }).waitFor();
  await frame.getByRole("button", { name: "Re-request from all who voted", exact: true }).click();
  await frame.getByRole("status").filter({ hasText: "Review re-requested from Avery Chen and Robin Park." }).waitFor();

  const saved = await json(new URL(`api/devops/context/${organization}/${projectId}/${repository.id}/${pullRequest.pullRequestId}`, portal));
  assert.deepEqual(
    Object.fromEntries(saved.pullRequest.reviewers.map(({ id, vote, isFlagged }) => [id, [vote, isFlagged]])),
    { [avery.id]: [0, true], [robin.id]: [0, true], [taylor.id]: [0, false] },
  );
  assert.deepEqual(saved.threads.map(({ status, comments }) => ({
    status, comments: comments.map(({ author, content }) => ({ author: author.id, content })),
  })), [{
    status: "closed",
    comments: [{ author: actor.id, content: `@<${avery.id}> @<${robin.id}> Please review this pull request again.` }],
  }]);
  assert.deepEqual(saved.notifications.map(({ recipient }) => recipient.id).sort(), [avery.id, robin.id]);

  await page.reload();
  await tab.click();
  for (const { displayName } of [avery, robin]) {
    await row(displayName).getByText(`Review requested by ${actor.displayName}`).waitFor();
  }
  await row(taylor.displayName).getByText("Suggested", { exact: true }).waitFor();
});
