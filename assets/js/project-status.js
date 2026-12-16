'use strict';

// Public data only. No credentials or browser-stored result cache.
const REPOSITORY = 'esteen-portfoliowork/ui-automation-playwright-javascript';
const API = 'https://api.github.com/repos/' + REPOSITORY;
const WEB = 'https://github.com/' + REPOSITORY;
const SOURCES = Object.freeze({
    release: API + '/releases/latest',
    workflow: API + '/actions/workflows/official-reporting.yml/runs?per_page=1',
    publication: 'https://esteen-portfoliowork.github.io/ui-automation-playwright-javascript/data/portfolio-status.json'
});
const FRESH_HOURS = 48;
const SUITES = ['end-to-end', 'reporting-integration', 'reporting-portal'];
const CLOCK_SKEW = 5 * 60 * 1000;

function requireValid(condition, message = 'Invalid source data.') {
    if (!condition) throw new Error(message);
}
function timestamp(value, now = Date.now()) {
    requireValid(typeof value === 'string' &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value));
    const time = Date.parse(value);
    requireValid(Number.isFinite(time) && time <= now + CLOCK_SKEW);
    // Reject dates silently normalized by Date.parse (e.g. February 30).
    requireValid(new Date(time).toISOString().slice(0, 19) === value.slice(0, 19));
    return time;
}
const isId = value => typeof value === 'string' && /^[1-9]\d*$/.test(value);
const isTag = value => typeof value === 'string' && /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value);
const isStale = (time, now = Date.now()) => now - time > FRESH_HOURS * 3600000;

