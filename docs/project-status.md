# Project release and execution status — integration guide

## 1. Portfolio website

Copy `index.html`, `styles.css`, `assets/js/project-status.js` and the two Markdown files under `docs/` into the same paths in the personal portfolio repository. Keep your existing profile photo and any other assets. The JavaScript is dependency-free and is loaded with `defer`. The status cards remain readable and navigation links remain usable if JavaScript or a public source fails.

The package's `tests/` and `framework-integration/` are development support files, not public website assets.

## 2. Independent public data sources

| Panel | Public URL | Meaning |
|---|---|---|
| Latest stable release | https://api.github.com/repos/esteen-portfoliowork/ui-automation-playwright-javascript/releases/latest | GitHub's latest published non-draft, non-prerelease release and its publication time |
| Official workflow | https://api.github.com/repos/esteen-portfoliowork/ui-automation-playwright-javascript/actions/workflows/official-reporting.yml/runs?per_page=1 | Latest retrieved official workflow run, its state or conclusion, run/attempt, event and last update |
| Published test evidence | https://esteen-portfoliowork.github.io/ui-automation-playwright-javascript/data/portfolio-status.json | Validated publication snapshot staged with actual official reports; requires step 3 |

The latter is a NEW public data contract, not an assumed existing file. The status panel intentionally reports Unavailable until it is deployed with verified official evidence. A successful workflow does not prove publication; a published failed suite may be valid test evidence if the official pipeline permits it. Release readiness/governance authorization is not inferred from these cards.

A release remains the latest stable release even if it is more than 48 hours old. Execution data, by contrast, is marked stale if the last suite completion is over 48 hours old. Workflow age uses its last update timestamp. Results with a different run ID or attempt, an incomplete workflow, or unavailable workflow status are explicitly marked as not confirmed current. The checked time is the browser's retrieval time, not an execution or deployment time. All displayed timestamps use UTC. Status is checked on page load and on Refresh status.

## 3. Playwright automation repository (separate repository)

The optional exporter is designed around the repository snapshot's actual multi-suite manifest and official execution context structure. Compare it against your current main branch before using it, particularly as the reporting/publication workflow evolves.

Copy `framework-integration/generate-portfolio-status.cjs` to:

```text
.github/scripts/reporting/generate-portfolio-status.cjs
```

Only call it within your approved official GitHub Pages publication stage, after the existing publication eligibility, reporting validation and multi-suite artifact checks all pass, and after the actual website files have been assembled. The snapshot examined had a disabled Pages deployment; this exporter does not enable it or modify deployment permissions.

Example command (repository root; adjust paths to the actual downloaded/staged artifacts):

```sh
node .github/scripts/reporting/generate-portfolio-status.cjs official-reporting-results/multi-suite-manifest.json official-reporting-results/execution-context.json site/data/portfolio-status.json
```

Publish the actual QA Reporting Portal, Allure evidence where applicable, and this JSON together via your approved Pages deployment. Keep publication ordering/deduplication in the official pipeline so an older run cannot overwrite a more recent publication. Do not run this during PR, main push, or manual validation, and do not publish test fixtures or synthetic data. Do not replace the last successful public deployment with an invalid/incomplete build. The exporter checks strict context/manifest/suite identity, official trigger, eligibility, report readiness, outcome and timestamps; it stages a file but does not establish that deployment occurred. The site can only retrieve that snapshot after the deployment makes it publicly accessible.

Public schema 1.0.0 includes repository, publicationEligible, runId, runAttempt, commitSha, executionType (SCHEDULED/RELEASE_TAG), eventName, ref, releaseTag (null for scheduled runs), status (PASSED/FAILED), preparedAt, and exactly three suite records (suiteId, status, startedAt, completedAt). PreparedAt is the preparation timestamp, not deployment time. Suite timestamps must be valid UTC ISO timestamps. Only stable vMAJOR.MINOR.PATCH release tags are accepted by this implementation. Extend and test the tag policy if the official policy changes. No credentials, raw logs, attachments, or private failure details are exported.

## 4. Local and deployment validation

From the extracted package root:

```sh
node --test tests/project-status.test.cjs
node --check assets/js/project-status.js
node --check framework-integration/generate-portfolio-status.cjs
python -m http.server 8080
```

Open http://localhost:8080 and navigate to Project Status. Include your existing profile image in its expected location when testing the complete website. Real data is retrieved from public external sources, not from the unit-test fixtures.

- Check release and workflow links open in a new tab.
- Verify a deployed scheduled run shows Scheduled and no release tag.
- Verify a deployed release-tag run shows Release tag and its version.
- Check matching run ID and attempt against GitHub Actions and all three published suite statuses against the portal.
- Check that an old snapshot is warning-labelled, and a newer workflow with different run/attempt does not make older evidence appear current.
- Use DevTools to block requests (or go offline) and select Refresh status. Unavailable sources should be explicitly labelled, without resetting independent successful sources to invented data.
- Check keyboard navigation, focus, narrow mobile viewport and long timestamps.
- After actual deployment, confirm that the JSON URL returns HTTP 200 with the expected schema and that the cross-origin response is accessible from the portfolio domain.
- If GitHub API rate limiting, private repository access, CORS, missing Pages data or network problems prevent retrieval, keep the public link and unavailable message; never embed a GitHub personal access token in frontend files.

Automated tests use mocked sources and are not proof of live release, deployment, CORS, or browser layout. Actual end-to-end acceptance requires the real public deployment and visual browser checks.
