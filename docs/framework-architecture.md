# Playwright JavaScript Automation Framework — Architecture guide

Portfolio Ticket 08. This is a source-based architecture summary of the previously supplied sampleRepository(1).zip snapshot, not a certification of the current deployed repository.

## Page Object Model
The SauceDemo filter test (tests/sauce-demo/filter.spec.js) imports LoginPage and InventoryPage from pages/sauce-demo, InventoryValidation from validations/sauce-demo, and filterOptions from data/sauce-demo. The test orchestrates login and filter selection, delegates page interactions to page objects, and checks the selected filter and order via the validation class. These dependencies are evidenced by the specification; the actual page-object source files were not present in the reviewed archive.

## Validation/reporting pipeline
- .github/workflows/playwright-test.yml: push, pull request and workflow_dispatch validation; runs Playwright and reporting generators.
- playwright-report/results.json: structured execution input. Allure uses its own allure-results/ data and generates allure-report/ when available.
- .github/scripts/analytics/generate-analytics.js: aggregated execution metrics.
- .github/scripts/analytics/generate-historical-trend.js: trend reporting.
- .github/scripts/analytics/generate-risk-report.js: risk, health and release-readiness analysis.
- .github/scripts/analytics/evaluate-quality-gates.js: configured gate criteria.
- .github/scripts/analytics/generate-release-governance.js: release governance report; separate enforcement scripts apply policy where configured.
- .github/scripts/reporting/generate-dashboard-data.js: dashboard adapter; maps reporting inputs into site/data/dashboard.json. In the inspected regular workflow this generation is conditional on a main-branch push and successful notification data; the validation artifact is qa-dashboard-validation-data.
- The browser presents dashboard information. It does not authorize or automatically initiate application deployment.

## Official reporting execution
.github/workflows/official-reporting.yml triggers on schedule or v* tags. Its validate-execution job checks official/publication/history eligibility and source revision, then runs three reusable suite jobs (reusable-official-suite.yml). End-to-end generates standardized reporting, analytics and Allure HTML when available; reporting-integration and reporting-portal generate standardized suite reports. aggregate-official-results downloads suite artifacts and generates multi-suite-manifest.json. Eligibility and manifest readiness are not themselves proof of public deployment.

## Publishing boundary
- The reviewed deploy-pages.yml is disabled (if: false) pending official reporting publication integration. It describes a dataset validation and GitHub Pages deployment path.
- The separate allure-report.yml includes a manual publication path. Therefore official-only Allure hosting and historical retention are intended policy, not verified end-to-end enforcement.
- Intended target: publish curated, validated official suite datasets and Allure artifacts for scheduled or release-tag executions only. Do not allow PR, ordinary push, manual or local artifacts to overwrite official history.
- Keep publication of quality evidence separate from application release authorization. A failed validation result can still be valuable reporting evidence.

## Further documentation
- [Dashboard architecture](https://github.com/esteen-portfoliowork/ui-automation-playwright-javascript/blob/main/docs/reporting/dashboard-architecture.md)
- [Reporting pipeline integration](https://github.com/esteen-portfoliowork/ui-automation-playwright-javascript/blob/main/docs/reporting/reporting-pipeline-integration.md)
- [Dashboard data contract](https://github.com/esteen-portfoliowork/ui-automation-playwright-javascript/blob/main/docs/reporting/dashboard-data-contract.md)
- [Release governance policy](https://github.com/esteen-portfoliowork/ui-automation-playwright-javascript/blob/main/docs/governance/RELEASE_GOVERNANCE_POLICY.md)

Documentation paths were found in the snapshot; live GitHub availability was not confirmed. Recheck against main whenever workflow jobs, dataset contracts, publication paths or eligibility policies change.