function validateRelease(data, now = Date.now()) {
    requireValid(data && data.draft === false && data.prerelease === false &&
        typeof data.tag_name === 'string' && data.tag_name.length > 0 && data.tag_name.length <= 128);
    return { version: data.tag_name, published: timestamp(data.published_at, now) };
}
function validateWorkflow(data, now = Date.now()) {
    const run = data?.workflow_runs?.[0];
    requireValid(run && run.repository?.full_name === REPOSITORY &&
        typeof run.path === 'string' && run.path.split('@')[0] === '.github/workflows/official-reporting.yml' &&
        ['schedule', 'push'].includes(run.event) &&
        Number.isSafeInteger(run.id) && run.id > 0 &&
        Number.isSafeInteger(run.run_attempt) && run.run_attempt > 0);
    const allowed = ['queued', 'in_progress', 'completed', 'requested', 'waiting', 'pending'];
    requireValid(allowed.includes(run.status));
    const conclusions = ['success', 'failure', 'cancelled', 'skipped', 'timed_out', 'action_required', 'neutral', 'stale', 'startup_failure'];
    requireValid(run.status !== 'completed' || conclusions.includes(run.conclusion));
    const updated = timestamp(run.updated_at, now);
    return { id: String(run.id), attempt: String(run.run_attempt), event: run.event,
        status: run.status, conclusion: run.conclusion, updated };
}
function validatePublication(data, now = Date.now()) {
    requireValid(data && data.schemaVersion === '1.0.0' && data.repository === REPOSITORY &&
        data.publicationEligible === true && isId(data.runId) && isId(data.runAttempt) &&
        typeof data.commitSha === 'string' && /^[a-f0-9]{40}$/i.test(data.commitSha));
    requireValid((data.executionType === 'SCHEDULED' && data.eventName === 'schedule' && data.releaseTag === null) ||
        (data.executionType === 'RELEASE_TAG' && data.eventName === 'push' &&
            isTag(data.releaseTag) && data.ref === 'refs/tags/' + data.releaseTag));
    requireValid(Array.isArray(data.suites) && data.suites.length === SUITES.length);
    const suites = SUITES.map(id => {
        const matches = data.suites.filter(s => s?.suiteId === id);
        requireValid(matches.length === 1);
        const s = matches[0];
        requireValid(['PASSED', 'FAILED'].includes(s.status));
        const start = timestamp(s.startedAt, now), end = timestamp(s.completedAt, now);
        requireValid(start <= end);
        return { id, status: s.status, start, end };
    });
    const start = Math.min(...suites.map(s => s.start));
    const end = Math.max(...suites.map(s => s.end));
    const prepared = timestamp(data.preparedAt, now);
    requireValid(end <= prepared);
    const status = suites.some(s => s.status === 'FAILED') ? 'FAILED' : 'PASSED';
    requireValid(data.status === status);
    return { id: data.runId, attempt: data.runAttempt, type: data.executionType,
        tag: data.releaseTag, start, end, prepared, status, suites };
}
function assessPublication(publication, workflow, now = Date.now()) {
    if (isStale(publication.end, now)) return { label: 'Stale published result', tone: 'warning',
        message: 'The most recent published suite completion is more than ' + FRESH_HOURS + ' hours old.' };
    if (!workflow) return { label: 'Published — currency unverified', tone: 'warning',
        message: 'Published evidence is available, but GitHub workflow status could not be checked.' };
    if (publication.id !== workflow.id || publication.attempt !== workflow.attempt)
        return { label: 'Published — different workflow run', tone: 'warning',
            message: 'GitHub’s latest workflow run or attempt differs. These are the last retrieved published results, not that workflow’s results.' };
    if (workflow.status !== 'completed') return { label: 'Published — workflow not complete', tone: 'warning',
        message: 'The matching workflow is not complete. Publication and workflow status are separate.' };
    return { label: 'Published: ' + publication.status, tone: publication.status === 'PASSED' ? 'success' : 'failure',
        message: 'Retrieved published evidence matches the latest retrieved workflow run and attempt. Test outcome is separate from workflow conclusion.' };
}
async function fetchJson(url, fetcher = fetch, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetcher(url, { signal: controller.signal, cache: 'no-store', credentials: 'omit',
            headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return await response.json();
    } finally { clearTimeout(timer); }
}
const formatTime = value => new Date(value).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC');
async function loadStatus(doc = document, fetcher = fetch) {
    const el = id => doc.getElementById(id);
    const text = (id, value) => { el(id).textContent = value; };
    const badge = (id, value, tone = 'neutral') => { text(id, value); el(id).dataset.tone = tone; };
    const refresh = el('status-refresh');
    refresh.hidden = false;
    refresh.disabled = true;
    // Remove previously displayed values before every retrieval, including failures.
    text('release-version', 'Loading…');
    text('release-detail', 'Retrieving latest stable release.');
    badge('workflow-status', 'Loading…');
    text('workflow-detail', 'Retrieving official workflow status.');
    badge('publication-status', 'Loading…');
    text('publication-detail', 'Retrieving published official evidence.');
    for (const id of ['type','run','tag','start','end','prepared']) text('publication-' + id, '—');
    for (const suite of SUITES) text('suite-' + suite, 'Unavailable');
    el('publication-link').hidden = true;
    text('status-freshness', 'Checking public sources…');
    try {
        const [releaseResult, workflowResult, publicationResult] = await Promise.allSettled([
            fetchJson(SOURCES.release, fetcher).then(d => validateRelease(d)),
            fetchJson(SOURCES.workflow, fetcher).then(d => validateWorkflow(d)),
            fetchJson(SOURCES.publication, fetcher).then(d => validatePublication(d))
        ]);
        const value = result => result.status === 'fulfilled' ? result.value : null;
        const release = value(releaseResult), workflow = value(workflowResult), publication = value(publicationResult);
        text('release-version', release?.version ?? 'Unavailable');
        text('release-detail', release ? 'Published: ' + formatTime(release.published) : 'GitHub release information could not be retrieved or verified.');
        if (workflow) {
            const state = workflow.status === 'completed' ? workflow.conclusion : workflow.status;
            badge('workflow-status', (isStale(workflow.updated) ? 'Old run: ' : 'Last run: ') + state.replaceAll('_', ' '),
                isStale(workflow.updated) ? 'warning' : state === 'success' ? 'success' : state === 'failure' ? 'failure' : 'neutral');
            text('workflow-detail', 'Run ' + workflow.id + ', attempt ' + workflow.attempt +
                ' · ' + (workflow.event === 'schedule' ? 'scheduled' : 'push event (see published evidence for verified release tag)') +
                ' · updated ' + formatTime(workflow.updated) + '. This is workflow status, not publication status.');
        } else {
            badge('workflow-status', 'Unavailable');
            text('workflow-detail', 'GitHub Actions status could not be retrieved or verified.');
        }
        if (publication) {
            const state = assessPublication(publication, workflow);
            badge('publication-status', state.label, state.tone);
            text('publication-detail', state.message);
            text('publication-type', publication.type === 'SCHEDULED' ? 'Scheduled' : 'Release tag');
            text('publication-run', publication.id + ' / ' + publication.attempt);
            text('publication-tag', publication.tag ?? 'Not applicable');
            text('publication-start', formatTime(publication.start));
            text('publication-end', formatTime(publication.end));
            text('publication-prepared', formatTime(publication.prepared));
            for (const suite of publication.suites) text('suite-' + suite.id, suite.status);
            el('publication-link').href = WEB + '/actions/runs/' + publication.id;
            el('publication-link').hidden = false;
        } else {
            badge('publication-status', 'Unavailable');
            text('publication-detail', 'No valid official publication dataset could be retrieved. A workflow result alone does not prove publication.');
        }
        text('status-freshness', 'Checked ' + formatTime(Date.now()) + ' · Execution freshness threshold: ' + FRESH_HOURS + ' hours. ' +
            [release, workflow, publication].filter(Boolean).length + ' of 3 sources available.');
    } finally { refresh.disabled = false; }
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { REPOSITORY, SOURCES, SUITES, FRESH_HOURS, timestamp, validateRelease,
        validateWorkflow, validatePublication, assessPublication, fetchJson, loadStatus };
} else if (typeof document !== 'undefined') {
    const refresh = document.getElementById('status-refresh');
    if (refresh) {
        refresh.addEventListener('click', () => loadStatus());
        loadStatus();
    }
}
