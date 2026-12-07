# Design

## Purpose

GitHub lets a pull request author re-request a review from someone who already reviewed. Azure DevOps has no such button. This extension adds a Reviewers tab to pull requests where anyone who can contribute to the pull request can re-request a review.

## Placement

Azure DevOps offers extensions two places on the pull request page: a tab (`ms.vss-code-web.pr-tabs`) and the actions menu (`ms.vss-code-web.pull-request-action-menu`). There is no extension point in the reviewers sidebar, so a button next to each reviewer there is not possible. The extension contributes one tab, named Reviewers, which has room for one button per reviewer.

## Re-Requesting a Review

Re-requesting a review does two things.

1. It resets the reviewer's vote with `PATCH /_apis/git/repositories/{repository}/pullRequests/{pullRequest}/reviewers` and a body that lists reviewer IDs. Azure DevOps allows this for any identity with the Contribute to pull requests permission and records it in the pull request as a vote reset.
2. It posts one comment on the pull request that mentions the reviewers, so Azure DevOps notifies them the way it notifies anyone who is mentioned.

Only individuals who have voted can be asked again. Teams and groups are listed but cannot be asked again, and nothing can be re-requested on a completed or abandoned pull request.

## Non-Goals

- A button in the reviewers sidebar.
- Re-requesting a review from a team or group.
- Changing required reviewers or branch policies.
- Scheduled reminders.
- Custom notification messages.
- Azure DevOps Server.

## Layout

- `vss-extension.json` is the extension manifest. It requests only the `vso.code_write` scope.
- `src/reviewers.html` and `src/reviewers.js` are the tab's page and its entry point. The entry point only connects the SDK and the document to `src/main.js`.
- `src/main.js` and the modules it uses take the SDK, the document, and `fetch` as arguments, so `node --test` covers them with fakes and no browser.
- `scripts/build.js` bundles the entry point into `dist/` with esbuild, and `scripts/package.js` builds the `.vsix` archive with `tfx-cli`.

## Dependencies

The only runtime dependency is `azure-devops-extension-sdk`, for the host handshake, the access token, and the theme. REST calls use `fetch` directly instead of `azure-devops-extension-api`, because the extension makes few calls and the client library would be most of the bundle.
