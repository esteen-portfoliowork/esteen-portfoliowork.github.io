'use strict';

// OPTIONAL producer for the Playwright repository. Run only inside the trusted
// official publication pipeline AFTER the manifest and publication inputs pass
// the pipeline's existing validation. This stages a public file; it cannot deploy.
const fs = require('node:fs');
const path = require('node:path');
const REPOSITORY = 'esteen-portfoliowork/ui-automation-playwright-javascript';
const SUITES = ['end-to-end', 'reporting-integration', 'reporting-portal'];
const validId = s => typeof s === 'string' && /^[1-9]\d*$/.test(s);
const validTag = s => typeof s === 'string' && /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(s);
function check(ok, message) { if (!ok) throw new Error(message); }
function parseTime(s) {
    check(typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(s), 'Invalid timestamp');
    const t = Date.parse(s);
    check(Number.isFinite(t) && new Date(t).toISOString().slice(0,19) === s.slice(0,19), 'Invalid timestamp');
    return t;
}
function buildPortfolioStatus(manifest, context, preparedAt = new Date().toISOString()) {
    check(context && context.repository === REPOSITORY &&
        context.officialReportingEligible === true && context.publicationEligible === true &&
        context.historicalRetentionEligible === true && context.publicationPolicy?.status === 'ELIGIBLE', 'Ineligible official execution context');
    check((context.executionType === 'SCHEDULED' && context.eventName === 'schedule' && context.releaseTag == null) ||
        (context.executionType === 'RELEASE_TAG' && context.eventName === 'push' &&
        validTag(context.releaseTag) && context.ref === 'refs/tags/' + context.releaseTag), 'Invalid official trigger');
    check(manifest && manifest.schemaVersion === '1.0.0' && manifest.complete === true &&
        manifest.publicationEligible === true && manifest.reportingDataAvailable === true &&
        manifest.readyForReportingValidation === true, 'Manifest incomplete or unready');
    check(validId(manifest.runId) && validId(manifest.runAttempt) &&
        /^[a-f0-9]{40}$/i.test(manifest.commitSha || '') &&
        typeof manifest.publicationId === 'string' && manifest.publicationId.length > 0, 'Invalid execution identity');
    for (const key of ['repository','runId','runAttempt','executionType','commitSha','releaseTag']) {
        check(String(manifest[key] ?? '') === String(context[key] ?? ''), 'Context/manifest mismatch: ' + key);
    }
    if (context.publicationId != null) check(context.publicationId === manifest.publicationId, 'Publication identity mismatch');
    check(Array.isArray(manifest.suites) && manifest.suites.length === SUITES.length, 'Invalid suite count');
    const prepared = parseTime(preparedAt);
    check(prepared <= Date.now() + 300000, 'Future preparation timestamp');
    const suites = SUITES.map(id => {
        const matches = manifest.suites.filter(s => s?.suiteId === id);
        check(matches.length === 1, 'Missing or duplicate suite: ' + id);
        const s = matches[0];
        for (const field of ['publicationId','repository','runId','runAttempt','executionType','commitSha','releaseTag'])
            check(s[field] === manifest[field], 'Mismatched suite identity: ' + field);
        check(['PASSED','FAILED'].includes(s.status) && s.report?.available === true &&
            s.standardizedReport?.ready === true, 'Unverified suite: ' + id);
        check(parseTime(s.startedAt) <= parseTime(s.completedAt) &&
            parseTime(s.completedAt) <= prepared, 'Invalid suite timing');
        // Explicit allowlist: no failure details, attachments, raw logs or tokens.
        return {suiteId: id, status: s.status, startedAt: s.startedAt, completedAt: s.completedAt};
    });
    const status = suites.some(s => s.status === 'FAILED') ? 'FAILED' : 'PASSED';
    check(manifest.status === status, 'Overall suite outcome mismatch');
    return {schemaVersion:'1.0.0', repository: REPOSITORY, publicationEligible:true,
        runId: manifest.runId, runAttempt: manifest.runAttempt, commitSha: manifest.commitSha,
        executionType: context.executionType, eventName:context.eventName,
        ref:context.ref, releaseTag:context.releaseTag ?? null, status, preparedAt, suites};
}
function main() {
    const [manifestPath, contextPath, outputPath] = process.argv.slice(2);
    check(manifestPath && contextPath && outputPath, 'Usage: node generate-portfolio-status.cjs <manifest.json> <execution-context.json> <output.json>');
    const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
    const result = buildPortfolioStatus(read(manifestPath), read(contextPath));
    fs.mkdirSync(path.dirname(outputPath), {recursive:true});
    const tmp = outputPath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(result,null,2)+'\n', 'utf8');
    fs.renameSync(tmp, outputPath);
    console.log('Prepared official portfolio status for run ' + result.runId + ', attempt ' + result.runAttempt);
}
if (require.main === module) {
    try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { buildPortfolioStatus };
