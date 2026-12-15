# Design

## Purpose

GitHub shows suggested reviewers, lets a pull request author request a review from one of them, and re-request it from someone who already reviewed. Azure DevOps has no such buttons, so a pull request with many reviewers can sit with nobody asked in particular. This extension adds a Reviewers tab to pull requests where anyone who can contribute to the pull request can request or re-request a review from one person.

## Placement

Azure DevOps offers extensions two places on the pull request page: a tab (`ms.vss-code-web.pr-tabs`) and the actions menu (`ms.vss-code-web.pull-request-action-menu`). There is no extension point in the reviewers sidebar, so a button next to each reviewer there is not possible. The extension contributes one tab, named Reviewers, which has room for one button per reviewer.

## Reviewer States

Every individual reviewer is in one of three states.

- **Suggested**: no vote and no flag. Azure DevOps lists the person as a reviewer, but nobody asked them in particular.
- **Review requested**: no vote and the reviewer flag (`isFlagged`) is set. Azure DevOps keeps the flag until the reviewer votes, then removes it, so the state ends by itself.
- **Voted**: the vote is shown.

The flag is what makes a reviewer requested. Who asked and when comes from the pull request's comments: the tab reads the threads and keeps the latest comment in this extension's wording that mentions the reviewer. A flagged reviewer without such a comment is shown as requested without a name or date. A comment without the flag does not count, because a vote that came after it ended the request.

## Requesting a Review

Requesting a review does up to three things, in this order.

1. For reviewers who voted, it resets the votes with `PATCH /_apis/git/repositories/{repository}/pullRequests/{pullRequest}/reviewers` and a body that lists reviewer IDs. Azure DevOps allows this for any identity with the Contribute to pull requests permission and records it in the pull request as a vote reset. This call ignores `isFlagged` and can return HTTP 200 with an empty body, which the client treats as success.
2. It posts one comment on the pull request that mentions the reviewers as `@<identity ID>`, so Azure DevOps notifies them the way it notifies anyone who is mentioned. The comment says "again" when any of them voted or was already requested. The comment's thread is created closed, so it does not count as an unresolved comment under a comment resolution policy. The email comes from the built-in mention notification of Azure DevOps. Its notification logs show one email for a mention, also when people mention themselves, and none from the subscription for new pull request comments. The mention is therefore what notifies the reviewer, and a comment without one would not.
3. It flags each reviewer with `PATCH .../reviewers/{reviewer}` and `{ "isFlagged": true }`, which leaves the vote alone. The flag comes last, so a reviewer is never shown as requested without having been notified.

Asking several reviewers at once makes one reset call, one comment, and one flag call per reviewer. If the reset fails, no comment is posted. If the comment or a flag fails, the error says what was already done. The tab reloads the reviewers and comments after every attempt, so it shows what Azure DevOps has. The button stays after a request and works as a reminder.

Any individual reviewer can be asked. Teams and groups are listed but cannot be asked, and nothing can be requested on a completed or abandoned pull request. People who are not reviewers yet are not suggested. [README](README.md) describes this for users.

## Finding the Pull Request

The host passes `pullRequestId` and `repositoryId` in the tab's configuration, and the project comes from the web context. Anything missing is read from the host page's route through the host navigation service. The Git API address comes from the location service, with `https://dev.azure.com/<organization>` as the fallback.

## Display

The tab builds its elements with `textContent`, never with markup from Azure DevOps. Reviewers are shown with initials instead of profile images, because image requests from the extension's frame depend on third-party cookies. Colors come from the theme variables that the SDK applies, with fallbacks.

The tab builds the whole list again whenever the pull request is loaded. Building elements is nearly all of the tab's own time, so a running request does not build anything: it removes the messages and disables the buttons of the list that is already there. The tab keeps references to those elements from the last render instead of querying the document. Updating single rows after a request was rejected, because the list is small and one full render keeps the code simple.

## Limitations

- Requesting needs the Contribute to pull requests permission on the repository. Without it, the tab shows the error from Azure DevOps.
- The vote reset and the comment are made in the name of the person who selects the button.
- Suggested and requested are shown only on this tab. The reviewers list on the Overview tab does not change, and Azure DevOps has already emailed every reviewer once when they were added.
- A reviewer whom someone flagged in another way also shows as requested, without a name or date.
- Azure DevOps sends the email, not the extension. It goes to the reviewer's preferred notification address in Azure DevOps.
- If the comment fails after the vote was reset, the tab says so. Selecting the button again retries.
- Only an organization owner or a project collection administrator can install extensions. Anyone else can request the installation from the Marketplace page.

## Non-Goals

- A button in the reviewers sidebar.
- Requesting a review from a team or group.
- Suggesting people who are not reviewers of the pull request yet.
- Changing required reviewers or branch policies.
- Scheduled reminders.
- Custom notification messages.
- Azure DevOps Server.

## Layout

- `vss-extension.json` is the extension manifest. It requests only the `vso.code_write` scope.
- `src/reviewers.html` and `src/reviewers.js` are the tab's page and its entry point. The entry point only connects the SDK and the document to `src/main.js`.
- `src/main.js` connects the modules below. They take the SDK, the document, and `fetch` as arguments, so `node --test` covers them with fakes and no browser.
- `src/context.js` finds the pull request and the API address.
- `src/client.js` makes the five REST calls and turns failures into messages.
- `src/reviewers-model.js` decides who can be asked, finds requests in comments, and describes each reviewer.
- `src/request.js` resets votes, posts the comment, and flags the reviewers.
- `src/app.js` renders the tab and handles the buttons.
- `scripts/build.js` bundles the entry point into `dist/` with esbuild, and `scripts/package.js` builds the `.vsix` archive with `tfx-cli`.
- `assets/` holds the logo and `demo.gif`, the recording in README. See [Logo](#logo).
- `dist/overview.md` is the Marketplace listing page. The build writes it from README without the logo, title, and badges, because the listing already shows the icon and name. It also turns each `<img>` into a Markdown image, because the Marketplace resolves relative paths only in those, and points links to other documents at GitHub.

## Logo

The logo is a blue arrow circling a green check mark on a white tile: an approval that is asked for again. The colors are close to the ones Azure DevOps uses for links and approvals.

- `assets/logo.svg` is the editable source. It is original artwork for this project, drawn by hand as SVG paths, under the project's MIT license.
- `assets/logo.png` is the same drawing at 256 pixels. README shows it, and `vss-extension.json` names it as the extension icon, because Azure DevOps needs a PNG.
- `scripts/render-logo.js` renders the PNG with `@resvg/resvg-js`, so no tool outside npm is needed. Run `npm run logo` after changing the SVG.

## Releases

[npm-package-release](https://github.com/dblock/npm-package-release) runs the release, configured in `npr.config.js`. It was chosen over a custom script because it already handles the changelog, version files, tags, the GitHub Release, and recovery after a failed run.

- The tool has no Marketplace publisher, so the project is released as a zip archive with no registry. `scripts/marketplace.js` adds the Marketplace as a step before the push. A version the Marketplace rejects is then never tagged.
- The step runs again when a release is retried. It asks the Marketplace which versions exist and uploads only a missing one.
- `tfx-cli` writes the current time into the `.vsix` file, so two builds differ. The release extracts the `.vsix` file and lets the tool zip the files again with fixed times. The result is a valid `.vsix` file with the same bytes on every build of a commit. The Marketplace and the GitHub Release get that one file.
- The workflow signs in with OpenID Connect and gets a short-lived Marketplace token, so there is no secret to store or rotate. `tfx-cli` takes the token only as an argument, not from the environment.

## Dependencies

The only runtime dependency is `azure-devops-extension-sdk`, for the host handshake, the access token, and the theme. REST calls use `fetch` directly instead of `azure-devops-extension-api`, because the extension makes few calls and the client library would be most of the bundle. Benchmarks use `tinybench` instead of hand-written timers, for warm-up and statistics. Tests use `happy-dom` for a real DOM. It was chosen over `jsdom` because it supports the oldest Node this project develops on.
